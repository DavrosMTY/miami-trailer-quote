# Profile build outputs

```text
dist/<profileId>/
|- exe/<executableName>.exe
|- nsis/<installerFilename>
`- metadata.json
```

Metadata records profile, product, identifier, version, executable, installer, database, AppData subdirectory, timestamp, Git commit and SHA-256 checksums.

Profile cleanup removes only its `dist` directory. It never touches source, AppData, SQLite, backups, or another profile.
