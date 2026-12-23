# Community Housing Inspection — Schema Spec (Header/Detail)

Derived from `community_housing_inspection_template.docx`. The template has two grains of
data: one **inspection visit** (header) and 47 **checklist line items** (detail — originally
41, extended with a second bedroom section, see §5). The original flat design put both
grains on `cp_communityhousinginspection`, which only has room for one line item per record.
This spec splits them.

## 1. `cp_communityhousinginspection` (existing table — header only)

Keep these columns as originally specified:

| Column | Type |
|---|---|
| `cp_nameofparticipant` | Lookup → `contact` |
| `cp_caseworker` | Lookup → `cp_staff` |
| `cp_teamlead` | Lookup → `cp_staff` |
| `cp_datecompleted` | Date and Time |
| `cp_streetaddress` | Multiple lines of text |
| `cp_unitnumber` | Single line of text |
| `cp_city` | Single line of text |
| `cp_additionalnotes` | Multiple lines of text |
| `cp_participantsignature` | Multiple lines of text (pen input) |
| `cp_caseworkersignature` | Multiple lines of text (pen input) |

**Remove** these from the parent — they move to the new child table below:
`cp_area`, `cp_item`, `cp_specificinspectionquestions`, `cp_condition`, `cp_phototaken`,
`cp_repairrequestsubmitted`, `cp_notesandexactlocation`.

## 2. New table: `cp_inspectionitem` (one row per checklist line)

