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
