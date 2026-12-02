import {
  classifyHumanRole,
  computeRenderConsumerDomainCounts,
  explainSymbolRelationship,
  type HumanRoleId,
  type HumanRoleInfo,
} from "./humanSemantics";
import type { AtlasGraph, AtlasGraphNode, GraphEdgeType } from "./types";

export const WALKTHROUGH_DWELL_MS = 4000;

export type WalkthroughStatus =
  | "idle"
  | "playing"
  | "awaiting-choice"
  | "leaf"
  | "paused"
  | "complete";

export type WalkthroughBranchOption = {
  nodeId: string;
  name: string;
  role: HumanRoleId;
  roleLabel: string;
  relationSentence: string;
  nextCount: number;
  alreadyExplored: boolean;
};

export type WalkthroughState = {
  status: WalkthroughStatus;
  currentNodeId: string | null;
  path: string[];
  exploredByFork: Record<string, string[]>;
  includeLowLevel: boolean;
  autoExplore: boolean;
  choices: WalkthroughBranchOption[];
  hiddenLowLevelCount: number;
};

const LOW_LEVEL_ROLES = new Set<HumanRoleId>([
  "shared-ui",
  "helper",
  "config",
]);

const ROLE_PRIORITY: Record<HumanRoleId, number> = {
  entry: 0,
  screen: 1,
  component: 2,
  hook: 3,
  context: 4,
  service: 5,
  helper: 6,
  config: 7,
  "shared-ui": 8,
};

export function createIdleWalkthrough(): WalkthroughState {
  return {
    status: "idle",
    currentNodeId: null,
    path: [],
    exploredByFork: {},
    includeLowLevel: false,
    autoExplore: false,
    choices: [],
    hiddenLowLevelCount: 0,
  };
}

function collectRawTargets(
  graph: AtlasGraph,
  sourceId: string,
  excludedIds: ReadonlySet<string>
): Map<string, GraphEdgeType[]> {
  const byTarget = new Map<string, GraphEdgeType[]>();
  for (const edge of graph.edges) {
    if (edge.from !== sourceId) continue;
    if (edge.to === sourceId || excludedIds.has(edge.to)) continue;
    let types = byTarget.get(edge.to);
    if (!types) {
      types = [];
      byTarget.set(edge.to, types);
    }
    if (!types.includes(edge.type)) {
      types.push(edge.type);
    }
  }
  return byTarget;
}

function countFilteredNextSteps(
  graph: AtlasGraph,
  nodeId: string,
  nodeById: ReadonlyMap<string, AtlasGraphNode>,
  renderCounts: ReadonlyMap<string, number>,
  excludedIds: ReadonlySet<string>,
  includeLowLevel: boolean
): number {
  const targets = collectRawTargets(graph, nodeId, excludedIds);
  let count = 0;

  for (const targetId of targets.keys()) {
    const target = nodeById.get(targetId);
    if (!target || target.file === "external" || target.cluster) continue;
    const roleInfo = classifyHumanRole(
      target,
      renderCounts.get(target.id) ?? 0
    );
    if (!includeLowLevel && LOW_LEVEL_ROLES.has(roleInfo.role)) continue;
    count += 1;
  }

  return count;
}

export function getWalkthroughChoices(
  graph: AtlasGraph,
  nodeId: string,
  path: readonly string[],
  exploredByFork: Readonly<Record<string, readonly string[]>>,
  includeLowLevel: boolean,
  renderCounts: ReadonlyMap<string, number> = computeRenderConsumerDomainCounts(
    graph
  )
): {
  choices: WalkthroughBranchOption[];
  hiddenLowLevelCount: number;
} {
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node] as const));
  const sourceNode = nodeById.get(nodeId);
  if (!sourceNode) {
    return { choices: [], hiddenLowLevelCount: 0 };
  }

  const excludedIds = new Set(path);
  const rawTargets = collectRawTargets(graph, nodeId, excludedIds);
  const exploredSet = new Set(exploredByFork[nodeId] ?? []);

  const architectural: Array<{
    option: WalkthroughBranchOption;
    roleInfo: HumanRoleInfo;
  }> = [];
  const lowLevel: Array<{
    option: WalkthroughBranchOption;
    roleInfo: HumanRoleInfo;
  }> = [];

  for (const [targetId, edgeTypes] of rawTargets) {
    const targetNode = nodeById.get(targetId);
    if (!targetNode || targetNode.file === "external" || targetNode.cluster) {
      continue;
    }

    const roleInfo = classifyHumanRole(
      targetNode,
      renderCounts.get(targetNode.id) ?? 0
    );
    const nextExcluded = new Set(excludedIds);
    nextExcluded.add(targetNode.id);
    const nextCount = countFilteredNextSteps(
      graph,
      targetNode.id,
      nodeById,
      renderCounts,
      nextExcluded,
      includeLowLevel
    );

    const explanation = explainSymbolRelationship({
      sourceNode,
      targetNode,
      edgeTypes,
      perspective: "outgoing",
      targetRole: roleInfo.role,
    });

    const entry = {
      roleInfo,
      option: {
        nodeId: targetNode.id,
        name: targetNode.name,
        role: roleInfo.role,
        roleLabel: roleInfo.label,
        relationSentence: explanation.sentence,
        nextCount,
        alreadyExplored: exploredSet.has(targetNode.id),
      },
    };

    if (LOW_LEVEL_ROLES.has(roleInfo.role)) {
      lowLevel.push(entry);
    } else {
      architectural.push(entry);
    }
  }

  const visible = includeLowLevel
    ? [...architectural, ...lowLevel]
    : architectural;
  const hiddenLowLevelCount = includeLowLevel ? 0 : lowLevel.length;

  visible.sort((a, b) => {
    if (a.option.alreadyExplored !== b.option.alreadyExplored) {
      return a.option.alreadyExplored ? 1 : -1;
    }
    const aExpandable = a.option.nextCount > 0 ? 0 : 1;
    const bExpandable = b.option.nextCount > 0 ? 0 : 1;
    if (aExpandable !== bExpandable) {
      return aExpandable - bExpandable;
    }
    const roleDiff =
      ROLE_PRIORITY[a.roleInfo.role] - ROLE_PRIORITY[b.roleInfo.role];
    if (roleDiff !== 0) return roleDiff;
    return a.option.name.localeCompare(b.option.name);
  });

  return {
    choices: visible.map((item) => item.option),
    hiddenLowLevelCount,
  };
}

