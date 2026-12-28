# Codexis

Codexis maps Python, JavaScript and TypeScript file dependencies and shows the source line behind each link. It reads source files without executing the analyzed project.

## Setup

Use standard CPython 3.10 or newer. From the project directory, create and activate a virtual environment, then install the project and test dependencies.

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
