import type { AtlasGraphNode } from "./types";
import {
  WALKTHROUGH_DWELL_MS,
  type WalkthroughBranchOption,
  type WalkthroughState,
} from "./walkthroughEngine";

type NearestFork = {
  nodeId: string;
  name: string;
  remainingCount: number;
};

type Props = {
  state: WalkthroughState;
  currentNode: AtlasGraphNode | null;
  nearestFork: NearestFork | null;
  onChooseBranch: (nodeId: string) => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onTogglePlay: () => void;
  onToggleAuto: () => void;
  onJumpToFork: (forkNodeId: string) => void;
  onToggleLowLevel: () => void;
  onExit: () => void;
};

function statusCopy(status: WalkthroughState["status"]): {
  label: string;
  tone: string;
} {
  switch (status) {
    case "playing":
      return { label: "Auto-walking", tone: "playing" };
    case "awaiting-choice":
      return { label: "Fork — choose branch", tone: "fork" };
    case "leaf":
      return { label: "End of branch", tone: "leaf" };
    case "paused":
      return { label: "Paused", tone: "paused" };
    case "complete":
      return { label: "Tour complete", tone: "leaf" };
    default:
      return { label: "", tone: "idle" };
  }
}

function branchDepthLabel(option: WalkthroughBranchOption): string {
  if (option.nextCount === 0) return "leaf";
  return `${option.nextCount} next`;
}

