# White-label visual audit (pre-change)

Baseline: `feature/white-label-config-profiles` at `c0b45f5144476ecab454822d772609b3bd6fcbac`.

| Class | Findings | 4B action |
| --- | --- | --- |
| Company branding | Miami names in title/home/sidebar, placeholder logo, initials, favicon, primary red palette | Resolve through branding service/profile. |
| Shared design | Layout, navigation, status/tool colors, spacing and component structure | Preserve; only alias demonstrated brand tokens. |
| Functional text | Buttons, navigation, validation and workflow messages | Preserve. |
| Commercial content | Catalog, branch rules, inspection notes, quote/PDF terms | Do not extract or change in 4B. |
| Build branding | Tauri title/product and PNG/ICO bundle assets; Rust native title fallback | Generate from profile; make shared fallbacks neutral. |
| Historical docs/fixtures | Miami compatibility examples and prior QA reports | Retain where historical or domain-specific. |

The existing SVG placeholder is not promoted as a profile asset because SVG script safety is harder to guarantee. Existing project PNG/ICO assets are reused; no logo is invented.