| Column | Type | Notes |
|---|---|---|
| `cp_inspection` | Lookup → `cp_communityhousinginspection` | Required. Relationship type: **Parental** (child rows cascade-delete with the header). |
| `cp_linenumber` | Whole Number | 1–47 (not contiguous by section — see §5), fixed values matching the template (see `template/inspectionTemplate.ts` in the PCF project — it's the single source of truth both the seeding logic and this numbering use). |
| `cp_area` | Choice | Same 8 values as originally specified (Entry…General), plus `"Bedroom-2": 121570008` (added for the second bedroom section — see §5). |
| `cp_item` | Choice | Same value set as originally specified, plus `"Walls/Ceiling": 121570006` (added to fill the gap for Bathroom row 7 — see note below). |
| `cp_specificinspectionquestions` | Choice | Same 41 values as originally specified. |
| `cp_condition` | Choice | Same value set (Good/Fair/Poor/Pass/Fail/Yes/No), plus `"N/A": 121570007`. Only the subset relevant to each row's condition type is shown in the PCF (e.g. smoke detectors only offer Pass/Fail), but N/A is appended to every row regardless of type — it's the only way to clear a Condition back to a blank-equivalent state, since the Dropdown control has no "clear selection" gesture of its own. |
| `cp_phototaken` | Yes/No | **Leave unrequired.** The 5 "Additional Common Areas" rows (Laundry, Balcony/Patio ×2, General ×2) have no Photo Taken column in the template — the PCF hides the control for those rows and leaves the value null. |
| `cp_repairrequestsubmitted` | Yes/No | Radio button interface, as originally specified. |
| `cp_notesandexactlocation` | Multiple lines of text | |

### `cp_inspection` lookup — navigation property casing

When creating checklist rows, the PCF sets the parent lookup via `@odata.bind`, which requires
the **navigation property name**, not the lowercase logical name — and Dataverse does not
guarantee they match for custom lookups. In this environment the lookup's logical name is
`cp_inspection` but its actual navigation property (confirmed via
`EntityDefinitions(LogicalName='cp_inspectionitem')/ManyToOneRelationships`) is `cp_Inspection`
(capital I). The PCF's `Parent_Lookup_Navigation_Property` control setting carries this value
separately from the logical name — defaults to `cp_Inspection`, matching this environment. If
the lookup is ever recreated, re-check the actual navigation property name via that same
metadata query rather than assuming it matches the logical name's casing.

### `cp_item` choice set — resolved gap

The original value list had 32 entries but skipped `121570006`, `121570011`, and
`121570021`. Row 7 of the Bathroom section ("Walls/Ceiling") had no matching item value.
`"Walls/Ceiling": 121570006` has since been added to the choice set, and the PCF's
template config (`template/inspectionTemplate.ts` → `ITEM_VALUE.WallsCeiling`, used by the
Bathroom section's row 30) now points at it. The remaining gap at `121570011` and
`121570021` is unused and not load-bearing for this control.

## 3. Relationship

- `cp_inspectionitem.cp_inspection` (N:1) → `cp_communityhousinginspection`
- Cascade: **Parental** (Assign/Share/Reparent/Delete cascade to children) so deleting an
  inspection cleans up its 41 line items.
- Add a subgrid of `cp_inspectionitem` (view: all 47 rows, sorted by `cp_linenumber`) to the
  `cp_communityhousinginspection` main form. The PCF control described below replaces that
  subgrid's default rendering — the PCF's own section order (from `SECTIONS` in
  `inspectionTemplate.ts`) is authoritative for on-screen ordering; the raw subgrid/list view
  sorted by `cp_linenumber` alone will show Bedroom #2 (42–47) after Additional Common Areas
  (37–41) since those numbers were assigned later without renumbering existing rows (see §5).

## 4. Row → template mapping (for reference/QA)

41 original rows plus 6 Bedroom #2 rows (47 total), grouped into 7 color-coded sections.
Full row-by-row Area/Item/Question/Condition-type mapping lives in code at
`pcf/InspectionChecklist/InspectionChecklist/template/inspectionTemplate.ts` — treat that
file as authoritative over this table if they ever diverge.

| Section | Area value(s) | Rows | Line numbers | Theme color |
|---|---|---|---|---|
| Entry / Hallway | Entry | 6 | 1–6 | `#4472C4` |
| Living Room | Living Room | 8 | 7–14 | `#ED7D31` |
| Kitchen / Dining | Kitchen | 9 | 15–23 | `#FFC000` |
| Bathroom | Bathroom | 7 | 24–30 | `#70AD47` |
| Bedroom #1 | Bedroom | 6 | 31–36 | `#5B9BD5` |
| Additional Common Areas | Laundry, Balcony/Patio, General | 5 | 37–41 | `#A5A5A5` (no Photo Taken column) |
| Bedroom #2 | Bedroom-2 | 6 | 42–47 | `#5B9BD5` (same as Bedroom #1) |

## 5. Bedroom #2 section (added after initial build)

Added a second bedroom section identical in structure to Bedroom #1 (Flooring, Walls,
Windows, Closet, Light Fixture, Smoke Detector), styled with the same blue (`#5B9BD5`) since
it's the same room type. Required only one schema change — a new `cp_area` choice option,
`"Bedroom-2": 121570008` — because the item and question choice values are **reused** from
Bedroom #1's rows (e.g. both bedrooms' "Flooring" rows point at the same
`cp_specificinspectionquestions` value, `121570030`, "Carpet stains, burns, odours,
scratches?"). This mirrors how `Flooring`/`Walls`/`Windows`/etc. item values already get
reused across multiple sections elsewhere in the template — the row's `cp_linenumber` is
what actually identifies it, not the item/question value, so sharing those values across
bedrooms is safe and avoids growing the choice sets unnecessarily.

New rows got line numbers 42–47 (continuing after the existing max of 41) rather than
renumbering Additional Common Areas out of the way, specifically to avoid breaking the
`cp_linenumber` matching for line items that already existed in production records before
this change.

## 6. Service request approval (`Service Request Approval` flow)

Approval workflow for `cp_communityservicerequest`. The flow definition is exported to
[`flows/cp-service-request-approval.json`](flows/cp-service-request-approval.json); it lives in
the `CommunityHousingInspection` solution.

### Schema

| Component | Name | Notes |
|---|---|---|
| Choice column on `cp_communityservicerequest` | `cp_srapprovalstatus` (SR Approval Status) | Uses the global `cp_irapprovalstatus` choice: `121570000` Pending Approval, `121570001` Needs Review, `121570002` Approved, `121570003` Rejected. No default value; the flow sets Pending Approval. Secured column (§13) |
| Lookup on `cp_communityservicerequest` | `cp_teamleadormanager` → `cp_staff` | The approver. On the main form it offers only the **Service Request Approvers** view of Staff (active staff on an active `cp_servicerequestapprover` row) |
| Table | `cp_servicerequestapprover` | The list of allowed approvers; `cp_approver` → `cp_staff` |
| Environment variables | §14 | Record link and email redirect |

### Flow behaviour

- **Trigger:** `cp_communityservicerequest` added or modified on `cp_requestapproval`, only when
  `cp_requestapproval = true`.
- **Requester:** the user who last modified the record (`modifiedby`).
- **Approver:** only the selected `cp_teamleadormanager`. All of these must hold:
  - the staff record has an email address (`cp_staff.cp_email`);
  - the staff member is on an active `cp_servicerequestapprover` row;
  - the email is not the requester's own.
- **No valid approver:** `cp_requestapproval` is reset to No, the requester is emailed the
  reason, and the run ends as Cancelled.
- **Approval:** status is set to Pending Approval, then one approval is sent with the responses
  Needs Review / Approved / Rejected. Reassignment is off. It times out after 14 days.
- **Outcome (any response):** writes `cp_approverscomments` and `cp_srapprovalstatus`, and resets
  `cp_requestapproval` to No.
- **Approved By:** `cp_approvedby` is set to the selected team lead for any outcome. While the
  email redirect is on, it is instead the staff record matching the responder's email, or left
  unchanged if there is no match.
- **Outcome email:** sent to the requester and the caseworker for every outcome, with the
  approver's comments and a link.
- **Approved email:** also sent to `housingservicerequests@alphahousecalgary.com` (fixed in the
  flow) plus everyone subscribed in Housing Notification Settings (§12). **Participant address** is
  read from the client record when the request is approved, using the same fields as §7; it is
  blank if the client has no address.
- **Failure or timeout:** `cp_requestapproval` is reset to No, the requester is emailed, and the
  run ends as Failed (`ApprovalDidNotComplete`).
- **Email redirect:** when `cp_CHIEmailRedirect` is not `none`, the approval and every email go
  only to that address, marked TEST, naming the intended recipients.

## 7. Primary name (`Community Service Request - Set Name` flow)

Sets `cp_communityservicerequestname` to
`<cp_participant.fullname> - <client address> - <createdon>`. Definition exported to
[`flows/community-service-request-set-name.json`](flows/community-service-request-set-name.json).

- **Trigger:** `cp_communityservicerequest` added, or modified on `cp_participant` /
  `cp_participantaddress`. Writing the name doesn't touch either column, so there is no loop.
- **Participant:** contact `fullname`; left blank if no participant is set.
- **Address:** read from the participant's client (`contact`) record, using the fields on the
  *Community Housing Client Address* form in this order: `cp_unitnumber`, `address1_line1`,
  `address1_line2`, `address1_city`, `address1_stateorprovince`, `address1_country`,
  `address1_postalcode`. Blank fields are skipped and the rest joined with `, `. The request's own
  `cp_participantaddress` is not used. Changing a client's address later does not rename existing
  requests.
- **createdon:** converted from UTC to Mountain time, formatted `yyyy-MM-dd h:mm tt`.
- **Length:** truncated to 850 characters (column max).
- The older `Set Name - Community Service Request` flow also writes this column on modify
  (without createdon) and must stay off so the two flows don't overwrite each other. It is off in
  Sandbox as of 2026-12-23.

## 8. `cp_communityhousing` (Community Housing — one row per client tenancy)

Built from `docs/community_housing_clients.xlsx`. Columns that already exist on `contact`
(HMIS ID → `cp_hmisfilenumber`, Client First/Last Name → `firstname`/`lastname`) are not
duplicated. Building address and unit # live here, not on contact, because one client can
have several tenancies (the sheet has "Rehouse" rows). The sheet's Email Address / Phone
Number / Payment Address columns are the landlord's, so they are stored as landlord columns.

| Sheet column | Column | Type |
|---|---|---|
| — | `cp_name` (Name, primary) | Single line of text, optional |
| (client) | `cp_client` | Lookup → `contact`. Relationship `cp_contact_cp_communityhousing_Client` (1:N, delete = Remove Link) |
| Pod | `cp_pod` | Choice, global `cp_pod`: Core `121570000`, HL `121570001`, NE `121570002`, NW `121570003`, SE `121570004`, SW `121570005` |
| Team Lead | `cp_teamlead` | Lookup → `cp_staff`. Relationship `cp_cp_staff_cp_communityhousing_TeamLead` |
| Client Unit # | `cp_unitnumber` | Single line of text (50) |
| Client Building Address | `cp_buildingaddress` | Single line of text (250) |
| Move-in Date | `cp_moveindate` | Date only |
| Move-in Date (non-date values) | `cp_moveindateother` | Single line of text (100) — e.g. "Rehouse", "TBD" |
| Lease Expiry | `cp_leaseexpiry` | Date only |
| Program Exit Date | `cp_programexitdate` | Date only — written by a flow, see §15 |
| Lease Expiry (non-date values) | `cp_leaseexpiryother` | Single line of text (100) — e.g. "Month to Month" |
| Rent Amount | `cp_rentamount` | Currency |
| Client Amount | `cp_clientamount` | Currency |
| Alpha Subsidy | `cp_alphasubsidy` | Currency |
| Landlord | `cp_landlord` | Single line of text (200) |
| Main Contact | `cp_maincontact` | Single line of text (100) |
| Email Address | `cp_landlordemail` | Single line of text, Email format |
| Phone Number | `cp_landlordphone` | Single line of text, Phone format |
| Payment Address | `cp_paymentaddress` | Single line of text (250) |
| EFT/Cheque | `cp_paymentmethod` | Choice, global `cp_paymentmethod`: EFT `121570000`, Cheque `121570001` |

**Forms:** main form "Community Housing" (sections Client, Unit, Rent, Landlord) and
"Community Housing Quick Create" (quick create is enabled on the table, so the contact's
related Community Housing grid can add rows inline).

**Views:** Active, Inactive, My, Advanced Find, Associated (shown on the contact's related
tab), Lookup, and Quick Find. The table, both forms and all views are in the Community
Housing Inspection app, with a sitemap entry after Contacts.

**Quick Find search columns:** this org rejects `fetchxml` updates to the Quick Find view via
the Web API (`0x80040216`), so only its grid columns were set programmatically. Its find
columns are still just `cp_name` — add Building Address, Unit #, Landlord and Main Contact in
the maker portal (table → Views → Quick Find → Find by).

## 9. Primary name (`Community Housing - Set Name` flow)

Sets `cp_communityhousing.cp_name` to `<cp_client.fullname> <cp_buildingaddress>`.
Unique name `cp_CommunityHousingSetName`; definition exported to
[`flows/community-housing-set-name.json`](flows/community-housing-set-name.json).

- **Trigger:** `cp_communityhousing` added, or modified on `cp_client` / `cp_buildingaddress`.
  Writing the name doesn't touch either column, so there is no loop.
- **Client:** contact `fullname`; left blank if no client is set.
- **Format:** the two parts joined with a single space and trimmed, so a missing client or
  address leaves no stray space.
- **Length:** truncated to 200 characters (column max).

## 10. Spreadsheet import (`Update Community Housing and Client Records` flow)

Instant (manual) flow that loads `community_housing_clients.xlsx` into Dataverse. Unique name
`cp_UpdateCommunityHousingandClientRecords`; definition exported to
[`flows/update-community-housing-and-client-records.json`](flows/update-community-housing-and-client-records.json).

- **Source:** SharePoint site `AHCDocuments`, library *Community Housing Inspection*, file
  `community_housing_clients.xlsx` (drive/file ids are fixed in the flow). Uses the Excel
  connection reference `cp_sharedexcelonlinebusiness_chi01` and Dataverse reference
  `ahb_sharedcommondataserviceforapps_c4d89`.
- **Excel table:** the connector only reads named tables. If `CommunityHousingClients` is
  missing, the flow creates it over `A1:R1000` of the first worksheet. Blank rows are filtered
  out. The table name is passed through a variable so the flow can be saved before the table exists.
- **Row limit input:** processes only the first N rows (0/blank = all) — for testing.
- **Client:** matched on `contact.cp_hmisfilenumber` = HMIS ID (non-breaking spaces stripped). If
  none, a contact is created with first/last name, HMIS ID and `cp_dateofbirthunknown = true`
  (the sheet has no DOB; `cp_dateofbirth` is business-required, so the flow passes it as null).
  Rows without an HMIS ID ("Alpha House" placeholder units) get a housing record with no client.
- **Housing record:** updated if one exists for the same client + building address (placeholder
  rows: no client + same address + unit), otherwise created. Re-running does not duplicate.
- **Dates:** ISO dates, Excel serial numbers, and text like "July 1st 2025" / "Dec 1st 2024" /
  "05/31/2025" (ordinal suffixes stripped, common month typos fixed) go to the date column;
  anything unparseable or with a year outside 2000–2040 goes to the "Other" text column.
- **Amounts:** the leading number of the cell (`$`, `,` and trailing notes dropped).
- **Pod / EFT-Cheque:** mapped to `cp_pod` / `cp_paymentmethod` option values (case-insensitive).
- **Team Lead:** set only when exactly one active `cp_staff` name starts with the sheet value.
- **Landlord email:** only stored if it contains `@`.
- **Run time:** ~5 minutes for the full sheet (rows processed sequentially).
- **Summary:** the `Compose_summary` action reports rows processed, clients created and housing
  records created/updated.

## 11. Street Address from Community Housing (inspection form script)

Web resource `cp_community_housing_inspection_javascript_code` (source:
[`webresources/cp_community_housing_inspection_javascript_code.js`](webresources/cp_community_housing_inspection_javascript_code.js)),
registered on the `cp_communityhousinginspection` main form as the OnChange handler
`setStreetAddressFromCommunityHousing` of **Name of Participant** (`cp_nameofparticipant`).

- Looks up the participant's active `cp_communityhousing` records that have a building address,
  newest `cp_moveindate` first (then newest `createdon`), and copies `cp_buildingaddress` into
  **Street Address** (`cp_streetaddress`).
- If the client has no such record, Street Address is left as it is and the form shows an
  information notification.
- Runs only when the participant changes, not on load, so saved inspections keep their address.

### Service request participant (same web resource)

`onCommunityServiceRequestChange` (OnChange of `cp_communityservicerequest`) also calls
`chiFillServiceRequestParticipant`: if the selected request has no `cp_participant` in Dataverse, it
is set to the inspection's `cp_nameofparticipant` on the embedded service request form (form
component control on the Repair Request tab) once that form has reloaded. An existing participant is
never replaced; a different one gives a form warning.

