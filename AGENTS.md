# Read this first

The scientific definition of an experiment is a plain object in src/lib/experiment-catalogue.ts.
The Results page reads PostgreSQL; StudyExplorer shows one stored study at a time.
ScientificPlot is the generic numerical plot. RDCurves is the specialized reconstruction RD view.
GitReport displays a pinned Markdown document. It never writes to Git.

Result import is separate from display. study-import.ts and projection-study-import.ts validate and store results.
Existing run and Palma APIs remain for historical compatibility. Do not build a new scheduler in the web app.
Do not delete database tables or weaken path, checksum, authentication or size checks just to shorten code.

Prefer ordinary named functions, direct conditionals, small modules with one purpose, and readable formatting.
Avoid registry-of-registries, runtime plugin discovery, premature generalization and multiple UI implementations of the same view.
