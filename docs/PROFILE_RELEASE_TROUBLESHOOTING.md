# Profile release troubleshooting

- Dirty Git: commit/stash changes, or use `--allow-dirty` only outside production.
- Invalid SemVer/channel/profile: correct CLI values; do not pass a path.
- Missing artifact: confirm Rust/Tauri/NSIS prerequisites and inspect `logs/release.log`.
- Failed checksum: discard the failed output and rebuild with a new version.
- Existing approved release: never clean or overwrite it; increment the version.
- Failed encoding: run `npm.cmd run text:encoding:check` and correct the reported source.
