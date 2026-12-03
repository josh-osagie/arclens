import { useEffect, useRef, useState } from "react";
import { openCommandPalette } from "./features/command-palette/CommandPalette";
import { humanizeAreaIdentity } from "./humanSemantics";
import { InsightsBadge } from "./InsightsBadge";
import type { AtlasGraphNode, GraphInsight } from "./types";

export type BreadcrumbTrailItem = {
  scopeKey: string;
  label: string;
  sublabel?: string;
  isCurrent: boolean;
};

type BridgeInfo = {
  fromDomain: string;
  count: number;
};

type Props = {
  projectName?: string;
  totalNodes: number;
  totalEdges: number;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isBuilding: boolean;
  canStepBack: boolean;
  trailItems: readonly BreadcrumbTrailItem[];
  hasFocusedStory: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  bridgeInfo: BridgeInfo | null;
  onClearBridge: () => void;
  searchLower: string;
  matchCount: number;
  primaryEntry: { name: string; fileLabel: string } | null;
  insights?: GraphInsight[];
  allNodes: AtlasGraphNode[];
  onInsightClick: (insight: GraphInsight) => void;
  onTraceFromEntry: () => void;
  onStepBack: () => void;
  onSelectTrailItem: (scopeKey: string) => void;
  walkthroughActive?: boolean;
  canStartWalkthrough?: boolean;
  onToggleWalkthrough?: () => void;
};

function SidebarToggleIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <rect
        x="2"
        y="2.5"
        width="12"
        height="11"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path d="M6 2.5v11" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function WalkthroughPlayIcon() {
  return (
    <svg
      className="viewer-header__pill-icon"
      viewBox="0 0 12 12"
      width="11"
      height="11"
      aria-hidden="true"
    >
      <path d="M3 2.2v7.6L9.5 6 3 2.2Z" fill="currentColor" />
    </svg>
  );
}

const GITHUB_ISSUES_BASE = "https://github.com/josh-osagie/arclens/issues";

function BugIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M5.5 5.5A2.5 2.5 0 0 1 8 3a2.5 2.5 0 0 1 2.5 2.5M4.5 6.5h7v3.25a3.5 3.5 0 0 1-7 0V6.5Zm-2.5 1h2.5m7 0H14M2.5 11l2-1m7 0 2 1M3 4.5l2 1.5m6 0 2-1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function buildBugReportUrl(totalNodes: number, totalEdges: number): string {
  const body = [
    "### What happened?",
    "",
    "",
    "### Steps to reproduce",
    "1. ",
    "",
    "### Environment",
    `- Graph size: ${totalNodes} elements, ${totalEdges} relationships`,
    `- OS / Browser: `,
  ].join("\n");
  const params = new URLSearchParams({
    labels: "bug",
    title: "Bug: ",
    body,
  });
  return `${GITHUB_ISSUES_BASE}/new?${params.toString()}`;
}

