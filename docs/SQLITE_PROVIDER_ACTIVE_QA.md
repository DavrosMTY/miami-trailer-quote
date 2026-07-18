# SQLite active provider QA

Automated QA uses `sqlite:miami-trailer-quote-provider-active-qa.sqlite3`. Fixtures must use clearly identified QA ids. The workflow imports legacy data, activates SQLite, exercises customer and quote CRUD, duplication and counter continuation, verifies the legacy snapshot is byte-for-byte unchanged, reloads/reopens, and removes only identified QA rows.

Production-path QA uses `sqlite:miami-trailer-quote.sqlite3` only in a clean test profile. It must never delete the database; cleanup is restricted to tagged QA records.
