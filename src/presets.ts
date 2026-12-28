export const STRATEGIES = ['Spot', 'Curve', 'Bid Ask', 'Wave'] as const;
export type Strategy = (typeof STRATEGIES)[number];

export type Side = 'sol' | 'token' | 'ratio';

export type BinsRange = { mode: 'bins'; bins: number };
export type SolRange = { mode: 'percent'; minPct: number } | BinsRange;
export type TokenRange = { mode: 'maxPercent'; maxPct: number } | BinsRange;
export type RatioRange = { mode: 'minMax'; minPct: number; maxPct: number } | BinsRange;

interface PresetBase {
  id: string;
  name?: string;
  strategy: Strategy;
}

/** `side` is absent on presets saved before token-sided presets existed. */
export interface SolPreset extends PresetBase {
  side?: 'sol';
  sol: number;
  autoFill: boolean;
  range: SolRange;
}

/** Single-sided token: the liquidity sits above the current price. */
export interface TokenPreset extends PresetBase {
  side: 'token';
  tokenPct: number;
  autoFill: false;
  range: TokenRange;
}

/** Both tokens, split by value. `totalSol` is the whole position priced in SOL. */
export interface RatioPreset extends PresetBase {
  side: 'ratio';
  totalSol: number;
  solPct: number;
  autoFill: false;
  range: RatioRange;
}

export type Preset = SolPreset | TokenPreset | RatioPreset;

export const MIN_PCT_LIMIT = -99.99;

export const TOKEN_PCT_SHORTCUTS = [25, 50, 100] as const;

export const SOL_SHARE_SHORTCUTS = [50, 60, 70, 80] as const;

export const MAX_NAME_LENGTH = 40;

export function presetLabel(preset: Preset): string {
  return preset.name || presetDetails(preset);
}

/** Why a preset can't run on a kind of pool, or null when it can. */
export function unsupportedReason(preset: Preset, kind: PoolKind): string | null {
  if (kind === 'dlmm-pro' && preset.range.mode === 'bins') {
    return 'This preset counts bins, and DLMM Pro pools have none. Edit it to use a % range instead.';
  }
  if (kind === 'dlmm' && preset.strategy === 'Wave') {
    return 'This preset uses Wave, which only DLMM Pro pools have. Edit it to use another strategy.';
  }
  return null;
}

export const ratioLabel = (solPct: number) => `${solPct}/${100 - solPct}`;

export function presetDetails(preset: Preset): string {
  const { range } = preset;
  const rangeText =
    range.mode === 'percent'
      ? `${range.minPct}%`
      : range.mode === 'maxPercent'
        ? `+${range.maxPct}%`
        : range.mode === 'minMax'
          ? `${range.minPct}% to +${range.maxPct}%`
          : `${range.bins} bins`;
  const amount =
    preset.side === 'token'
      ? `${preset.tokenPct}% Token`
      : preset.side === 'ratio'
        ? `${preset.totalSol} SOL ${ratioLabel(preset.solPct)}`
        : `${preset.sol} SOL`;
  const autoFill = preset.autoFill ? ' | Auto-Fill' : '';
  return `${amount} | ${preset.strategy} | ${rangeText}${autoFill}`;
}

/** Returns a message for the first invalid field, or null when the preset is valid. */
export function validatePreset(preset: Preset): string | null {
  if (preset.side === 'token') {
    const { tokenPct } = preset;
    if (!Number.isFinite(tokenPct) || tokenPct <= 0 || tokenPct > 100) {
      return 'Token % must be above 0 and at most 100.';
    }
  } else if (preset.side === 'ratio') {
    if (!Number.isFinite(preset.totalSol) || preset.totalSol <= 0) {
      return 'Total position must be greater than 0.';
    }
    if (!Number.isInteger(preset.solPct) || preset.solPct < 1 || preset.solPct > 99) {
      return 'SOL share must be a whole number from 1 to 99.';
    }
  } else if (!Number.isFinite(preset.sol) || preset.sol <= 0) {
    return 'SOL amount must be greater than 0.';
  }
  if (!STRATEGIES.includes(preset.strategy)) {
    return 'Choose a strategy.';
  }
  const { range } = preset;
  if (range.mode === 'bins') {
    if (preset.strategy === 'Wave') {
      return 'Wave is only on DLMM Pro, which has no bins. Choose a % range instead.';
    }
    // A ratio needs a bin on each side of the one the price is in.
    const minBins = preset.side === 'ratio' ? 3 : 2;
    if (!Number.isInteger(range.bins) || range.bins < minBins) {
      return `Total bins must be a whole number of at least ${minBins}.`;
    }
    return null;
  }
  if (range.mode !== 'maxPercent') {
    const { minPct } = range;
    if (!Number.isFinite(minPct) || minPct >= 0 || minPct < MIN_PCT_LIMIT) {
      return `Min % must be between ${MIN_PCT_LIMIT} and 0, for example -74.`;
    }
  }
  if (range.mode !== 'percent' && (!Number.isFinite(range.maxPct) || range.maxPct <= 0)) {
    return 'Max % must be above 0, for example 100.';
  }
  return null;
}

