# Deployment Notes — Community Housing table and client import

Solution: **Community Housing Inspection** (`CommunityHousingInspection`), unmanaged export in
[`solutions/CommunityHousingInspection/`](../solutions/CommunityHousingInspection/). Built and
tested in **Alpha House Sandbox**; target UAT, then Prod. Schema details are in
[Dataverse-Schema-Spec.md](../Dataverse-Schema-Spec.md) §6 and §8–§15. Notes updated 2026-12-23
from the live Sandbox solution (version 1.0.2.0).

## What's new

1. **Community Housing table** (`cp_communityhousing`) — one record per client tenancy
   (pod, team lead, unit, building address, move-in / lease dates, rent, client amount,
   Alpha subsidy, landlord details, EFT/Cheque).
   - Client lookup to Client (contact), one client → many Community Housing records.
   - Team Lead lookup to Staff (`cp_staff`).
   - Global choices **Pod** (`cp_pod`: Core, HL, NE, NW, SE, SW) and **EFT/Cheque**
     (`cp_paymentmethod`: EFT, Cheque).
   - Main form, quick create form, and views; added to the Community Housing Inspection app
     after Contacts. Clients show their Community Housing records under **Related**.
2. **Community Housing - Set Name** flow — sets Name to `<client full name> <building address>`
   when a record is added or its Client / Building Address changes.
3. **Update Community Housing and Client Records** flow (instant) — imports
   `community_housing_clients.xlsx` from SharePoint:
   - Finds the client by **HMIS ID**; creates the client if missing (Date of Birth Unknown = Yes).
   - Creates the Community Housing record, or updates it if the client already has one at the
     same building address — safe to re-run, no duplicates.
   - Rows with no HMIS ID ("Alpha House" placeholder units) get a record with no client.
   - **Row limit** input: process only the first N rows (blank = all). Use a small number for a
     first test in each environment.
4. **Street Address from Community Housing** (inspection form script) — on the Community
   Housing Inspection main form, choosing a client in **Name of Participant** copies the
   client's **Building Address** from Community Housing into **Street Address**.
   - Uses the client's active Community Housing record with the latest move-in date (then the
     most recently created).
   - If the client has no Community Housing record with an address, Street Address is left
     unchanged and the form shows an information message.
   - Runs only when the participant is changed, never on load, so saved inspections keep their
     address.
   - Web resource `cp_community_housing_inspection_javascript_code`, handler
     `setStreetAddressFromCommunityHousing` on the `cp_nameofparticipant` OnChange event. Source:
     [`webresources/`](../webresources/cp_community_housing_inspection_javascript_code.js).
5. **Repair request compulsory** (inspection form script) — if any checklist item on the
   **Inspection Details** tab has **Repair Request Submitted? = Yes**, **Community Service Request**
   (Repair Request tab) becomes required and the inspection can't be saved until it is filled in.
   - Applies to Save, Save & Close, Save & New and autosave. A blocked save shows a red banner,
     marks the field, and (for a manual save) jumps to the Repair Request tab.
   - Setting the answers back to No removes the requirement.
   - The checklist PCF saves answers straight to `cp_inspectionitem`, so the script checks the
     saved items: on load, a moment after any checklist answer changes, on every tab switch, and
     on save.
   - Handlers in the same web resource: `registerRepairRequestCheck` (form OnLoad),
     `enforceRepairRequestOnSave` (form OnSave), `onCommunityServiceRequestChange`
     (OnChange of `cp_communityservicerequest`).
6. **Service Request Approval sends to one approver** — the **Service Request Approval** flow
   assigns the approval only to the **Team Lead or Manager** (`cp_teamleadormanager`) selected on
   the Community Service Request.
   - That person must have an email on their Staff record, be on the **Service Request Approvers**
     list, and not be the requester. The form only offers staff on the list.
   - If not, no approval is sent: Request Approval is set back to No, the requester is emailed the
     reason, and the run ends as Cancelled.
   - Status is set to Pending Approval when the approval is sent. Approvals time out after 14 days.
   - The requester and caseworker are emailed every outcome. If the flow fails or times out,
     Request Approval is reset and the requester is told.
