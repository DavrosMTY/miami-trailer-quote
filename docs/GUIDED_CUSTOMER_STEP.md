# Guided Customer Step

Customer offers two explicit modes. Existing Customer searches after two characters across name, business, phone and email, shows at most 20 ordered results, and separately presents five recent customers. A selected record can be changed without creating another quote.

New Customer keeps name, business, phone and email visible. Address, city, state, ZIP, language and notes are under **More details**. Customer Name is required to continue, while an incomplete Draft remains saveable.

The guided state owns `customerId`, the quote snapshot, mode, validation result, update scope and duplicate candidates. On the first successful save, the generated customer ID is copied back into state so later autosaves update the same record.

For an existing customer, the seller chooses between updating only this quote snapshot and updating the general customer record. UI code calls `quoteService`; it never accesses SQLite directly.