export function WalkthroughBar({
  state,
  currentNode,
  nearestFork,
  onChooseBranch,
  onStepForward,
  onStepBack,
  onTogglePlay,
  onToggleAuto,
  onJumpToFork,
  onToggleLowLevel,
  onExit,
}: Props) {
  if (state.status === "idle" || !currentNode) return null;

  const badge = statusCopy(state.status);
  const canStepBack = state.path.length > 1;
  const isLinear = state.choices.length === 1;
  const singleNext = isLinear ? state.choices[0]! : null;
  const nextAutoChoice = state.autoExplore
    ? (state.choices.find((choice) => !choice.alreadyExplored) ?? null)
    : singleNext;
  const showPlayAndNext =
    (isLinear || state.autoExplore) && state.status !== "complete";
  const showAutoPreview =
    (isLinear && state.status === "playing") ||
    (state.autoExplore && state.status === "playing");
  const showBranches =
    !(state.autoExplore && state.status === "playing") &&
    (state.status === "awaiting-choice" ||
      (state.status === "paused" && state.choices.length >= 2));
  const showLowLevelToggle =
    state.hiddenLowLevelCount > 0 || state.includeLowLevel;
  const dwellKey = `${currentNode.id}-${state.path.length}-${Object.values(state.exploredByFork).reduce((sum, list) => sum + list.length, 0)}`;

  return (
    <section
      className="walkthrough-bar"
      aria-label="Guided architecture walkthrough"
    >
      <div className="walkthrough-bar__header">
        <div className="walkthrough-bar__title-group">
          <span
            className={`walkthrough-bar__status walkthrough-bar__status--${badge.tone}`}
          >
            {badge.label}
          </span>
          <strong className="walkthrough-bar__node">{currentNode.name}</strong>
          <span className="walkthrough-bar__step">
            Step {state.path.length}
          </span>
        </div>

        <div className="walkthrough-bar__controls">
          <button
            type="button"
            className="walkthrough-bar__btn"
            onClick={onStepBack}
            disabled={!canStepBack}
            title="Step back (←)"
          >
            ← Back
          </button>

          <button
            type="button"
            className={`walkthrough-bar__btn${state.autoExplore ? " walkthrough-bar__btn--primary" : ""}`}
            onClick={onToggleAuto}
            title="Automatically walk through every branch without pausing at forks"
          >
            {state.autoExplore ? "Auto: On" : "Auto"}
          </button>

          {showPlayAndNext && (
            <>
              <button
                type="button"
                className="walkthrough-bar__btn"
                onClick={onTogglePlay}
                title="Play or pause auto-walk (Space)"
              >
                {state.status === "playing" ? "Pause" : "Resume"}
              </button>
              <button
                type="button"
                className="walkthrough-bar__btn walkthrough-bar__btn--primary"
                onClick={onStepForward}
                title="Advance to next step (→)"
              >
                Next →
              </button>
            </>
          )}

          {nearestFork &&
            state.status !== "leaf" &&
            state.status !== "complete" && (
              <button
                type="button"
                className="walkthrough-bar__btn"
                onClick={() => onJumpToFork(nearestFork.nodeId)}
                title={`Return to fork ${nearestFork.name}`}
              >
                ↩ {nearestFork.name}
              </button>
            )}

          <button
            type="button"
            className="walkthrough-bar__btn walkthrough-bar__btn--ghost"
            onClick={onExit}
            title="Exit walkthrough (Esc)"
          >
            Exit ×
          </button>
        </div>
      </div>

      {(isLinear || showAutoPreview) && (
        <div className="walkthrough-bar__linear">
          <div className="walkthrough-bar__linear-copy">
            {nextAutoChoice ? (
              <span>
                Next step: <strong>{nextAutoChoice.name}</strong>{" "}
                <span className="walkthrough-bar__muted">
                  ({nextAutoChoice.roleLabel} ·{" "}
                  {branchDepthLabel(nextAutoChoice)})
                </span>
              </span>
            ) : nearestFork ? (
              <span>
                Branch complete · returning to{" "}
                <strong>{nearestFork.name}</strong>{" "}
                <span className="walkthrough-bar__muted">
                  ({nearestFork.remainingCount} remaining)
                </span>
              </span>
            ) : (
              <span className="walkthrough-bar__muted">Finishing tour…</span>
            )}
          </div>
          {state.status === "playing" && (
            <div className="walkthrough-bar__dwell" aria-hidden="true">
              <div
                key={dwellKey}
                className="walkthrough-bar__dwell-fill"
                style={{ animationDuration: `${WALKTHROUGH_DWELL_MS}ms` }}
              />
            </div>
          )}
        </div>
      )}

      {showBranches && (
        <div className="walkthrough-bar__branches">
          <p className="walkthrough-bar__prompt">
            This node branches into {state.choices.length} paths. Pick where to
            continue:
          </p>
          <div className="walkthrough-bar__branch-grid atlas-scroll">
            {state.choices.map((option, idx) => (
              <button
                key={option.nodeId}
                type="button"
                className={`walkthrough-bar__branch${option.alreadyExplored ? " walkthrough-bar__branch--explored" : ""}`}
                onClick={() => onChooseBranch(option.nodeId)}
                title={option.relationSentence}
              >
                <div className="walkthrough-bar__branch-top">
                  <span className="walkthrough-bar__branch-name">
                    {idx < 9 && (
                      <kbd className="walkthrough-bar__kbd">{idx + 1}</kbd>
                    )}
                    <span>{option.name}</span>
                  </span>
                  <span className="walkthrough-bar__branch-badges">
                    {option.alreadyExplored && (
                      <span className="walkthrough-bar__explored-pill">
                        ✓ explored
                      </span>
                    )}
                    <span
                      className={`walkthrough-bar__depth-pill${option.nextCount > 0 ? " walkthrough-bar__depth-pill--has-next" : ""}`}
                    >
                      {branchDepthLabel(option)}
                    </span>
                  </span>
                </div>
                <div className="walkthrough-bar__branch-meta">
                  <span>{option.roleLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="walkthrough-bar__branch-rel">
                    {option.relationSentence}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {state.status === "leaf" && (
        <div className="walkthrough-bar__leaf">
          <span className="walkthrough-bar__muted">
            No further downstream steps from {currentNode.name}.
          </span>
          {nearestFork && (
            <button
              type="button"
              className="walkthrough-bar__btn walkthrough-bar__btn--primary"
              onClick={() => onJumpToFork(nearestFork.nodeId)}
            >
              ← Back to {nearestFork.name} ({nearestFork.remainingCount}{" "}
              unexplored)
            </button>
          )}
        </div>
      )}

      {state.status === "complete" && (
        <div className="walkthrough-bar__leaf">
          <span className="walkthrough-bar__muted">
            Finished walking all reachable branches from this entry.
          </span>
        </div>
      )}

      {showLowLevelToggle && (
        <div className="walkthrough-bar__footer">
          <button
            type="button"
            className="walkthrough-bar__link-btn"
            onClick={onToggleLowLevel}
          >
            {state.includeLowLevel
              ? "Hide helpers & shared UI"
              : `Show helpers & shared UI (+${state.hiddenLowLevelCount})`}
          </button>
        </div>
      )}
    </section>
  );
}