## 12. `cp_housingnotificationsetting` (Housing Notification Settings)

One row per person who should receive housing notifications. User-owned table, managed from the
Community Housing Inspection app.

| Column | Type | Notes |
|---|---|---|
| `cp_name` | Single line of text (primary) | Optional |
| `cp_user` | Lookup → `systemuser` | Required. The person to notify |
| `cp_notifications` | Choices (multi-select) | `121570000` Service request approved |

The approval flow emails active rows that include the notification, skipping users who are
disabled or have no email address.

## 13. Column security

These columns are secured. Access comes from two column security profiles in the solution:

| Column | Housing - Locked Fields (Read) | Housing - Updates and Review (Edit) |
|---|---|---|
| `cp_communityservicerequest.cp_srapprovalstatus` | Read | Read |
| `cp_communityservicerequest.cp_approvedby` | Read | Read |
| `cp_communityservicerequest.cp_approverscomments` | Read | Read, create, update |
| `cp_communityservicerequest.cp_serviceupdatestatus` | Read | Read, create, update |
| `cp_communityservicerequest.cp_updatenotes` | Read | Read, create, update |
| `cp_communityhousinginspection.cp_reviewstatus` | Read | Read, create, update |

- Profile **members are set in each environment**. A user in neither profile sees no values in
  these columns, unless they are a System Administrator.