export const SOL_MINT = 'So11111111111111111111111111111111111111112';

const POOL_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Classic DLMM pools are made of bins. DLMM Pro pools have ticks instead. */
export type PoolKind = 'dlmm' | 'dlmm-pro';

export interface PoolRef {
  kind: PoolKind;
  address: string;
}

/** The pool from a pool page's path, such as `/dlmm/<address>` or `/dlmm-pro/<address>`. */
export function poolFromPath(pathname: string): PoolRef | null {
  const segments = pathname.split('/').filter(Boolean);
  const at = segments.findIndex((segment) => segment === 'dlmm' || segment === 'dlmm-pro');
  const address = segments[at + 1];
  if (at < 0 || !address || !POOL_ADDRESS.test(address)) return null;
  return { kind: segments[at] as PoolKind, address };
}

/**
 * The second token's mint from Meteora's pool API reply. Null unless the reply
 * is for this pool, so an unexpected reply never counts as SOL.
 */
export function quoteMintFromPool(data: unknown, poolAddress: string): string | null {
  const pool = data as { address?: unknown; token_y?: { address?: unknown } } | null;
  if (pool?.address !== poolAddress) return null;
  const mint = pool.token_y?.address;
  return typeof mint === 'string' && mint ? mint : null;
}

/** A DLMM Pro pool's tick spacing from Meteora's pool API reply, or null if it isn't there. */
export function tickSpacingFromPool(data: unknown, poolAddress: string): number | null {
  const pool = data as { address?: unknown; pool_config?: { tick_spacing?: unknown } } | null;
  if (pool?.address !== poolAddress) return null;
  const spacing = pool.pool_config?.tick_spacing;
  return typeof spacing === 'number' && Number.isInteger(spacing) && spacing > 0 ? spacing : null;
}

/** The price step between two usable ticks. One tick is 0.01%, and steps compound. */
export function tickStepBps(tickSpacing: number): number {
  return (Math.pow(1.0001, tickSpacing) - 1) * 10_000;
}

export interface PanelState {
  sol: number;
  strategySelected: boolean;
  autoFillOn: boolean;
  tokenAmount: number;
  tokenBalance: number;
  /** SOL per token. Only ratio presets need it. */
  poolPrice?: number;
  /** Null on DLMM Pro, which has no bins, or when the panel doesn't show a count. */
  bins?: number | null;
}

/** The most bins one position can hold. Fixed in Meteora's on-chain program. */
const MAX_POSITION_BINS = 1400;

// Wide enough for a balance Meteora shortens, such as "4.94M".
const AMOUNT_TOLERANCE = 0.01;

/**
 * False for an empty or unreadable field, and when there is nothing real to expect,
 * such as a share of a zero balance or an amount worked out from a zero price.
 */
export function amountMatches(actual: number, expected: number): boolean {
  if (!Number.isFinite(expected) || expected <= 0) return false;
  return Math.abs(actual - expected) <= expected * AMOUNT_TOLERANCE;
}

/** The amount to type for a share of a balance, rounded down so it can't exceed it. */
export function tokenAmountFor(balance: number, pct: number): number {
  return Math.floor((balance * pct) / 100 * 1e6) / 1e6;
}

/** True only when clearly short, since a balance like "4.94M" is itself rounded. */
export function exceedsBalance(needed: number, balance: number): boolean {
  return needed > balance * (1 + AMOUNT_TOLERANCE);
}

