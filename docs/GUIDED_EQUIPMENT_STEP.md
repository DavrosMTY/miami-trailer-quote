# Guided Equipment Step

Equipment is a profile-driven catalog browser with one active category, local search, compact cards and an always-visible Selected Equipment panel. Cards expose commercial information first; technical dimensions, power and requirement flags stay behind **View details**.

Add validates the equipment ID against the active profile, resolves price through `profilePricingService`, and creates one snapshot line. Adding an existing ID increases quantity instead of duplicating the line. Remove and quantity changes update the central state and schedule quote autosave.

Quantities are positive integers limited by catalog `maxQty` and a core safety ceiling of 99. Prices and subtotals use safe integer cents.