- Neither profile can update SR Approval Status or Approved By; the approval flow writes them. Its
  Dataverse connection must therefore use an account that can update secured columns, such as a
  System Administrator.
- Service Update Status and Update Notes are on the service request form's **Updates** tab; Review
  Status is on the inspection form's **Review** tab.

## 14. Environment variables

| Schema name | Purpose | Default |
|---|---|---|
| `cp_CSREnvironmentUrlandAppID` | Record-link prefix for approvals and emails (environment URL + app id) | Sandbox app link; override in every other environment |
| `cp_CHIEmailRedirect` | Sends the approval flow's approvals and emails to one test address | `none` (off); must be `none` in Prod |
| `cp_CHISharePointSiteUrl` | SharePoint site for the Document Upload flow | None; must be set |
| `cp_CHIInspectionLibraryId` | Id (GUID) of the inspection document library on that site | None; must be set |

`Community Housing Inspection - Document Upload` reads the two SharePoint variables, so the site
and library are no longer fixed in the flow. The spreadsheet import flow (§10) still has a fixed
file location.

## 15. Exit assessment (`ahb_exitassessment`, `cp_housingclientsatisfaction`)

### New columns on `ahb_exitassessment`

| Column | Type | Notes |
|---|---|---|
| `cp_programname` | Choice → `ahb_applist` | Locked on the form; set to Community Housing on new records |
| `cp_caseworkername` | Lookup → `cp_staff` | |
| `cp_caseworkerphonenumber` | Phone | Typed in; Staff has no phone column |
| `cp_jobtrainingcompleted` | Choice → `cp_jobtrainingcompletion` (new) | Boreal's column has no full-time/part-time answers |
| `cp_citizenshipstatusother` | Text (100) | The client table has no column for this |
| `cp_notes` | Multiline text | |
| `cp_communityhousing` | Lookup → `cp_communityhousing` | In the form header; used by the exit date flow |