function statusForChoiceCount(choiceCount: number): WalkthroughStatus {
  if (choiceCount === 0) return "leaf";
  if (choiceCount === 1) return "playing";
  return "awaiting-choice";
}

export function startWalkthrough(
  graph: AtlasGraph,
  startNodeId: string,
  options?: { includeLowLevel?: boolean; autoExplore?: boolean }
): WalkthroughState {
  const exists = graph.nodes.some(
    (node) => node.id === startNodeId && !node.cluster
  );
  if (!exists) return createIdleWalkthrough();

  const includeLowLevel = Boolean(options?.includeLowLevel);
  const autoExplore = Boolean(options?.autoExplore);
  const path = [startNodeId];
  const { choices, hiddenLowLevelCount } = getWalkthroughChoices(
    graph,
    startNodeId,
    path,
    {},
    includeLowLevel
  );

  const status: WalkthroughStatus = autoExplore
    ? choices.length > 0
      ? "playing"
      : "complete"
    : statusForChoiceCount(choices.length);

  return {
    status,
    currentNodeId: startNodeId,
    path,
    exploredByFork: {},
    includeLowLevel,
    autoExplore,
    choices,
    hiddenLowLevelCount,
  };
}

export function chooseWalkthroughBranch(
  graph: AtlasGraph,
  state: WalkthroughState,
  targetNodeId: string
): WalkthroughState {
  if (state.status === "idle" || !state.currentNodeId) return state;
  const validTarget = state.choices.some(
    (choice) => choice.nodeId === targetNodeId
  );
  if (!validTarget) return state;

  let nextExplored = state.exploredByFork;
  if (state.choices.length >= 2) {
    const prevList = state.exploredByFork[state.currentNodeId] ?? [];
    if (!prevList.includes(targetNodeId)) {
      nextExplored = {
        ...state.exploredByFork,
        [state.currentNodeId]: [...prevList, targetNodeId],
      };
    }
  }

  const nextPath = [...state.path, targetNodeId];
  const { choices, hiddenLowLevelCount } = getWalkthroughChoices(
    graph,
    targetNodeId,
    nextPath,
    nextExplored,
    state.includeLowLevel
  );

  return {
    ...state,
    status: state.autoExplore ? "playing" : statusForChoiceCount(choices.length),
    currentNodeId: targetNodeId,
    path: nextPath,
    exploredByFork: nextExplored,
    choices,
    hiddenLowLevelCount,
  };
}

export function advanceWalkthroughAuto(
  graph: AtlasGraph,
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle" || !state.currentNodeId) return state;

  const next = state.choices.find((choice) => !choice.alreadyExplored);
  if (next) {
    return chooseWalkthroughBranch(graph, state, next.nodeId);
  }

  const fork = findNearestUnexploredFork(graph, state);
  if (fork) {
    return {
      ...jumpBackToFork(graph, state, fork.nodeId),
      status: "playing",
    };
  }

  return {
    ...state,
    status: "complete",
  };
}

export function stepWalkthroughForward(
  graph: AtlasGraph,
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle") return state;
  if (state.autoExplore) {
    return advanceWalkthroughAuto(graph, state);
  }
  if (state.choices.length !== 1) return state;
  return chooseWalkthroughBranch(graph, state, state.choices[0]!.nodeId);
}

