# Quote Template Schema

Schema version 1 requires `templateVersion: 1`, a kebab-case `templateId`, matching `profileId`, safe display text, status/order/tags, recommended trailers, equipment items, features, notes, pricing metadata, warnings, and source.

Each equipment item contains `equipmentId`, integer `quantity`, `required`, `removable`, and optional reason/category. Prices are forbidden and always resolved by `profilePricingService`.

Active templates fail profile validation for duplicate or unsafe IDs, foreign profiles, future versions, invalid references or quantities, injected prices, executable text, unsafe keys, or excessive arrays.
