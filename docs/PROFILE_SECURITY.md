# Profile security

Profiles are source-controlled public configuration, never secret stores. Keys named `password`, `secret`, `token`, `apiKey`, `privateKey`, `clientSecret` or `accessKey` (including underscore/hyphen spelling) fail validation at any nesting level. The exact-key policy avoids flagging ordinary descriptive text.

Profiles must not contain customer data, financial credentials, signing certificates, updater secrets, tokens or private keys. Profile selection is a validated slug; referenced paths are resolved inside the selected profile; no user path, remote fetch or environment-provided file path is accepted.
