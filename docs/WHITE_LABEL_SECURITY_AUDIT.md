# White-label security audit

`npm.cmd run security:scan` checks tracked text for private-key material, credential-bearing
connection strings, secret assignments and AWS access-key patterns. No committed secret
material was identified by the final static scan.

Profiles must contain public configuration only. Passwords, tokens, API keys, certificates,
private keys, connection strings and real customer records are forbidden. A clean scan is
necessary but does not replace credential rotation, dependency review or external security QA.
