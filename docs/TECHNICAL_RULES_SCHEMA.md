# Technical Rules Schema

Documents contain `schemaVersion`, `rulesVersion`, `profileId`, and `rules`. Rules contain version/identity fields, `active`, priority, severity, behavior, controlled trigger, bounded conditions/effects/exclusions/alternatives, rationale, and messages.

Severities: `info`, `recommended`, `required`, `blocking-review`. Behaviors: `suggest`, `auto-select`, `require-confirmation`, `block-ready`.

Triggers allow safe field lookup and controlled operators; JavaScript expressions are forbidden. Effects reference real catalog IDs. Limits are 250 rules, 20 conditions, 20 effects, 10 alternatives, depth 5, and 500 quote items.