The other questions use existing `ahb_` columns. Ongoing supports is multi-select.

### `cp_housingclientsatisfaction` (new, user-owned)

| Column | Type | Notes |
|---|---|---|
| `cp_name` | Autonumber `HCS-{SEQNUM:5}` | Primary column |
| `cp_client` | Lookup → `contact` | Required; filled from the assessment |
| `cp_exitassessment` | Lookup → `ahb_exitassessment` | Required |
| `cp_overallsatisfaction` | Choice → `ahb_satisfactionrating` | |
| `cp_housingmetmyneeds` | Choice → `ahb_agreementrating` | |
| `cp_supportservicesmetmyneeds` | Choice → `ahb_agreementrating` | |
| `cp_connectedwithgovernmentservices` | Choice → `ahb_agreementrating` | |

### Program exit date (`Community Housing - Set Program Exit Date` flow)

- **Trigger:** exit assessment added or modified, when `ahb_programexitdate` or `cp_communityhousing`
  changes and `cp_communityhousing` is not blank.
- **Action:** gets the related Community Housing record and writes the date to `cp_programexitdate`.
  `ahb_programexitdate` includes a time, so it is converted to Calgary time first. A blank date is copied
  as blank.
- The default **Community Housing** view shows active records where `cp_programexitdate` is blank.

