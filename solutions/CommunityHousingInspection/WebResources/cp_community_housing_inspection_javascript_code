// Community Housing Inspection – Form script library

// OnChange of Name of Participant (cp_nameofparticipant): copy the client's building address
// from their Community Housing record into Street Address (cp_streetaddress).
// A client can have several Community Housing records; the active one with the latest
// move-in date (then the most recently created) is used.
function setStreetAddressFromCommunityHousing(executionContext) {
    var formContext = executionContext.getFormContext();
    var notificationId = "communityHousingAddress";
    formContext.ui.clearFormNotification(notificationId);

    var participant = formContext.getAttribute("cp_nameofparticipant");
    var streetAddress = formContext.getAttribute("cp_streetaddress");
    if (!participant || !streetAddress) {
        return;
    }

    var participantValue = participant.getValue();
    if (!Array.isArray(participantValue) || participantValue.length === 0) {
        return;
    }

    var clientId = participantValue[0].id.replace(/[{}]/g, "");
    var query = "?$select=cp_buildingaddress" +
        "&$filter=_cp_client_value eq " + clientId + " and statecode eq 0 and cp_buildingaddress ne null" +
        "&$orderby=cp_moveindate desc,createdon desc&$top=1";

    Xrm.WebApi.retrieveMultipleRecords("cp_communityhousing", query).then(
        function (result) {
            if (result.entities.length === 0) {
                formContext.ui.setFormNotification(
                    "No Community Housing record with a building address was found for this client.",
                    "INFO", notificationId);
                return;
            }
            streetAddress.setValue(result.entities[0].cp_buildingaddress);
            streetAddress.fireOnChange();
        },
        function (error) {
            console.error("Error retrieving Community Housing address:", error.message);
        }
    );
}

// ---------------------------------------------------------------------------------------------
// Repair request is compulsory when any checklist item says "Repair Request Submitted? = Yes".
// The Inspection Checklist PCF (Inspection Details tab) saves each answer straight to its
// cp_inspectionitem row, so the saved items are the source of truth.
//   OnLoad  - registerRepairRequestCheck: checks the items, marks Community Service Request
//             required, and re-checks when the Repair Request tab is opened.
//   OnSave  - enforceRepairRequestOnSave: blocks the save while an item is Yes and
//             Community Service Request is empty.
//   OnChange of cp_communityservicerequest - onCommunityServiceRequestChange (re-evaluates, and
//             fills the request's Participant - see chiFillServiceRequestParticipant).
// ---------------------------------------------------------------------------------------------
var CHI_REPAIR = {
    lookup: "cp_communityservicerequest",
    tab: "repair_request",
    notificationId: "repairRequestRequired",
    message: "One or more inspection items have \"Repair Request Submitted?\" set to Yes. " +
        "Select the Community Service Request on the Repair Request tab before saving.",
    bypassNextSave: false
};

function chiHasRepairRequestItems(formContext) {
    var id = formContext.data.entity.getId();
    if (!id) {
        return Promise.resolve(false);
    }
    var query = "?$select=cp_inspectionitemid&$filter=_cp_inspection_value eq " + id.replace(/[{}]/g, "") +
        " and cp_repairrequestsubmitted eq true and statecode eq 0&$top=1";
    return Xrm.WebApi.retrieveMultipleRecords("cp_inspectionitem", query).then(function (result) {
        return result.entities.length > 0;
    });
}

// Sets the required level and notifications; returns true when the save must be blocked.
function chiApplyRepairRequestRule(formContext, repairNeeded) {
    var lookup = formContext.getAttribute(CHI_REPAIR.lookup);
    if (!lookup) {
        return false;
    }
    lookup.setRequiredLevel(repairNeeded ? "required" : "none");
    var missing = repairNeeded && !lookup.getValue();
    formContext.ui.clearFormNotification(CHI_REPAIR.notificationId);
    lookup.controls.forEach(function (control) {
        if (missing) {
            control.setNotification("Required because an inspection item has a repair request.", CHI_REPAIR.notificationId);
        } else {
            control.clearNotification(CHI_REPAIR.notificationId);
        }
    });
    if (missing) {
        formContext.ui.setFormNotification(CHI_REPAIR.message, "ERROR", CHI_REPAIR.notificationId);
    }
    return missing;
}

