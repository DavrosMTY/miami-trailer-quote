# Technical Data Registry Architecture

The profile registry is the runtime gateway to technical records. Builds embed `technical-data/registry-index.json`; commercial UI never reads profile files. Resolution order is quote snapshot, current verified record, legacy metadata, explicitly allowed profile estimate, then incomplete. Incomplete packages are never applicable. Imports are append-only and never recalculate existing quotes.
