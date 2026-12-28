# Codexis

Codexis maps Python file dependencies and shows the import line behind each link. It reads source files with Python's AST parser without executing the analyzed project.

## Run

Use Python 3.10 or newer. From this directory, run

```powershell
python -m codexis samples/cycle
python -m codexis C:\path\to\project
```

The report lists files, internal links with line numbers, external and unresolved imports, and cycles. A syntax or file-reading error is reported while analysis continues. Exit codes are 0 for a completed analysis, 1 for file errors, and 2 for invalid input or a project-level error.

## Tests

Install pytest in a virtual environment, then run

```powershell
python -m pip install pytest
python -m pytest
```

## Resolution rules

The supplied folder is the import root. If it contains an `__init__.py`, its name is included in module names. Package directories and namespace package paths are inferred from Python file paths. Relative imports are resolved from the containing package. A from-import links to a matching submodule when present, otherwise to the base module if found. Static analysis cannot determine whether a name is a runtime attribute.

Standard-library imports are classified as external. Unknown absolute imports, including third-party packages absent from the project, are listed as unresolved because their origin cannot be established from the source tree alone. Dynamic imports and runtime changes to import paths are outside this phase. A project with ambiguous module names is rejected.

Discovery skips Git metadata, common virtual environment directories, directories containing `pyvenv.cfg`, and Python caches. Directory symlinks are not followed. DFS reports cycles encountered on back edges. It does not enumerate every possible simple cycle.
