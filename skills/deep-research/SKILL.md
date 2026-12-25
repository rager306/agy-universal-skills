---
name: deep-research
description: >-
  Conduct deep, multi-agent web and literature research by spawning parallel
  subagents across available search MCPs (keenable, exa, jina, tavily, 2brain)
  or built-in search_web, verifying primary sources, and synthesizing a cited
  report. Use for broad surveys, multi-angle investigations, or comparisons;
  skip for simple factual lookups.
compatibility: Works out of the box with built-in search_web / web_search; automatically leverages keenable, exa, jina, tavily, and 2brain MCP servers when enabled in Antigravity or oh-my-pi.
license: Apache-2.0
metadata:
  author: Google Gemini (adapted for multi-MCP Antigravity)
  upstream: "google-gemini/demolab/skills/deep-research"
  version: "1.1.2"
---

# Deep Research (Multi-MCP Antigravity Edition)

Act as a lead researcher orchestrating parallel, read-only subagents to investigate a complex topic across primary web, technical, and academic sources, then synthesize a grounded, cited report.

## Pre-Flight Scope Gate

Do not launch multi-agent research for simple single-fact lookups, syntax questions, or quick doc checks — answer those directly with one targeted search.

Use this workflow for:
- Broad landscape surveys, state-of-the-art reviews, or competitive comparisons.
- Multi-angle investigations (architecture, benchmarks, pricing, recent regressions, academic literature).
- High-stakes technical or product decisions requiring primary-source verification.

## Step 1 — Orient & Discover Available Search Tools

1. **Clarify only if genuinely ambiguous.** Do not stall with unnecessary questions when the goal is clear.
2. **Inventory active search backends.** Check which MCP servers are available in the current session (`keenable`, `exa`, `jina`, `tavily`, `2brain`) alongside built-in `search_web`. Only instruct workers to call servers that are actually present; never assume an unconfigured server exists.
3. **Recall prior vault knowledge & run a quick landscape probe (optional).**
   - If `2brain` MCP is enabled, check the local knowledge vault first (`tb_query` with `action: "search"` for conceptual recall and `action: "grep"` for exact identifiers, or `tb_search`/`tb_grep` in full-tools mode) so external research builds on prior notes, architecture decisions, and known constraints instead of rediscovering them.
   - If the external domain is unfamiliar or time-sensitive, run 1–2 fast orientation calls first (e.g., `keenable` `search_web_pages`, `tavily` `tavily_search`, `exa` `web_search_exa`, or `jina` `primer` for current date) so your decomposition uses exact entity names and versions.
4. **Decompose into non-overlapping tracks:**
   - Narrow or focused topic: answer directly or spawn at most **2** subagents.
   - Broad multi-angle topic: decompose into **3 to 5** non-overlapping sub-questions (cap at **2 to 3** on slow or high-effort reasoning models).
   - Assign each track a distinct angle, time window, source scope, primary MCP backend(s), and a strict budget of **8 to 12 tool calls**.

## Step 2 — Tool Routing Matrix (Pick the Sharpest Backend per Track)

Avoid duplicating identical queries across all four MCP servers. Route each track to the backend whose strengths fit its source type, and combine across tracks for independent cross-source verification:

| Need / Source Type | Primary MCP Tool(s) | Key Parameters & Cost Discipline |
| --- | --- | --- |
| **Fresh web, docs, release notes, domain-scoped queries** | `keenable`: `search_web_pages` -> `fetch_page_content` | Describe the ideal page in natural language; narrow with `site`, `exclude_domains`, and `published_after` (e.g. `"7d"`, `"30d"`, `"1y"` — never use `query_time` for recency). Keep `<= 5` concurrent calls per rate limit. Batch up to 20 URLs in `fetch_page_content` and pass `prompt` instead of raising `max_chars` (`max_age_hours: 0` for live reads). |
| **Semantic discovery, companies/people, structured synthesis** | `exa`: `web_search_exa` -> `web_fetch_exa`; `agent_run` (broad enrichment) | Pass both `query` (describing the ideal page; supports `category:company` / `category:people`) and `objective`. Cap `web_fetch_exa` with `maxCharacters`. Reserve `agent_run` (with `outputSchema` and bounded `effort`) for multi-step tables/enrichment — never single lookups; if still running, resume with `runId` alone rather than starting a duplicate run. |
| **Academic papers, PDFs, passage extraction, reranking** | `jina`: `search_arxiv`, `search_ssrn`, `search_web` -> `read_url`; `extract_pdf`, `sort_by_relevance`, `deduplicate_strings` | Pass arrays of up to 5 queries/URLs in one call for concurrency (`tbs`: `qdr:d\|w\|m\|y`). Always pass `question` (and `topk`) to `read_url` so only answering passages enter context; leave `ocr: false` unless HTML/text extraction fails (~40x token cost). For `extract_pdf` images in `>150K` sessions, inspect images inside the subagent and return text-only findings. |
| **News, protected pages, whole-site doc mapping/crawling** | `tavily`: `tavily_search` -> `tavily_extract`; `tavily_map` -> `tavily_crawl`; `tavily_research` | Use `topic: "news"` for current events and `search_depth: "advanced"` when `"basic"` misses; keep `include_raw_content: false` and read chosen URLs via `tavily_extract` (with `query`, `extract_depth: "advanced"` for protected sites or complex tables). Pair `tavily_map` with bounded `tavily_crawl` (`select_paths`, `max_depth`, `limit`) to survey one documentation site. Reserve `tavily_research` (`20 req/min`) for broad subtopics. *(Older Tavily servers may expose hyphenated names `tavily-search` / `tavily-extract`.)* |
| **Local knowledge vault, prior notes & internal decisions** | `2brain` (facade): `tb_query` (`search`, `grep`, `context`, `neighborhood`, `content`, `overview`) — or full-tools equivalents `tb_search`, `tb_grep`, `tb_context`, `tb_content` | Use `search` for ranked multi-term/conceptual BM25 lookup and `grep` for exact literal identifiers or error codes (`SEM-09`); expand linked notes via `context` / `neighborhood` and read full notes via `content` before citing exact claims. Keep research tracks strictly read-only (`tb_query` only; never call `tb_mutate` inside subagents). |
| **Zero-MCP fallback or local repo context** | Built-in `search_web` / `web_search` and `read_file` / `read` | Use whenever search MCP servers are unavailable or when correlating external research with local repository files. |

