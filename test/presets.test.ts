import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deriveBinStepBps,
  endsAtPrice,
  exceedsBalance,
  findMismatch,
  firstStepPct,
  insideBinPct,
  maxPctForBins,
  minPctForBins,
  parseBalance,
  parseNumber,
  parsePrice,
  poolFromPath,
  presetDetails,
  presetLabel,
  priceMoveSince,
  priceMovedAway,
  quoteMintFromPool,
  rangeTolerancePct,
  ratioAmounts,
  ratioRangeForBins,
  splitBins,
  staysOnStep,
  startsAtPrice,
  tickSpacingFromPool,
  tickStepBps,
  toSubscriptDigits,
  tokenAmountFor,
  unsupportedReason,
  validatePreset,
  type Preset,
  type PriceGrid,
  type RatioPreset,
  type TokenPreset,
} from '../src/presets.ts';

const preset: Preset = {
  id: 'a',
  sol: 2,
  strategy: 'Bid Ask',
  autoFill: false,
  range: { mode: 'percent', minPct: -74 },
};

test('parses formatted field text', () => {
  assert.equal(parseNumber('-74.92%'), -74.92);
  assert.equal(parseNumber('1,250.5'), 1250.5);
  assert.equal(parseNumber('-0.00%'), -0);
  assert.ok(Number.isNaN(parseNumber('')));
});

test('derives bin step from values seen on live pools', () => {
  assert.equal(deriveBinStepBps(-49.67, -0, 70), 100);
  assert.equal(deriveBinStepBps(-15.6, 18.48, 69), 50);
});

test('cannot derive a bin step without a usable range', () => {
  assert.equal(deriveBinStepBps(-10, 0, 1), null);
  assert.equal(deriveBinStepBps(-10, 0, null), null);
  assert.equal(deriveBinStepBps(0, 0, 70), null);
});

test('computes Min % for a bin count, a quarter-bin above the edge', () => {
  const min = minPctForBins(0, 70, 100);
  const edge = (Math.pow(1.01, -69) - 1) * 100;
  assert.ok(min > edge && min - edge < 0.25);
});

test('builds the label', () => {
  assert.equal(presetLabel(preset), '2 SOL | Bid Ask | -74%');
  assert.equal(
    presetLabel({ ...preset, autoFill: true, range: { mode: 'bins', bins: 69 } }),
    '2 SOL | Bid Ask | 69 bins | Auto-Fill',
  );
});

test('a name replaces the label but not the details', () => {
  const named = { ...preset, name: 'Dip catcher' };
  assert.equal(presetLabel(named), 'Dip catcher');
  assert.equal(presetDetails(named), '2 SOL | Bid Ask | -74%');
});

test('Wave needs a % range, since only DLMM Pro has it and Pro has no bins', () => {
  const wave: Preset = { ...preset, strategy: 'Wave' };
  assert.equal(validatePreset(wave), null);
  assert.match(validatePreset({ ...wave, range: { mode: 'bins', bins: 69 } })!, /Wave.*% range/);
});

test('says why a preset cannot run on a kind of pool', () => {
  const wave: Preset = { ...preset, strategy: 'Wave' };
  const bins: Preset = { ...preset, range: { mode: 'bins', bins: 69 } };
  assert.equal(unsupportedReason(preset, 'dlmm'), null);
  assert.equal(unsupportedReason(preset, 'dlmm-pro'), null);
  assert.equal(unsupportedReason(wave, 'dlmm-pro'), null);
  assert.match(unsupportedReason(wave, 'dlmm')!, /Wave/);
  assert.equal(unsupportedReason(bins, 'dlmm'), null);
  assert.match(unsupportedReason(bins, 'dlmm-pro')!, /bins/);
});

test('an Auto-Fill preset needs the token side filled too', () => {
  const both: Preset = { ...preset, autoFill: true };
  const state = { sol: 2, strategySelected: true, autoFillOn: true, tokenAmount: 1234, tokenBalance: 0 };
  assert.equal(findMismatch(both, state), null);
  assert.match(findMismatch(both, { ...state, tokenAmount: Number.NaN })!, /token amount is empty/);
  assert.match(findMismatch(both, { ...state, tokenAmount: 0 })!, /token amount is empty/);
});

