# Profile release manifest

`release-manifest.json` is the portable release record. It contains profile/company identity, product and application identifiers, version/channel, quote and database identity, relative executable/installer paths, Git state, Node/npm/Rust/Cargo/Tauri versions, content versions, test/smoke/encoding/build results, artifact inventory, SHA-256 values, phase durations and approval status.

Paths are relative to the release directory. Consumer tools must reject absolute paths, traversal, missing files and checksum mismatches.
