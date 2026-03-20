# Vendor Bill Summary – User Event Script

**File:** `billSummary.js`  
**Script Type:** `UserEventScript`  
**API Version:** SuiteScript 2.1  
**Trigger:** `beforeLoad`

---

## Table of Contents

- [Overview](#overview)
- [Step-by-Step Implementation Guide](#step-by-step-implementation-guide)
  - [Step 1 — Create the Custom Body Field](#step-1--create-the-custom-body-field)
  - [Step 2 — Add the Field to Your Custom Form](#step-2--add-the-field-to-your-custom-form)
  - [Step 3 — Verify Your Tax Types Are Configured Correctly](#step-3--verify-your-tax-types-are-configured-correctly)
  - [Step 4 — Upload the Script File](#step-4--upload-the-script-file)
  - [Step 5 — Create the Script Record](#step-5--create-the-script-record)
  - [Step 6 — Deploy the Script](#step-6--deploy-the-script)
  - [Step 7 — Verify in a Sandbox](#step-7--verify-in-a-sandbox)
  - [Step 8 — Promote to Production](#step-8--promote-to-production)
- [Trigger & Execution Context](#trigger--execution-context)
- [Dependencies](#dependencies)
- [How It Works](#how-it-works)
  - [1. Form Guard](#1-form-guard)
  - [2. Gross Amount Calculation](#2-gross-amount-calculation)
  - [3. Tax Classification](#3-tax-classification)
  - [4. Summary Calculation](#4-summary-calculation)
  - [5. HTML Rendering](#5-html-rendering)
- [Custom Fields Referenced](#custom-fields-referenced)
- [Sublist Fields Read](#sublist-fields-read)
- [Logging](#logging)
- [Governance & Performance Notes](#governance--performance-notes)
- [Deployment Checklist](#deployment-checklist)
- [Known Limitations & Gotchas](#known-limitations--gotchas)
- [Related Files](#related-files)

---

## Overview

This script dynamically computes and renders a **Bill Summary widget** on Vendor Bill records that use a specific custom form (`customform = 101`). The widget displays a breakdown of gross amounts, withholding tax deductions, and a final payable total — and writes it as HTML into the body field `custbody_bbn_summary`.

The widget is rendered server-side on `beforeLoad` and displayed inline on the record form.

---

## Step-by-Step Implementation Guide

Follow these steps in order when setting up this script in a new or existing NetSuite environment.

---

### Step 1 — Create the Custom Body Field

This field is where the script writes the rendered HTML summary. It must exist before the script is deployed.

1. Go to **Customization → Lists, Records, & Fields → Transaction Body Fields → New**
2. Fill in the following:

| Setting | Value |
|---|---|
| Label | `Bill Summary` (or your preferred label) |
| ID | `_bbn_summary` → saves as `custbody_bbn_summary` |
| Type | `Inline HTML` |
| Record Type | `Vendor Bill` |

3. Under the **Applies To** tab, tick **Vendor Bill**
4. Save the field

> ⚠️ The field type **must be `Inline HTML`**, not `Free-Form Text`. Using the wrong type will render the HTML as raw text on the form.

---

### Step 2 — Add the Field to Your Custom Form

1. Go to **Customization → Forms → Transaction Forms**
2. Find and edit your target Vendor Bill form (the one with internal ID `101`)
3. Under the **Fields** tab, locate `custbody_bbn_summary` and tick **Show**
4. Position it where you want the summary to appear on the form (e.g. a dedicated Summary tab or at the bottom of the main body)
5. Save the form

> 💡 To confirm the form's internal ID: open the form in edit mode and check the URL for `id=101`. If the ID is different in your environment, note it — you'll need it in Step 5.

---

### Step 3 — Verify Your Tax Types Are Configured Correctly

The script classifies tax lines by checking the `doesnotaddtototal` flag on each Tax Type record.

1. Go to **Setup → Accounting → Tax Types**
2. For each withholding tax type (e.g. `W_VAT`, `WHT-FED`):
   - Open the record
   - Confirm **Does Not Add To Total** is ticked
3. Confirm that all VAT-withholding types have `W_VAT` somewhere in their name (the script matches on this substring)
4. All other withholding types (e.g. `WHT-FED`) should NOT contain `W_VAT` in their name

> ⚠️ If `Does Not Add To Total` is not checked, the tax type will not appear in the summary at all — it will be silently skipped.

---

### Step 4 — Upload the Script File

1. Go to **Documents → Files → File Cabinet**
2. Navigate to your SuiteScripts folder (e.g. `SuiteScripts/BBN/` or your team's standard path)
3. Upload `billSummary.js`
4. Note the full file path — you'll need it when creating the Script Record

---

### Step 5 — Create the Script Record

1. Go to **Customization → Scripting → Scripts → New**
2. Select **User Event Script**
3. Fill in:

| Field | Value |
|---|---|
| Name | `BBN Vendor Bill Summary` (or your convention) |
| ID | `_bbn_bill_summary` |
| Script File | Select `billSummary.js` from the File Cabinet |

4. Under the **Functions** section, set:
   - **Before Load Function:** `beforeLoad`
   - Leave Before Submit and After Submit blank

5. If the form ID in your environment is **not** `101`, open `billSummary.js` and update line:
   ```javascript
   var formId = '101';
   ```
   to match your actual form internal ID before uploading.

6. Save the Script Record

---

### Step 6 — Deploy the Script

1. From the Script Record, click **Deploy Script**
2. Configure the deployment:

| Field | Value |
|---|---|
| Applies To | `Vendor Bill` |
| Status | `Testing` (switch to `Released` after verification) |
| Execute As Role | Administrator (or a role with access to Tax Type records) |
| Event Type | `Before Load` — ticked |
| Log Level | `Debug` (during testing; set to `Error` in production) |

3. Under **Audience**, assign the appropriate roles or tick **All Roles** if applicable
4. Save the deployment

---

### Step 7 — Verify in a Sandbox

Before going live, test against a real Vendor Bill on form `101`:

1. Open any existing Vendor Bill that uses your target custom form
2. Confirm the **Summary widget** appears in the position you placed `custbody_bbn_summary`
3. Verify the displayed values match expected calculations:
   - GROSS = sum of all expense + item `grossamt` lines
   - W_VAT rows appear above SUBTOTAL
   - WHT-FED (or other withholding) rows appear below SUBTOTAL
   - TOTAL = SUBTOTAL minus all non-W_VAT withholding
4. Check execution logs at **Customization → Scripting → Script Execution Logs**
   - Look for `Tax Type Check` and `Summary Calculation` debug entries
   - Confirm `isWithholding` is resolving correctly per tax type

> 💡 If the widget does not appear, first check that `custbody_bbn_summary` is set to **Show** on the form and the record is actually using form `101`.

---

### Step 8 — Promote to Production

Once sandbox testing passes:

1. Set the Script Deployment **Status** from `Testing` → `Released`
2. Set **Log Level** to `Error` (reduces governance usage in production)
3. Confirm the form ID `101` matches your production environment's form internal ID
4. Re-test on one production record before full rollout

---

## Trigger & Execution Context

| Property | Value |
|---|---|
| Script Type | `UserEventScript` |
| Active Hook | `beforeLoad` |
| Skipped On | `DELETE` events |
| Target Form | Custom Form ID `101` |

The script exits early on `DELETE`. For `VIEW` mode, the custom form ID is resolved via `search.lookupFields` (since `rec.getValue('customform')` can return stale data in view context). For `CREATE` and `EDIT`, it reads directly from `rec.getValue('customform')`.

---

## Dependencies

| Module | Usage |
|---|---|
| `N/ui/serverWidget` | Imported (reserved for potential field creation) |
| `N/log` | Debug and error logging |
| `N/search` | `lookupFields` for form ID resolution and withholding tax type check |

---

## How It Works

### 1. Form Guard

The script only executes its logic when the current record's custom form matches ID `101`. All other forms are ignored.

### 2. Gross Amount Calculation

Iterates over two sublists and sums `grossamt` values:

- **`expense` sublist** — expense line gross amounts
- **`item` sublist** — item line gross amounts

```
GROSS = Σ expense[grossamt] + Σ item[grossamt]
```

### 3. Tax Classification

Iterates over the **`taxdetails` sublist** and classifies each tax line using `isWithholdingTax()`:

**`isWithholdingTax(taxTypeId)`**  
Performs a `search.lookupFields` on the `taxtype` record and checks the `doesnotaddtototal` boolean field. Returns `true` if the tax type is a withholding tax. Errors are caught and logged without throwing.

Tax lines are then split into two buckets:

| Bucket | Condition | Effect |
|---|---|---|
| `vatWithholdingMap` | `isWithholding === true` AND tax type name contains `W_VAT` | Deducted to compute SUBTOTAL |
| `otherWithholdingMap` | `isWithholding === true` AND name does NOT contain `W_VAT` | Deducted to compute TOTAL |

Non-withholding taxes (standard VAT, etc.) are ignored entirely in this summary.

### 4. Summary Calculation

```
GROSS    = sum of all grossamt (expense + item lines)
W_VAT    = sum of vatWithholdingMap entries
SUBTOTAL = GROSS − W_VAT
WHT-FED  = sum of otherWithholdingMap entries  (or any other non-W_VAT withholding)
TOTAL    = SUBTOTAL − otherWithholdingTotal
```

### 5. HTML Rendering

The summary is assembled into an HTML `<div>` with an inline `<table>` and written to `custbody_bbn_summary` via `rec.setValue`. The structure is:

```
┌─────────────────────────────┐
│           Summary           │  ← dark blue header (#607799)
├────────────────┬────────────┤
│ GROSS          │  x,xxx.xx  │
│ W_VAT (line)   │  x,xxx.xx  │  ← one row per vatWithholdingMap entry
│ SUBTOTAL       │  x,xxx.xx  │
│ WHT-FED (line) │  x,xxx.xx  │  ← one row per otherWithholdingMap entry
├────────────────┼────────────┤
│ TOTAL          │  x,xxx.xx  │  ← bold, highlighted row
└────────────────┴────────────┘
```

Numbers are formatted with `toLocaleString('en-US', { minimumFractionDigits: 2 })`.

---

## Custom Fields Referenced

| Field ID | Record | Type | Purpose |
|---|---|---|---|
| `custbody_bbn_summary` | Vendor Bill | HTML / Inline HTML Field | Renders the summary widget on the form |
| `customform` | Vendor Bill | List/Record | Used to filter script execution to form `101` only |

---

## Sublist Fields Read

### `expense` sublist
| Field | Usage |
|---|---|
| `grossamt` | Gross amount per expense line |

### `item` sublist
| Field | Usage |
|---|---|
| `grossamt` | Gross amount per item line |

### `taxdetails` sublist
| Field | Usage |
|---|---|
| `taxtype` (value) | Tax type internal ID — passed to `isWithholdingTax()` |
| `taxtype` (text) | Tax type name — used for `W_VAT` string matching and map keys |
| `taxamount` | Amount used in withholding buckets |

---

## Logging

| Log Level | Label | Content |
|---|---|---|
| `log.debug` | `Tax Type Check` | Per-line: taxTypeId, taxTypeText, taxAmount, isWithholding result |
| `log.debug` | `Summary Calculation` | Final values: gross, vatWithholdingTotal, subtotal, otherWithholdingTotal, finalTotal |
| `log.error` | `isWithholdingTax Error` | Caught exception from `search.lookupFields` on tax type |

---

## Governance & Performance Notes

- **`search.lookupFields` is called once per unique `taxdetails` line** that has a valid `taxTypeId`. This is the main governance cost.
- If the bill has many tax lines with distinct tax types, this can add up. Consider caching resolved tax type IDs in a local object if performance becomes an issue on large bills.
- The script only runs on `beforeLoad`, so it does not affect save or submit governance.
- `N/ui/serverWidget` is imported but not actively used in the current implementation — it can be removed from the `define` array unless planned for future use.

---

## Deployment Checklist

- [ ] Script deployed as a `UserEventScript` on the **Vendor Bill** record type
- [ ] `beforeLoad` event is enabled
- [ ] `custbody_bbn_summary` field exists on the Vendor Bill record and is set to an **Inline HTML** field type
- [ ] The field is placed on custom form `101` at the desired position
- [ ] Custom form `101` is the correct target form ID in your environment (verify before deploying to production)
- [ ] Script has role/permission access to read `taxtype` records via `search.lookupFields`

---

## Known Limitations & Gotchas

1. **Form ID `101` is hardcoded.** If the form ID differs between sandbox and production, the script must be updated or the ID externalised to a script parameter (`N/runtime` custom parameter).

2. **`W_VAT` matching is case-insensitive string `.includes()`** — any tax type whose name contains the substring `W_VAT` (uppercased) will be treated as a VAT withholding type. Ensure naming conventions for tax types are consistent.

3. **`rec.setValue` in `beforeLoad`** writes to the body field but does not persist to the database — this is expected behaviour. The value is set on the in-memory record object for display purposes only.

4. **Non-withholding VAT** (standard output/input VAT) is not displayed in the summary. Only `doesnotaddtototal === true` types appear.

---

## Related Files

| File | Purpose |
|---|---|
| `setVenPrePValues.js` | Vendor Prepayment UE script — populates TDString fields |
| Vendor Bill PDF Template | FreeMarker/BFO template that may render similar summary data in print output |