export interface RatioAmounts {
  sol: number;
  token: number;
}

/** Splits a position priced in SOL into what to deposit of each token. */
export function ratioAmounts(totalSol: number, solPct: number, price: number): RatioAmounts {
  return {
    sol: Math.round((totalSol * solPct) / 100 * 1e6) / 1e6,
    token: Math.floor(((totalSol * (100 - solPct)) / 100 / price) * 1e6) / 1e6,
  };
}

/** Returns what differs between the panel and the preset, or null when they match. */
export function findMismatch(preset: Preset, state: PanelState): string | null {
  if (preset.side === 'token') {
    if (!amountMatches(state.tokenAmount, (state.tokenBalance * preset.tokenPct) / 100)) {
      return `The token amount is not ${preset.tokenPct}% of your balance.`;
    }
    if (state.sol > 0) {
      return 'The SOL amount is filled, so this is not single-sided token. Check Auto-Fill.';
    }
  } else if (preset.side === 'ratio') {
    if (!(state.tokenBalance > 0) || exceedsBalance(state.tokenAmount, state.tokenBalance)) {
      return "Your token balance no longer covers this, or can't be read.";
    }
    const expected = ratioAmounts(preset.totalSol, preset.solPct, state.poolPrice ?? Number.NaN);
    if (state.sol !== expected.sol) {
      return `The SOL amount no longer matches ${expected.sol}.`;
    }
    if (!amountMatches(state.tokenAmount, expected.token)) {
      return `The token amount no longer gives ${ratioLabel(preset.solPct)} at the current price. Run the preset again.`;
    }
  } else if (state.sol !== preset.sol) {
    return `The SOL amount no longer matches ${preset.sol}.`;
  }
  if (!state.strategySelected) {
    return `${preset.strategy} is no longer selected.`;
  }
  if (state.autoFillOn !== preset.autoFill) {
    return `Auto-Fill should be ${preset.autoFill ? 'on' : 'off'}.`;
  }
  // The toggle is read from a CSS class. A filled amount catches it being misread.
  if ((preset.side ?? 'sol') === 'sol' && !preset.autoFill && state.tokenAmount > 0) {
    return 'The token amount is filled, so this is not single-sided SOL. Check Auto-Fill.';
  }
  // Meteora locks Auto-Fill or turns it off when the range holds only SOL. This catches it if not.
  if (preset.autoFill && !(state.tokenAmount > 0)) {
    return 'The token amount is empty, so this may be only SOL. Check Auto-Fill and the price range.';
  }
  if (state.bins && state.bins > MAX_POSITION_BINS) {
    return `This range needs ${state.bins} bins on this pool, but a position can have at most ${MAX_POSITION_BINS}. Use a narrower range or a pool with a larger bin step.`;
  }
  return null;
}

/** How a pool divides up its prices. */
export interface PriceGrid {
  kind: PoolKind;
  /** Width of one bin or tick step. Null when classic DLMM's panel doesn't reveal it. */
  stepBps: number | null;
}

const UNKNOWN_STEP_TOLERANCE_PCT = 2;
const ROUNDING_TOLERANCE_PCT = 0.02;
// Half of the second decimal DLMM Pro shows. Near -100%, anything looser would let the
// price be far off.
const PRO_ROUNDING_TOLERANCE_PCT = 0.0051;
// DLMM Pro's price moves between ticks, so a live percentage drifts a little after it's typed.
const DRIFT_ALLOWANCE_BPS = 10;

/** How far a percentage may land from the one asked for. */
export function rangeTolerancePct({ kind, stepBps }: PriceGrid, atPct: number): number {
  if (stepBps === null) return UNKNOWN_STEP_TOLERANCE_PCT;
  if (kind === 'dlmm') return oneStepPct(atPct, stepBps) + ROUNDING_TOLERANCE_PCT;
  // DLMM Pro rounds to the nearest tick, so it is never more than half a step off.
  return oneStepPct(atPct, stepBps / 2 + DRIFT_ALLOWANCE_BPS) + PRO_ROUNDING_TOLERANCE_PCT;
}

/** One tick step from the price, in percent. Going down, a step covers a little less. */
function stepFromPricePct(stepBps: number, side: 'above' | 'below'): number {
  return side === 'above' ? stepBps / 100 : stepBps / 100 / (1 + stepBps / 10_000);
}

