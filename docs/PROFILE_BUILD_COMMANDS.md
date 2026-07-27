# Profile build commands

```powershell
npm.cmd run profile:isolation:validate
npm.cmd run build:show-identity -- --profile miami-trailer
npm.cmd run build:show-identity -- --profile sample-brand
npm.cmd run profile:dev:miami
npm.cmd run profile:dev:sample
npm.cmd run profile:package:miami
npm.cmd run profile:package:sample
npm.cmd run build:clean:profile -- --profile sample-brand
npm.cmd run app:smoke:isolation:dev
npm.cmd run app:smoke:isolation:release
npm.cmd run app:smoke:installations:windows
```

Node wrappers provide Windows-compatible environment selection. Package commands validate UTF-8 before and after generation.
# Automated profile releases

The supported auditable release entrypoint is:

```powershell
npm.cmd run release:profile -- --profile miami-trailer --version 0.1.0 --channel qa
```

Use `release:list`, `release:show`, `release:verify`, `release:clean`, `release:dry-run`, `release:miami` and `release:sample:qa` for release operations. See `WHITE_LABEL_RELEASE_PIPELINE.md`.