function chiRefreshRepairRequestRule(formContext) {
    return chiHasRepairRequestItems(formContext).then(
        function (repairNeeded) { return chiApplyRepairRequestRule(formContext, repairNeeded); },
        function (error) {
            console.error("Error checking inspection items for repair requests:", error.message);
            return false;
        });
}

// Form OnLoad.
function registerRepairRequestCheck(executionContext) {
    var formContext = executionContext.getFormContext();
    // Re-check whenever the user switches tab, so the required flag never goes stale
    // (a stale "required" would make the platform block the save before OnSave runs).
    formContext.ui.tabs.forEach(function (tab) {
        tab.addTabStateChange(function () {
            if (tab.getDisplayState() === "expanded") {
                chiRefreshRepairRequestRule(formContext);
            }
        });
    });
    chiWatchChecklistAnswers(formContext);
    chiRefreshRepairRequestRule(formContext);
}

// The checklist PCF saves each answer itself and raises no form event, so listen for answer
// changes inside the control (radio "change" events bubble up to the form document) and
// re-check once the PCF's save has had time to finish.
function chiWatchChecklistAnswers(formContext) {
    var doc;
    try {
        doc = window.parent && window.parent.document;
    } catch (e) {
        return; // not accessible - the tab-change and OnSave checks still apply
    }
    if (!doc) {
        return;
    }
    if (doc.__chiRepairListener) {
        doc.removeEventListener("change", doc.__chiRepairListener, true);
    }
    var timers = [];
    doc.__chiRepairListener = function (event) {
        var target = event.target;
        if (!target || !target.closest || !target.closest(".cp-checklist-root")) {
            return;
        }
        timers.forEach(clearTimeout);
        timers = [1500, 4000].map(function (delay) {
            return setTimeout(function () { chiRefreshRepairRequestRule(formContext); }, delay);
        });
    };
    doc.addEventListener("change", doc.__chiRepairListener, true);
}

// OnChange of Community Service Request.
function onCommunityServiceRequestChange(executionContext) {
    var formContext = executionContext.getFormContext();
    chiRefreshRepairRequestRule(formContext);
    chiFillServiceRequestParticipant(formContext);
}

// ---------------------------------------------------------------------------------------------
// When a Community Service Request is selected, copy the inspection's Name of Participant into the
// request's Participant (cp_participant) on the embedded form (Repair Request tab).
//   - Does nothing if the inspection has no participant.
//   - Never replaces a participant already on the request; shows a message if it is someone else.
// The embedded form cannot be used to tell whether the request has a participant: right after the
// change it already reports the new request's id while its fields are still blank, and a value set
// at that moment is saved straight away. So the saved request is read from Dataverse, and the field
// is only filled in once the embedded form has reloaded.
// ---------------------------------------------------------------------------------------------
var CHI_PARTICIPANT = {
    source: "cp_nameofparticipant",
    target: "cp_participant",
    notificationId: "serviceRequestParticipant",
    pollDelay: 50,      // ms between checks; the form is unloaded for only about 150 ms
    settleTime: 3000,   // ms the form must stay loaded if its reload was not seen
    maxWait: 30000,     // ms before giving up
    run: 0              // identifies the latest change, so an earlier one stops
};

function chiCleanId(id) {
    return (id || "").replace(/[{}]/g, "").toLowerCase();
}

function chiLookupValue(formContext, name) {
    var attribute = formContext.getAttribute(name);
    var value = attribute && attribute.getValue();
    return Array.isArray(value) && value.length > 0 ? value[0] : null;
}

// The embedded service request form if it is loaded and shows the given request; otherwise null.
function chiGetServiceRequestForm(formContext, requestId) {
    var found = null;
    formContext.getAttribute(CHI_REPAIR.lookup).controls.forEach(function (control) {
        try {
            if (!found && typeof control.isLoaded === "function" && control.isLoaded() &&
                chiCleanId(control.data.entity.getId()) === requestId && control.getAttribute(CHI_PARTICIPANT.target)) {
                found = control;
            }
        } catch (e) {
            // the embedded form throws while it is loading
        }
    });
    return found;
}

