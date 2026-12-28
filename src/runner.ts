import {
  PresetError,
  findStrategyButton,
  isAutoFillOn,
  isStrategySelected,
  readPanel,
  readPoolPrice,
  readRange,
  type Panel,
  type RangeSnapshot,
  type TokenField,
} from './dom';
import { typeAndCommit, waitFor, waitForQuiet } from './input';
import { confirmRealSol, type PoolInfo } from './pool';
import {
  MIN_PCT_LIMIT,
  amountMatches,
  deriveBinStepBps,
  endsAtPrice,
  exceedsBalance,
  findMismatch,
  firstStepPct,
  insideBinPct,
  maxPctForBins,
  minPctForBins,
  oneStepPct,
  parseBalance,
  parseNumber,
  poolFromPath,
  priceMoveSince,
  ratioAmounts,
  ratioLabel,
  rangeTolerancePct,
  ratioRangeForBins,
  startsAtPrice,
  staysOnStep,
  tokenAmountFor,
  typedPct,
  unsupportedReason,
  type Preset,
  type PriceGrid,
  type RatioAmounts,
  type RatioPreset,
  type SolPreset,
  type TokenPreset,
} from './presets';

// Must stay above the 300 ms debounce Meteora uses to snap the range after an amount edit.
const QUIET_MS = 400;
const QUIET_TIMEOUT_MS = 3000;
const STATE_TIMEOUT_MS = 2000;
const LOAD_TIMEOUT_MS = 5000;
const MAX_RANGE_ATTEMPTS = 2;
const PARTIAL_FILL_NOTE = 'The panel may be only partly filled, so check it before creating.';

const rangeNotReady = (range: RangeSnapshot) =>
  !Number.isFinite(range.minPct) || !Number.isFinite(range.maxPct);

const describeRange = (now: RangeSnapshot) =>
  `${now.minPct}% to ${now.maxPct}%${now.bins === null ? '' : `, ${now.bins} bins`}`;

/** The price step is known on DLMM Pro, and worked out from the panel on classic DLMM. */
const gridOf = ({ kind, tickStepBps }: PoolInfo, start: RangeSnapshot): PriceGrid => ({
  kind,
  stepBps: tickStepBps ?? deriveBinStepBps(start.minPct, start.maxPct, start.bins),
});

/** Reads the final range, refusing one that is unreadable or, on DLMM Pro, empty. */
function readFinalRange(range: () => RangeSnapshot, { kind }: PriceGrid): RangeSnapshot {
  const now = range();
  if (rangeNotReady(now) || (kind === 'dlmm-pro' && now.minPct >= now.maxPct)) {
    throw new PresetError(`The price range isn't usable: ${describeRange(now)}.`);
  }
  return now;
}

const readBalance = (field: TokenField) => parseBalance(field.balanceButton?.innerText ?? '');

const readTokenBalance = (current: Panel) => readBalance(current.tokenX);

/** Read-only, so a token preset with nothing to deposit never touches the panel. */
function checkTokenBalance(current: Panel): void {
  if (current.tokenX.input.disabled) {
    throw new PresetError('The panel is locked right now. Try again in a moment.');
  }
  const balance = readTokenBalance(current);
  if (Number.isNaN(balance)) {
    throw new PresetError(`Couldn't read your ${current.tokenX.symbol} balance. Check your wallet is connected.`);
  }
  if (balance <= 0) {
    throw new PresetError(`This wallet has no ${current.tokenX.symbol} to deposit.`);
  }
}

function checkCanAfford(field: TokenField, needed: number): void {
  const balance = readBalance(field);
  if (Number.isNaN(balance)) {
    throw new PresetError(`Couldn't read your ${field.symbol} balance. Check your wallet is connected.`);
  }
  if (exceedsBalance(needed, balance)) {
    throw new PresetError(`This needs ${needed} ${field.symbol}, but your wallet has ${balance}.`);
  }
}

/** Read-only, so a ratio the wallet can't cover never touches the panel. */
function planRatioDeposit(preset: RatioPreset, current: Panel): RatioAmounts {
  if (current.tokenX.input.disabled) {
    throw new PresetError('The panel is locked right now. Try again in a moment.');
  }
  const price = readPoolPrice();
  const expected = `SOL/${current.tokenX.symbol}`;
  if (price.pair !== expected) {
    throw new PresetError(
      `The pool price is shown as ${price.pair}. Click it to switch back to ${expected}, then try again.`,
    );
  }
  if (!Number.isFinite(price.value) || price.value <= 0) {
    throw new PresetError("Couldn't read the current pool price.");
  }
  const amounts = ratioAmounts(preset.totalSol, preset.solPct, price.value);
  if (amounts.sol <= 0 || amounts.token <= 0) {
    throw new PresetError('That total position is too small to split.');
  }
  checkCanAfford(current.tokenY, amounts.sol);
  checkCanAfford(current.tokenX, amounts.token);
  return amounts;
}

