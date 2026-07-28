# Guided Quote Builder Autosave

Changes mark the state dirty and schedule one save after the profile-defined delay (800 ms for Miami). The timer is replaced as input continues, and an in-flight promise prevents overlapping writes.

The first save receives one quote number from the existing counter. Later saves send the same quote ID and `quoteService` updates it without incrementing the counter. Save state is visible as Saving, Saved or Error.

Failures preserve in-memory state, add a visible warning and leave manual Save available. Exit saves a dirty persisted draft before closing. A cancelled builder clears its timer and cannot perform a later scheduled write.
