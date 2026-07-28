# White-label runtime audit

The static audit confirms evidence for boot readiness, initialized SQLite provider, interactive
customer/quote workflows, theme handling and CDP collection of console errors, unhandled
rejections, CSP violations, failed resources and mojibake.

The installed Windows executable was not launched by the static audit. Before production,
run the installed interactive smoke for each real profile and record:

- Customer and Quote CRUD, edit, duplicate and persistence
- Print/document workflow and light/dark rendering
- Console errors, unhandled rejections, CSP violations and failed resources
- Visible mojibake and full Quote Builder visual review
