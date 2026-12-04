---
title: Roadmap
description: Planned and completed milestones for Arclens.
---

Arclens development is organized in phases. This page summarizes progress from `roadmap.md` at the repository root.

## Phase 1: Foundations

- [x] Parse a single TS file
- [x] Read import declarations
- [x] Read exports
- [x] Understand AST traversal

## Phase 2: Static analysis engine

Goal: extract architecture from code.

- [x] Detect React components
- [x] Detect hooks
- [x] Detect contexts
- [x] Detect services
- [x] Detect utilities

## Phase 3: Relationships

Goal: connect code together.

- [x] Imports
- [x] Uses (hook calls)
- [x] Renders (JSX)
- [x] Calls (general function call graph)
- [x] Exports

## Phase 4: Graph engine

Goal: generate graph data.

- [x] Build nodes
- [x] Build edges
- [x] Export JSON (slim export + pre-layout)

## Phase 5: Visualization

Goal: explore architecture.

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

## Phase 6: Intelligence

Goal: generate engineering insights.

- [x] Circular dependency detection (Pro)
- [x] Orphan detection
- [x] Highly coupled modules (Pro)
- [x] Largest components
- [x] Most imported / referenced modules (report + top connections)
- [x] Rules of Hooks violations
- [x] Component / hook naming hints

## Phase 7: Advanced

- [ ] Monorepo support
- [ ] Git integration
- [ ] AI explanations
- [ ] Impact analysis (`--focus` is a start; full impact UI pending)
- [ ] Architecture scoring
- [ ] Prop-flow edges (who passes what to whom)
- [ ] Incremental analyze / watch perf

## Phase 8: Editor integration

Goal: bring the graph into the editor as a thin shell over the CLI engine.

- [ ] VS Code extension (Marketplace + Open VSX for Cursor / Windsurf)
- [ ] Viewer in a Webview panel (shared `viewer/` build)
- [ ] Analyzer runs in a child process, never in the extension host
- [ ] Lazy activation + re-analyze on save
- [ ] Node → source navigation (open `file:line` from the graph)
- [ ] “Focus in Arclens” editor context menu (maps to `--focus`)
- [ ] Insights surfaced in the Problems panel
- [ ] “Pop out to browser” for large graphs

## Phase 9: Zero-friction adoption & AI ecosystem

Goal: eliminate the learning curve and serve as deterministic AST ground truth for engineers, CI pipelines, and AI coding assistants.

- [ ] **Arclens MCP server (`arclens mcp`)** — deterministic graph queries (`who_uses`, `blast_radius`, `find_cycles`, `component_tree`) for Claude Code, Cursor, and other AI tools
- [ ] **Transitive impact / blast-radius UI** — one-click "What breaks if I change this?" across 1st-hop, 2nd-hop, and affected screens/routes
- [ ] **Git diff blast radius (`arclens diff` + GitHub PR Action)** — automatic PR impact maps with zero learning curve (Pro / Team)
- [ ] **Verified architecture export (`arclens brief`)** — generate a compact, AST-verified `ARCHITECTURE.md` or AI context brief
- [ ] **Zero-config single command (`npx arclens`)** — auto-detect `./src`, analyze, and open the viewer with no flags required
- [ ] **Question-driven onboarding entry** — plain-English quick starts (*"Walk me through the app"*, *"What breaks if I change X?"*, *"Find architecture issues"*)

## Near-term focus

Based on open roadmap items, likely next investments include:

1. **Arclens MCP server (`arclens mcp`)** so AI coding assistants use exact AST graph truth
2. **Transitive impact / blast-radius UI** and `arclens diff` for PRs
3. **Zero-config `npx arclens`** and question-driven onboarding
4. **Incremental analyze & watch performance** for large codebases

Contributions welcome, see `CONTRIBUTING.md` in the repo root.
