# Document QA

Automated coverage verifies Miami and Sample models, historical snapshots, exact totals, taxes, discounts, financing, terms/versioning, branding/local-logo behavior, safe and Unicode filenames, multipage CSS, long rows, nulls, HTML/script escaping, rejected remote configuration/logo, profile isolation, future schemas, mojibake and print flow.

The smoke scripts create a quote, build the print model and HTML, and record branding, prefix, rows, totals, filename, console errors, failed resources and replacement characters for both profiles. Isolation requires zero Miami matches in Sample.

Manual Windows acceptance:

1. Open a saved quote and select Print.
2. Confirm the separate light preview, local logo, branch/contact, quote number, line order and exact total.
3. Check Letter preview at one and several pages.
4. Select Microsoft Print to PDF and save using the proposed safe name to a new path.
5. Open the PDF and check text selection, Unicode, repeated table headers and no clipped rows.

Native unattended PDF creation is not claimed. Record any printer-driver differences separately from the model/render smoke.
