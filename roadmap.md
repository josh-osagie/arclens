# Arclens Roadmap

## Phase 1 - Foundations

Milestones

- [x] Parse a single TS file
- [x] Read import declarations
- [x] Read exports
- [x] Understand AST traversal

---

## Phase 2 - Static Analysis Engine

Goal: Extract architecture from code.

Milestones

- [x] Detect React components
- [x] Detect hooks
- [x] Detect contexts
- [x] Detect services
- [x] Detect utilities

---

## Phase 3 - Relationships

Goal: Connect code together.

Milestones

- [x] Imports
- [x] Uses (hook calls)
- [x] Renders (JSX)
- [x] Calls (general function call graph)
- [x] Exports

---

## Phase 4 - Graph Engine

Goal: Generate graph data.

Milestones

- [x] Build nodes
- [x] Build edges
- [x] Export JSON (slim export + pre-layout)

---

## Phase 5 - Visualization

Goal: Explore architecture.

Milestones

- [x] React Flow viewer
- [x] Dagre / grid layout (CLI pre-layout + viewer fallback)
- [x] Search (subgraph mode for large graphs)
- [x] Node details panel
- [x] Highlight dependencies (selection dimming + path from entry)
- [x] Folder / module clustering
- [x] Fit / focus on selected node
- [x] Save & restore viewport
- [x] CLI insights in sidebar
- [x] Entry-point shortcut (“From entry”)
- [x] Helper lines when dragging nodes
- [x] Node toolbar (focus, copy name, copy path)
- [x] Draggable / resizable floating panels
- [x] Component props in details panel
- [x] Guided walkthrough mode (fork-pausing + Auto DFS traversal)

---

## Phase 6 - Intelligence

Goal: Generate engineering insights.

Milestones

- [x] Circular dependency detection (Pro)
- [x] Orphan detection
- [x] Highly coupled modules (Pro)
- [x] Largest components
- [x] Most imported / referenced modules (report + top connections)
- [x] Rules of Hooks violations
- [x] Component / hook naming hints

---

## Phase 7 - Advanced

- [ ] Monorepo support
- [ ] Git integration
- [ ] AI explanations
- [ ] Impact analysis (`--focus` is a start; full impact UI pending)
- [ ] Architecture scoring
- [ ] Prop-flow edges (who passes what to whom)
- [ ] Incremental analyze / watch perf

---

## Phase 8 - Editor Integration

Goal: Bring the graph into the editor as a thin shell over the CLI engine.

Milestones

- [ ] VS Code extension (Marketplace + Open VSX for Cursor / Windsurf)
- [ ] Viewer in a Webview panel (shared `viewer/` build via a host adapter: `fetch` vs `postMessage`)
- [ ] Analyzer runs in a child process (never in the extension host)
- [ ] Lazy activation (`onCommand` only) + re-analyze on save via `onDidSaveTextDocument`
- [ ] Node → source navigation (open `file:line` from the graph)
- [ ] “Focus in Arclens” editor context menu (maps to `--focus`)
- [ ] Insights surfaced in the Problems panel
- [ ] “Pop out to browser” for large graphs

---

## Phase 9 - Zero-Friction Adoption & AI Ecosystem

Goal: Eliminate the learning curve and position Arclens as deterministic AST ground truth for both engineers and AI coding assistants (addressing "why not just ask Claude?" and "I don't want to learn another tool").

Milestones

- [ ] **Arclens MCP server (`arclens mcp`)** — expose deterministic graph queries (`who_uses`, `blast_radius`, `find_cycles`, `component_tree`) to Claude Code, Cursor, and Antigravity for zero-hallucination, low-token codebase answers
- [ ] **Transitive impact / blast-radius UI** — one-click "What breaks if I change this?" highlighting 1st-hop, 2nd-hop, and affected screens/routes with 100% AST certainty
- [ ] **Git diff blast radius (`arclens diff` + GitHub PR Action)** — post exact affected screens, hooks, and new cycles directly in PR comments with zero UI learning curve (Pro / Team)
- [ ] **Verified architecture export (`arclens brief`)** — generate a compact, zero-hallucination `ARCHITECTURE.md` / AI context snapshot straight from the AST
- [ ] **Zero-config single command (`npx arclens`)** — auto-detect `./src`, analyze, and open the viewer with no flags to memorize
- [ ] **Question-driven onboarding entry** — plain-English quick starts (*"Walk me through the app"*, *"What breaks if I change X?"*, *"Find architecture issues"*) instead of graph-tool jargon
