# Quote Template Application

Preview clones data and performs no draft write. Apply reuses the current guided state and quote number, snapshots template/trailer/equipment, recalculates with current services, marks the draft dirty, and uses existing autosave.

Apply is idempotent by equipment ID. Merge adds missing items. Replace removes only unchanged `template-provided` items. Cancel does not mutate state.

Saved metadata includes template ID/name/version, applied time/mode, source profile, provided/modified/removed item IDs, the applied snapshot, catalog version, and pricing-rules version.