function BugMenu({
  totalNodes,
  totalEdges,
}: {
  totalNodes: number;
  totalEdges: number;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="viewer-header__bug-wrap" ref={menuRef}>
      <button
        type="button"
        className={`viewer-header__icon-btn${open ? " viewer-header__icon-btn--active" : ""}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Report a bug or open an issue"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Report a bug or open a GitHub issue"
      >
        <BugIcon />
      </button>

      {open && (
        <div className="viewer-header__bug-menu" role="menu">
          <a
            className="viewer-header__bug-item"
            role="menuitem"
            href={buildBugReportUrl(totalNodes, totalEdges)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <span className="viewer-header__bug-item-title">Report a bug</span>
            <span className="viewer-header__bug-item-sub">
              Open a pre-filled GitHub issue
            </span>
          </a>
          <a
            className="viewer-header__bug-item"
            role="menuitem"
            href={`${GITHUB_ISSUES_BASE}/new?labels=enhancement&title=Feature%3A+`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <span className="viewer-header__bug-item-title">
              Request a feature
            </span>
            <span className="viewer-header__bug-item-sub">
              Suggest an improvement
            </span>
          </a>
          <a
            className="viewer-header__bug-item"
            role="menuitem"
            href={GITHUB_ISSUES_BASE}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            <span className="viewer-header__bug-item-title">
              View all issues
            </span>
            <span className="viewer-header__bug-item-sub">
              github.com/josh-osagie/arclens
            </span>
          </a>
        </div>
      )}
    </div>
  );
}

export function ViewerHeader({
  projectName,
  totalNodes,
  totalEdges,
  sidebarOpen,
  onToggleSidebar,
  isBuilding,
  canStepBack,
  trailItems,
  hasFocusedStory,
  inspectorOpen,
  onToggleInspector,
  bridgeInfo,
  onClearBridge,
  searchLower,
  matchCount,
  primaryEntry,
  insights,
  allNodes,
  onInsightClick,
  onTraceFromEntry,
  onStepBack,
  onSelectTrailItem,
  walkthroughActive = false,
  canStartWalkthrough = false,
  onToggleWalkthrough,
}: Props) {
  const showBreadcrumbs =
    canStepBack || trailItems.length > 1 || Boolean(searchLower);

  return (
    <header className="viewer-header">
      <div className="viewer-header__left">
        <button
          type="button"
          className={`viewer-header__icon-btn${sidebarOpen ? " viewer-header__icon-btn--active" : ""}`}
          onClick={onToggleSidebar}
          aria-label={
            sidebarOpen ? "Hide explorer sidebar" : "Show explorer sidebar"
          }
          title={
            sidebarOpen ? "Hide explorer sidebar" : "Show explorer sidebar"
          }
        >
          <SidebarToggleIcon />
        </button>

        <div className="viewer-header__project">
          <span className="viewer-header__project-name">
            {projectName ?? "arclens"}
          </span>
          <span
            className="viewer-header__project-stats"
            title={`${totalNodes} analyzed elements · ${totalEdges} relationships`}
          >
            {totalNodes} elements
          </span>
        </div>
      </div>

      <div className="viewer-header__center">
        {showBreadcrumbs ? (
          <nav className="viewer-header__crumbs" aria-label="Explorer breadcrumb">
            {canStepBack && (
              <button
                type="button"
                className="viewer-header__back-btn"
                onClick={onStepBack}
                title="Step back to previous view (Esc)"
              >
                ← Back
              </button>
            )}

            {trailItems.map((item, idx) => (
              <span key={`${item.scopeKey}-${idx}`} className="viewer-header__crumb-group">
                {idx > 0 && (
                  <span className="viewer-header__sep" aria-hidden="true">
                    ›
                  </span>
                )}
                {item.isCurrent ? (
                  <span className="viewer-header__crumb viewer-header__crumb--current">
                    {item.label}
                    {item.sublabel && (
                      <span className="viewer-header__crumb-sub">
                        {" "}
                        · {item.sublabel}
                      </span>
                    )}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="viewer-header__crumb"
                    onClick={() => onSelectTrailItem(item.scopeKey)}
                    title={`Return to ${item.label}`}
                  >
                    {item.label}
                  </button>
                )}
              </span>
            ))}

            {bridgeInfo && (
              <button
                type="button"
                className="viewer-header__bridge-chip"
                onClick={onClearBridge}
                title="Click to show all items in this area"
              >
                <span>
                  {bridgeInfo.count} connected from{" "}
                  {humanizeAreaIdentity(bridgeInfo.fromDomain).title}
                </span>
                <span className="viewer-header__bridge-clear" aria-hidden="true">
                  · Show all ×
                </span>
              </button>
            )}

            {searchLower && (
              <>
                <span className="viewer-header__sep" aria-hidden="true">
                  ·
                </span>
                <span className="viewer-header__hint">
                  {matchCount} match{matchCount === 1 ? "" : "es"}
                </span>
              </>
            )}
          </nav>
        ) : (
          <div className="viewer-header__quickstart">
            {primaryEntry && (
              <button
                type="button"
                className="viewer-header__pill"
                onClick={onTraceFromEntry}
                title={`Start exploring from ${primaryEntry.name} (${primaryEntry.fileLabel})`}
              >
                From entry
              </button>
            )}
            {onToggleWalkthrough && canStartWalkthrough && (
              <button
                type="button"
                className="viewer-header__pill viewer-header__pill--primary"
                onClick={onToggleWalkthrough}
                title="Automatically walk through the architecture and pause at branches"
              >
                <WalkthroughPlayIcon />
                {walkthroughActive ? "Stop tour" : "Walkthrough"}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="viewer-header__right">
        {isBuilding && (
          <span className="viewer-header__building">updating…</span>
        )}

        {hasFocusedStory && (
          <button
            type="button"
            className={`viewer-header__pill${inspectorOpen ? " viewer-header__pill--primary" : ""}`}
            onClick={onToggleInspector}
            title="Show or hide code snippet, props, and technical metadata"
          >
            {inspectorOpen ? "Hide code" : "Code"}
          </button>
        )}

        {showBreadcrumbs && onToggleWalkthrough && canStartWalkthrough && (
          <button
            type="button"
            className={`viewer-header__pill${walkthroughActive ? " viewer-header__pill--primary" : ""}`}
            onClick={onToggleWalkthrough}
            title={
              walkthroughActive
                ? "Exit guided walkthrough"
                : "Walk through downstream architecture from here"
            }
          >
            <WalkthroughPlayIcon />
            {walkthroughActive ? "Stop tour" : "Walkthrough"}
          </button>
        )}

        <button
          type="button"
          className="viewer-header__pill"
          onClick={openCommandPalette}
          title="Search features, screens, & commands (⌘K)"
        >
          Search <kbd className="viewer-header__kbd">⌘K</kbd>
        </button>

        {insights && insights.length > 0 && (
          <InsightsBadge
            insights={insights}
            nodes={allNodes}
            onInsightClick={onInsightClick}
            placement="header"
          />
        )}

        <BugMenu totalNodes={totalNodes} totalEdges={totalEdges} />
      </div>
    </header>
  );
}