test('a price or balance that reads zero never passes the final check', () => {
  const token: Preset = {
    id: 't', side: 'token', tokenPct: 100, strategy: 'Wave', autoFill: false,
    range: { mode: 'maxPercent', maxPct: 50 },
  };
  const ratio: Preset = {
    id: 'r', side: 'ratio', totalSol: 1, solPct: 50, strategy: 'Wave', autoFill: false,
    range: { mode: 'minMax', minPct: -50, maxPct: 50 },
  };
  const state = { strategySelected: true, autoFillOn: false };
  assert.notEqual(
    findMismatch(token, { ...state, sol: Number.NaN, tokenAmount: 0, tokenBalance: 0 }),
    null,
  );
  assert.notEqual(
    findMismatch(ratio, { ...state, sol: 0.5, tokenAmount: 5, tokenBalance: 10, poolPrice: 0 }),
    null,
  );
  const filled = { ...state, sol: 0.5, tokenAmount: 5, tokenBalance: 10, poolPrice: 0.1 };
  assert.equal(findMismatch(ratio, filled), null);
  for (const tokenBalance of [0, 1, Number.NaN]) {
    assert.match(findMismatch(ratio, { ...filled, tokenBalance })!, /balance/);
  }
  assert.equal(findMismatch(ratio, { ...filled, tokenBalance: 4.97 }), null);
});

const POOL = '5D6YvjigZaStjPhvehtXj7Xx8DNRGtJAuwgMv1br8k7M';
const SOL = 'So11111111111111111111111111111111111111112';

test('reads the pool and its kind from a pool page path', () => {
  const address = '5Af3Ahe81W4L19VDuRUSkCDdPRsSrDQ1LdJBEjnPrJzz';
  assert.deepEqual(poolFromPath(`/dlmm/${address}`), { kind: 'dlmm', address });
  assert.deepEqual(poolFromPath(`/dlmm-pro/${address}`), { kind: 'dlmm-pro', address });
  assert.deepEqual(poolFromPath(`/en/dlmm/${address}/positions`), { kind: 'dlmm', address });
  assert.deepEqual(poolFromPath(`/en/dlmm-pro/${address}/`), { kind: 'dlmm-pro', address });
});

test('finds no pool on other paths', () => {
  const address = '5Af3Ahe81W4L19VDuRUSkCDdPRsSrDQ1LdJBEjnPrJzz';
  for (const path of ['/', '/dlmm', '/dlmm-pro/', '/dlmm/create', `/portfolio/${address}`, `/dlmm/${address}0`]) {
    assert.equal(poolFromPath(path), null, path);
  }
});

test('reads tick spacing only from a reply for this pool', () => {
  const reply = { address: 'pool', pool_config: { tick_spacing: 128 } };
  assert.equal(tickSpacingFromPool(reply, 'pool'), 128);
  assert.equal(tickSpacingFromPool(reply, 'other'), null);
  for (const tick_spacing of [0, -1, 1.5, '128', undefined]) {
    assert.equal(tickSpacingFromPool({ address: 'pool', pool_config: { tick_spacing } }, 'pool'), null);
  }
  assert.equal(tickSpacingFromPool({ address: 'pool' }, 'pool'), null);
  assert.equal(tickSpacingFromPool(null, 'pool'), null);
});

test('turns tick spacing into a price step, matching the documented sizes', () => {
  assert.equal(tickStepBps(1).toFixed(2), '1.00');
  assert.equal(tickStepBps(100).toFixed(1), '100.5');
  assert.equal(tickStepBps(256).toFixed(0), '259');
});

test('keeps the zero count of a DLMM Pro price, which is drawn as 0.0<sub>4</sub>353', () => {
  assert.equal(toSubscriptDigits('4'), '₄');
  assert.equal(parsePrice(`0.0${toSubscriptDigits('4')}353`), 0.0000353);
  assert.equal(parsePrice(`0.0${toSubscriptDigits('12')}5`), 5e-13);
});

