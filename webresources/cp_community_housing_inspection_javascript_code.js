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
