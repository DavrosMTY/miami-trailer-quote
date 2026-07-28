# Guided Customer Duplicate Detection

Duplicate detection is advisory and non-destructive. It compares normalized email, normalized phone, and similar customer/business names.

The original phone value remains in the customer snapshot; a digits-only value supports comparison and validation. Matching records produce **Possible existing customer** with actions to use a match. The seller may continue creating the new record.

No records are merged, overwritten or deleted automatically. IDs are validated before selection and fetched through `customerService` to prevent manipulated UI data from becoming trusted state.
