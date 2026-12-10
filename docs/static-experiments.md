# Static experiment catalogue

Edit src/lib/experiment-catalogue.ts to add an experiment, link a stored study ID, or update pinned Markdown revisions. The experiments page does not create, discover, or delete database experiment definitions. Findings share the same catalogue. Reports are loaded on expansion only.

The Results page retains database studies and historical runs. Existing database experiment records and foreign keys are deliberately untouched. Explicit local-study ingestion remains available for new numerical evidence. Old ZIP and Palma endpoints remain for compatibility, but are no longer in the main experiment interface. GitHub artifact browsing is removed from the results page.

There is no migration. Existing saved results are not overwritten. A listed run reference is not proof of available data; link its actual imported study ID when known.