test("reads the second token's mint from Meteora's pool reply", () => {
  const reply = { address: POOL, token_x: { address: 'Bv1a7c' }, token_y: { address: SOL, symbol: 'SOL' } };
  assert.equal(quoteMintFromPool(reply, POOL), SOL);
  assert.equal(
    quoteMintFromPool({ ...reply, token_y: { address: 'FakeMint', symbol: 'SOL' } }, POOL),
    'FakeMint',
  );
});

test('never reads a mint from a reply it does not recognise', () => {
  const reply = { address: POOL, token_y: { address: SOL } };
  assert.equal(quoteMintFromPool(reply, 'AnotherPool'), null);
  assert.equal(quoteMintFromPool({ token_y: { address: SOL } }, POOL), null);
  assert.equal(quoteMintFromPool({ address: POOL }, POOL), null);
  assert.equal(quoteMintFromPool({ address: POOL, token_y: { address: 42 } }, POOL), null);
  assert.equal(quoteMintFromPool({ address: POOL, token_y: { address: '' } }, POOL), null);
  assert.equal(quoteMintFromPool(null, POOL), null);
  assert.equal(quoteMintFromPool('not json', POOL), null);
});

test('finds nothing wrong when the panel matches the preset', () => {
  const state = { sol: 2, strategySelected: true, autoFillOn: false, tokenAmount: Number.NaN, tokenBalance: 0 };
  assert.equal(findMismatch(preset, state), null);
  assert.equal(findMismatch(preset, { ...state, tokenAmount: 0 }), null);
  assert.equal(
    findMismatch({ ...preset, autoFill: true }, { ...state, autoFillOn: true, tokenAmount: 5 }),
    null,
  );
});

test('reports a panel that differs from the preset', () => {
  const state = { sol: 2, strategySelected: true, autoFillOn: false, tokenAmount: 0, tokenBalance: 0 };
  assert.match(findMismatch(preset, { ...state, sol: 1.5 })!, /SOL amount/);
  assert.match(findMismatch(preset, { ...state, sol: Number.NaN })!, /SOL amount/);
  assert.match(findMismatch(preset, { ...state, strategySelected: false })!, /Bid Ask/);
  assert.match(findMismatch(preset, { ...state, autoFillOn: true })!, /Auto-Fill/);
});

test('refuses a range with more bins than Meteora allows in one position', () => {
  const state = { sol: 2, strategySelected: true, autoFillOn: false, tokenAmount: 0, tokenBalance: 0 };
  // -74% on a pool with a bin step of 2, as seen on cbBTC-SOL.
  assert.match(findMismatch(preset, { ...state, bins: 6738 })!, /6738 bins.*1400/);
  assert.match(findMismatch(preset, { ...state, bins: 1401 })!, /1400/);
  assert.equal(findMismatch(preset, { ...state, bins: 1400 }), null);
  // DLMM Pro has no bins.
  assert.equal(findMismatch(preset, { ...state, bins: null }), null);
});

test('catches Auto-Fill being on when its toggle reads as off', () => {
  const state = { sol: 2, strategySelected: true, autoFillOn: false, tokenAmount: 1234, tokenBalance: 0 };
  assert.match(findMismatch(preset, state)!, /single-sided/);
});

const tokenPreset: TokenPreset = {
  id: 'b',
  side: 'token',
  tokenPct: 50,
  strategy: 'Spot',
  autoFill: false,
  range: { mode: 'maxPercent', maxPct: 100 },
};

test('builds the label for token-sided presets', () => {
  assert.equal(presetLabel(tokenPreset), '50% Token | Spot | +100%');
  assert.equal(
    presetDetails({ ...tokenPreset, tokenPct: 33, range: { mode: 'bins', bins: 69 } }),
    '33% Token | Spot | 69 bins',
  );
});

test('validates token-sided presets', () => {
  assert.equal(validatePreset(tokenPreset), null);
  assert.equal(validatePreset({ ...tokenPreset, tokenPct: 100 }), null);
  assert.match(validatePreset({ ...tokenPreset, tokenPct: 0 })!, /Token %/);
  assert.match(validatePreset({ ...tokenPreset, tokenPct: 101 })!, /Token %/);
  assert.match(validatePreset({ ...tokenPreset, tokenPct: Number.NaN })!, /Token %/);
  assert.match(validatePreset({ ...tokenPreset, range: { mode: 'maxPercent', maxPct: -5 } })!, /Max %/);
});

