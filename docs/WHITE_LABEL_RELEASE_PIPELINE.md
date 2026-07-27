# White-label release pipeline

Run one profile release from the repository root:

```powershell
npm.cmd run release:profile -- --profile miami-trailer --version 0.1.0 --channel qa
```

The orchestrator is `scripts/release-profile.mjs`. It validates Git, profile identity, collisions, UTF-8, branding, catalog and documents; runs tests and smokes; builds Tauri; collects the executable and NSIS installer; and writes checksums, manifests, environment metadata, logs and QA reports below `dist/releases/<profile>/<version>/<channel>/`.

Options are `--profile`, `--version`, `--channel`, `--skip-tests`, `--skip-smokes`, `--dry-run`, `--verbose`, `--clean` and `--allow-dirty`. A failed phase stops execution, records its duration and diagnostic, restores generated overlays, preserves logs/reports, and returns a nonzero exit code.
