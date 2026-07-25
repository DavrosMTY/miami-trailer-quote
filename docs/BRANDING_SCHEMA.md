# Branding schema

`profiles/_schema/branding.schema.json` describes asset, color and display-text fields. Shared defaults make customization optional. Colors use six-digit hex values.

Theme-neutral fields are at the root; `light` and `dark` objects override only values needed by that theme. The runtime service warns when foreground/background contrast is below 4.5:1.
