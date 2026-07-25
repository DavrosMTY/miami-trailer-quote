# Profile defaults and overrides

Defaults are divided into app, branding, business rules, features and contact files. Profile component JSON files override them.

The merge implementation accepts only plain JSON objects and rejects `__proto__`, `prototype` and `constructor`. Objects merge recursively; scalar values replace; arrays always replace. Arrays are never concatenated implicitly. The resolved object is cloned and deeply frozen before publication.
