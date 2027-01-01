import { getLoadedDSteem, loadDSteem } from '../services/steem/dsteemLoader';
import {
  STEEM_NODES_LIST,
  useNodeHealthStore,
} from '../store/nodeHealthStore';
import { fetchWithTimeout, isAbortError } from '../utils/fetchWithTimeout';

export const STEEM_NODES: string[] = [...STEEM_NODES_LIST];

let lastProbe = 0;

export const getActiveNode = () => useNodeHealthStore.getState().activeNode;

export const setActiveNode = (node: string, persist = false) => {
  if (STEEM_NODES.includes(node)) {
    useNodeHealthStore.getState().setActiveNodeState(node, persist);
  }
};

/**
 * Probes all configured Steem RPC nodes concurrently, updates latency telemetry
 * in nodeHealthStore, and returns the selected working node.
 */
export const probeNodes = async (force = false) => {
  const now = Date.now();
  const store = useNodeHealthStore.getState();
  if (!force && now - lastProbe < 300000) return store.activeNode;

  store.setIsProbing(true);
  const previousActive = store.activeNode;

  try {
    const results = await Promise.all(
      STEEM_NODES.map(async (node) => {
        const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

        try {
          const res = await fetchWithTimeout(
            node,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                method: 'condenser_api.get_dynamic_global_properties',
                params: [],
                id: 1,
              }),
            },
            3500,
          );

          if (!res.ok) {
            const reason = `HTTP ${res.status}`;
            useNodeHealthStore.getState().recordNodeMetric(node, null, false, reason);
            return { node, ok: false, latencyMs: Infinity, reason };
          }

          const data = await res.json();
          if (data.result && data.result.head_block_number) {
            const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
            const latencyMs = Math.max(1, Math.round(end - start));
            useNodeHealthStore.getState().recordNodeMetric(node, latencyMs, true);
            return { node, ok: true, latencyMs, reason: '' };
          }

          const reason = 'Invalid RPC response';
          useNodeHealthStore.getState().recordNodeMetric(node, null, false, reason);
          return { node, ok: false, latencyMs: Infinity, reason };
        } catch (e: any) {
          const reason = isAbortError(e)
            ? 'Timeout (3.5s)'
            : (e?.message || 'Network error');
          useNodeHealthStore.getState().recordNodeMetric(node, null, false, reason);
          console.warn(`Node ${node} probe failed:`, e);
          return { node, ok: false, latencyMs: Infinity, reason };
        }
      })
    );

    lastProbe = now;
    const healthy = results
      .filter((r) => r.ok)
      .sort((a, b) => a.latencyMs - b.latencyMs);

    if (healthy.length > 0) {
      const prevResult = results.find((r) => r.node === previousActive);
      if (!prevResult?.ok) {
        const best = healthy[0];
        useNodeHealthStore.getState().recordFailover(
          previousActive,
          best.node,
          prevResult?.reason || 'Node unreachable',
          'probeNodes'
        );
      } else if (!force) {
        useNodeHealthStore.getState().setActiveNodeState(previousActive, false);
      }
    }
  } finally {
    useNodeHealthStore.getState().markProbeCompleted();
  }

  return useNodeHealthStore.getState().activeNode;
};

export const getClient = (nodeOverride?: string) => {
  const node = nodeOverride || getActiveNode();
  try {
    const loaded = getLoadedDSteem();
    const ClientClass = (loaded as any)?.Client;
    if (ClientClass) {
      return new ClientClass(node, { timeout: 15000 });
    }
  } catch (err) {
    console.warn("Internal dsteem failed, fallback", err);
  }

  const dsteemExternal = typeof window !== 'undefined' ? (window as any).dsteem : null;
  if (!dsteemExternal) return null;
  return new dsteemExternal.Client(node, {
    timeout: 15000
  });
};

export const getClientAsync = async (nodeOverride?: string) => {
  const node = nodeOverride || getActiveNode();
  try {
    const dsteem = await loadDSteem();
    const ClientClass = (dsteem as any)?.Client;
    if (ClientClass) {
      return new ClientClass(node, { timeout: 15000 });
    }
  } catch (err) {
    console.warn("Internal dsteem lazy load failed, fallback", err);
  }

  const dsteemExternal = typeof window !== 'undefined' ? (window as any).dsteem : null;
  if (!dsteemExternal) return null;
  return new dsteemExternal.Client(node, {
    timeout: 15000
  });
};

/**
 * Перевірка наявності або оновлення (редагування) допису/коментаря в блокчейні Steem за автором та permlink.
 * Якщо передано expectedBodySnippet, перевіряється, чи містить тіло допису на блокчейні нові дані.
 */
