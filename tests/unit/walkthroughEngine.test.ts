import { describe, expect, it } from "vitest";
import type { AtlasGraph, AtlasGraphNode } from "../../viewer/src/types";
import {
  advanceWalkthroughAuto,
  chooseWalkthroughBranch,
  findNearestUnexploredFork,
  jumpBackToFork,
  startWalkthrough,
  stepWalkthroughBack,
  stepWalkthroughForward,
  toggleWalkthroughAuto,
  toggleWalkthroughLowLevel,
  toggleWalkthroughPlay,
} from "../../viewer/src/walkthroughEngine";

function makeNode(
  id: string,
  name: string,
  file: string,
  type: AtlasGraphNode["type"] = "component"
): AtlasGraphNode {
  return { id, name, file, type };
}

describe("walkthroughEngine", () => {
  it("auto-walks linear chains and stops at leaf", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("a", "Main", "src/main.tsx", "entry"),
        makeNode("b", "App", "src/App.tsx", "component"),
        makeNode("c", "HomePage", "src/pages/HomePage.tsx", "component"),
      ],
      edges: [
        { from: "a", to: "b", type: "renders" },
        { from: "b", to: "c", type: "renders" },
      ],
    };

    const s0 = startWalkthrough(graph, "a");
    expect(s0.status).toBe("playing");
    expect(s0.choices.map((c) => c.nodeId)).toEqual(["b"]);

    const s1 = stepWalkthroughForward(graph, s0);
    expect(s1.currentNodeId).toBe("b");
    expect(s1.status).toBe("playing");
    expect(s1.choices.map((c) => c.nodeId)).toEqual(["c"]);

    const s2 = stepWalkthroughForward(graph, s1);
    expect(s2.currentNodeId).toBe("c");
    expect(s2.status).toBe("leaf");
    expect(s2.path).toEqual(["a", "b", "c"]);

    const paused = toggleWalkthroughPlay(s0);
    expect(paused.status).toBe("paused");
    expect(toggleWalkthroughPlay(paused).status).toBe("playing");
  });

  it("pauses at forks with subtree depth, tracks explored branches, and jumps back to nearest unexplored fork", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("a", "NodeA", "src/features/a/NodeA.tsx"),
        makeNode("b", "NodeB", "src/features/b/NodeB.tsx"),
        makeNode("c", "NodeC", "src/features/c/NodeC.tsx"),
        makeNode("b1", "NodeB1", "src/features/b/NodeB1.tsx"),
        makeNode("b2", "NodeB2", "src/features/b/NodeB2.tsx"),
        makeNode("b3", "NodeB3", "src/features/b/NodeB3.tsx"),
      ],
      edges: [
        { from: "a", to: "b", type: "renders" },
        { from: "a", to: "c", type: "renders" },
        { from: "b", to: "b1", type: "renders" },
        { from: "b", to: "b2", type: "renders" },
        { from: "b", to: "b3", type: "renders" },
      ],
    };

    const atA = startWalkthrough(graph, "a");
    expect(atA.status).toBe("awaiting-choice");
    expect(atA.choices.map((c) => [c.nodeId, c.nextCount])).toEqual([
      ["b", 3],
      ["c", 0],
    ]);

    const atB = chooseWalkthroughBranch(graph, atA, "b");
    expect(atB.status).toBe("awaiting-choice");
    expect(atB.currentNodeId).toBe("b");
    expect(atB.choices.map((c) => c.nodeId)).toEqual(["b1", "b2", "b3"]);

    const atB1 = chooseWalkthroughBranch(graph, atB, "b1");
    expect(atB1.status).toBe("leaf");
    expect(atB1.currentNodeId).toBe("b1");

    const nearest = findNearestUnexploredFork(graph, atB1);
    expect(nearest).toEqual({ nodeId: "b", name: "NodeB", remainingCount: 2 });

    const backAtB = jumpBackToFork(graph, atB1, "b");
    expect(backAtB.status).toBe("awaiting-choice");
    expect(backAtB.currentNodeId).toBe("b");
    const b1Option = backAtB.choices.find((c) => c.nodeId === "b1");
    expect(b1Option?.alreadyExplored).toBe(true);

    const backAtA = stepWalkthroughBack(graph, backAtB);
    expect(backAtA.currentNodeId).toBe("a");
    expect(backAtA.choices.find((c) => c.nodeId === "b")?.alreadyExplored).toBe(
      true
    );
  });

  it("guards against cycles so visited ancestors are not offered again", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("a", "Alpha", "src/Alpha.tsx"),
        makeNode("b", "Beta", "src/Beta.tsx"),
      ],
      edges: [
        { from: "a", to: "b", type: "imports" },
        { from: "b", to: "a", type: "imports" },
      ],
    };

    const s0 = startWalkthrough(graph, "a");
    expect(s0.status).toBe("playing");

    const s1 = stepWalkthroughForward(graph, s0);
    expect(s1.currentNodeId).toBe("b");
    expect(s1.status).toBe("leaf");
    expect(s1.choices).toHaveLength(0);
  });

  it("filters low-level helpers and shared-ui by default and exposes them via toggle", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("page", "DashboardPage", "src/pages/DashboardPage.tsx"),
        makeNode("chart", "RevenueChart", "src/features/billing/RevenueChart.tsx"),
        makeNode("btn", "Button", "src/components/ui/Button.tsx"),
        makeNode("fmt", "formatMoney", "src/utils/formatMoney.ts", "utility"),
      ],
      edges: [
        { from: "page", to: "chart", type: "renders" },
        { from: "page", to: "btn", type: "renders" },
        { from: "page", to: "fmt", type: "imports" },
      ],
    };

    const defaultWalk = startWalkthrough(graph, "page");
    expect(defaultWalk.status).toBe("playing");
    expect(defaultWalk.choices.map((c) => c.nodeId)).toEqual(["chart"]);
    expect(defaultWalk.hiddenLowLevelCount).toBe(2);

    const expanded = toggleWalkthroughLowLevel(graph, defaultWalk);
    expect(expanded.includeLowLevel).toBe(true);
    expect(expanded.status).toBe("awaiting-choice");
    expect(expanded.hiddenLowLevelCount).toBe(0);
    expect(expanded.choices.map((c) => c.nodeId)).toEqual([
      "chart",
      "fmt",
      "btn",
    ]);
  });

  it("auto-explores all branches depth-first across trees without pausing at forks", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("a", "NodeA", "src/features/a/NodeA.tsx"),
        makeNode("b", "NodeB", "src/features/b/NodeB.tsx"),
        makeNode("c", "NodeC", "src/features/c/NodeC.tsx"),
        makeNode("b1", "NodeB1", "src/features/b/NodeB1.tsx"),
        makeNode("b2", "NodeB2", "src/features/b/NodeB2.tsx"),
      ],
      edges: [
        { from: "a", to: "b", type: "renders" },
        { from: "a", to: "c", type: "renders" },
        { from: "b", to: "b1", type: "renders" },
        { from: "b", to: "b2", type: "renders" },
      ],
    };

    let state = startWalkthrough(graph, "a", { autoExplore: true });
    expect(state.status).toBe("playing");

    const visitedOrder: string[] = [state.currentNodeId!];
    for (let i = 0; i < 20 && state.status === "playing"; i++) {
      state = advanceWalkthroughAuto(graph, state);
      if (state.status === "playing" && state.currentNodeId) {
        visitedOrder.push(state.currentNodeId);
      }
    }

    expect(state.status).toBe("complete");
    expect(visitedOrder).toEqual(["a", "b", "b1", "b", "b2", "a", "c"]);
  });

  it("toggles Auto mode from a fork and supports Pause/Resume while auto-exploring", () => {
    const graph: AtlasGraph = {
      nodes: [
        makeNode("a", "NodeA", "src/features/a/NodeA.tsx"),
        makeNode("b", "NodeB", "src/features/b/NodeB.tsx"),
        makeNode("c", "NodeC", "src/features/c/NodeC.tsx"),
      ],
      edges: [
        { from: "a", to: "b", type: "renders" },
        { from: "a", to: "c", type: "renders" },
      ],
    };

    const atFork = startWalkthrough(graph, "a");
    expect(atFork.status).toBe("awaiting-choice");
    expect(atFork.autoExplore).toBe(false);

    const autoOn = toggleWalkthroughAuto(graph, atFork);
    expect(autoOn.autoExplore).toBe(true);
    expect(autoOn.status).toBe("playing");

    const paused = toggleWalkthroughPlay(autoOn);
    expect(paused.status).toBe("paused");
    expect(toggleWalkthroughPlay(paused).status).toBe("playing");

    const autoOff = toggleWalkthroughAuto(graph, autoOn);
    expect(autoOff.autoExplore).toBe(false);
    expect(autoOff.status).toBe("awaiting-choice");
  });
});