test('still accepts presets saved before the side existed', () => {
  assert.equal(preset.side, undefined);
  assert.equal(validatePreset(preset), null);
});

test('parses wallet balances, including shortened ones', () => {
  assert.equal(parseBalance('0.27142'), 0.27142);
  assert.equal(parseBalance('1,250.5'), 1250.5);
  assert.equal(parseBalance('4.94M'), 4_940_000);
  assert.equal(parseBalance('12k'), 12_000);
  assert.equal(parseBalance('0'), 0);
  assert.ok(Number.isNaN(parseBalance('')));
  assert.ok(Number.isNaN(parseBalance('<0.001')));
});

test('rounds a typed token amount down so it cannot exceed the balance', () => {
  assert.equal(tokenAmountFor(1000, 33), 330);
  assert.equal(tokenAmountFor(0.0000019, 100), 0.000001);
});

test('checks a token-sided panel against the balance', () => {
  const state = { sol: Number.NaN, strategySelected: true, autoFillOn: false, tokenAmount: 500, tokenBalance: 1000 };
  assert.equal(findMismatch(tokenPreset, state), null);
  assert.equal(findMismatch(tokenPreset, { ...state, sol: 0 }), null);
  assert.match(findMismatch(tokenPreset, { ...state, tokenAmount: 250 })!, /50% of your balance/);
  assert.match(findMismatch(tokenPreset, { ...state, tokenAmount: Number.NaN })!, /50% of your balance/);
  assert.match(findMismatch(tokenPreset, { ...state, sol: 1 })!, /single-sided token/);
  assert.match(findMismatch(tokenPreset, { ...state, autoFillOn: true })!, /Auto-Fill/);
});

test('computes Max % for a bin count, a quarter-bin above the edge', () => {
  const max = maxPctForBins(0, 70, 100);
  const edge = (Math.pow(1.01, 69) - 1) * 100;
  assert.ok(max > edge && max - edge < 0.5);
});

const ratioPreset: RatioPreset = {
  id: 'c',
  side: 'ratio',
  totalSol: 1,
  solPct: 80,
  strategy: 'Spot',
  autoFill: false,
  range: { mode: 'minMax', minPct: -15, maxPct: 18 },
};

test('builds the label for ratio presets', () => {
  assert.equal(presetLabel(ratioPreset), '1 SOL 80/20 | Spot | -15% to +18%');
  assert.equal(
    presetDetails({ ...ratioPreset, solPct: 50, range: { mode: 'bins', bins: 69 } }),
    '1 SOL 50/50 | Spot | 69 bins',
  );
});

test('validates ratio presets', () => {
  assert.equal(validatePreset(ratioPreset), null);
  assert.equal(validatePreset({ ...ratioPreset, solPct: 1 }), null);
  assert.equal(validatePreset({ ...ratioPreset, solPct: 99 }), null);
  assert.equal(validatePreset({ ...ratioPreset, range: { mode: 'bins', bins: 3 } }), null);
  assert.match(validatePreset({ ...ratioPreset, totalSol: 0 })!, /Total position/);
  assert.match(validatePreset({ ...ratioPreset, solPct: 0 })!, /SOL share/);
  assert.match(validatePreset({ ...ratioPreset, solPct: 100 })!, /SOL share/);
  assert.match(validatePreset({ ...ratioPreset, solPct: 62.5 })!, /SOL share/);
  assert.match(validatePreset({ ...ratioPreset, solPct: Number.NaN })!, /SOL share/);
  assert.match(validatePreset({ ...ratioPreset, range: { mode: 'minMax', minPct: 5, maxPct: 18 } })!, /Min %/);
  assert.match(validatePreset({ ...ratioPreset, range: { mode: 'minMax', minPct: -15, maxPct: 0 } })!, /Max %/);
  assert.match(
    validatePreset({ ...ratioPreset, range: { mode: 'minMax', minPct: -15, maxPct: Number.NaN } })!,
    /Max %/,
  );
  assert.match(validatePreset({ ...ratioPreset, range: { mode: 'bins', bins: 2 } })!, /at least 3/);
});