function checkPool(panel: Panel): void {
  if (panel.tokenY.symbol !== 'SOL') {
    throw new PresetError(
      `Presets need a TOKEN/SOL pool. This one is ${panel.tokenX.symbol}/${panel.tokenY.symbol}.`,
    );
  }
  const expected = `${panel.tokenY.symbol}/${panel.tokenX.symbol}`;
  if (panel.pairLabel !== expected) {
    throw new PresetError(
      `The price is flipped to ${panel.pairLabel}. Click it to switch back to ${expected}, then try again.`,
    );
  }
  if (panel.minInput.disabled || panel.tokenY.input.disabled) {
    throw new PresetError('The panel is locked right now. Try again in a moment.');
  }
}

export interface ReadyPanel {
  summary: string;
  range: RangeSnapshot;
}

/** `lastRange` is what the panel held when a preset last finished on it, if one has. */
export async function applyPreset(
  form: HTMLFormElement,
  preset: Preset,
  lastRange: RangeSnapshot | null,
  signal: AbortSignal,
  onStep: (message: string) => void,
): Promise<ReadyPanel> {
  const panel = () => readPanel(form);
  const range = () => readRange(form, panel());
  const settle = () => {
    const read = () => {
      const current = panel();
      return [
        current.minInput.value,
        current.maxInput.value,
        range().bins,
        current.tokenX.input.value,
        current.tokenY.input.value,
      ].join('|');
    };
    return waitForQuiet(read, QUIET_MS, QUIET_TIMEOUT_MS, signal);
  };

  const kind = poolFromPath(location.pathname)?.kind;
  const unsupported = kind && unsupportedReason(preset, kind);
  if (unsupported) throw new PresetError(unsupported);

  onStep('Checking the panel…');
  const loaded = await waitFor(() => !rangeNotReady(range()), LOAD_TIMEOUT_MS, signal);
  if (!loaded) throw new PresetError('The price range has not loaded yet.');
  checkPool(panel());
  const pool = await confirmRealSol(signal);
  requireStrategyButton(preset, panel());
  if (preset.side === 'token') checkTokenBalance(panel());
  const ratioDeposit = preset.side === 'ratio' ? planRatioDeposit(preset, panel()) : null;

  // Everything above only reads the panel. From here on, a failure can leave it part-filled.
  try {
    await setAutoFill(preset.autoFill, panel, signal, onStep);
    if (preset.side === 'token') await setTokenAmount(preset, panel, settle, signal, onStep);
    else if (preset.side === 'ratio') await setRatioAmounts(ratioDeposit!, panel, settle, signal, onStep);
    else await setAmounts(preset, panel, settle, signal, onStep);

    onStep(`Selecting ${preset.strategy}…`);
    await setStrategy(preset, panel, signal);

    onStep('Setting the price range…');
    const summary =
      preset.side === 'token'
        ? await setTokenRange(preset, pool, panel, range, settle, signal)
        : preset.side === 'ratio'
          ? await setRatioRange(preset, pool, panel, range, settle, signal)
          : await setRange(preset, pool, lastRange, panel, range, settle, signal);
    const filled = range();
    verifyPanel(preset, panel(), filled.bins);
    return { summary, range: filled };
  } catch (error) {
    if (error instanceof PresetError) {
      throw new PresetError(`${error.message} ${PARTIAL_FILL_NOTE}`);
    }
    throw error;
  }
}

function verifyPanel(preset: Preset, current: Panel, bins: number | null): void {
  const mismatch = findMismatch(preset, {
    sol: parseNumber(current.tokenY.input.value),
    strategySelected: isStrategySelected(current, preset.strategy),
    autoFillOn: isAutoFillOn(current),
    tokenAmount: parseNumber(current.tokenX.input.value),
    tokenBalance: readTokenBalance(current),
    // Read fresh, so a price that moved during the run fails the ratio check.
    poolPrice: preset.side === 'ratio' ? readPoolPrice().value : undefined,
    bins,
  });
  if (mismatch) throw new PresetError(mismatch);
}

