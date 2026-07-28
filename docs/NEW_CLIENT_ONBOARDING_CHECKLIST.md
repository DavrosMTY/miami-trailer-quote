# New client onboarding checklist

1. Obtain written approval for company identity, contact data, branding and assets.
2. Run `npm.cmd run profile:create -- --profile <profileId>`.
3. Supply a reviewed unique `appIdentifier`; the command intentionally does not invent one.
4. Replace every `TODO`, then configure catalog, pricing, rules, documents and legal terms.
5. Validate profile identity, asset ownership, versions, paths and profile collisions.
6. Run `npm.cmd run audit:all` and the full test suite from a clean Git tree.
7. Build a QA channel release and verify its manifest and checksums.
8. Perform physical side-by-side install, runtime, SQLite, backup/recovery and visual QA.
9. Obtain legal/commercial approval and record warnings or accepted deferred risks.
10. Approve production only when critical validations have evidence.

Never copy real customer records, credentials, certificates or signing keys into a profile.
