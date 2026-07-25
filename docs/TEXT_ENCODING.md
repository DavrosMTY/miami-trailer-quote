# Text encoding requirements

All repository text files use UTF-8 without a byte order mark (BOM). This includes HTML, JavaScript, JSON, CSS, Rust, TOML, Markdown, and plain text.

## Authoring rules

- Save source and documentation directly as UTF-8 without BOM.
- Keep `<meta charset="UTF-8">` near the start of every HTML `<head>`.
- Pass `utf8` explicitly to Node.js text reads and writes.
- Do not repair text by reinterpreting source with Latin-1 or Windows-1252. Restore the intended Unicode characters instead.
- Treat sequences such as double-encoded punctuation, broken emoji, and the Unicode replacement character as build failures.

## Validation

Run the read-only check:

```powershell
npm.cmd run text:encoding:check
```

To remove generated profile artifacts, regenerate the selected profile, and then check source plus generated text:

```powershell
npm.cmd run text:encoding:fix-check
```

`text:encoding:fix-check` does not rewrite source text. It only recreates deterministic profile outputs before running the same strict validation.

The desktop CDP smoke test also scans rendered title and body text so encoding regressions that reach the WebView fail in both development and release validation.
