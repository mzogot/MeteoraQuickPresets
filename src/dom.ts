import { parseNumber, parsePrice, toSubscriptDigits, type Strategy } from './presets';

/** A failure with a message written to be shown to the user. */
export class PresetError extends Error {}

// Meteora marks the panel's sections for its guided tour. Nothing else on the page names them.
const tour = (name: string) => `[data-tour="${name}"]`;

/**
 * A pair, such as "SOL/TOKEN", on a button that flips the price. Read its title,
 * because the visible text is split across elements and can be cut short.
 */
const PAIR_LABEL = 'button > span[title*="/"]';

// DLMM Pro's panel leaves the strategy and price range out of the tour, but labels its controls.
const PRO_STRATEGY = 'button[aria-pressed]';
const PRO_RESET_RANGE = 'button[aria-label^="Reset price range"]';
const proPercentInput = (label: string) => `input[aria-label="${label} percentage"]`;

export interface TokenField {
  symbol: string;
  input: HTMLInputElement;
  /** Null when the row isn't showing, such as with no wallet connected. */
  balanceButton: HTMLButtonElement | null;
  /** Meteora's shortcuts by label, such as "25%". Users can edit these. */
  percentButtons: Map<string, HTMLButtonElement>;
}

export interface Panel {
  autoFillLabel: HTMLElement;
  autoFillToggle: HTMLButtonElement;
  tokenX: TokenField;
  tokenY: TokenField;
  strategyButtons: Map<string, HTMLButtonElement>;
  minInput: HTMLInputElement;
  maxInput: HTMLInputElement;
  pairLabel: string;
}

export interface RangeSnapshot {
  minPct: number;
  maxPct: number;
  bins: number | null;
}

const isVisible = (element: Element) => element.getClientRects().length > 0;

/**
 * The Create Position form. The add-liquidity form on existing positions is built
 * from the same parts. On classic DLMM it leaves the price range out of the tour,
 * and on DLMM Pro its range is fixed, so it has no reset button.
 */
export function findCreateForm(): HTMLFormElement | null {
  for (const form of document.forms) {
    if (!isVisible(form) || !form.querySelector(tour('amount-input-x'))) continue;
    const range = form.querySelector(tour('price-range'));
    const isClassic = range && isVisible(range) && form.querySelector(tour('strategy'));
    const isPro =
      form.querySelector(PRO_RESET_RANGE) && form.querySelector(proPercentInput('Min Price'));
    if (isClassic || isPro) return form;
  }
  return null;
}

function requireElement<T extends Element>(element: T | null | undefined, name: string): T {
  if (!element) {
    throw new PresetError(`Couldn't find ${name}. Meteora's page may have changed.`);
  }
  return element;
}

/** The nearest match going up from `start`, without leaving `within`. */
function findNearby<T extends Element>(start: Element, selector: string, within: Element): T | null {
  for (let node = start.parentElement; node; node = node.parentElement) {
    const match = node.querySelector<T>(selector);
    if (match || node === within) return match;
  }
  return null;
}

/** The field's own card: the largest block around it holding no other amount field. */
function findFieldCard(wrapper: Element): Element {
  let card = wrapper;
  for (let node = wrapper.parentElement; node; node = node.parentElement) {
    if (node.querySelectorAll('[data-tour^="amount-input-"]').length > 1) break;
    card = node;
  }
  return card;
}

function readTokenField(form: HTMLFormElement, side: 'x' | 'y'): TokenField {
  const wrapper = requireElement(
    form.querySelector(tour(`amount-input-${side}`)),
    `the token ${side.toUpperCase()} field`,
  );

  let balanceButton: HTMLButtonElement | null = null;
  const percentButtons = new Map<string, HTMLButtonElement>();
  for (const button of findFieldCard(wrapper).querySelectorAll('button')) {
    const label = button.innerText.trim();
    if (label.endsWith('%')) percentButtons.set(label, button);
    else if (label) balanceButton ??= button;
  }

  return {
    balanceButton,
    percentButtons,
    symbol: wrapper.previousElementSibling?.textContent?.trim() ?? '',
    input: requireElement(wrapper.querySelector('input'), 'the amount input'),
  };
}

function findSpan(within: Element, text: string): HTMLElement | undefined {
  return [...within.querySelectorAll('span')].find(
    (span) => span.textContent?.trim() === text,
  );
}

