# Guided Equipment Search

Categories come from `profileCatalogService.listEquipmentCategories`. All Equipment, Favorites and Recent are core virtual categories; profile category names are never invented.

Search is local, case-insensitive and debounced. It matches name, SKU, description, profile category and tags, and displays at most 50 results. Clear resets the query without changing quote selection.

Only active items with a valid active-profile category, matching currency and safe non-negative price are selectable. Historical snapshots remain visible after catalog removal but cannot be newly added.
