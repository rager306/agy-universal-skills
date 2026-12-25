---
name: codebase-memory
description: Use codebase-memory-mcp for structural code intelligence across any project. Use when exploring architecture, finding symbols, tracing callers/callees, running impact analysis, searching code with graph context, querying Cypher, managing ADR memory, or indexing repositories. Skip for plain text, YAML, or Markdown searches.
compatibility: Requires the codebase-memory-mcp MCP server configured in the active harness (Antigravity, oh-my-pi, Claude Code, or MCP-compatible client).
license: MIT
---

# Codebase Memory (`codebase-memory-mcp`)

Use the `codebase-memory-mcp` MCP server as a project-agnostic code knowledge graph for structural discovery, symbol lookup, call tracing, impact analysis, architecture overview, Cypher queries, ADR memory, and runtime trace ingestion.

- **Antigravity:** Invoke lazy-loaded tools via `call_mcp_tool(ServerName="codebase-memory-mcp", ToolName="...", Arguments={...})`.
- **Claude Code / `oh-my-pi` (`omp`) / eager MCP hosts:** Call the exposed qualified MCP tools directly (e.g., `codebase-memory-mcp:search_graph`, `codebase-memory-mcp:trace_path`).

## Essential Principles

- Always discover the active project name instead of hardcoding one. Call `list_projects` first, or index the current repository with `index_repository` if missing.
- Prefer graph tools for structural questions: symbol discovery, callers/callees, dependencies, impact, dead code, high fan-in/fan-out, architecture, and cross-service relationships.
- Use built-in `read_file` (or `read` in `omp` / `Read` in Claude Code) when you need exact file content outside a graph snippet; do not use shell commands just to display files.
- If project instructions require another impact tool (such as GitNexus) before edits, obey that requirement. `codebase-memory-mcp` supplements those checks and does not override project hard rules.
- For source snippets: `search_graph` first, then `get_code_snippet` with the exact `qualified_name`. Short names can be ambiguous.
- For broad results, check `has_more`, `total`, `offset`, and `limit`; do not assume the first page is complete.
- For text content search, use `search_code`; for structural code discovery, use `search_graph`.
- Do not use `manage_adr` to overwrite repository ADRs unless the user explicitly asked to update MCP ADR memory.

## Quick Start

1. Find or create the project index:

```text
call_mcp_tool(ServerName="codebase-memory-mcp", ToolName="list_projects", Arguments={})
call_mcp_tool(ServerName="codebase-memory-mcp", ToolName="index_repository", Arguments={"repo_path":"/path/to/repo","mode":"full"})
```

2. Use the discovered project name in all subsequent calls:

```text
call_mcp_tool(ServerName="codebase-memory-mcp", ToolName="search_graph", Arguments={"project":"<project>","query":"router handler","limit":10})
```

## Tool Matrix

| Question | Preferred Tool |
| --- | --- |
| What projects are indexed? | `list_projects` |
| Is this project ready? | `index_status` |
| Index this repository | `index_repository` |
| Architecture overview | `get_architecture` |
| Graph labels and edges | `get_graph_schema` |
| Find function/class/route by concept | `search_graph(query=...)` |
| Find symbol by regex/name | `search_graph(name_pattern=...)` |
| Find text pattern | `search_code(pattern=...)` |
| Read a function/class body | `get_code_snippet(qualified_name=...)` |
| Who calls X? | `trace_path(direction="inbound")` |
| What does X call? | `trace_path(direction="outbound")` |
| Full call context | `trace_path(direction="both")` |
| Data-flow trace | `trace_path(mode="data_flow")` |
| Cross-service trace | `trace_path(mode="cross_service")` |
| Impact of git changes | `detect_changes` |
| Custom graph analysis | `query_graph` |
| Store/read MCP ADR memory | `manage_adr` |
| Add runtime traces | `ingest_traces` |

## Workflows

### Discover or Index Project
1. Call `list_projects`.
2. Match by current repository path when possible, not by guesswork.
3. If the current repo is missing, call `index_repository` with `repo_path` set to the active workspace root.
4. Check `index_status` after completing independent work (never poll in a tight loop).
5. Remember the project name for subsequent calls in the current task.

### Explore Architecture
1. `get_architecture(project, aspects=["all"])` for overview.
2. `get_graph_schema(project)` to learn labels/edges actually present.
3. `search_graph(query="<concept>", limit=10)` for relevant symbols.
4. `get_code_snippet` only for selected high-value symbols.
5. Summarize packages, entry points, important flows, and uncertainty.

### Find and Read Symbol
1. `search_graph(project, query="<concept>", label="Function" or "Class", limit=10)` or `name_pattern`.
2. Inspect returned `qualified_name`, `file_path`, and `start_line`.
3. Call `get_code_snippet(project, qualified_name="...")`.
4. If ambiguous, narrow by `file_pattern`.

### Trace Impact
1. Find the exact symbol with `search_graph`.
2. Call `trace_path(project, function_name="<qualified_or_exact_name>", direction="both", depth=3, risk_labels=true)`.
3. For changes, call `detect_changes(project, scope="all" or "staged", depth=2)`.
4. Report direct callers/callees, risk labels, and affected areas.

### Quality Analysis
Use `search_graph` (`max_degree: 0`, `min_degree: 10`) or `query_graph` with Cypher (`LIMIT` required for broad queries). Prefer Cypher for edge-specific queries like `HTTP_CALLS`.

## Gotchas

- `semantic_query` must be an array of keyword strings, not a single string.
- `search_graph` has pagination; inspect `has_more` and use `offset`.
- `search_code` has no `offset`; narrow the query or raise `limit`.
- `query_graph` can return many rows; always include `LIMIT` or `max_rows`.
- `trace_path` works best with exact or qualified names; generic names like `main` can be ambiguous.