// Resolves with the embedded form once it has reloaded for the request, or null if the request was
// changed again or the form did not load in time.
function chiWaitForServiceRequestForm(formContext, requestId, run) {
    return new Promise(function (resolve) {
        var started = Date.now();
        var loadedSince = null;
        var reloadSeen = false;
        (function check() {
            if (run !== CHI_PARTICIPANT.run) {
                resolve(null);
                return;
            }
            var requestForm = chiGetServiceRequestForm(formContext, requestId);
            var now = Date.now();
            if (!requestForm) {
                reloadSeen = true;
                loadedSince = null;
            } else {
                loadedSince = loadedSince || now;
                if (reloadSeen || now - loadedSince >= CHI_PARTICIPANT.settleTime) {
                    resolve(requestForm);
                    return;
                }
            }
            if (now - started >= CHI_PARTICIPANT.maxWait) {
                console.warn("Service request form did not load; Participant was not filled in.");
                resolve(null);
                return;
            }
            setTimeout(check, CHI_PARTICIPANT.pollDelay);
        })();
    });
}

function chiFillServiceRequestParticipant(formContext) {
    var run = ++CHI_PARTICIPANT.run;
    formContext.ui.clearFormNotification(CHI_PARTICIPANT.notificationId);

    var request = chiLookupValue(formContext, CHI_REPAIR.lookup);
    if (!request || !chiLookupValue(formContext, CHI_PARTICIPANT.source)) {
        return Promise.resolve();
    }
    var requestId = chiCleanId(request.id);
    var column = "_" + CHI_PARTICIPANT.target + "_value";

    return Promise.all([
        Xrm.WebApi.retrieveRecord("cp_communityservicerequest", requestId, "?$select=" + column),
        chiWaitForServiceRequestForm(formContext, requestId, run)
    ]).then(function (results) {
        var saved = results[0];
        var participant = chiLookupValue(formContext, CHI_PARTICIPANT.source);
        if (run !== CHI_PARTICIPANT.run || !participant) {
            return;
        }
        if (saved[column]) {
            if (chiCleanId(saved[column]) !== chiCleanId(participant.id)) {
                formContext.ui.setFormNotification(
                    "The selected service request already has a different participant (" +
                    (saved[column + "@OData.Community.Display.V1.FormattedValue"] || "another client") +
                    "). It was not changed.", "WARNING", CHI_PARTICIPANT.notificationId);
            }
            return;
        }
        // Look the form up again: it may have reloaded while the request was being read.
        var requestForm = results[1] && chiGetServiceRequestForm(formContext, requestId);
        var target = requestForm && requestForm.getAttribute(CHI_PARTICIPANT.target);
        if (!target || target.getValue()) {
            return;
        }
        target.setValue([{ id: participant.id, name: participant.name, entityType: participant.entityType }]);
        target.fireOnChange();
    }).catch(function (error) {
        console.error("Error filling in the service request's participant:", error.message);
    });
}

function enforceRepairRequestOnSave(executionContext) {
    var formContext = executionContext.getFormContext();
    if (CHI_REPAIR.bypassNextSave) {
        CHI_REPAIR.bypassNextSave = false;
        return;
    }
    var lookup = formContext.getAttribute(CHI_REPAIR.lookup);
    if (!lookup || lookup.getValue() || !formContext.data.entity.getId()) {
        // Nothing to enforce: lookup already set, or a new inspection that has no items yet.
        if (lookup) { chiApplyRepairRequestRule(formContext, false); }
        return;
    }

    // The item check needs a Web API call, so stop this save, check, then save again if allowed.
    var eventArgs = executionContext.getEventArgs();
    var saveMode = eventArgs.getSaveMode();
    eventArgs.preventDefault();

    chiHasRepairRequestItems(formContext).then(function (repairNeeded) {
        if (chiApplyRepairRequestRule(formContext, repairNeeded)) {
            if (saveMode !== 70) { // not autosave: take the user to the field
                var tab = formContext.ui.tabs.get(CHI_REPAIR.tab);
                if (tab) { tab.setFocus(); }
                lookup.controls.get(0) && lookup.controls.get(0).setFocus();
            }
            return;
        }
        CHI_REPAIR.bypassNextSave = true;
        formContext.data.save().then(function () {
            if (saveMode === 2) {        // Save & Close
                formContext.ui.close();
            } else if (saveMode === 59) { // Save & New
                Xrm.Navigation.openForm({ entityName: formContext.data.entity.getEntityName() });
            }
        }, function () {
            CHI_REPAIR.bypassNextSave = false;
        });
    }, function (error) {
        console.error("Error checking inspection items for repair requests:", error.message);
        CHI_REPAIR.bypassNextSave = true; // don't trap the user if the check itself fails
        formContext.data.save().then(null, function () { CHI_REPAIR.bypassNextSave = false; });
    });
}