### Embedded client forms

- **Community Housing Exit Client Details**: `lastname`, `firstname`, `middlename`, `salutation` (Prefix),
  `suffix`, `ahb_preferredname` (A.K.A.), `cp_dateofbirth`, `cp_dateofbirthunknown`, `cp_age`, `cp_gender`,
  `ahb_primarylanguage`, `ahb_otherlanguage`, `ahb_immigrationstatus`, `ahb_migrationstatus`, `cp_ethnicity`,
  `cp_ethnicityother`, `cp_indigenousidentity`, `ahc_fasd`.
- **Community Housing Exit Client Income**: the client's `ahb_incomesource` grid.

### `Community Housing Income Source` view (`ahb_incomesource`)

Income sources whose client has at least one active `cp_communityhousing` record with a blank
`cp_programexitdate`. Each income record is listed once (`distinct`). Ended income is included.

### Form script

In the shared web resource `cp_community_housing_inspection_javascript_code` (last section):

- `chiExitAssessmentOnLoad` (exit form): sets Program Name on new records, shows the "Other" boxes, and
  fills in `ahb_client` from the client on the selected `cp_communityhousing` record.
- `chiExitClientDetailsOnLoad` (embedded client form): shows the other-language box.

### Shared choice lists compared with the PDF

Only **Don't Know** (`121570014`) was added, to `cp_detoxgenderchoice`. Closest matches kept: Transgender →
Transgender Male / Transgender Female; African/Caribbean → African, Caribbean; Aboriginal → Indigenous;
ethnicity "Declined to answer" → Prefer not to Answer. The lists also contain options that are not on the PDF.