test('parses pool prices, including subscript zeros seen on live pools', () => {
  assert.equal(parsePrice('0.0₄17080226'), 0.000017080226);
  assert.equal(parsePrice('0.0₁₂5'), 0.0000000000005);
  assert.equal(parsePrice('0.5123'), 0.5123);
  assert.equal(parsePrice('1,250.5'), 1250.5);
  assert.ok(Number.isNaN(parsePrice('')));
  assert.ok(Number.isNaN(parsePrice('n/a')));
});

test('splits a position by value', () => {
  assert.deepEqual(ratioAmounts(1, 50, 0.5), { sol: 0.5, token: 1 });
  assert.deepEqual(ratioAmounts(1, 80, 0.00002), { sol: 0.8, token: 10_000 });
  assert.equal(ratioAmounts(0.3, 70, 1).sol, 0.21);
  assert.ok(Number.isNaN(ratioAmounts(1, 80, Number.NaN).token));
});

test('only treats a balance as short when it clearly is', () => {
  assert.equal(exceedsBalance(1, 2), false);
  assert.equal(exceedsBalance(4_950_000, 4_940_000), false);
  assert.equal(exceedsBalance(2, 1), true);
});

test('shares bins by the ratio and keeps one on each side', () => {
  assert.deepEqual(splitBins(69, 50), { below: 34, above: 34 });
  assert.deepEqual(splitBins(101, 80), { below: 80, above: 20 });
  assert.deepEqual(splitBins(3, 99), { below: 1, above: 1 });
  assert.deepEqual(splitBins(50, 1), { below: 1, above: 48 });
});

test('aims the ratio range a quarter-bin inside each edge', () => {
  const { minPct, maxPct } = ratioRangeForBins(101, 80, 100);
  const minEdge = (Math.pow(1.01, -80) - 1) * 100;
  const maxEdge = (Math.pow(1.01, 20) - 1) * 100;
  assert.ok(minPct > minEdge && minPct - minEdge < 0.25);
  assert.ok(maxPct > maxEdge && maxPct - maxEdge < 0.5);
});

test('checks a ratio panel against the current price', () => {
  const state = {
    sol: 0.8,
    strategySelected: true,
    autoFillOn: false,
    tokenAmount: 10_000,
    tokenBalance: 50_000,
    poolPrice: 0.00002,
  };
  assert.equal(findMismatch(ratioPreset, state), null);
  assert.equal(findMismatch(ratioPreset, { ...state, poolPrice: 0.0000201 }), null);
  assert.match(findMismatch(ratioPreset, { ...state, poolPrice: 0.000021 })!, /80\/20/);
  assert.match(findMismatch(ratioPreset, { ...state, poolPrice: undefined })!, /80\/20/);
  assert.match(findMismatch(ratioPreset, { ...state, sol: 0.5 })!, /SOL amount/);
  assert.match(findMismatch(ratioPreset, { ...state, autoFillOn: true })!, /Auto-Fill/);
});

test('validates presets', () => {
  assert.equal(validatePreset(preset), null);
  assert.match(validatePreset({ ...preset, sol: 0 })!, /SOL amount/);
  assert.match(validatePreset({ ...preset, sol: Number.NaN })!, /SOL amount/);
  assert.match(validatePreset({ ...preset, range: { mode: 'percent', minPct: 5 } })!, /Min %/);
  assert.match(validatePreset({ ...preset, range: { mode: 'bins', bins: 1.5 } })!, /Total bins/);
});

const pro = (tickSpacing: number): PriceGrid => ({ kind: 'dlmm-pro', stepBps: tickStepBps(tickSpacing) });
const classic: PriceGrid = { kind: 'dlmm', stepBps: 100 };

