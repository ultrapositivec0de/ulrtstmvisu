import { create } from 'zustand';

export const STEEM_NODES_LIST = [
  'https://api.steemit.com',
  'https://api.justyy.com',
  'https://api.steemyy.com',
] as const;

export const STORAGE_KEY_ACTIVE_NODE = 'steem_active_rpc_node_v1';

export type NodeHealthStatus = 'ok' | 'slow' | 'down' | 'unknown';

export interface NodeHealthEntry {
  url: string;
  label: string;
  status: NodeHealthStatus;
  latencyMs: number | null;
  lastCheckedAt: number | null;
  lastError?: string;
}

export interface FailoverEvent {
  id: string;
  fromNode: string;
  toNode: string;
  reason: string;
  method?: string;
  timestamp: number;
}

export function formatNodeLabel(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^api\./, '');
  } catch {
    return url;
  }
}

function getInitialActiveNode(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_NODE);
      if (saved && (STEEM_NODES_LIST as readonly string[]).includes(saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
  }
  return STEEM_NODES_LIST[0];
}

function createInitialNodesMap(): Record<string, NodeHealthEntry> {
  const map: Record<string, NodeHealthEntry> = {};
  for (const url of STEEM_NODES_LIST) {
    map[url] = {
      url,
      label: formatNodeLabel(url),
      status: 'unknown',
      latencyMs: null,
      lastCheckedAt: null,
    };
  }
  return map;
}

export interface NodeHealthState {
  activeNode: string;
  nodes: Record<string, NodeHealthEntry>;
  isProbing: boolean;
  lastProbeAt: number | null;
  failoverEvents: FailoverEvent[];
  latestToastFailover: FailoverEvent | null;
  setActiveNodeState: (node: string, persist?: boolean) => void;
  recordNodeMetric: (node: string, latencyMs: number | null, ok: boolean, error?: string) => void;
  setIsProbing: (isProbing: boolean) => void;
  markProbeCompleted: () => void;
  recordFailover: (fromNode: string, toNode: string, reason: string, method?: string) => void;
  clearToastFailover: (id: string) => void;
}

const SLOW_THRESHOLD_MS = 950;

export const useNodeHealthStore = create<NodeHealthState>((set) => ({
  activeNode: getInitialActiveNode(),
  nodes: createInitialNodesMap(),
  isProbing: false,
  lastProbeAt: null,
  failoverEvents: [],
  latestToastFailover: null,

  setActiveNodeState: (node, persist = false) => {
    if (!(STEEM_NODES_LIST as readonly string[]).includes(node)) return;
    if (persist && typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_ACTIVE_NODE, node);
      } catch {
        // ignore storage errors
      }
    }
    set({ activeNode: node });
  },

  recordNodeMetric: (node, latencyMs, ok, error) =>
    set((state) => {
      const existing = state.nodes[node] || {
        url: node,
        label: formatNodeLabel(node),
        status: 'unknown' as NodeHealthStatus,
        latencyMs: null,
        lastCheckedAt: null,
      };
      const nextStatus: NodeHealthStatus = !ok
        ? 'down'
        : latencyMs !== null && latencyMs >= SLOW_THRESHOLD_MS
          ? 'slow'
          : 'ok';

      return {
        nodes: {
          ...state.nodes,
          [node]: {
            ...existing,
            status: nextStatus,
            latencyMs: ok ? latencyMs : existing.latencyMs,
            lastCheckedAt: Date.now(),
            lastError: ok ? undefined : error,
          },
        },
      };
    }),

  setIsProbing: (isProbing) => set({ isProbing }),

  markProbeCompleted: () => set({ lastProbeAt: Date.now(), isProbing: false }),

  recordFailover: (fromNode, toNode, reason, method) => {
    if (!fromNode || !toNode || fromNode === toNode) return;
    const event: FailoverEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fromNode,
      toNode,
      reason,
      method,
      timestamp: Date.now(),
    };
    set((state) => ({
      activeNode: toNode,
      failoverEvents: [event, ...state.failoverEvents].slice(0, 10),
      latestToastFailover: event,
    }));
  },

  clearToastFailover: (id) =>
    set((state) =>
      state.latestToastFailover?.id === id ? { latestToastFailover: null } : state
    ),
}));