function findPriceInput(range: Element, label: string): HTMLInputElement {
  const labelled = range.querySelector<HTMLInputElement>(proPercentInput(label));
  if (labelled) return labelled;
  const heading = findSpan(range, label);
  return requireElement(
    heading && findNearby<HTMLInputElement>(heading, 'input', range),
    `the ${label} % input`,
  );
}

export function readPanel(form: HTMLFormElement): Panel {
  if (!form.isConnected) {
    throw new PresetError('The Create Position panel closed.');
  }

  const strategyButtons = new Map<string, HTMLButtonElement>();
  for (const button of form.querySelectorAll<HTMLButtonElement>(
    `${tour('strategy')} button, ${PRO_STRATEGY}`,
  )) {
    // innerText, because these buttons contain <style> tags that pollute textContent.
    const name = button.innerText.trim();
    // DLMM Pro lets people save strategies under any name, so one could pass for a built-in.
    if (strategyButtons.has(name)) {
      throw new PresetError(`Two strategies are named ${name}. Rename yours under Manage.`);
    }
    strategyButtons.set(name, button);
  }

  // Without a marked price range, the form itself holds the same unique labels.
  const range = form.querySelector(tour('price-range')) ?? form;
  // The button that flips the price is the only one in the range with a pair on it.
  const pair = range.querySelector(PAIR_LABEL);
  const autoFillLabel = requireElement(findSpan(form, 'Auto-Fill'), 'the Auto-Fill label');

  return {
    autoFillLabel,
    autoFillToggle: requireElement(
      findNearby<HTMLButtonElement>(autoFillLabel, 'button', form),
      'the Auto-Fill toggle',
    ),
    tokenX: readTokenField(form, 'x'),
    tokenY: readTokenField(form, 'y'),
    strategyButtons,
    minInput: findPriceInput(range, 'Min Price'),
    maxInput: findPriceInput(range, 'Max Price'),
    pairLabel: pair?.getAttribute('title') ?? '',
  };
}

/** An element's text, keeping a zero count that DLMM Pro draws as "0.0<sub>4</sub>353". */
function readPriceText(node: Node): string {
  if (node instanceof Text) return node.data;
  if (node instanceof Element && node.tagName === 'SUB') {
    return toSubscriptDigits(node.textContent ?? '');
  }
  return [...node.childNodes].map(readPriceText).join('');
}

/** The pool's live price. It sits outside the Create Position form. */
export function readPoolPrice(): { value: number; pair: string } {
  // The price range has a pair button too, but with no price on it.
  const found = [...document.querySelectorAll(PAIR_LABEL)].find(
    (label) => isVisible(label) && !label.closest('form'),
  );
  const pair = requireElement(found, 'the current pool price');
  const price = requireElement(pair.previousElementSibling, 'the current pool price');
  return { value: parsePrice(readPriceText(price)), pair: pair.getAttribute('title') ?? '' };
}

export const isAutoFillOn = (panel: Panel) =>
  panel.autoFillToggle.classList.contains('bg-primary');

/** DLMM Pro writes "Bid-Ask" where classic DLMM writes "Bid Ask". */
export const findStrategyButton = (panel: Panel, strategy: Strategy) =>
  panel.strategyButtons.get(strategy.replace(' ', '-')) ?? panel.strategyButtons.get(strategy);

export function isStrategySelected(panel: Panel, strategy: Strategy): boolean {
  const button = findStrategyButton(panel, strategy);
  const pressed = button?.getAttribute('aria-pressed');
  if (pressed) return pressed === 'true';
  const label = button?.querySelector('span:last-child');
  return label?.classList.contains('text-v2-text-primary') ?? false;
}

export function readTotalBins(form: HTMLFormElement): number | null {
  const label = findSpan(form, 'Total Bins:');
  const text = label?.closest<HTMLElement>('.flex')?.innerText ?? '';
  const match = /Total Bins:\s*([\d,]+)/.exec(text);
  return match?.[1] ? Number(match[1].replace(/,/g, '')) : null;
}

export function readRange(form: HTMLFormElement, panel: Panel): RangeSnapshot {
  return {
    minPct: parseNumber(panel.minInput.value),
    maxPct: parseNumber(panel.maxInput.value),
    bins: readTotalBins(form),
  };
}
