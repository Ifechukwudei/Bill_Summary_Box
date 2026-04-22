/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/ui/serverWidget', 'N/log', 'N/search'], function (serverWidget, log, search) {

    function beforeLoad(context) {
        if (context.type === context.UserEventType.DELETE) return;

        var rec = context.newRecord;
        var formId = '101';
        var currentForm = rec.getValue('customform');

        if (context.type == context.UserEventType.VIEW) {
            var recordId = rec.id;

            currentForm = search.lookupFields({
                type: 'vendorbill',
                id: recordId,
                columns: ['customform']
            }).customform[0].value;
        }

        if (currentForm == formId) {

            var getFloat = function (val) {
                return parseFloat(val || 0);
            };

            var isWithholdingTax = function (taxTypeId) {
                if (!taxTypeId) return false;
                try {
                    var taxTypeFields = search.lookupFields({
                        type: 'taxtype',
                        id: taxTypeId,
                        columns: ['doesnotaddtototal']
                    });
                    return taxTypeFields.doesnotaddtototal === true;
                } catch (e) {
                    log.error('isWithholdingTax Error', { taxTypeId: taxTypeId, error: e.message });
                    return false;
                }
            };

            var gross = 0;

            // ── Expense lines — gross from grossamt ──────────────────────────
            var expenseLines = rec.getLineCount({ sublistId: 'expense' });
            for (var i = 0; i < expenseLines; i++) {
                gross += getFloat(rec.getSublistValue({
                    sublistId: 'expense',
                    fieldId: 'grossamt',
                    line: i
                }));
            }

            // ── Item lines — gross from grossamt ─────────────────────────────
            var itemLines = rec.getLineCount({ sublistId: 'item' });
            for (var j = 0; j < itemLines; j++) {
                gross += getFloat(rec.getSublistValue({
                    sublistId: 'item',
                    fieldId: 'grossamt',
                    line: j
                }));
            }

            // ── Tax Detail sublist ───────────────────────────────────────────
            // Separate into two buckets:
            //   vatWithholding  → isWithholding + name contains 'W_VAT' (shown before SUBTOTAL)
            //   otherWithholding → isWithholding + not W_VAT (shown after SUBTOTAL, deducted from TOTAL)

            var vatWithholdingMap = {};  // W_VAT types — deducted to get SUBTOTAL
            var otherWithholdingMap = {};  // Other WHT types — deducted to get TOTAL

            var vatWithholdingTotal = 0;
            var otherWithholdingTotal = 0;

            var taxLines = rec.getLineCount({ sublistId: 'taxdetails' });
            for (var k = 0; k < taxLines; k++) {

                var taxTypeId = rec.getSublistValue({
                    sublistId: 'taxdetails',
                    fieldId: 'taxtype',
                    line: k
                });

                var taxTypeText = rec.getSublistText({
                    sublistId: 'taxdetails',
                    fieldId: 'taxtype',
                    line: k
                });

                var taxAmount = getFloat(rec.getSublistValue({
                    sublistId: 'taxdetails',
                    fieldId: 'taxamount',
                    line: k
                }));

                if (!taxTypeText || !taxTypeId) continue;

                var isWithholding = isWithholdingTax(taxTypeId);

                log.debug('Tax Type Check', {
                    taxTypeId: taxTypeId,
                    taxTypeText: taxTypeText,
                    taxAmount: taxAmount,
                    isWithholding: isWithholding
                });

                if (isWithholding) {
                    // W_VAT goes before SUBTOTAL
                    if (taxTypeText.toUpperCase().includes('W_VAT')) {
                        if (!vatWithholdingMap[taxTypeText]) vatWithholdingMap[taxTypeText] = 0;
                        vatWithholdingMap[taxTypeText] += taxAmount;
                        vatWithholdingTotal += taxAmount;

                    } else {
                        // All other withholding (WHT-FED etc.) goes after SUBTOTAL
                        if (!otherWithholdingMap[taxTypeText]) otherWithholdingMap[taxTypeText] = 0;
                        otherWithholdingMap[taxTypeText] += taxAmount;
                        otherWithholdingTotal += taxAmount;
                    }
                }
            }

            // ── Calculations matching the screenshot ─────────────────────────
            // GROSS    = sum of grossamt lines
            // W_VAT    = vatWithholdingTotal
            // SUBTOTAL = GROSS - W_VAT
            // WHT-FED  = otherWithholdingTotal
            // TOTAL    = SUBTOTAL - otherWithholdingTotal

            var subtotal = gross - vatWithholdingTotal;
            var finalTotal = subtotal - otherWithholdingTotal;

            log.debug('Summary Calculation', {
                gross: gross,
                vatWithholdingTotal: vatWithholdingTotal,
                subtotal: subtotal,
                otherWithholdingTotal: otherWithholdingTotal,
                finalTotal: finalTotal
            });

            // ── Formatting helpers ───────────────────────────────────────────
            var fmt = function (num) {
                return parseFloat(num || 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                });
            };

            var summaryRow = function (label, value, bold) {
                return `
                    <tr style="border-bottom: 1px solid #e8ecf0;">
                        <td style="padding:7px 14px; color:#555; width:60%;
                            ${bold ? 'font-weight:bold; background:#f1f1f1;' : ''}">
                            ${label}
                        </td>
                        <td style="padding:7px 14px; text-align:right; width:40%;
                            ${bold ? 'font-weight:bold; background:#f1f1f1;' : ''}">
                            ${value}
                        </td>
                    </tr>`;
            };

            // ── Build W_VAT rows (before SUBTOTAL) ───────────────────────────
            var vatWithholdingRows = '';
            Object.entries(vatWithholdingMap).forEach(function (entry) {
                vatWithholdingRows += summaryRow(entry[0], fmt(entry[1]), false);
            });

            log.debug("vatWithholdingRows", vatWithholdingRows)
            log.debug("vatWithholdingMap", vatWithholdingMap)

            // ── Build other WHT rows (after SUBTOTAL) ────────────────────────
            var otherWithholdingRows = '';
            Object.entries(otherWithholdingMap).forEach(function (entry) {
                otherWithholdingRows += summaryRow(entry[0], fmt(entry[1]), false);
            });
            log.debug("otherWithholdingRows", otherWithholdingRows)
            // ── Assemble final HTML ──────────────────────────────────────────
            var html = `
                <div id="ns-bill-summary" style="
                    width: 280px;
                    overflow: hidden;
                    font-family: Arial, sans-serif;
                    font-size: 13px;
                    color: #333;
                    margin: 20px 0 0 50px;
                ">
                    <div style="
                        background: #607799;
                        color: #fff;
                        font-weight: bold;
                        font-size: 14px;
                        padding: 8px 14px;
                        letter-spacing: 0.2px;
                    ">Summary</div>
                    <table style="width:100%; border-collapse:collapse; background:#f1f1f1;">
                        ${summaryRow('GROSS', fmt(gross), false)}
                        ${vatWithholdingRows}
                        ${summaryRow('SUBTOTAL', fmt(subtotal), false)}
                        ${otherWithholdingRows}
                        <tr><td colspan="2" style="border-bottom: 1px solid #333;"></td></tr>
                        ${summaryRow('TOTAL', fmt(finalTotal), true)}
                    </table>
                </div>`;

            rec.setValue({
                fieldId: 'custbody_bbn_summary',
                value: html
            });
        }
    }

    return { beforeLoad: beforeLoad };
});