/** DLMM Pro marks anything above the price with a "+", so "+0.00%" is above it and "-0.00%" below. */
const isBelowPrice = (pct: number) => pct < 0 || Object.is(pct, -0);

/** The value the percentage fields end up with, since they hold two decimals. */
export const typedPct = (pct: number) => Number(pct.toFixed(2));

/** True when a token-only range starts at the price. On DLMM Pro it can't start below it. */
export function startsAtPrice(grid: PriceGrid, minPct: number): boolean {
  if (grid.kind === 'dlmm') return Math.abs(minPct) <= rangeTolerancePct(grid, 0);
  return !isBelowPrice(minPct) && minPct <= stepFromPricePct(grid.stepBps!, 'above') + PRO_ROUNDING_TOLERANCE_PCT;
}

/** True when a SOL-only range on DLMM Pro ends at the price, without going above it. */
export function endsAtPrice(grid: PriceGrid, maxPct: number): boolean {
  const lowest = -(stepFromPricePct(grid.stepBps!, 'below') + PRO_ROUNDING_TOLERANCE_PCT);
  return isBelowPrice(maxPct) && maxPct >= lowest;
}

/**
 * What to type to land on the first usable tick above or below the price. DLMM
 * Pro rounds to the nearest tick, so 0 could land on the wrong side, and then
 * the range would need both tokens. Halfway to the next step never does.
 * Classic DLMM has a bin at the price, so 0 is right there.
 */
export function firstStepPct({ kind, stepBps }: PriceGrid, side: 'above' | 'below'): number {
  if (kind === 'dlmm') return 0;
  // The fields hold two decimals. Rounding away from the price can skip a tick that all but
  // touches it, but never lands on the wrong side.
  const half = Math.ceil(stepFromPricePct(stepBps!, side) * 50) / 100;
  return side === 'above' ? half : -half;
}

/** A price range as the panel shows it, relative to the live price. */
export interface PctRange {
  minPct: number;
  maxPct: number;
}

// Both percentages are rounded to two decimals, so Min can be off by a little either way.
const SAME_RANGE_TOLERANCE_PCT = 0.02;

/**
 * How far the price has moved since the range read `then`, as a fraction. The
 * panel's percentages follow the live price, so a move shifts both by the same
 * factor. Null when they don't agree, because then the range itself was changed.
 */
export function priceMoveSince(then: PctRange, now: PctRange): number | null {
  // Max is the more precise of the two, being the larger price.
  const move = (1 + then.maxPct / 100) / (1 + now.maxPct / 100) - 1;
  const expectedMin = ((1 + then.minPct / 100) / (1 + move) - 1) * 100;
  return Math.abs(now.minPct - expectedMin) <= SAME_RANGE_TOLERANCE_PCT ? move : null;
}

// Just under 1%, because rounding can turn a one-bin move on a 1% pool into 0.9999%.
const PRICE_MOVED = 0.0099;
// A live price ticks up and down all the time, so crossing an edge by less doesn't count.
const PRICE_CROSSED = 0.001;

/** True when the price has moved enough since `then` that the preset should run again. */
export function priceMovedAway(then: PctRange, now: PctRange): boolean {
  const move = Math.abs(priceMoveSince(then, now) ?? 0);
  // Crossing an edge changes which tokens the range needs.
  const crossed = then.minPct < 0 !== now.minPct < 0 || then.maxPct > 0 !== now.maxPct > 0;
  return move >= PRICE_MOVED || (crossed && move >= PRICE_CROSSED);
}

/** Parses Meteora's formatted field text, such as "-74.92%" or "1,250.5". */
export function parseNumber(text: string): number {
  const cleaned = text.replace(/[%,\s]/g, '');
  return cleaned === '' ? Number.NaN : Number(cleaned);
}

const BALANCE_SUFFIXES: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';

/** "4" to "₄", for prices that mark the zero count with a <sub> element instead. */
export const toSubscriptDigits = (text: string) =>
  text.replace(/\d/g, (digit) => SUBSCRIPT_DIGITS[Number(digit)]!);

/**
 * Parses Meteora's price text. Small prices shorten their leading zeros to a
 * subscript count, so "0.0₄1708" means 0.00001708. NaN if unreadable.
 */
