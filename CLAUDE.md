# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is Lensy?

Local-first codebase comprehension platform. Scans TypeScript/JavaScript projects using tree-sitter, builds a code graph (nodes = code entities, edges = relationships), persists to SQLite, and serves an interactive browser-based tree explorer. Code never leaves the user's machine.

See `lensy-plan.md` for the full product vision, milestone roadmap, and architectural decisions.

## Current State

**Milestone 0 ("Scan & See") is complete.** The end-to-end pipeline works: scan → store → serve → explore.

Implemented: file discovery, tree-sitter AST parsing, function/class/import/export visitors, graph building with `ts.resolveModuleName` for import resolution, SQLite persistence, Fastify REST API, React tree explorer UI with progressive disclosure, light/dark theme.

Not yet implemented: call graph edges (M1), flow tracing/flowcharts (M2), pattern detection (M3), LLM integration (V1), semantic search (V1), HTML export (V1), VS Code extension (V2). No test suite exists yet.

## Commands

```bash
pnpm install                          # Install all dependencies
pnpm build                            # Build all packages
pnpm test                             # Run all tests (vitest)
pnpm typecheck                        # Type-check all packages

# Single package
pnpm --filter @lensy/scanner build
pnpm --filter @lensy/ui build
pnpm --filter @lensy/store test

# Single test file
pnpm --filter @lensy/scanner exec vitest run src/visitors/function-visitor.test.ts

# End-to-end workflow (CLI must be built first)
pnpm --filter @lensy/cli build
node packages/cli/dist/index.js scan .              # Scan + auto-open browser
node packages/cli/dist/index.js scan . --no-view    # Scan without browser
node packages/cli/dist/index.js view                # View last scan (port 3847)

# UI dev server (proxies /api to localhost:3847)
pnpm --filter @lensy/ui dev
```

## Architecture

```
CLI (commander.js)
 ├─ scan command → Scanner → Graph Builder → Store → Server + open browser
 └─ view command → Store → Server + open browser

Scanner (@lensy/scanner)
 └─ file-discovery (fast-glob) → parser (tree-sitter) → visitors (function, class, import, export)

Graph Builder (@lensy/graph)
 └─ RawFileData[] → nodes + edges, import resolution via ts.resolveModuleName()

Store (@lensy/store)
 └─ SQLite (better-sqlite3) at .lensy/store.db, WAL mode, repository pattern with prepared statements

Server (@lensy/server)
 └─ Fastify: REST API + static UI serving + SPA fallback

UI (@lensy/ui)
 └─ React 19 + Tailwind 4 + Vite, tree explorer with progressive disclosure
```

### Package dependencies

```
cli → scanner, graph, store, server, ui
scanner → graph (types only)
store → graph (types only)
server → graph, store
ui → (standalone — communicates via REST)
```

### API endpoints (port 3847)

- `GET /api/graph` — full graph (nodes + edges + snapshot) for latest scan
- `GET /api/nodes/:id` — single node + its connected edges
- `GET /api/source?file=...&start=...&end=...` — source code range (path traversal protected)
- `GET /api/stats` — project statistics (counts by type)

### Core types (canonical source: `@lensy/graph`)

- **Node**: `{ id, type, name, filePath, startLine, endLine, parentId?, signature?, tags[], contentHash? }`
- **Edge**: `{ source, target, type, metadata? }`
- **NodeType**: `"file" | "function" | "class" | "method" | "variable" | "component"`
- **EdgeType**: `"contains" | "imports" | "extends" | "calls"`

Node IDs are deterministic SHA-256 hashes of `filePath::name::type`, truncated to 16 hex chars.

### How hierarchy works

Two sources combined into a tree:
1. **Directory tree** — virtual nodes derived from splitting file paths on `/` (not in graph data)
2. **Entity hierarchy** — via `parentId`: file → function/class/component, class → method

React components detected by heuristic: PascalCase function names become `type: "component"`.

### Static analysis pipeline (phased — from lensy-plan.md)

tree-sitter is the permanent AST parser (universal, 200+ language grammars). Import resolution uses the target language's compiler — for TS/JS that's `ts.resolveModuleName`. This phases up:

- **M0 (current)**: tree-sitter + ts.resolveModuleName → import edges only
- **M1 (next)**: + name matching on call_expression nodes → entity-to-entity call edges (~85%)
- **M2+**: + full TS compiler (checker.getSymbolAtLocation) → scope-resolved call graph (~98%)

### UI architecture

- `App.tsx` — manages `expandedIds: Set<string>` and `selectedNodeId` state
- `GraphExplorer.tsx` — exports `TreeExplorer`, renders directory/file/entity tree recursively
- `tree-utils.ts` — `buildDirectoryTree()` creates virtual directory nodes from flat file paths
- `TreeNode.tsx` — individual row component with type indicator, indentation, chevron
- `Sidebar.tsx` — sliding inspector panel (absolute positioned, needs `relative` parent)
- `NodeDetail.tsx` / `CodePreview.tsx` — inspector content (metadata + syntax-highlighted source)
- `useGraph()` fetches full graph once at startup; `useNode(id)` fetches details on demand
- Vite dev proxy: `/api` → `http://127.0.0.1:3847`
- Cytoscape.js is in package.json but not currently imported (reserved for M1+ graph view)

### Build tools

- **tsup** — bundles all library packages (ESM, ES2022 target). CLI adds shebang.
- **Vite** — builds the React UI. Tailwind via `@tailwindcss/vite` plugin.
- **TypeScript** 5.7, strict mode, bundler module resolution. Base config in `tsconfig.base.json`.
- **pnpm** workspaces with `workspace:*` protocol for inter-package deps.
- Native deps requiring build: `better-sqlite3`, `esbuild`, `tree-sitter`, `tree-sitter-javascript`, `tree-sitter-typescript`.

## Key design decisions

- **Local-first**: all data in `.lensy/store.db`, no cloud, no network calls
- **tree-sitter over oxc-parser**: multi-language support (200+ grammars) vs TS-only. CST visitors are more verbose but universal.
- **ts.resolveModuleName over oxc-resolver**: canonical TS resolution, already part of compiler needed in M2+, avoids throwaway dependency
- **Snapshot model**: each scan creates an immutable snapshot (diff/history support planned for V1.5)
- **Error resilience**: scanner continues on per-file failures, collects errors separately
- **Deterministic IDs**: SHA-256 hashing enables stable cross-scan tracking and future incremental updates
- **Content hashing**: infrastructure for incremental scans (not yet used)
- **Model-agnostic LLM**: three tiers planned — no LLM (default), Ollama (local), BYOK (user API key)