7. **Approved notification email** — when a request is approved, the flow emails
   housingservicerequests@alphahousecalgary.com plus everyone subscribed to *Service request
   approved* in **Housing Notification Settings**.
   - The email lists the request details, who approved it, their comments and a link. The
     participant address comes from the client record, not the address typed on the request.
   - Change individual recipients in Housing Notification Settings in the app. The shared mailbox
     is fixed in the flow (action `Email_housing_team_approved`).
8. **Housing Notification Settings table** (`cp_housingnotificationsetting`) — who receives which
   housing notification.
9. **Locked fields** — approval status, approved by, approver's comments, service update status,
   update notes and review status are secured columns. Two column security profiles control access:
   - **Housing - Locked Fields (Read)** — read only.
   - **Housing - Updates and Review (Edit)** — can edit service update status, update notes, review
     status and approver's comments.
10. **Environment variables** — SharePoint site and library for the Document Upload flow, and an
    email redirect for testing. See [Dataverse-Schema-Spec.md](../Dataverse-Schema-Spec.md) §14.
11. **App changes** — new table icons and navigation; Community Housing Inspection is now labelled
    **Housing Inspection**; the app is assigned to the **Housing Inspections** and **Housing
    Inspections - Read** security roles.
12. **Removed from the solution** — Partner Organisation, Community Partner Contact, Community
    Partner Interaction, Contact Activity and Incident Report Approver tables, and most Staff forms
    and views. Importing an unmanaged solution does not delete them from the target.

13. **Service request name uses the client's address** — **Community Service Request - Set Name** now
    builds the address from the client record (unit number, street, street 2, city, province,
    country, postal code; blanks skipped) instead of the address typed on the request.
14. **Service request participant filled in from the inspection** (inspection form script) — on the
    **Repair Request** tab, choosing a **Community Service Request** copies the inspection's **Name of
    Participant** into the request's **Participant** when that is empty.
    - A participant already on the request is never replaced. If it is someone else, the form shows a
      warning with that person's name.
    - Runs only when the Community Service Request is changed, not when the inspection opens.
    - The value is saved with the inspection. The request's other required fields (Team Lead or
      Manager) must be filled in before the inspection can be saved.
    - Handler `onCommunityServiceRequestChange`, already registered on the form; no form change.

15. **Community Housing exit assessment** — recreates pages 1–2 of `docs/CH_EXIT_Assessment.pdf`, plus the
    last satisfaction question's answers and Notes from page 3. See
    [Dataverse-Schema-Spec.md](../Dataverse-Schema-Spec.md) §15.
    - New main form **Community Housing Exit Assessment** on the existing Exit Assessment table
      (`ahb_exitassessment`). Boreal's form is unchanged.
    - Client details and income are shown in embedded client forms. Edits save to the client's record.
    - New table **Housing Client Satisfaction** (`cp_housingclientsatisfaction`), with a form and a view.
    - New columns on Exit Assessment, new global choice **Job Training Completion**, and a **Don't
      Know** option on the shared **Detox Gender Choice** list.
    - Exit Assessments and Housing Client Satisfaction added to the app menu.
    - **Housing Inspections** role: create, read and write on Exit Assessment, Income Source and Housing
      Client Satisfaction; read and write on Client. No delete.
    - Boreal's **Intake - Set Program Exit Date** flow now runs only when the assessment has an intake.

16. **Program Exit Date on Community Housing** — new date column `cp_programexitdate`.
    - New flow **Community Housing - Set Program Exit Date** copies the date from an exit assessment to the
      record in the assessment's **Community Housing** lookup.
    - The default **Community Housing** view now hides records that have a Program Exit Date.

17. **Exit assessment client filled in from Community Housing, and one script file**
    - When an exit assessment opens with a **Community Housing** record already selected, the script uses
      that record's client. On a new assessment it sets **Client**, replacing a different one.
    - On a saved assessment it fills in **Client** only if blank. If the client is different, it is kept and
      the form shows a warning.
    - All form scripts are now in `cp_community_housing_inspection_javascript_code`. The separate
      `cp_community_housing_exit_assessment_javascript_code` was removed.

