# Quote Template QA

Automated coverage includes schema, list/detail, search/filter, preview/estimate, apply/idempotence, merge/replace, removal, preservation of manual changes, isolation, security, and UTF-8.

Run `npm.cmd run test:guided-templates` and the three `app:smoke:guided-templates:*` commands. Smoke QA must report zero console errors, unhandled rejections, failed resources, CSP violations, and mojibake, then delete only QA-created data.

The `--templates` path drives visible Preview, Apply, Change, Merge, Replace, Remove, Cancel, Continue Draft, Review, and Advanced Builder controls. Only installed QA may claim a real process restart.
