# Technical Capacity Confidence and Status

Confidence: `verified-catalog` is direct valid metadata; `derived` uses verified inputs and a documented formula; `profile-estimate` uses an explicit profile rule; `incomplete` has missing inputs; `manual-review` needs a person.

Statuses: `not-applicable` has no relevant equipment; `complete` has all domain inputs but no package comparison; `compatible` has known demand within known capacity; `near-limit` is reserved for an explicit profile threshold; `insufficient` exceeds known capacity; `incomplete` lacks non-critical inputs; `review-required` cannot be concluded safely; `conflicting` has incompatible known requirements.

General missing metadata does not block Ready. Only configured mandatory review, insufficiency, or conflict can block it.

`Review Later` remains pending and `Keep Current` retains any configured blocking condition. A Draft always remains saveable.