18. **Community Housing Income Source view** on Income Source — lists all income, current and ended, for
    clients shown in the default **Community Housing** view.

## Before importing

- [ ] Confirm the target environment has the **Staff** table and the contact columns
      `cp_hmisfilenumber`, `cp_dateofbirth`, `cp_dateofbirthunknown` (they come from other solutions).
- [ ] Make sure the **Housing Inspections** and **Housing Inspections - Read** security roles exist in
      the target. The app uses them but they are **not in the solution**, so add them to it or move
      them separately.
- [ ] Exit assessment: confirm the target has the Intake, Referral and Quarterly Report tables, and the
      client columns used on the form. They come from the Boreal and other solutions.
- [ ] Exit assessment: these are **not in this solution**, so repeat them in the target: the
      **Housing Inspections** role access listed in item 15, and the row filter
      `_ahb_movein_value ne null` on the trigger of Boreal's **Intake - Set Program Exit Date** flow.
- [ ] Have the values ready for the environment variables:
      - `cp_CSREnvironmentUrlandAppID` — the target environment's URL and app id (the default points
        at Sandbox)
      - `cp_CHISharePointSiteUrl` and `cp_CHIInspectionLibraryId` — no default, must be set
      - `cp_CHIEmailRedirect` — a test address for UAT, **`none` for Prod**
- [ ] Make sure every approver has an email address on their Staff record.
- [ ] Confirm housingservicerequests@alphahousecalgary.com exists and should receive Prod
      notifications.
- [ ] Decide who belongs in each column security profile.
- [ ] Make sure the approval flow's Dataverse connection uses an account that can update secured
      columns, such as a System Administrator. Otherwise it can't record the outcome.
- [ ] Make sure the account that will own the flows has access to the SharePoint site
      **AHCDocuments** → library **Community Housing Inspection** → `community_housing_clients.xlsx`.

## Import steps