export const verifyPostOnChain = async (
  author: string,
  permlink: string,
  retries = 3,
  delayMs = 1200,
  expectedBodySnippet?: string | null
): Promise<boolean> => {
  if (!author || !permlink) return false;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await callWithFallback('condenser_api.get_content', [author, permlink]);
      if (res && (res.id > 0 || (res.author === author && res.permlink === permlink && res.body && res.body.trim().length > 0))) {
        if (expectedBodySnippet && expectedBodySnippet.trim().length > 0) {
          const cleanSnippet = expectedBodySnippet.trim().substring(0, 80);
          if (res.body && res.body.includes(cleanSnippet)) {
            return true;
          }
        } else {
          return true;
        }
      }
    } catch (e) {
      console.warn(`[verifyPostOnChain] Attempt ${i + 1} failed:`, e);
    }
    if (i < retries - 1) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  return false;
};

/**
 * Broadcasts operations with an explicit timeout and automatic fallback
 * to alternative RPC nodes if the active node hangs or throws network errors.
 */
export const broadcastWithFallback = async (ops: any[], privateKey: any, timeoutMs = 25000): Promise<any> => {
  const current = getActiveNode();
  const nodesToTry = [
    current,
    ...STEEM_NODES.filter(n => n !== current)
  ];

  // Extract author, permlink, and body snippet if payload contains a comment operation
  const commentOp = ops.find(op => Array.isArray(op) && op[0] === 'comment');
  const author = commentOp ? commentOp[1]?.author : null;
  const permlink = commentOp ? commentOp[1]?.permlink : null;
  const bodySnippet = commentOp ? commentOp[1]?.body : null;

  let lastError: any = null;
  let failoverReason = '';

  for (const node of nodesToTry) {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const client = await getClientAsync(node);
      if (!client) continue;

      let timer: any = null;
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Broadcast timeout (${Math.round(timeoutMs / 1000)}s) on node: ${node}`));
        }, timeoutMs);
      });

      const broadcastPromise = client.broadcast.sendOperations(ops, privateKey);
      const res = await Promise.race([broadcastPromise, timeoutPromise]);
      if (timer) clearTimeout(timer);

      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      useNodeHealthStore.getState().recordNodeMetric(node, Math.max(1, Math.round(end - start)), true);

      if (node !== current) {
        useNodeHealthStore.getState().recordFailover(
          current,
          node,
          failoverReason || 'Broadcast fallback',
          'broadcast'
        );
      } else {
        setActiveNode(node);
      }
      return res;
    } catch (err: any) {
      lastError = err;
      const msg = err?.message || '';
      if (!failoverReason && node === current) {
        failoverReason = msg || 'Broadcast error';
      }

      // Check if post was actually created or edited on blockchain despite node error or timeout
      if (author && permlink) {
        console.warn(`[Steem Broadcast] Node ${node} broadcast warning/error: "${msg}". Verifying on blockchain...`);
        const verified = await verifyPostOnChain(author, permlink, 2, 1000, bodySnippet);
        if (verified) {
          console.log(`[Steem Broadcast] Post/edit @${author}/${permlink} verified on blockchain despite RPC node timeout!`);
          setActiveNode(node);
          return { success: true, verifiedOnChain: true, author, permlink };
        }
      }

      // Critical blockchain rejection errors that should not be retried across nodes
      if (
        msg.includes('missing required posting authority') ||
        msg.includes('missing required active authority') ||
        msg.includes('has already used that permlink') ||
        msg.includes('author is not found') ||
        msg.includes('You may only post once every') ||
        msg.includes('Invalid Posting Key') ||
        msg.includes('Account: @')
      ) {
        throw err;
      }

      useNodeHealthStore.getState().recordNodeMetric(node, null, false, msg);
      console.warn(`Broadcast failed or timed out on node ${node}: ${msg}. Attempting next node...`);
    }
  }

  // Final verification check before throwing last error
  if (author && permlink) {
    console.warn(`[Steem Broadcast] All node attempts finished with errors. Performing final verification on blockchain...`);
    const verified = await verifyPostOnChain(author, permlink, 3, 1200, bodySnippet);
    if (verified) {
      console.log(`[Steem Broadcast] Post/edit @${author}/${permlink} verified on blockchain during final check!`);
      return { success: true, verifiedOnChain: true, author, permlink };
    }
  }

  throw lastError || new Error("All Steem RPC nodes failed during broadcast.");
};

export interface CallFallbackOptions {
  preferActiveNode?: boolean;
  retries?: number;
}

/**
 * Calls a Steem RPC method with automatic node failover.
 * - Default mode: competitive parallel race across nodes for fast single-item calls.
 * - `preferActiveNode`: queries the active node first and falls back sequentially to reduce
 *   redundant bandwidth load on weak mobile/slow internet connections during batch fetching.
 */
export const callWithFallback = async (
  method: string,
  params: any,
  timeoutMs = 25000,
  options?: CallFallbackOptions,
) => {
  // Bridge API (Hivemind) calls are supported exclusively on nodes running the bridge plugin (e.g. api.steemit.com)
  const isBridgeMethod = method.startsWith('bridge.');
  const baseNodes = isBridgeMethod
    ? STEEM_NODES.filter(n => n.includes('steemit.com'))
    : STEEM_NODES;

  const current = getActiveNode();
  const orderedNodes = baseNodes.includes(current)
    ? [current, ...baseNodes.filter(n => n !== current)]
    : baseNodes;

  const querySingleNode = async (node: string, signal: AbortSignal) => {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const response = await fetch(node, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method,
          params,
          id: Date.now()
        }),
        signal
      });

      if (response.status === 429) {
        throw new Error(`Node ${node} rate limited (429)`);
      }

      if (!response.ok) {
        throw new Error(`Node ${node} HTTP error: ${response.status}`);
      }

      const data = await response.json();
      if (data.error) {
        const msg = data.error.message || "";
        // Only data-level errors (like 'No such account' or 'Post not found') are fatal to the operation
        const isFatal = msg.includes('No such') || msg.includes('not found') || msg.includes('Account name already exists');
        const err: any = new Error(msg || "Steem RPC error");
        err.isFatal = isFatal;
        err.steemError = data.error;
        throw err;
      }

      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      useNodeHealthStore.getState().recordNodeMetric(node, Math.max(1, Math.round(end - start)), true);
      return data.result;
    } catch (err: any) {
      if (signal.aborted && (signal as any).reason === 'race-winner') {
        throw err;
      }
      if (!err?.isFatal) {
        const reason = signal.aborted ? 'Timeout' : (err?.message || 'RPC error');
        useNodeHealthStore.getState().recordNodeMetric(node, null, false, reason);
      }
      throw err;
    }
  };

  if (options?.preferActiveNode) {
    const errors: any[] = [];
    let activeFailureReason = '';
    for (const node of orderedNodes) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        if (!controller.signal.aborted) {
          controller.abort('timeout');
        }
      }, timeoutMs);
      try {
        const result = await querySingleNode(node, controller.signal);
        clearTimeout(timer);
        if (node !== current && activeFailureReason) {
          useNodeHealthStore.getState().recordFailover(current, node, activeFailureReason, method);
        } else {
          setActiveNode(node);
        }
        return result;
      } catch (err: any) {
        clearTimeout(timer);
        if (err?.isFatal) throw err;
        if (node === current) {
          activeFailureReason = controller.signal.aborted ? 'Timeout' : (err?.message || 'RPC error');
        }
        errors.push(err);
        console.warn(`[Steem RPC] Sequential attempt failed on ${node} (${method}):`, err?.message || err);
      }
    }
    const lastMsg = errors.map((e: any) => e?.message || String(e)).join('; ');
    throw new Error(`All Steem nodes failed for ${method}. Errors: ${lastMsg}`);
  }

  // Perform parallel race with configured timeout
  const executeParallelRace = async (nodes = orderedNodes): Promise<any> => {
    const controllers = nodes.map(() => new AbortController());
    const overallTimeoutId = setTimeout(() => {
      controllers.forEach(c => {
        if (!c.signal.aborted) {
          c.abort('timeout');
        }
      });
    }, timeoutMs);

    let activeFailureReason: string | null = null;

    try {
      const nodePromises = nodes.map(async (node, index) => {
        const controller = controllers[index];
        try {
          const result = await querySingleNode(node, controller.signal);
          // Abort all competing requests immediately upon first successful result
          controllers.forEach((c, idx) => {
            if (idx !== index && !c.signal.aborted) {
              c.abort('race-winner');
            }
          });

          if (node !== current && activeFailureReason && !isBridgeMethod) {
            useNodeHealthStore.getState().recordFailover(current, node, activeFailureReason, method);
          } else if (!isBridgeMethod) {
            setActiveNode(node);
          }
          return result;
        } catch (err: any) {
          if (node === current && !err?.isFatal && (controller.signal as any).reason !== 'race-winner') {
            activeFailureReason = controller.signal.aborted ? 'Timeout' : (err?.message || 'RPC error');
          }
          throw err;
        }
      });

      return await Promise.any(nodePromises);
    } finally {
      clearTimeout(overallTimeoutId);
    }
  };

  try {
    return await executeParallelRace();
  } catch (firstWaveError: any) {
    const rawErrors = firstWaveError?.errors || [firstWaveError];
    const fatalErr = rawErrors.find((e: any) => e?.isFatal);
    if (fatalErr) {
      throw fatalErr;
    }

    const retryCount = options?.retries ?? 1;
    if (retryCount <= 0) {
      const lastMsg = rawErrors.map((e: any) => e?.message || String(e)).join('; ');
      throw new Error(`All Steem nodes failed for ${method}. Errors: ${lastMsg}`, { cause: firstWaveError });
    }

    // Perform one fallback retry wave if temporary network timeout occurred
    console.warn(`[Steem RPC] Retrying call ${method}...`);
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      return await executeParallelRace();
    } catch (secondWaveError: any) {
      const finalErrors = secondWaveError?.errors || [secondWaveError];
      const fatal = finalErrors.find((e: any) => e?.isFatal);
      if (fatal) throw fatal;
      const lastMsg = finalErrors.map((e: any) => e?.message || String(e)).join('; ');
      throw new Error(`All Steem nodes failed for ${method}. Errors: ${lastMsg}`, { cause: secondWaveError });
    }
  }
};
