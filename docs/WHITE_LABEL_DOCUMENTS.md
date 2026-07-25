# White-label quote documents

Phase 4E creates a printable quote from three inputs: the persisted quote snapshot, the frozen active profile, and versioned document rules. `www/services/documents/quote-document-service.js` builds and validates the neutral model, renders escaped standalone HTML, opens the preview, and starts the Windows print dialog.

Commands:

```powershell
npm.cmd run documents:samples
npm.cmd run test:documents
npm.cmd run app:smoke:documents:dev
npm.cmd run app:smoke:documents:isolation
npm.cmd run app:smoke:documents:release
```

Generated review artifacts are under `dist/documents/miami-trailer/` and `dist/documents/sample-brand/`. They are printable HTML with the packaged local logo. The proposed `.pdf` name is deterministic, but native unattended PDF writing is not part of this phase: select **Microsoft Print to PDF** in the Windows dialog and choose a new destination. Existing files are therefore never overwritten silently by the application.

No catalog lookup or recalculation occurs while rendering an old quote. A legal reviewer must approve production terms, warranty text, company contact data, and tax presentation before release.