test('accepts the nearest tick on DLMM Pro and refuses the next one', () => {
  // Seen on a live pool with a tick spacing of 128: -74 lands on -73.90, and -74.23 is next to it.
  assert.ok(Math.abs(-73.9 - -74) <= rangeTolerancePct(pro(128), -74));
  assert.ok(Math.abs(-74.23 - -74) > rangeTolerancePct(pro(128), -74));
  assert.ok(Math.abs(99.75 - 100) <= rangeTolerancePct(pro(128), 100));
  // Seen on a live pool with a tick spacing of 256.
  assert.ok(Math.abs(-73.77 - -74) <= rangeTolerancePct(pro(256), -74));
  // Close to -100%, a small gap in percent is a large one in price.
  assert.ok(Math.abs(-99.98 - -99.99) > rangeTolerancePct(pro(128), -99.99));
});

test('keeps the full-bin tolerance on classic DLMM', () => {
  assert.equal(rangeTolerancePct(classic, 0), 1.02);
  assert.equal(rangeTolerancePct({ kind: 'dlmm', stepBps: null }, -74), 2);
});

test('keeps one-sided ranges on their side of the price on DLMM Pro', () => {
  assert.ok(endsAtPrice(pro(128), -1.2));
  assert.ok(startsAtPrice(pro(128), 0.07));
  for (const maxPct of [0.07, -19.5, Number.NaN]) assert.equal(endsAtPrice(pro(128), maxPct), false);
  for (const minPct of [-0.5, 9.45, Number.NaN]) assert.equal(startsAtPrice(pro(128), minPct), false);
  assert.ok(startsAtPrice(classic, -0.5));
  // Both show as 0.00, so only the sign tells which side of the price they are on.
  assert.equal(endsAtPrice(pro(128), parseNumber('+0.00%')), false);
  assert.ok(endsAtPrice(pro(128), parseNumber('-0.00%')));
  assert.ok(startsAtPrice(pro(128), parseNumber('+0.00%')));
  assert.equal(startsAtPrice(pro(128), parseNumber('-0.00%')), false);
  // A step down is 2.53% at a tick spacing of 256, although a step up is 2.59%.
  assert.ok(endsAtPrice(pro(256), -1.51));
  assert.equal(endsAtPrice(pro(256), -2.58), false);
});

test('aims at the first usable tick beyond the price, and never on the wrong side', () => {
  assert.equal(firstStepPct(classic, 'above'), 0);
  for (let spacing = 1; spacing <= 256; spacing++) {
    const grid = pro(spacing);
    const step = 1 + grid.stepBps! / 10_000;
    for (let part = 0.05; part < 1; part += 0.05) {
      // The pool price sits `part` of a step above the tick below it.
      const ticks = [-3, -2, -1, 0, 1, 2, 3].map((i) => (Math.pow(step, i - part) - 1) * 100);
      const nearest = (pct: number) =>
        ticks.reduce((a, b) => (Math.abs(b - pct) < Math.abs(a - pct) ? b : a));
      const above = nearest(Number(firstStepPct(grid, 'above').toFixed(2)));
      const below = nearest(Number(firstStepPct(grid, 'below').toFixed(2)));
      const where = `spacing ${spacing}, part ${part.toFixed(2)}`;
      assert.ok(above > 0 && below < 0, `wrong side, ${where}`);
      // Finer pools have ticks closer together than the two decimals can tell apart.
      if (spacing >= 32) {
        assert.equal(above, ticks[4], `above, ${where}`);
        assert.equal(below, ticks[3], `below, ${where}`);
      }
    }
  }
});

const pct = (minPct: number, maxPct: number) => ({ minPct, maxPct });
const near = (actual: number | null, expected: number) =>
  assert.ok(actual !== null && Math.abs(actual - expected) < 0.0002, `${actual} is not ${expected}`);

test('works out a price move from how the percentages shifted, as seen on live pools', () => {
  // SOLC-SOL on DLMM Pro, 0.0₄3534 to 0.0₄3494, and cbBTC-SOL on DLMM, 793.87 to 794.03.
  near(priceMoveSince(pct(-73.86, -1.06), pct(-73.56, 0.07)), 3494 / 3534 - 1);
  near(priceMoveSince(pct(-74, 0), pct(-74.01, -0.02)), 794.03 / 793.87 - 1);
  assert.equal(priceMoveSince(pct(-74, 0), pct(-74, 0)), 0);
});