async function setAutoFill(
  wanted: boolean,
  panel: () => Panel,
  signal: AbortSignal,
  onStep: (message: string) => void,
): Promise<void> {
  // First on purpose: switching Auto-Fill on resets the price range.
  if (isAutoFillOn(panel()) === wanted) return;
  if (panel().autoFillToggle.disabled) {
    throw new PresetError(`Auto-Fill can't be turned ${wanted ? 'on' : 'off'} on this pool right now.`);
  }
  onStep(`Turning Auto-Fill ${wanted ? 'on' : 'off'}…`);
  panel().autoFillLabel.click();
  const changed = await waitFor(() => isAutoFillOn(panel()) === wanted, STATE_TIMEOUT_MS, signal);
  if (!changed) throw new PresetError('Auto-Fill did not change.');
}

async function setTokenAmount(
  preset: TokenPreset,
  panel: () => Panel,
  settle: () => Promise<void>,
  signal: AbortSignal,
  onStep: (message: string) => void,
): Promise<void> {
  const { tokenPct } = preset;
  onStep(`Entering ${tokenPct}% of your ${panel().tokenX.symbol}…`);

  // With Auto-Fill off, two non-zero amounts make Meteora reset the range.
  const { tokenY } = panel();
  if (!tokenY.input.disabled && parseNumber(tokenY.input.value) > 0) {
    await typeAndCommit(tokenY.input, '', signal);
  }

  // Again, because a balance that has dropped to zero since would have 0 typed in.
  checkTokenBalance(panel());
  const balance = readTokenBalance(panel());
  const tokenInput = () => panel().tokenX.input;
  const applied = () =>
    amountMatches(parseNumber(tokenInput().value), (balance * tokenPct) / 100);
  if (!applied()) {
    // Meteora's own controls know the unrounded balance, so prefer them to typing.
    const { percentButtons, balanceButton } = panel().tokenX;
    const shortcut =
      percentButtons.get(`${tokenPct}%`) ?? (tokenPct === 100 ? balanceButton : null);
    shortcut?.click();
    if (!shortcut || !(await waitFor(applied, STATE_TIMEOUT_MS, signal))) {
      await typeAndCommit(tokenInput(), String(tokenAmountFor(balance, tokenPct)), signal);
      if (!(await waitFor(applied, STATE_TIMEOUT_MS, signal))) {
        throw new PresetError('The token amount did not apply.');
      }
    }
  }
  await settle();
}

async function setAmounts(
  preset: SolPreset,
  panel: () => Panel,
  settle: () => Promise<void>,
  signal: AbortSignal,
  onStep: (message: string) => void,
): Promise<void> {
  onStep(`Entering ${preset.sol} SOL…`);
  const { tokenX } = panel();
  // With Auto-Fill off, two non-zero amounts make Meteora reset the range.
  if (!preset.autoFill && !tokenX.input.disabled && parseNumber(tokenX.input.value) > 0) {
    await typeAndCommit(tokenX.input, '', signal);
  }

  const solInput = () => panel().tokenY.input;
  if (parseNumber(solInput().value) !== preset.sol) {
    await typeAndCommit(solInput(), String(preset.sol), signal);
    const entered = await waitFor(
      () => parseNumber(solInput().value) === preset.sol,
      STATE_TIMEOUT_MS,
      signal,
    );
    if (!entered) throw new PresetError('The SOL amount did not apply.');
  }
  await settle();
}

async function setRatioAmounts(
  amounts: RatioAmounts,
  panel: () => Panel,
  settle: () => Promise<void>,
  signal: AbortSignal,
  onStep: (message: string) => void,
): Promise<void> {
  onStep(`Entering ${amounts.sol} SOL and ${amounts.token} ${panel().tokenX.symbol}…`);
  const solInput = () => panel().tokenY.input;
  const tokenInput = () => panel().tokenX.input;

  const solApplied = () => parseNumber(solInput().value) === amounts.sol;
  if (!solApplied()) {
    await typeAndCommit(solInput(), String(amounts.sol), signal);
    if (!(await waitFor(solApplied, STATE_TIMEOUT_MS, signal))) {
      throw new PresetError('The SOL amount did not apply.');
    }
    await settle();
  }

  const tokenApplied = () => amountMatches(parseNumber(tokenInput().value), amounts.token);
  if (!tokenApplied()) {
    await typeAndCommit(tokenInput(), String(amounts.token), signal);
    if (!(await waitFor(tokenApplied, STATE_TIMEOUT_MS, signal))) {
      throw new PresetError('The token amount did not apply.');
    }
  }
  await settle();
}

function requireStrategyButton(preset: Preset, current: Panel): HTMLButtonElement {
  const button = findStrategyButton(current, preset.strategy);
  if (!button) throw new PresetError(`Couldn't find the ${preset.strategy} button.`);
  return button;
}

