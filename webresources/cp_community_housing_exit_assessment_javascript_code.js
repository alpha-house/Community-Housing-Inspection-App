/**
 * Community Housing exit assessment form scripts.
 * Used by:
 *   ahb_exitassessment main form "Community Housing Exit Assessment"  -> chiExitAssessmentOnLoad
 *   contact main form "Community Housing Exit Client Details"         -> chiExitClientDetailsOnLoad
 * Boreal's exit assessment form does not use this file.
 */
var CHI_PROGRAM_COMMUNITY_HOUSING = 121570014; // ahb_applist
var CHI_FORM_TYPE_CREATE = 1;

/** Shows otherName only while sourceName contains otherValue. Works for single and multi-select choices. */
function chiShowWhenOther(formContext, sourceName, otherName, otherValue) {
    var source = formContext.getAttribute(sourceName);
    var control = formContext.getControl(otherName);
    if (!source || !control) { return; }
    var refresh = function () {
        // Keep text that is already saved visible, so nothing is hidden from staff.
        var other = formContext.getAttribute(otherName);
        var selected = [].concat(source.getValue()).indexOf(otherValue) !== -1;
        control.setVisible(selected || !!(other && other.getValue()));
    };
    source.addOnChange(refresh);
    refresh();
}

function chiExitAssessmentOnLoad(executionContext) {
    var formContext = executionContext.getFormContext();

    // The program is always Community Housing on this form. It is locked, so submit it explicitly.
    var program = formContext.getAttribute("cp_programname");
    if (program && formContext.ui.getFormType() === CHI_FORM_TYPE_CREATE && program.getValue() === null) {
        program.setValue(CHI_PROGRAM_COMMUNITY_HOUSING);
        program.setSubmitMode("always");
    }

    chiShowWhenOther(formContext, "ahb_reasonforexit", "ahb_reasonforexitother", 747630012);
    chiShowWhenOther(formContext, "ahb_exitdestination", "ahb_exitdestinationother", 747630015);
    chiShowWhenOther(formContext, "ahb_ongoingsupportsrequired", "ahb_ongoingsupportsrequiredother", 747630009);
}

function chiExitClientDetailsOnLoad(executionContext) {
    chiShowWhenOther(executionContext.getFormContext(), "ahb_primarylanguage", "ahb_otherlanguage", 747630002);
}