test('does not take an edited or unreadable range for a price move', () => {
  assert.equal(priceMoveSince(pct(-74, 0), pct(-60, 0)), null);
  assert.equal(priceMoveSince(pct(-74, 0), pct(-74, 5)), null);
  assert.equal(priceMoveSince(pct(-74, 0), pct(Number.NaN, 0)), null);
  assert.equal(priceMoveSince(pct(-74, 0), pct(-74, Number.NaN)), null);
  assert.equal(priceMovedAway(pct(-74, 0), pct(-74, 5)), false);
});

/** The same range after the price moves by a fraction, with two decimals like the panel. */
const afterMove = (range: { minPct: number; maxPct: number }, move: number) => {
  const shift = (value: number) => Number((((1 + value / 100) / (1 + move) - 1) * 100).toFixed(2));
  return pct(shift(range.minPct), shift(range.maxPct));
};

test('warns once the price has moved about 1% either way', () => {
  for (const range of [pct(-74, -0.6), pct(0.6, 100), pct(-40, 10), pct(-99, 900)]) {
    assert.equal(priceMovedAway(range, afterMove(range, 0.004)), false);
    assert.equal(priceMovedAway(range, afterMove(range, -0.004)), false);
    assert.equal(priceMovedAway(range, afterMove(range, 0.011)), true);
    assert.equal(priceMovedAway(range, afterMove(range, -0.011)), true);
  }
});

test('warns sooner when the price crosses an edge of the range', () => {
  // SOL-only on DLMM Pro and DLMM: only a falling price puts the range above it.
  assert.equal(priceMovedAway(pct(-74, -0.2), afterMove(pct(-74, -0.2), -0.003)), true);
  assert.equal(priceMovedAway(pct(-74, 0), afterMove(pct(-74, 0), -0.003)), true);
  assert.equal(priceMovedAway(pct(-74, 0), afterMove(pct(-74, 0), 0.003)), false);
  // Token-only: only a rising one does.
  assert.equal(priceMovedAway(pct(0, 100), afterMove(pct(0, 100), 0.003)), true);
  assert.equal(priceMovedAway(pct(0, 100), afterMove(pct(0, 100), -0.003)), false);
  // A narrow ratio range the price has left.
  assert.equal(priceMovedAway(pct(-0.5, 0.2), afterMove(pct(-0.5, 0.2), 0.003)), true);
});

test('ignores the small ticks a live price makes all the time', () => {
  assert.equal(priceMovedAway(pct(-74, 0), pct(-74, 0.02)), false);
  assert.equal(priceMovedAway(pct(-74, 0), afterMove(pct(-74, 0), -0.0008)), false);
});

test('putting an edge back aims inside its bin, because the panel rounds down', () => {
  assert.equal(insideBinPct(0, 100).toFixed(2), '0.25');
  assert.equal(insideBinPct(-10, 100).toFixed(2), '-9.78');
  // With no known step there is nothing better to aim for.
  assert.equal(insideBinPct(-10, null), -10);
});

test('a one-bin move on a 1% pool counts, whichever way the price went', () => {
  const ready = { minPct: -74.16, maxPct: 0 };
  assert.ok(priceMovedAway(ready, { minPct: -73.9, maxPct: 1 }));
  assert.ok(priceMovedAway(ready, { minPct: -74.42, maxPct: -0.99 }));
});

test('knows when typing a percentage would leave the edge where it is', () => {
  const classic: PriceGrid = { kind: 'dlmm', stepBps: 100 };
  assert.ok(staysOnStep(classic, -74.16, -74));
  // Classic DLMM rounds down, so an edge above the target has to move.
  assert.ok(!staysOnStep(classic, -73.9, -74));
  assert.ok(!staysOnStep(classic, -74.42, -74));
  // DLMM Pro rounds to the nearest tick, from either side.
  const pro: PriceGrid = { kind: 'dlmm-pro', stepBps: 100 };
  assert.ok(staysOnStep(pro, -73.9, -74));
  assert.ok(staysOnStep(pro, -74.1, -74));
  assert.ok(!staysOnStep(pro, -74.2, -74));
  assert.ok(!staysOnStep({ kind: 'dlmm', stepBps: null }, -74, -74));
});
