# Guided Pricing Step

Pricing is calculated from the active profile through `profilePricingService`, `businessRulesService`, and the existing `quoteCalculationEngine`. The guided state stores integer cents for every component and total.

The seller may apply one profile-enabled commercial adjustment. Advanced pricing is read-only and remains hidden when configured off.
