# Windows installer identity

The overlay supplies Tauri with product name, main binary name, identifier, window title, publisher, icons and NSIS icon. Unique product identity drives NSIS display, shortcut and uninstall naming; the identifier separates application data.

The package wrapper renames the copied NSIS artifact using the validated `{version}` template. Signing and updater configuration are excluded.
