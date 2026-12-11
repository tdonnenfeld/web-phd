# Research without AI

## Every working day

Open the Journal (the homepage) and write a short entry. Use a single daily note, in Obsidian or in the web journal.

```markdown
## Question
What am I trying to understand?

## Work
Dataset, experiment ID, Git revision, exact command.

## Results
What was measured? Link to the result study or source files.

## Interpretation
What does the evidence support? What remains uncertain?

## Next step
One concrete experiment or task.
```

For a result link, use /results?study=STUDY_ID. For a scientific question, use /experiments#E12 (substitute the actual ID). Record the real experiment date, not just the date the result was imported.

## Execute an experiment

Use the terminal and the documented commands in phd-experiments. Check the scientific Git revision and dataset checksum before running. For example, on Hefest:

```bash
cd ~/phd-experiments
bash experiment.sh list
bash experiment.sh slab 2 quick_4rows
bash experiment.sh status
```

Use the original revision for a resumed checkpoint. Never overwrite historical numerical evidence with a rerun.

## Store numerical results

The Results page has one explicit local import action. The existing supported result formats are documented in projection-storage.md and the phd-experiments result-storage guide. For a new supported study, copy its completed output directory to PHD_RESULTS_DIR on Palma (normally /opt/services/phd-data/results). Preserve the expected directory name, manifests, CSVs and figures. Do not copy incomplete output.

Then click Import local results. Inspect any error and check the directory structure. A new arbitrary CSV format is not automatically recognized. Unrecognized experimental outputs must be converted to an existing supported format, or linked as original files until a specific importer is added.

## Add a main experiment

Open src/lib/experiment-catalogue.ts and copy a neighboring experiment definition. Give it a stable ID, question, report references and the exact database study ID. Commit the change. There is no runtime registry or automatic experiment creation.

Update docs/FINDINGS.md in phd-experiments for scientific conclusions, and update the pinned report revision in web-phd when you want the new report displayed.

## What stays in each place

- Journal: chronology and interpretation.
- Scientific repositories: code, methodology, reviewed findings.
- Result storage and PostgreSQL: measurements and provenance.
- Raw datasets and large volumes: cluster storage.

Old runs remain accessible at /results/archive. Old web-launched jobs must be inspected directly in GitHub Actions; the notebook no longer launches or synchronizes jobs. Existing local bundles and database history are retained. Git history contains the former ZIP and Actions import implementation if recovery is needed.
