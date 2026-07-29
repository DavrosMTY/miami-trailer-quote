# Quote revisions

A revision receives a new quote ID and records `quoteSeriesId`, `revisionNumber`, `previousRevisionId`, and `revisionReason`. Sent snapshots remain historical evidence and are never recalculated.

Duplication instead receives a new quote number, starts a new series in draft, clears sent history, retains the customer by reference when requested, and assigns new quote-item IDs.
