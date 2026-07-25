# Profile build selection

PowerShell:

```powershell
$env:APP_PROFILE = 'miami-trailer'
npm.cmd run profile:validate
npm.cmd run app:build:profile
```

Without `APP_PROFILE`, 4A explicitly defaults to `miami-trailer` and prints the selection. Selection never depends on a directory name or Git branch.

`profile:build-config` writes `generated/active-profile.json`, `generated/tauri-profile-config.json`, `generated/runtime-profile.js`, and the packaged `www/generated/runtime-profile.js`. They are deterministic, secret-free build outputs and are ignored by Git. `profile:clean` removes them.

Tauri receives the validated overlay through `tauri dev/build --config generated/tauri-profile-config.json`. The identifier is therefore resolved before compilation and is never changed at runtime.
