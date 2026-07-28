# Guided Quote Templates

Phase 5B.1 adds profile-driven commercial starting points to the Guided Quote Builder. The core reads templates only through `profileTemplateService`; Miami content lives under `profiles/miami-trailer/templates`.

New Quote offers Start from Template, Start from Scratch, and Continue Draft. Template cards support search, Active/All/Favorite/Recent filters, a price-service-backed estimate, and a non-persisting preview.

Active Miami templates are Burgers & Fries, Tacos, Wings, and Ice Cream. Pizza, Coffee, and Seafood remain inactive because the approved catalog is incomplete for those concepts. Technical-system automation is outside this phase.

The initial screen exposes Start from Template, Start from Scratch, and profile-isolated Continue Draft only when eligible guided Drafts exist. Change Template offers Replace, Merge, and Cancel. Remove Template offers Keep Current Configuration, Remove Unchanged Template Items, and Cancel. Both dialogs preserve manual changes, prevent double submit, and use existing autosave.
