# New client profile guide

Create a draft with:

```text
npm.cmd run profile:create -- --profile client-id
```

The ID must be lowercase kebab-case. The command copies `profiles/_template`, replaces only
the profile ID, refuses overwrite and leaves identity/content placeholders. Set a unique,
reviewed reverse-domain `appIdentifier` manually. Add client-owned assets named in
`assets/README.md`; do not add secrets.

The template is excluded from `profile:list` and is intentionally not a valid build profile.
Only a reviewed, complete directory directly under `profiles/` can be validated or released.
