# Codexis

A tool that maps how the files in a codebase depend on each other, and shows the evidence for every link.

## Working rules
- Read this file and PROGRESS.md before starting.
- Do ONE task at a time, then stop and wait for review.
- Before coding, state your plan in a few lines and list the files you will touch.
- Add a failing test first, then make it pass. Never weaken a test.
- Run all tests and show the real output.
- No fake data or placeholder features.
- Never execute code from a repository being analyzed. Read and parse it only.
- Ask before adding a dependency or changing the architecture.
- Keep code simple. I must be able to understand and explain it.
- Never commit secrets. Use `.env` and keep it in `.gitignore`.
- Free tools and free tiers only.
- Work only in the single `codexis` project folder. No copies per phase.
- After each task, update PROGRESS.md.

## Status
- Phase 1 done: Python analysis
- Phase 2 done: JavaScript and TypeScript analysis
- Phase 3 done: local API and public GitHub import
- Phase 4 done: 2D graph UI
- Phase 5 setup complete: local API configuration and documentation
- Separate review fixes recorded in e3d79ec. Rate limiting, a hard memory limit and CodeQL remain before deployment.
- Phase 6, 3D view: in progress.
- Deployment and remaining security work come later. Deployment comes last.
- Next.js generates web/AGENTS.md. Ask before upgrading packages.

## Phase 3 (done): API and public GitHub import
No database, login, UI or AI in this phase.

| Task | Build | Done when |
|---|---|---|
| 3.1 | Harden the analyzer for untrusted input | Symlinked config files are not followed, and one bad or deeply nested file cannot stop a run |
| 3.2 | FastAPI app with a health check and JSON graph output | API results match the command line on the samples |
| 3.3 | Accept only `https://github.com/owner/repo` links | Other hosts, local paths and malformed links are rejected |
| 3.4 | Download into a temporary folder, without running hooks or fetching submodules | Path traversal and symlink tests pass, and the folder is always deleted |
| 3.5 | Limits on repository size, file count, file size and time | Each limit returns a clear error |
| 3.6 | Clear errors and README | Missing or private repositories and GitHub rate limits are explained |

Run the API locally only. Do not deploy it until phase 5.

## Phase 4 (done): 2D graph UI
UI goes in web/. Use Next.js, React, TypeScript, Cytoscape.js and Vitest
(including react-dom and type definitions). These are approved; ask before
adding anything else. The 3D dependencies are approved in Phase 6.
No AI, login, database or deployment in this phase.

Layout: top bar with repo link and Analyze; left sidebar with search, cycles
and unresolved imports; graph in the middle; file details on the right.
Design: dark, minimal, one accent colour, subtle borders, shared colour, font
and spacing values. No glass effects or stat cards. The CSS starry background
described in Phase 6 is approved.
Show repository file names and code as plain text only, never as HTML.

- 4.1 Add each import line's text (max 200 characters) to the API output.
  Remove the old "pending review and push" note in PROGRESS.md.
- 4.2 Set up web/ with the layout, connected to the local API. Add
  web/node_modules and web/.next to .gitignore. Slow analyses must not be
  cut off.
- 4.3 Repo link input with loading, empty and error states.
- 4.4 2D graph with zoom, pan and link direction, matching the CLI.
- 4.5 File details: imports, imported by, and the line proving each link.
- 4.6 Sidebar search, cycles and unresolved imports, highlighting the graph.
- 4.7 Folder grouping, collapsed by default on large repos.
- 4.8 Keyboard use, narrow screens and README.

## Phase 6 (current): 3D view
Approved additions are three, @react-three/fiber and @react-three/drei.

- A. Pure depth layers with tests. Runtime importers sit above their imports
  by longest path. Files in a cycle share a layer. Ignore type-only links.
- B. Add a 3D/2D toggle. Show layer planes and labels, directed arrows, file
  names, incoming-link node sizes, faded unlinked files and highlighted cycles.
  Support rotate, zoom, pan and fit.
- C. Select nodes in the existing file details panel and highlight links with
  line numbers. Support sidebar search and highlighting in 3D.
- D. For more than 100 files, show folders first and expand on click.
- E. Add a CSS-only dark navy starry background with faint purple and teal
  glows, slowly falling and twinkling stars, occasional shooting stars, and
  readable translucent panels. Respect reduced motion.
- F. Fall back to 2D without WebGL. Respect reduced motion, support keyboard
  use and update the README.

Show file names as plain text. Commit each task locally. Stop after C for review.

## Later work (do not start until I say)
- Remaining security work, then deployment last.
- AI assistant, login, private repositories and Java support remain planned.