1. Import the solution. When prompted for connection references:
   - **Dataverse** — `ahb_sharedcommondataserviceforapps_c4d89`
   - **Excel Online (Business) Community Housing Inspection** — `cp_sharedexcelonlinebusiness_chi01`.
     Pick a connection for an account that can open the workbook (in Sandbox this was Data@).
   - **Office 365 Outlook** — `ahb_sharedoffice365_75361` (sends the approval flow's emails)
   - **Approvals** — `cp_sharedapprovals_32ba0`
   - **SharePoint** — `cp_sharedsharepointonline_93f19`

   Set the environment variables listed above at the same time.
2. Publish all customizations.
3. Turn on **Community Housing - Set Name**, **Community Housing - Set Program Exit Date** and
   **Update Community Housing and Client Records**.
4. In the maker portal, open Community Housing → Views → **Quick Find** and add Building Address,
   Unit #, Landlord and Main Contact under *Find by* (the API could not set these).
5. Check the inspection form script: open a new Community Housing Inspection, pick a client who
   has a Community Housing record and confirm Street Address fills in. If it doesn't, hard-refresh
   the browser (Ctrl+F5) to load the new web resource.
6. Check the repair request rule: open an inspection with no Community Service Request, set one
   item's **Repair Request Submitted?** to Yes, click Save and confirm it is blocked; set it back to
   No and confirm it saves. If nothing happens, the browser is still using the old script — see
   *Things to know*.
7. Add members to the two column security profiles, and give users the Housing Inspections roles.
   Someone in neither profile sees no values in the locked fields.
8. Add approvers to **Service Request Approvers** and notification recipients to **Housing
   Notification Settings**. Don't bring over the two Sandbox rows named "TEST".
9. Check `cp_CHIEmailRedirect` before testing. In UAT, set it to a test address so approvals and
   emails reach only that person. In Prod, confirm it is `none`.
10. Check the approval flow: confirm **Service Request Approval** is on, then submit a test request
    with a Team Lead or Manager from the list and Request Approval = Yes. Confirm the approval, the
    outcome email and the approved email arrive, marked TEST if the redirect is on.
11. Check the locked fields as a member of each profile: the read profile can't edit the Updates and
    Review tabs, and the edit profile can.
12. Check **Community Housing Inspection - Document Upload** creates the folder in the target
    environment's SharePoint library.

## Things to know

- **Email redirect is on in Sandbox** (as of 2026-12-23): the approval flow's approvals and emails
  all go to one test address. It covers only the approval flow. The exported flow file also shows
  that address as the variable's default, so check the value after importing.
- **Two flows can name service requests.** Keep **Community Service Request - Set Name** on and the
  older **Set Name - Community Service Request** off (it is off in Sandbox). Check this after
  importing; if both are on they overwrite each other.
- **Service request names use the client's address.** If the client record has no address, that part
  of the name is blank ("Jane Doe -  - 2026-12-23 4:23 AM").
- **The flow edits the workbook once.** The Excel connector only reads named tables; on its
  first run the flow adds a table `CommunityHousingClients` over `A1:R1000` of the first
  worksheet. This already happened to the shared file during Sandbox testing, so UAT/Prod will
  find the table and skip this step. Keep new rows inside the table (type directly under it).
- **The import file location is fixed in the import flow** (site, library and file ids). If the workbook is
  moved, renamed or replaced, the flow must be updated.
- **Team Lead** is only set when exactly one active Staff name starts with the sheet value
  ("Roda", "James", "Dalal"). Sandbox staff names are anonymised, so it was blank in testing —
  check the result in UAT; names that match several staff (e.g. two "James") stay blank.
- **Dates:** text like "July 1st 2025", "Dec 1st 2024", "05/31/2025" is converted. Values that
  aren't dates or have impossible years go to **Move-in Date Other** / **Lease Expiry Other**
  (e.g. "Rehouse", "Month to Month", "Feb 1st 2205", "February 29th 2025").
- **Amounts** keep only the leading number ("1424 \*\* GIVE TO PAUL T\*\*" → 1424).
- **Landlord email** is skipped when it has no "@" (e.g. Andrew Mills' row has "3").
- A full run of 178 rows takes about 5 minutes.
- **Cached form scripts.** The app caches web resources in the browser (service worker
  "WebResources" cache). In Sandbox the old script kept running after publishing until that cache
  was cleared. If users don't see the new behaviour, have them hard-refresh (Ctrl+F5), or clear site
  data for the environment URL.
- **Repair request check timing.** The checklist doesn't raise form events, so the script listens
  for answer changes on the page (an unsupported but read-only DOM listener) and re-checks after
  ~1.5 s and ~4 s. If a future platform change breaks that, the rule is still applied on load, tab
  switch and save.
- **Participant fill timing.** Just after a request is chosen, the embedded service request form
  already reports the new record's id while its fields are still blank, and a value set then is
  saved at once. The script therefore reads the saved participant from Dataverse and waits for the
  embedded form to reload. Don't replace this with a check of the embedded field.
- **Switching requests saves the first one.** If a request was filled in and another is then chosen,
  Dynamics saves the first request, including its new Participant. It asks first only when it can't
  save (for example, no Team Lead or Manager).
- **Script changes reach browsers late.** The browser can run a cached copy of the script; reload the
  inspection form twice after publishing.

- **Who sees the new exit form.** It is limited to System Administrator, System Customizer and the two
  Housing Inspections roles, so other Boreal staff don't see it. Check the form's security roles
  after importing.
- **Intake and "How did the stay end?" are still required on the table.** The Community Housing form
  leaves them out, so they don't block saving there. Adding either field to that form makes it required.
- **Case Worker Name needs read access to Staff**, which the Housing Inspections role doesn't include.
- **Income added on the exit form is linked to the client only.** *Captured on exit assessment* on the
  income record stays blank unless someone fills it in. The grid uses the **Current Income** view.
- **Client satisfaction can be added after the assessment is saved for the first time.** Nothing stops a
  second satisfaction record on the same assessment.

- **Program Exit Date needs the Community Housing lookup.** An exit assessment with that field blank
  doesn't run the flow. Choosing the record later runs it then.
- **Clearing the exit date** on the assessment clears it on the Community Housing record, which returns
  to the view. Clearing or changing the lookup doesn't clear the date on the previous record.
- **Only the default Community Housing view hides exited records.** The other views still list them.
- **Wait a few minutes after turning the exit date flow on.** In Sandbox, a date change made seconds
  after it was first turned on was missed.

- **The client fill runs only when the form opens.** Choosing or changing Community Housing afterwards
  doesn't update Client, and Client can still be edited.

- **The income view repeats the Community Housing view's filter** (active, no Program Exit Date). If that
  view's filter changes, change **Community Housing Income Source** to match.

## Sandbox test results (2026-11-23)

Runs started from Power Automate via Playwright as Data@alphahousecalgary.com; all succeeded.

| Run | Rows | Result |
|---|---|---|
| 1 | 14 | Table created; 5 clients, 14 housing records. Found and fixed: Unit # missing, Excel serial date (`45961`), invalid emails |
| 2 | 14 | Fixes confirmed |
| 3 | All 178 | 169 clients, 178 housing records; every field matched the sheet |
| 4 | All 178 | 0 created, 178 updated (no duplicates) |
| 5 | 14 | Re-test after fixing designer "invalid parameters" error; Flow checker 0 errors / 0 warnings |

All test clients and housing records were deleted afterwards.

**Inspection form script (2026-12-05)**, tested in the app via Playwright with temporary clients
(deleted afterwards; the test inspection was not saved):

| Test | Result |
|---|---|
| Client with two housing records (moved in 2023 and 2025) | Street Address filled with the 2025 address |
| Client with no housing record | Information message shown; Street Address unchanged |

**Repair request rule (2026-12-05)**, tested in the app via Playwright on a temporary inspection
and service request (deleted afterwards):

| Test | Result |
|---|---|
| Item set to Yes, Community Service Request empty, Save | Blocked; banner + field message |
| Item set to Yes after the form loaded (no reload), Save | Blocked; moved to Repair Request tab, focus on the lookup |
| Community Service Request selected, Save | Saved |
| Item set back to No, Save & Close | Saved and closed |

**Service Request Approval – one approver (2026-12-06)**, tested in Sandbox as Data@ with staff
D.Se (Data@'s email) as team lead; test requests deleted afterwards:

| Test | Result |
|---|---|
| Request with Team Lead or Manager | One approval, assigned only to the team lead; approved → status Approved, Approved By = D.Se, Request Approval reset |
| Request with no Team Lead or Manager | No approval; Request Approval reset to No, requester emailed, run Cancelled |

The two 2026-12-06 tests above and below cover the earlier version of the flow. See the 2026-12-23
results below for the current version.

**Approved notification email (2026-12-06)**, tested in Sandbox as Data@ with the recipient
temporarily set to Data@ only (real recipients restored afterwards; test request deleted):

| Test | Result |
|---|---|
| Request approved in Power Automate approvals | Status Approved, Approved By set; "Service Request Approved" email received with request details and link |

**Service request name from client address (2026-12-23)**, tested in Sandbox with a temporary client
and service request (deleted afterwards); all three runs succeeded:

| Test | Result |
|---|---|
| Client with an address, Street 2 blank, different address typed on the request | "ZZTest SetNameFlow - 204, 123 Test St SW, Calgary, AB, Canada, T2P 1A1 - 2026-12-23 4:23 AM" |
| Client with no address | Address part blank |
| No client on the request | Name and address parts blank |

**Service Request Approval, current version (2026-12-23)**, tested in Sandbox with the email redirect
on and temporary records (deleted afterwards). Emails were received:

| Test | Result |
|---|---|
| Client with an address, different address typed on the request; approved | Status Approved, Approved By and comments set, Request Approval reset; outcome and approved emails sent; approved email shows the client's address |
| Needs Review, then client address added, requested again and approved | Needs Review email with comments; second approval sent; approved email shows the newly added address |
| No client on the request; rejected | Status Rejected; outcome email sent; no approved email |
| No Team Lead or Manager | No approval; Request Approval reset, requester emailed, run Cancelled |

Not tested: the approved email when the client has no address or no client is selected.

**Service request participant (2026-12-23)**, tested on the inspection form in Sandbox with temporary
records (deleted afterwards):

| Test | Result |
|---|---|
| Request with no participant, picked from the lookup, then Save | Participant and client address shown; saved; request renamed with the client's address |
| Request that has a different participant | Not changed; warning shown |
| Two requests chosen quickly, one after the other | Only the last one handled; nothing written to the first |
| Inspection with no participant | Nothing filled in |
| Request with no Team Lead or Manager | Participant filled in; save blocked until the field is filled in |
| Different request chosen while that one is unsaved, Discard changes | First request unchanged |
| Repair request rule with no request selected | Save still blocked |

Not tested: tablet and phone layouts, users with read-only access, a new unsaved inspection.

**Community Housing exit assessment (2026-12-23)**, tested in Sandbox as an administrator with temporary
records (deleted afterwards):

| Test | Result |
|---|---|
| New assessment with no intake | Saved; Program Name set to Community Housing |
| Client fields edited on the assessment | All saved to the client's record |
| "Other" boxes for reason, destination, supports, language and ethnicity | Hidden until Other is chosen |
| Existing income shown, new income added from the grid | Client filled in; both rows linked to the client |
| Satisfaction added from the grid | Client and assessment filled in; saved; listed in the grid |
| Boreal exit form | Unchanged; Intake and How did the stay end? still required |
| Boreal flow, assessment with and without an intake | Ran and copied the exit date; did not run |

Not tested: a user who has only the Housing Inspections role, tablet and phone layouts.

**Program Exit Date (2026-12-23)**, tested in Sandbox with temporary records (deleted afterwards):

| Test | Result |
|---|---|
| New assessment linked to a Community Housing record | Date copied; 10:30 PM Calgary time kept the same day |
| Date changed | First change, seconds after the flow was turned on, was missed; the next 9 changes copied, including one that cleared the date |
| Client's second Community Housing record | Not changed |
| Assessment with no Community Housing | Flow did not run; date copied once the record was chosen |
| Default view | Hid records with a date; kept those without |

**Single script file and client fill (2026-12-23)**, tested in Sandbox with temporary records (deleted
afterwards):

| Test | Result |
|---|---|
| New exit assessment from a Community Housing record | Client and embedded client details filled in |
| New assessment opened with the wrong client | Replaced with the housing record's client; saved correctly |
| Community Housing record with no client; no Community Housing | Client left blank |
| Saved assessment: same, blank and different client | No change; filled in; kept with a warning |
| Inactive assessment | Not changed |
| Program Name and all "Other" boxes, including language | Work as before |
| Inspection: Street Address, repair request rule on load, checklist answer and save, service request participant | Work as before |
| Both forms after the old script was deleted | Open with no script errors |

The first openings after publishing used the browser's cached copy of the form; later ones were correct.

**Community Housing Income Source view (2026-12-23)**, tested in Sandbox: matched the income of the clients
in the Community Housing view. A client with two housing records was listed once per income record, stayed
while one record was open, and left when both had an exit date.

## Rollback

To hide the exit assessment, remove Exit Assessments and Housing Client Satisfaction from the app menu and
deactivate the **Community Housing Exit Assessment** form. Boreal's form is not affected.

To stop only the participant fill, remove the `chiFillServiceRequestParticipant(formContext);` line
from `onCommunityServiceRequestChange` in the web resource and publish.

To stop the address auto-fill, remove the `setStreetAddressFromCommunityHousing` OnChange handler
from Name of Participant on the inspection main form and publish. To drop the repair request rule,
remove the form OnLoad/OnSave handlers and the Community Service Request OnChange handler
(`registerRepairRequestCheck`, `enforceRepairRequestOnSave`, `onCommunityServiceRequestChange`)
and publish. Turn off both flows. Records created by the import can be removed by deleting Community Housing
records and the contacts created on the import date with an HMIS ID from the sheet. The
`CommunityHousingClients` table in the workbook can be left in place (or converted back to a
range in Excel).

To go back to the previous Service Request Approval flow, import
`flows/cp-service-request-approval.json` from commit `5825f9c` (one approver, fixed approved-email
recipients) or `fa720c5` (every Service Request Approver). To stop only the approved notification,
delete the `Email_housing_team_approved` action from the flow's `If_approved` condition.

To unlock the secured columns, turn off column security on each one and publish.
