# Guided Equipment Favorites and Recent

Favorites and Recent are stored through the existing SQLite settings repository under:

`guided-equipment-preferences:<profileId>`

This isolates profiles without a new table. Favorites can be toggled without dirtying or saving the quote. Recent records only successful selections, removes duplicates, places the newest first and retains at most ten IDs.

Invalid or cross-profile IDs are filtered when preferences load.
