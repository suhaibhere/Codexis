# Progress

**Current phase:** 6 complete
**Next task:** Review the Codebase Graph redesign

## Done

- Phase 1: Python discovery, AST imports, static resolution, dependency graph, DFS cycles, CLI and error reporting.
- Phase 2: JavaScript and TypeScript discovery and Tree-sitter parsing, including JSX and TSX.
- Phase 2: Static imports, re-exports, literal require and import calls, and TypeScript import assignments.
- Phase 2: Relative path resolution, extension and index lookup, Node built-ins and declared package reporting.
- Phase 2: Mixed-language sample, tests and README updates.

- Phase 3: hardened parsing, local FastAPI API, safe public GitHub import with limits and time-outs.
- Phase 4, 4.1: API dependency links include import text, capped at 200 characters per line.
- Phase 4, 4.2: Local Next.js workspace, shared styles and API connection. Slow requests have no client-imposed timeout.
- Phase 4, 4.3: Repository input, analysis loading, empty and error states, and local API relay.
- Phase 4, 4.4: Directed Cytoscape graph with zoom, pan, fit and file selection.
- Phase 4, 4.5: File details show outgoing and incoming links with all available import lines.
- Phase 4, 4.6: Search, cycles and unresolved imports can highlight matching graph files.
- Phase 4, 4.7: Nested folders can be expanded and collapse by default above 100 files.
- Phase 4, 4.8: Keyboard graph controls, skip link, narrow-screen layout and web usage documentation.
- Phase 5 setup: Configurable web API address, environment example and local startup instructions.
- Separate review, e3d79ec: Local-only access, same-page JSON relay, import, cycle and result limits, and Windows filename handling. Reported checks passed with 88 Python and 17 web tests.

## Before deployment

- Rate limiting, a hard memory limit and CodeQL remain.
- Deployment comes last.

## Decisions

- The CLI remains the interface.
- The approved dependencies are tree-sitter, tree-sitter-javascript and tree-sitter-typescript.
- Analyzed source files are never executed.
- Next.js generates web/AGENTS.md. Ask before upgrading packages.

## Known problems

- Runtime imports, escaped script module specifiers, package export maps are outside static resolution.
- Unknown Python packages and undeclared script packages are reported as unresolved.

## Python analyzer fixes

- 1: Support the src import root.
- 2: Mark sibling imports in non-package directories as inferred.
- 3: Include package initializer links.
- 4: Merge duplicate links while retaining source lines.
- 5: Label TYPE_CHECKING imports and exclude type-only links from runtime cycles.
- 6: Report ambiguous module candidates without stopping analysis.

Each fix was preceded by a failing test. The full suite passed with 25 tests.

Item 6 was interpreted as a collision between a Python module file and a package initializer.

## Additional analyzer fixes

- Support both src import spellings and sibling from-import inference.
- Keep project-root imports explicit.
- Resolve dotted script filenames and tsconfig path mappings.
- Exclude TypeScript type-only links from runtime cycles.
- Skip generated directories and read literal template imports.
- Retain additional line evidence in regression tests.

## Graph workspace visual polish

- Shortened graph labels while distinguishing files with the same name.
- Moved graph controls above the canvas and show line numbers on selected links.
- Kept the workspace panels independently scrollable and improved empty states.

- Increased initial graph fit size, arranged files in directed rows, and improved label and arrow visibility.

- Enlarged labels inside graph nodes and added spacing for compact directed layouts.

## Phase 6: 3D view

- A complete: Runtime dependency depth uses longest paths between strongly
  connected components. Cycle members share a layer and isolated files start at 0.
- B complete: Toggle between the existing 2D graph and a 3D view with
  layer planes, labels, directional arrows, cycle colours and orbit controls.
- C complete: Selecting 3D nodes opens the existing file details panel.
  Related links show line numbers and sidebar highlights apply in 3D.
- Task 1 complete: Canvas sprite labels, projected plane fitting, wider planes
  and the compact graph header.
- E complete: The supplied CSS sky is rendered behind the app and respects
  reduced motion.
- D complete: Large 3D graphs start with folders, combine links between
  collapsed folders and reveal folders for selected or highlighted files.
- F complete: WebGL failures and context loss return to 2D with a message.
  Keyboard controls cover camera movement, node selection and folder expansion.
  The README documents the controls and reduced-motion background.
- Phase 6 complete. Remaining security work and deployment await approval.

## Codebase Graph redesign

- Applied the supplied blueprint colours, typography and three-panel layout.
- Added repository search, folder shares from actual file line counts, cycle
  highlighting, transitive importer counts and JSON export.
- The workspace starts empty until a repository is analyzed. Existing graph
  views, import evidence and API routes remain available.