export function parsePrice(text: string): number {
  const trimmed = text.trim();
  const match = /^0\.0([₀-₉]+)(\d+)$/.exec(trimmed);
  if (!match?.[1] || !match[2]) return parseNumber(trimmed);
  const zeros = Number([...match[1]].map((digit) => SUBSCRIPT_DIGITS.indexOf(digit)).join(''));
  return Number(`0.${'0'.repeat(zeros)}${match[2]}`);
}

/** Parses a wallet balance, such as "0.27142", "1,250.5" or "4.94M". NaN if unreadable. */
export function parseBalance(text: string): number {
  const match = /^([\d,.]+)\s*([KMBT])?$/i.exec(text.trim());
  if (!match?.[1]) return Number.NaN;
  return parseNumber(match[1]) * (BALANCE_SUFFIXES[match[2]?.toUpperCase() ?? ''] ?? 1);
}

/**
 * Works out a pool's bin step from what the panel already shows, since
 * maxPrice / minPrice = (1 + step) ^ (bins - 1).
 */
export function deriveBinStepBps(
  minPct: number,
  maxPct: number,
  bins: number | null,
): number | null {
  if (bins === null || bins < 2) return null;
  const ratio = (1 + maxPct / 100) / (1 + minPct / 100);
  if (!Number.isFinite(ratio) || ratio <= 1) return null;
  const bps = Math.round((Math.pow(ratio, 1 / (bins - 1)) - 1) * 10_000);
  return bps >= 1 ? bps : null;
}

/** Width of one bin or tick step, in percentage points, at the given price offset. */
export function oneStepPct(atPct: number, stepBps: number): number {
  return (1 + atPct / 100) * (stepBps / 100);
}

/**
 * True when typing `target` would leave an edge shown at `shown` on the bin or tick it is on.
 * Meteora then keeps showing the typed number instead of the real one, so it's better not typed.
 */
export function staysOnStep({ kind, stepBps }: PriceGrid, shown: number, target: number): boolean {
  if (stepBps === null) return false;
  const typed = typedPct(target);
  if (kind === 'dlmm') return shown <= typed && typed < shown + oneStepPct(shown, stepBps);
  return Math.abs(shown - typed) <= oneStepPct(typed, stepBps / 2);
}

/**
 * What to type to land on the bin whose edge the panel shows as `pct`. Classic DLMM rounds
 * down to a bin, so typing the shown value itself can land one bin too low.
 */
export function insideBinPct(pct: number, stepBps: number | null): number {
  return stepBps === null ? pct : maxPctForBins(pct, 1, stepBps);
}

/**
 * Min % that yields `bins` total bins with the Max price left where it is.
 * Aims a quarter-bin above the boundary so rounding down lands on the intended bin.
 */
export function minPctForBins(
  maxPct: number,
  bins: number,
  binStepBps: number,
): number {
  const step = 1 + binStepBps / 10_000;
  const edge = (1 + maxPct / 100) * Math.pow(step, -(bins - 1));
  const aimed = edge * Math.pow(step, 0.25);
  return (aimed - 1) * 100;
}

/** Max % that yields `bins` total bins from the given Min, aiming the same quarter-bin up. */
export function maxPctForBins(
  minPct: number,
  bins: number,
  binStepBps: number,
): number {
  const step = 1 + binStepBps / 10_000;
  const edge = (1 + minPct / 100) * Math.pow(step, bins - 1);
  const aimed = edge * Math.pow(step, 0.25);
  return (aimed - 1) * 100;
}

/** Bins below and above the one the price is in, shared out by the SOL share. */
export function splitBins(totalBins: number, solPct: number): { below: number; above: number } {
  const outer = totalBins - 1;
  const below = Math.min(Math.max(Math.round((outer * solPct) / 100), 1), outer - 1);
  return { below, above: outer - below };
}

/** Min % and Max % that spread `totalBins` around the current price by the SOL share. */
export function ratioRangeForBins(
  totalBins: number,
  solPct: number,
  binStepBps: number,
): { minPct: number; maxPct: number } {
  const { below, above } = splitBins(totalBins, solPct);
  return {
    minPct: minPctForBins(0, below + 1, binStepBps),
    maxPct: maxPctForBins(0, above + 1, binStepBps),
  };
}
