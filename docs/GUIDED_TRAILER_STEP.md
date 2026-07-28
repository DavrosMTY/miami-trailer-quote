# Guided Trailer Step

Trailer cards are generated from active items returned by the profile catalog service. Names, dimensions, descriptions, tags, availability and catalog version are snapshots from the selected profile.

Base price is always resolved again through `profilePricingService.getTrailerBasePrice`. DOM values are not trusted. Selection stores trailer ID, snapshot, integer cents, selection time, catalog version and recommendation context in the central guided state.

Changing a trailer updates the summary and autosave immediately. Existing Customer and Equipment state is retained. If equipment already exists, the UI warns that compatibility needs review.

The compact details panel shows commercial essentials first. **View details** reveals secondary profile information without filling the main screen with technical specifications.
