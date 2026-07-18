# localStorage retention after activation

Legacy customers, quotes, and counters are retained unchanged as a read-only recovery source. Once SQLite is active, services neither read nor write those collections, delete keys, synchronize SQLite changes back, nor update the legacy counter. The retained copy becomes stale after activation by design.

Theme and palette remain available to the early visual bootstrap in localStorage to avoid flicker. After provider readiness, normal settings writes target SQLite. Original theme and palette keys are not deleted; this temporary exception is not business-data dual-write.
