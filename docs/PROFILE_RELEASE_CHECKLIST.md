# Profile release checklist

- Confirm clean Git and intended branch/commit.
- Select profile, SemVer and channel.
- Run encoding and full tests.
- Run `release:dry-run`, then `release:validate`.
- Run the profile release and profile smoke.
- Run integrity smoke.
- Review manifest, inventory, SHA256SUMS, environment, QA reports and log.
- Confirm zero console errors, failed resources and mojibake.
- Do not publish an `UNAPPROVED` or `FAILED` output.