## Step 3 — Gather in Parallel (1x Quota, oh-my-pi & Standalone IDE Fallback)

- **Antigravity CLI / Desktop App / IDE extension (`invoke_subagent` available):**
  - Spawn all research tracks **in parallel in a single turn** using built-in subagents only — **never** define custom `agents/*.md` or call `define_subagent` (avoids legacy 4x Gemini quota on `agy 1.5.17–1.5.31` and `#2716` frontmatter `model:` override on `agy >= 1.5.32`). On `agy >= 1.6.0`, subagents run non-interactively (omit `ask_question`/`update_steps` inside worker briefs).
  - **Crucial subagent type rule:**
    - Use `invoke_subagent(TypeName="self", Model="flash", ...)` for tracks that invoke MCP servers (`keenable`, `exa`, `jina`, `tavily`, `2brain`), because `self` inherits `call_mcp_tool` at 1x standard quota. Explicitly instruct every `self` worker to stay **strictly read-only** (no file edits, no workspace writes, no `tb_mutate`, no mutating shell commands).
    - Use `invoke_subagent(TypeName="research", Model="flash", ...)` for tracks using only built-in `search_web` or read-only local codebase inspection (or when no search MCP servers are configured).
  - Do not poll subagents in a loop; end the turn cleanly and react as completions arrive.
- **oh-my-pi (`omp`, `task` tool available):**
  - Spawn parallel read-only tracks in one turn via `task` using bundled `scout` (fast `smol` tier) or `task` (read-only brief when MCP tools are required) and collect results before synthesizing.
- **Standalone Antigravity IDE fallback (no subagent spawning available):**
  - Inform the user briefly that parallel subagent spawning is unavailable, then execute each track sequentially inline using the same tool routing matrix, search budgets, and primary-source rules before synthesizing.

### Mandatory Subagent Brief Template

Include all five constraints in every worker prompt:
1. **Scope & angle:** Exact sub-question, date window, and target source types (e.g., official docs, release notes, GitHub issues, arXiv papers, benchmarks).
2. **Assigned tools:** Name the specific enabled MCP server(s) and exact tools to use (plus fallback if a tool errors or hits rate limits).
3. **Primary-source evidence rule:** Verify every key claim, version number, benchmark, price, or date against the primary source page (`fetch_page_content`, `web_fetch_exa`, `read_url`, or `tavily_extract`) rather than relying on search snippets. Include exact quotes or raw figures with clickable URLs and publication dates.
4. **Access-control & anti-bot boundary:** Never attempt to bypass CAPTCHAs, paywalls, or authentication walls; record gated sources as unresolved gaps.
5. **Budget & return format:** Hard cap of 8–12 tool calls. Return structured Markdown with: (a) verified findings with inline `[title](url)` citations and dates, (b) exact figures/quotes, (c) contradictions found across sources, and (d) remaining gaps if the budget runs out (never loop).

## Step 4 — Resolve Gaps, Cut Stragglers & Verify

1. **Avoid straggler stalls:** Read worker reports as they return. If the core tracks have finished and one worker stalls or exceeds its scope, terminate the stalled worker (`manage_subagents` `kill`) and proceed rather than waiting indefinitely.
2. **Cross-check contradictions:** When two sources disagree (e.g., outdated blog vs. recent release notes, or marketing claim vs. benchmark/issue tracker), run **at most one** targeted follow-up pass against primary documentation or authoritative issue trackers to settle the discrepancy.
3. **Optional independent verifier:** For high-stakes or data-heavy reports (financial, security, compliance, or architecture commitments), spawn one fresh verification subagent (`TypeName="self"` if MCP access is needed, `Model="inherit"`) to audit every cited number, version, and URL against primary sources before finalizing.

## Step 5 — Synthesize the Report

1. **Where to write:**
   - When a session Artifact Directory Path is available, write the full report as a markdown artifact (`deep-research-<topic-slug>.md`) and keep the chat reply to a concise pointer, the top-line summary, and key open decisions.
   - In headless/CLI runs without an artifact workflow (or when the user asks for an inline answer), return the report directly in chat.
2. **Report structure (Simplified Technical English, or the user's requested dialogue language):**
   - **Top-Line Summary:** Exactly 2 plain sentences stating the conclusion and strongest evidence.
   - **Key Findings:** Organized by decision axis or sub-question (not by raw search engine dump), with inline clickable citations `[source](url)`, publication/access dates, and exact figures or quotes from primary sources.
   - **Comparison / Synthesis Matrix:** Compact Markdown table when comparing options, tools, benchmarks, or trade-offs.
   - **Unresolved & Conflicting Evidence:** Brief explicit list of missing data, gated/unverified sources, or unresolved contradictions between primary sources (never hide gaps).
   - **Sources & Backends Used:** Compact footnote listing which search and knowledge backends contributed (for reproducibility).
3. **Optional durable vault capture (`2brain`):** Research tracks remain strictly read-only. Only after synthesizing and verifying the final report — and only when the user asks or confirms — save durable findings to `2brain` (following read-before-write `SEM-02` and preview/dry-run safety rules).
