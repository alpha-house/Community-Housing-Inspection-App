# Deployment Notes — Community Housing table and client import

Solution: **Community Housing Inspection** (`CommunityHousingInspection`), unmanaged export in
[`solutions/CommunityHousingInspection/`](../solutions/CommunityHousingInspection/). Built and
tested in **Alpha House Sandbox**; target UAT, then Prod. Schema details are in
[Dataverse-Schema-Spec.md](../Dataverse-Schema-Spec.md) §8–§11.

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
6. **Service Request Approval sends to one approver** — the existing **Service Request Approval**
   flow now assigns the approval only to the **Team Lead or Manager** (`cp_teamleadormanager`)
   selected on the Community Service Request, instead of every record in Service Request Approvers.
   - If no Team Lead or Manager is selected, or that staff member has no email, no approval is
     sent: Request Approval is set back to No, the requester is emailed to pick a team lead and
     try again, and the run ends as Cancelled.
   - Needs Review / Approved / Rejected handling and **Approved By** are unchanged.
   - The Service Request Approvers table is no longer used by the flow (its data is untouched).
7. **Approved notification email** — when the Service Request Approval flow sets
   **SR Approval Status = Approved** (`cp_srapprovalstatus` 121570002), it emails
   DalalS@, Housinglocator@ and Housingliaison@alphahousecalgary.com.
   - Subject "Service Request Approved - <request name>"; body lists the request, participant,
     participant address/phone, caseworker/phone, date submitted, nature of damage, who approved
     it, approver's comments and a link to the request.
   - Sent from the flow's Office 365 connection (`ahb_sharedoffice365_75361`), in the Approved
     branch right after the status update (action `Email_housing_team_approved`).
   - Recipients are fixed in the flow. To change them, edit that action's **To** field.

## Before importing

- [ ] Confirm the target environment has the **Staff** table and the contact columns
      `cp_hmisfilenumber`, `cp_dateofbirth`, `cp_dateofbirthunknown` (they come from other solutions).
- [ ] Make sure every Staff record that can be chosen as **Team Lead or Manager** has an email
      address — that is where the approval is sent.
- [ ] Confirm the three approval-notification mailboxes (DalalS@, Housinglocator@,
      Housingliaison@alphahousecalgary.com) exist and should receive Prod notifications. Note that
      approving a request while testing in UAT also emails them.
- [ ] Make sure the account that will own the flows has access to the SharePoint site
      **AHCDocuments** → library **Community Housing Inspection** → `community_housing_clients.xlsx`.

## Import steps

1. Import the solution. When prompted for connection references:
   - **Dataverse** — `ahb_sharedcommondataserviceforapps_c4d89`
   - **Excel Online (Business) Community Housing Inspection** — `cp_sharedexcelonlinebusiness_chi01`.
     Pick a connection for an account that can open the workbook (in Sandbox this was Data@).
2. Publish all customizations.
3. Turn on **Community Housing - Set Name** and **Update Community Housing and Client Records**.
4. In the maker portal, open Community Housing → Views → **Quick Find** and add Building Address,
   Unit #, Landlord and Main Contact under *Find by* (the API could not set these).
5. Check the inspection form script: open a new Community Housing Inspection, pick a client who
   has a Community Housing record and confirm Street Address fills in. If it doesn't, hard-refresh
   the browser (Ctrl+F5) to load the new web resource.
6. Check the repair request rule: open an inspection with no Community Service Request, set one
   item's **Repair Request Submitted?** to Yes, click Save and confirm it is blocked; set it back to
   No and confirm it saves. If nothing happens, the browser is still using the old script — see
   *Things to know*.
7. Check the approval flow: confirm **Service Request Approval** is on, then submit a test request
   with a Team Lead or Manager selected and Request Approval = Yes, and confirm only that person
   receives the approval. Approving it also sends the approved notification to the three
   housing mailboxes. Warn them first, or test the approval path in Prod only.

## Things to know

- **The flow edits the workbook once.** The Excel connector only reads named tables; on its
  first run the flow adds a table `CommunityHousingClients` over `A1:R1000` of the first
  worksheet. This already happened to the shared file during Sandbox testing, so UAT/Prod will
  find the table and skip this step. Keep new rows inside the table (type directly under it).
- **The file location is fixed in the flow** (site, library and file ids). If the workbook is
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

**Approved notification email (2026-12-06)**, tested in Sandbox as Data@ with the recipient
temporarily set to Data@ only (real recipients restored afterwards; test request deleted):

| Test | Result |
|---|---|
| Request approved in Power Automate approvals | Status Approved, Approved By set; "Service Request Approved" email received with request details and link |

## Rollback

To stop the address auto-fill, remove the `setStreetAddressFromCommunityHousing` OnChange handler
from Name of Participant on the inspection main form and publish. To drop the repair request rule,
remove the form OnLoad/OnSave handlers and the Community Service Request OnChange handler
(`registerRepairRequestCheck`, `enforceRepairRequestOnSave`, `onCommunityServiceRequestChange`)
and publish. Turn off both flows. Records created by the import can be removed by deleting Community Housing
records and the contacts created on the import date with an HMIS ID from the sheet. The
`CommunityHousingClients` table in the workbook can be left in place (or converted back to a
range in Excel).

To go back to sending approvals to every Service Request Approver, import the previous version of
the Service Request Approval flow (`flows/cp-service-request-approval.json` at commit `fa720c5`).
To stop only the approved notification, delete the `Email_housing_team_approved` action from the
flow's Approved branch.