async function setStrategy(
  preset: Preset,
  panel: () => Panel,
  signal: AbortSignal,
): Promise<void> {
  if (isStrategySelected(panel(), preset.strategy)) return;
  requireStrategyButton(preset, panel()).click();
  const selected = await waitFor(
    () => isStrategySelected(panel(), preset.strategy),
    STATE_TIMEOUT_MS,
    signal,
  );
  if (!selected) throw new PresetError(`${preset.strategy} did not select.`);
}

/** Moves one end of the range, unless it is already on the bin or tick that `target` means. */
async function setEdge(
  edge: 'minInput' | 'maxInput',
  target: number,
  grid: PriceGrid,
  panel: () => Panel,
  range: () => RangeSnapshot,
  settle: () => Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  const { minPct, maxPct } = range();
  if (staysOnStep(grid, edge === 'minInput' ? minPct : maxPct, target)) return;
  await typeAndCommit(panel()[edge], target.toFixed(2), signal);
  await settle();
}

/** Token-only liquidity sits above the price, so Min stays at it and Max is what varies. */
async function setTokenRange(
  preset: TokenPreset,
  pool: PoolInfo,
  panel: () => Panel,
  range: () => RangeSnapshot,
  settle: () => Promise<void>,
  signal: AbortSignal,
): Promise<string> {
  const start = range();
  const grid = gridOf(pool, start);
  const step = grid.stepBps;
  const spec = preset.range;
  if (spec.mode === 'bins' && step === null) {
    throw new PresetError("Couldn't work out this pool's bin step from the panel.");
  }

  let target = spec.mode === 'bins' ? maxPctForBins(0, spec.bins, step!) : spec.maxPct;

  for (let attempt = 1; ; attempt++) {
    // Max goes first: on a SOL-side range Max is about 0, so Min can't move up to it yet.
    await setEdge('maxInput', target, grid, panel, range, settle, signal);
    if (!startsAtPrice(grid, range().minPct)) {
      await typeAndCommit(panel().minInput, firstStepPct(grid, 'above').toFixed(2), signal);
      await settle();
    }

    const now = readFinalRange(range, grid);
    if (!startsAtPrice(grid, now.minPct)) {
      throw new PresetError(`Min should be at the current price but got ${describeRange(now)}.`);
    }
    if (spec.mode === 'bins') {
      if (now.bins === spec.bins) return `Ready: ${describeRange(now)}. Review, then create.`;
      if (attempt >= MAX_RANGE_ATTEMPTS || now.bins === null) {
        throw new PresetError(`Wanted ${spec.bins} bins but got ${describeRange(now)}.`);
      }
      target -= (now.bins - spec.bins) * oneStepPct(target, step!);
      continue;
    }

    if (Math.abs(now.maxPct - typedPct(target)) <= rangeTolerancePct(grid, target)) {
      return `Ready: ${describeRange(now)}. Review, then create.`;
    }
    if (attempt >= MAX_RANGE_ATTEMPTS) {
      throw new PresetError(`Wanted Max ${target}% but got ${describeRange(now)}.`);
    }
  }
}

/** Runs after both amounts, because entering them makes Meteora reset the range. */
async function setRatioRange(
  preset: RatioPreset,
  pool: PoolInfo,
  panel: () => Panel,
  range: () => RangeSnapshot,
  settle: () => Promise<void>,
  signal: AbortSignal,
): Promise<string> {
  const start = range();
  const grid = gridOf(pool, start);
  const step = grid.stepBps;
  const spec = preset.range;
  if (spec.mode === 'bins' && step === null) {
    throw new PresetError("Couldn't work out this pool's bin step from the panel.");
  }

  const ready = (now: RangeSnapshot) => {
    const { tokenX, tokenY } = panel();
    const deposit = `${tokenY.input.value} SOL + ${tokenX.input.value} ${tokenX.symbol}`;
    return `Ready: ${deposit} (${ratioLabel(preset.solPct)}), ${describeRange(now)}. Review, then create.`;
  };

  let target =
    spec.mode === 'bins'
      ? ratioRangeForBins(spec.bins, preset.solPct, step!)
      : { minPct: spec.minPct, maxPct: spec.maxPct };

  for (let attempt = 1; ; attempt++) {
    if (target.minPct < MIN_PCT_LIMIT) {
      throw new PresetError('That many bins would go past the lowest allowed Min price.');
    }
    await setEdge('minInput', target.minPct, grid, panel, range, settle, signal);
    await setEdge('maxInput', target.maxPct, grid, panel, range, settle, signal);

    const now = readFinalRange(range, grid);
    if (spec.mode === 'bins') {
      if (now.bins === spec.bins && now.minPct < 0 && now.maxPct > 0) return ready(now);
      if (attempt >= MAX_RANGE_ATTEMPTS || now.bins === null) {
        throw new PresetError(`Wanted ${spec.bins} bins around the price but got ${describeRange(now)}.`);
      }
      target = {
        ...target,
        maxPct: target.maxPct - (now.bins - spec.bins) * oneStepPct(target.maxPct, step!),
      };
      continue;
    }

    // Rounding to a tick can carry a narrow side across the price, leaving one token out.
    const holdsBoth = pool.kind === 'dlmm' || (now.minPct < 0 && now.maxPct > 0);
    if (
      holdsBoth &&
      Math.abs(now.minPct - typedPct(target.minPct)) <= rangeTolerancePct(grid, target.minPct) &&
      Math.abs(now.maxPct - typedPct(target.maxPct)) <= rangeTolerancePct(grid, target.maxPct)
    ) {
      return ready(now);
    }
    if (attempt >= MAX_RANGE_ATTEMPTS) {
      throw new PresetError(
        `Wanted ${target.minPct}% to ${target.maxPct}% but got ${describeRange(now)}.`,
      );
    }
  }
}

