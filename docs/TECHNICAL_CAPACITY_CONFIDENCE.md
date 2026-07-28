# Technical Capacity Confidence and Status

Registry confidence never promotes `legacy-existing-data`. Missing fields remain `incomplete`; conflicts become `manual-review`; only verified eligible sources become `verified-catalog`.

Confidence: `verified-catalog` is direct valid metadata; `derived` uses verified inputs and a documented formula; `profile-estimate` uses an explicit profile rule; `incomplete` has missing inputs; `manual-review` needs a person.

Statuses: `not-applicable` has no relevant equipment; `complete` has all domain inputs but no package comparison; `compatible` has known demand within known capacity; `near-limit` is reserved for an explicit profile threshold; `insufficient` exceeds known capacity; `incomplete` lacks non-critical inputs; `review-required` cannot be concluded safely; `conflicting` has incompatible known requirements.

General missing metadata does not block Ready. Only configured mandatory review, insufficiency, or conflict can block it.

`Review Later` remains pending and `Keep Current` retains any configured blocking condition. A Draft always remains saveable.

Keep Historical retains the prior Ready state only while its saved blocking inputs remain valid. Recalculate and Remove recompute the displayed capacity state and may change Ready blocking. Package Review Later keeps a pending warning. Cancel never changes Ready.
