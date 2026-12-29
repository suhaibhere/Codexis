# Progress

**Current phase:** 4 in progress
**Next task:** 4.5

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

## Decisions

- The CLI remains the interface.
- The approved dependencies are tree-sitter, tree-sitter-javascript and tree-sitter-typescript.
- Analyzed source files are never executed.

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
