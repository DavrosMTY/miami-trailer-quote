# Quote status workflow

`draft → ready → sent → accepted|rejected|expired → archived`

Ready requires customer, trailer, and no missing commercial price. Sent additionally requires a generated client document and creates an immutable snapshot. Rejected and expired quotes may return to draft. Every transition appends history; none deletes information.
