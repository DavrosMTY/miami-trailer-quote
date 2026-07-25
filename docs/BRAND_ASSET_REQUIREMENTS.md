# Brand asset requirements

Assets are relative paths under the profile `assets` directory. 4B permits local `.png` logos/icons and `.ico` installer icons, between 32 bytes and 5 MiB. Absolute paths, traversal, remote/data URLs and SVG are rejected.

Recommended files are `logo.png`, `logo-compact.png`, `logo-light.png`, `logo-dark.png`, `icon.png` and `icon.ico`. Miami currently reuses the existing generic application icon because no approved corporate logo was available.

Build preparation copies web assets to `www/generated/brand-assets` and Tauri assets to `generated/tauri-icons`; the manifest records source paths and sizes.
