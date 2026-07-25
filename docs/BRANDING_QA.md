# Branding QA

Run `npm.cmd test`, `profile:validate`, both branding smokes, the profile build and both profile smokes.

The branding smoke checks the Miami identity, primary CSS variable, packaged PNG logo, title, active SQLite provider, quote prefix, console errors and failed resources.

`sample-brand` is a non-commercial fixture under `profiles/_fixtures`. Validate it temporarily with `$env:APP_PROFILE='sample-brand'; npm.cmd run profile:validate`. It is excluded from `profile:list` and normal production builds.
