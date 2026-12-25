---
name: clean-code
description: >-
  Review and refactor code for readability, maintainability, naming discipline,
  small focused functions, clean error boundaries, and unit test quality. Use
  when reviewing PRs for readability, refactoring complex functions, fixing code
  smells, debating comments/formatting, or improving test quality. Skip for
  pure performance profiling or algorithmic benchmarking.
license: MIT
metadata:
  author: wondelai
  version: "1.2.0"
---

# Clean Code Framework

Optimize code for the reader: names reveal intent, functions do one thing at one level of abstraction, error paths stay separate from business logic, and tests act as executable specs. Apply during code reviews, refactoring, and new feature design.

## Scoring Rubric (Goal: 10/10)

When auditing code, assign a 0–10 score and list concrete fixes needed to reach 10/10:

- **9–10:** Intention-revealing names, small focused functions, consistent error boundaries, clean behavioral tests.
- **7–8:** Mostly readable; minor naming ambiguities, a few oversized functions, or thin edge-case tests.
- **5–6:** Mixed quality; duplicated logic, unclear names, or inconsistent error handling.
- **1–4:** God functions/classes, magic numbers, hidden side effects, or missing/brittle tests.

## Six Disciplines (Load Only Needed References)

Read the matching reference file on demand before deep refactoring in that area:

### 1. Meaningful Names — [references/naming-conventions.md](references/naming-conventions.md)
- Reveal intent and scope: longer scopes demand fuller names; ban cryptic abbreviations and Hungarian/type prefixes.
- Pick one verb per concept across the codebase (never mix `fetch`, `retrieve`, and `get` for the same operation).
- Classes = responsibility nouns (`InvoiceGenerator`, not `InvoiceManager`); methods = action verbs; booleans = predicates (`isActive`, `canEdit`).

### 2. Functions & Abstraction — [references/functions-and-methods.md](references/functions-and-methods.md)
- Keep functions small, single-purpose, and at one level of abstraction (Step-Down Rule: callers read top-down into details).
- Prefer 0–2 parameters; group `>= 3` related parameters into a parameter object.
- Split boolean flag arguments (`render(isPrint)` -> `renderForPrint()` / `renderForScreen()`).
- Enforce Command-Query Separation: either mutate state or return a value, without hidden side effects.

### 3. Comments & Formatting — [references/comments-formatting.md](references/comments-formatting.md)
- Replace "what" comments with better names or extracted helpers; reserve comments for non-obvious *why* (invariants, RFCs, workarounds).
- Delete commented-out code and file-level journal comments; rely on git history and automated formatters.
- Keep related code vertically dense (caller near callee, variables near first use) and unrelated concepts separated.

### 4. Error Handling — [references/error-handling.md](references/error-handling.md)
- Separate error handling from the happy path; fail fast with operation + context in error messages.
- Avoid returning or passing `null`: return empty collections, typed `Option`/`Result`, or a Null Object / Special Case.
- Wrap third-party APIs at boundaries to translate vendor errors into domain errors; catch specific failure classes rather than swallowing generic exceptions.

### 5. Unit Testing — [references/testing-principles.md](references/testing-principles.md)
- Follow F.I.R.S.T. (Fast, Independent, Repeatable, Self-validating, Timely) and clear Arrange-Act-Assert structure.
- Name tests for scenario and expected behavior (`shouldRejectExpiredToken`, not `test1`); test one logical behavior per test.
- Keep test code clean with factories/builders and domain assertion helpers; never refactor without characterization tests first.

### 6. Code Smells & Targeted Refactoring — [references/code-smells.md](references/code-smells.md)
- Flag feature envy (move logic to the data owner), shotgun surgery (consolidate scattered changes), dead branches, magic numbers, and `>= 3` copy-paste duplicates.
- Refactor in small, verified steps; never mix structural refactoring with behavioral feature changes in the same step.

## Quick Diagnostic Checklist

| Check | If Failing | Action |
| --- | --- | --- |
| Can you understand each function from its name and signature? | Weak naming or mixed duties | Rename or extract sub-operations |
| Are functions under ~20 lines with shallow nesting? | Multi-responsibility or deep branches | Add guard clauses; extract named helpers |
| Are there zero commented-out blocks or redundant "what" comments? | Comment rot | Delete dead blocks; replace prose with clear symbols |
| Is error handling isolated from core logic with typed/contextual errors? | Tangled control flow or null checks | Wrap boundaries; return empty/Result/Null Object |
| Do tests cover error/boundary paths and run fast? | Fragile safety net | Add failure-path tests; isolate external I/O |
| Are magic numbers and `>= 3` duplicates eliminated? | Hidden intent and drift | Extract named constants and shared helpers |

## Common Mistakes to Flag in Reviews

- **"Clever" one-liners:** Expand into readable, debuggable named steps.
- **Generic catch blocks:** Swallowing unexpected bugs alongside expected errors — narrow the catch scope.
- **Null proliferation:** Replace repeated null checks with empty collections, `Optional`/`Result`, or Special Case objects.
- **God classes and premature optimization:** Split by Single Responsibility first; optimize only measured bottlenecks.
- **Refactoring without tests:** Add characterization tests before restructuring legacy code.