export function stepWalkthroughBack(
  graph: AtlasGraph,
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle" || state.path.length <= 1) return state;

  const nextPath = state.path.slice(0, -1);
  const prevNodeId = nextPath[nextPath.length - 1]!;
  const { choices, hiddenLowLevelCount } = getWalkthroughChoices(
    graph,
    prevNodeId,
    nextPath,
    state.exploredByFork,
    state.includeLowLevel
  );

  return {
    ...state,
    status: choices.length >= 2 ? "awaiting-choice" : "paused",
    currentNodeId: prevNodeId,
    path: nextPath,
    choices,
    hiddenLowLevelCount,
  };
}

export function findNearestUnexploredFork(
  graph: AtlasGraph,
  state: WalkthroughState
): { nodeId: string; name: string; remainingCount: number } | null {
  if (state.path.length <= 1) return null;

  const nodeById = new Map(graph.nodes.map((node) => [node.id, node] as const));
  const renderCounts = computeRenderConsumerDomainCounts(graph);

  for (let i = state.path.length - 2; i >= 0; i--) {
    const forkId = state.path[i]!;
    const forkNode = nodeById.get(forkId);
    if (!forkNode) continue;

    const pathUpToFork = state.path.slice(0, i + 1);
    const { choices } = getWalkthroughChoices(
      graph,
      forkId,
      pathUpToFork,
      state.exploredByFork,
      state.includeLowLevel,
      renderCounts
    );
    if (choices.length < 2) continue;

    const explored = new Set(state.exploredByFork[forkId] ?? []);
    const remainingCount = choices.filter(
      (choice) => !explored.has(choice.nodeId)
    ).length;
    if (remainingCount > 0) {
      return {
        nodeId: forkId,
        name: forkNode.name,
        remainingCount,
      };
    }
  }

  return null;
}

export function jumpBackToFork(
  graph: AtlasGraph,
  state: WalkthroughState,
  forkNodeId: string
): WalkthroughState {
  const index = state.path.lastIndexOf(forkNodeId);
  if (index < 0) return state;

  const nextPath = state.path.slice(0, index + 1);
  const { choices, hiddenLowLevelCount } = getWalkthroughChoices(
    graph,
    forkNodeId,
    nextPath,
    state.exploredByFork,
    state.includeLowLevel
  );

  return {
    ...state,
    status: choices.length >= 2 ? "awaiting-choice" : "paused",
    currentNodeId: forkNodeId,
    path: nextPath,
    choices,
    hiddenLowLevelCount,
  };
}

export function toggleWalkthroughPlay(
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle") return state;
  if (!state.autoExplore && state.choices.length !== 1) return state;
  if (state.status === "playing") {
    return { ...state, status: "paused" };
  }
  if (state.status === "paused") {
    return { ...state, status: "playing" };
  }
  return state;
}

export function toggleWalkthroughAuto(
  graph: AtlasGraph,
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle" || !state.currentNodeId) return state;
  const autoExplore = !state.autoExplore;

  if (autoExplore) {
    const hasLocalUnexplored = state.choices.some(
      (choice) => !choice.alreadyExplored
    );
    const hasFork = Boolean(findNearestUnexploredFork(graph, state));
    return {
      ...state,
      autoExplore: true,
      status: hasLocalUnexplored || hasFork ? "playing" : "complete",
    };
  }

  const status: WalkthroughStatus =
    state.choices.length === 0
      ? "leaf"
      : state.choices.length >= 2
        ? "awaiting-choice"
        : "paused";

  return {
    ...state,
    autoExplore: false,
    status,
  };
}

export function toggleWalkthroughLowLevel(
  graph: AtlasGraph,
  state: WalkthroughState
): WalkthroughState {
  if (state.status === "idle" || !state.currentNodeId) return state;
  const includeLowLevel = !state.includeLowLevel;
  const { choices, hiddenLowLevelCount } = getWalkthroughChoices(
    graph,
    state.currentNodeId,
    state.path,
    state.exploredByFork,
    includeLowLevel
  );

  let nextStatus: WalkthroughStatus;
  if (state.autoExplore) {
    if (state.status === "paused") {
      nextStatus = "paused";
    } else {
      const nextState = {
        ...state,
        includeLowLevel,
        choices,
        hiddenLowLevelCount,
      };
      const hasLocalUnexplored = choices.some(
        (choice) => !choice.alreadyExplored
      );
      const hasFork = Boolean(findNearestUnexploredFork(graph, nextState));
      nextStatus = hasLocalUnexplored || hasFork ? "playing" : "complete";
    }
  } else if (choices.length === 0) {
    nextStatus = "leaf";
  } else if (choices.length >= 2) {
    nextStatus = "awaiting-choice";
  } else {
    nextStatus =
      state.status === "paused" || state.status === "leaf"
        ? "paused"
        : "playing";
  }

  return {
    ...state,
    status: nextStatus,
    includeLowLevel,
    choices,
    hiddenLowLevelCount,
  };
}
