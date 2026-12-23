import { PresetError } from './dom';
import {
  SOL_MINT,
  poolFromPath,
  quoteMintFromPool,
  tickSpacingFromPool,
  tickStepBps,
  type PoolKind,
  type PoolRef,
} from './presets';

const POOL_API: Record<PoolKind, string> = {
  dlmm: 'https://dlmm.datapi.meteora.ag/pools/',
  'dlmm-pro': 'https://dlmm-pro.datapi.meteora.ag/pools/',
};
const TIMEOUT_MS = 8000;
const UNREACHABLE = "Couldn't check this pool with Meteora. Try again in a moment.";

export interface PoolInfo {
  kind: PoolKind;
  /** The price step between usable ticks. Null on classic DLMM, where the panel shows bins. */
  tickStepBps: number | null;
}

interface PoolFacts extends PoolInfo {
  quoteMint: string;
}

// A pool's tokens and tick spacing never change, so one answer per pool lasts the page's lifetime.
const knownPools = new Map<string, PoolFacts>();

async function fetchPool({ kind, address }: PoolRef, signal: AbortSignal): Promise<PoolFacts> {
  let data: unknown;
  try {
    // The extension's only network request. It sends the pool address and nothing else.
    const response = await fetch(POOL_API[kind] + address, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch {
    // An abort carries the reason to show, such as the user reaching into the panel.
    if (signal.aborted) throw signal.reason;
    throw new PresetError(UNREACHABLE);
  }
  const quoteMint = quoteMintFromPool(data, address);
  if (!quoteMint) throw new PresetError(UNREACHABLE);
  if (kind === 'dlmm') return { kind, quoteMint, tickStepBps: null };

  const spacing = tickSpacingFromPool(data, address);
  if (spacing === null) throw new PresetError(UNREACHABLE);
  return { kind, quoteMint, tickStepBps: tickStepBps(spacing) };
}

/**
 * Token symbols and logos are free text, and fake "SOL" tokens exist. The mint
 * is the only proof, and Meteora's page doesn't show it, so ask Meteora's pool API.
 */
export async function confirmRealSol(signal: AbortSignal): Promise<PoolInfo> {
  const ref = poolFromPath(location.pathname);
  if (!ref) {
    throw new PresetError("Couldn't tell which pool this is from the page address.");
  }
  let pool = knownPools.get(ref.address);
  if (!pool) {
    pool = await fetchPool(ref, signal);
    knownPools.set(ref.address, pool);
  }
  if (pool.quoteMint !== SOL_MINT) {
    throw new PresetError("This pool doesn't use real SOL. Its token is only named SOL.");
  }
  return pool;
}