async function setRange(
  preset: SolPreset,
  pool: PoolInfo,
  lastRange: RangeSnapshot | null,
  panel: () => Panel,
  range: () => RangeSnapshot,
  settle: () => Promise<void>,
  signal: AbortSignal,
): Promise<string> {
  // Running a preset again leaves Max at the old price. Put it back where it was next to the
  // price, but only when the price moved it: a Max the user has set stays. DLMM Pro's
  // SOL-only ranges are handled below.
  const endsAtTick = pool.kind === 'dlmm-pro' && !preset.autoFill;
  if (lastRange && !endsAtTick && priceMoveSince(lastRange, range())) {
    const grid = gridOf(pool, range());
    await setEdge('maxInput', insideBinPct(lastRange.maxPct, grid.stepBps), grid, panel, range, settle, signal);
  }

  const start = range();
  const grid = gridOf(pool, start);
  const step = grid.stepBps;
  if (preset.range.mode === 'bins' && step === null) {
    throw new PresetError("Couldn't work out this pool's bin step from the panel.");
  }

  let target =
    preset.range.mode === 'percent'
      ? preset.range.minPct
      : minPctForBins(start.maxPct, preset.range.bins, step!);

  // Meteora ends a new SOL-only range at the price, but leaves an old one where it was
  // when the price has moved since. Classic DLMM's Max is the user's to change.
  const maxIsStale = ({ maxPct }: RangeSnapshot) =>
    endsAtTick && !endsAtPrice(grid, maxPct);
  const refreshMax = async () => {
    if (!maxIsStale(range())) return;
    await typeAndCommit(panel().maxInput, firstStepPct(grid, 'below').toFixed(2), signal);
    await settle();
  };

  // Before Min, in case the price has climbed so far that Max is below where Min should go.
  await refreshMax();

  for (let attempt = 1; ; attempt++) {
    const { maxPct } = range();
    if (target < MIN_PCT_LIMIT) {
      throw new PresetError('That many bins would go past the lowest allowed Min price.');
    }
    if (target >= maxPct) {
      throw new PresetError(`Min (${target.toFixed(2)}%) must be below Max (${maxPct}%).`);
    }

    await setEdge('minInput', target, grid, panel, range, settle, signal);
    await refreshMax();

    const now = readFinalRange(range, grid);
    if (maxIsStale(now)) {
      throw new PresetError(`Max should be just below the current price but got ${describeRange(now)}.`);
    }
    if (preset.range.mode === 'bins') {
      if (now.bins === preset.range.bins) return `Ready: ${describeRange(now)}. Review, then create.`;
      if (attempt >= MAX_RANGE_ATTEMPTS || now.bins === null) {
        throw new PresetError(`Wanted ${preset.range.bins} bins but got ${describeRange(now)}.`);
      }
      target += (now.bins - preset.range.bins) * oneStepPct(target, step!);
      continue;
    }

    if (Math.abs(now.minPct - typedPct(target)) <= rangeTolerancePct(grid, target)) {
      return `Ready: ${describeRange(now)}. Review, then create.`;
    }
    if (attempt >= MAX_RANGE_ATTEMPTS) {
      throw new PresetError(`Wanted Min ${target}% but got ${describeRange(now)}.`);
    }
  }
}
