# Codexis

Codexis maps Python, JavaScript and TypeScript file dependencies and shows the source line behind each link. It reads source files without executing the analyzed project.

## Setup

Use standard CPython 3.12 or newer. From the project directory, create and activate a virtual environment, then install the project and test dependencies.

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
~~~

On macOS or Linux, activate with `source .venv/bin/activate`. Tree-sitter grammar wheels are available for common CPython platforms. Some alternative Python builds may need a C compiler.

## Run

~~~powershell
python -m codexis samples/cycle
python -m codexis samples/scripts
python -m codexis C:\path\to\project
~~~

The report lists internal links with line numbers, external and unresolved imports, and cycles. A syntax or file-reading error is reported while analysis continues. Exit codes are 0 for a completed analysis, 1 for file errors, and 2 for invalid input or a project-level error.

## Tests

~~~powershell
python -m pytest
~~~

## Python resolution

The supplied folder is the import root. If it contains an `__init__.py`, its name is included in module names. Package directories and namespace package paths are inferred from Python file paths. Relative imports are resolved from the containing package. A from-import links to a matching submodule when present, otherwise to the base module if found. Static analysis cannot determine whether a name is a runtime attribute.

Standard-library imports are classified as external. Unknown absolute imports are listed as unresolved because their origin cannot be established from the source tree alone. When a Python module name maps to both a file and a package, imports using that
name are listed under Ambiguous imports with both candidate paths. Analysis
continues for other imports.

A conventional `src/` directory is treated as a Python import root. Both
`from app import x` and `from src.app import x` can resolve to the same files. In a directory without
`__init__.py`, an import or from-import matching a sibling file is marked `inferred`.
Imports resolved from the project root are not marked inferred. Package
initializers are included in links for resolved Python imports. Repeated links are
collapsed, with additional source lines retained as evidence.

Imports guarded by `typing.TYPE_CHECKING` or an imported alias are labeled
`TYPE_CHECKING` and excluded from runtime cycle detection. If the same link also
has a runtime import, the runtime link takes precedence.

## JavaScript and TypeScript resolution

Tree-sitter parses `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts` and `.cts` files. Static imports, re-exports, literal `require` and `import` calls, and TypeScript import assignments are recognized.

Relative paths are checked as written, then with supported extensions and directory index files. A missing `.js`, `.mjs` or `.cjs` target can resolve to the corresponding TypeScript source. Extension and index candidates are tried in the order defined in `codexis/script_resolve.py`.

Node built-ins and packages declared in an ancestor `package.json` are reported as external. Unknown package names and missing relative targets are unresolved. Dotted names such as `./user.service` are checked with script extensions.

The nearest `tsconfig.json` can define `compilerOptions.baseUrl` and `paths`, including wildcard mappings and fallback targets. JSON comments and trailing commas are supported. Configuration inheritance and package export maps are outside the current resolver. Literal backtick imports and requires are supported when they contain no substitutions. Computed imports and escaped module specifiers remain unsupported.

Type-only TypeScript imports, re-exports and type queries are labeled and excluded from runtime cycles. Mixed type and value imports remain runtime links.

## Scope

Discovery skips Git metadata, common virtual environments, directories containing `pyvenv.cfg`, Python caches, `node_modules`, `dist`, `build` and `.next`. Directory symlinks are not followed. Python and script modules are resolved within their own languages. DFS reports cycles encountered on back edges and does not enumerate every possible simple cycle.

## API (local only)

```powershell
pip install -e ".[test]"
python -m uvicorn codexis.api:app --reload
```

Open http://127.0.0.1:8000/docs to try it.

- `GET /health`
- `GET /samples/cycle/graph` and `GET /samples/scripts/graph`
- `POST /analyze` with `{"url": "https://github.com/owner/repo"}`

Only public repositories are supported. The code is downloaded as an archive into a temporary folder, never executed, and deleted afterwards. Links in the archive are ignored.

Limits: 20 MB download, 100 MB unpacked, 20,000 entries, 2,000 source files, 60 seconds each for download and analysis, one analysis at a time. Files over 1 MB are skipped and listed under `skipped`.

| Status | Meaning |
|---|---|
| 400 | Not a `https://github.com/owner/repo` link |
| 404 | Repository missing, private or empty |
| 413 | A size or count limit was exceeded |
| 422 | Analysis failed |
| 429 | GitHub rate limit, or another analysis is running |
| 502 | GitHub or archive problem |
| 504 | Time limit reached |

Do not expose this API to the internet yet. It has no login or per-user rate limiting.
## Local web workspace

Run both commands from the project root in separate terminals. Start the API first.

~~~powershell
.\.venv\Scripts\python.exe -m uvicorn codexis.api:app --host 127.0.0.1 --port 8000
~~~

In another terminal, install the web dependencies and start the local UI.

~~~powershell
npm.cmd --prefix web ci
npm.cmd --prefix web run dev
~~~

Open http://localhost:3000. Web checks are available with `npm.cmd --prefix web test`,
`npm.cmd --prefix web run typecheck` and `npm.cmd --prefix web run build`.

The web app defaults to `http://127.0.0.1:8000` for the API. To use another
address, copy `web/.env.example` to `web/.env.local` and edit
`CODEXIS_API_URL`. Restart the web app after changing the value.

~~~powershell
Copy-Item web/.env.example web/.env.local
~~~

### Explore the graph

Enter a public GitHub repository URL and select Analyze. Select a graph node or
file to see its imports, incoming links and the source lines that prove them.
Select a linked filename in the details panel to inspect that file.

Search the sidebar by filename or path. Select a cycle or unresolved import
to highlight its files in the graph, then use Clear highlight to reset it.
Folders are expandable and start collapsed for projects with more than 100 files.

Use Tab to move between controls. Focus the graph and use arrow keys to pan,
plus or minus to zoom, 0 to fit, and Escape to clear the selected file.
The file list provides keyboard access to every node. On narrow screens the
graph, sidebar and details appear in a vertical layout.

### 3D view

Choose 3D above the graph to explore runtime dependency layers. Importers sit
above their dependencies, and files in a cycle share a layer. Type-only links
do not affect depth. Larger nodes have more incoming links. Use the view toggle
to return to the 2D graph.

Drag to rotate, scroll to zoom and right-drag to pan. Fit restores the view.
For keyboard navigation, Tab to the 3D graph and use the arrow keys to rotate,
Shift + arrows to pan, plus or minus to zoom, 0 to fit and Escape to clear the
selection. Browse nodes provides buttons for selecting files and expanding
folders. Collapse folders returns expanded folders to their grouped view.
Search and cycle selections reveal the relevant folders automatically.

Projects with more than 100 files start with folders collapsed. If WebGL is
unavailable or its context is lost, the workspace returns to 2D. The background
respects the system's reduced-motion preference.

## Local protections

- The web app and API listen on this computer only, and accept only `localhost` or `127.0.0.1` as host names. Set `CODEXIS_ALLOWED_HOSTS` (comma separated) to change this for deployment.
- The web relay accepts only JSON from the app's own page.
- A repository may have at most 100,000 imports and produce a 10 MB result.
- There is no rate limit or hard memory limit yet. Add both before deploying.
