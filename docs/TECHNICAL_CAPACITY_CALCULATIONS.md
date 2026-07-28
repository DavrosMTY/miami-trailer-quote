# Technical Capacity Calculations

- Electrical sums known watts by quantity and keeps amperage separated by voltage. `V × A` is disabled unless the profile explicitly enables the documented single-phase rule.
- Gas sums only known BTU/h and reports fuel types.
- Ventilation sums known cooking widths. Hood length is derived only when equipment/profile clearances exist and is labeled `Planning estimate only`.
- Space sums known widths, respects explicit side assignment and reserved space, and otherwise requires layout review.
- Weight reports `Known equipment weight`, never final trailer weight.
- Plumbing detects fresh water, drain, and hot-water needs. Tank sizing remains disabled without trustworthy demand.

Supported normalized units are inches, feet, pounds, watts, kilowatts, volts, amps, BTU/h, and gallons. Inputs reject strings, negative values, NaN, Infinity, overflow, and unsupported units while retaining source unit/value.

Package price and delta inputs never come from the DOM. Price resolves through `profilePricingService`; totals remain safe integer cents and are presented as `Current total`, `Package change`, and `New estimated total`.
