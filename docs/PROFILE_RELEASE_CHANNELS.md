# Profile release channels

- `development`: local iteration; skipped checks make the result unapproved.
- `qa`: release-candidate validation for real and fixture profiles.
- `production`: tests and smokes are mandatory; dirty Git and `--allow-dirty` are rejected.

`sample-brand` is restricted to `development` and `qa`.
