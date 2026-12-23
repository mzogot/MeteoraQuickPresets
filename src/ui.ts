import {
  MAX_NAME_LENGTH,
  SOL_SHARE_SHORTCUTS,
  STRATEGIES,
  TOKEN_PCT_SHORTCUTS,
  presetDetails,
  presetLabel,
  ratioLabel,
  unsupportedReason,
  validatePreset,
  type PoolKind,
  type Preset,
  type Side,
  type Strategy,
} from './presets';

export type StatusKind = 'idle' | 'busy' | 'ok' | 'warn' | 'error';

export interface BarHandlers {
  onApply(preset: Preset): void;
  onSave(preset: Preset): void;
  onDelete(id: string): void;
}

const CSS = `
  :host { all: initial; display: block; padding: 12px 16px 0; font: 500 12px/1.4 system-ui, sans-serif; color: #f1f1f4; }
  * { box-sizing: border-box; font: inherit; }
  [hidden] { display: none !important; }
  .bar { background: #1a1a24; border: 1px solid #2e2e3c; border-radius: 10px; padding: 10px; }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  h2 { margin: 0; font-size: 13px; font-weight: 600; }
  button { cursor: pointer; border: 0; color: inherit; background: none; }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #f5a24b; outline-offset: 1px; }
  button:disabled { cursor: not-allowed; opacity: .5; }
  .add { color: #f5a24b; font-weight: 600; padding: 4px 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: inline-flex; background: #262633; border: 1px solid #383848; border-radius: 8px; overflow: hidden; }
  .chip:hover { border-color: #f5a24b; }
  .chip.unsupported .apply { opacity: .5; }
  .apply { padding: 7px 8px; text-align: left; overflow-wrap: anywhere; }
  .edit { padding: 7px 8px; color: #a3a3b5; border-left: 1px solid #383848; }
  .empty { margin: 0; color: #a3a3b5; }
  .status { margin: 8px 0 0; color: #a3a3b5; overflow-wrap: anywhere; }
  .status.ok { color: #5fd38d; }
  .status.warn { color: #f5a24b; }
  .status.error { color: #ff8585; }
  .editor { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #2e2e3c; }
  label { display: flex; flex-direction: column; gap: 3px; color: #a3a3b5; }
  input, select { width: 100%; min-height: 30px; padding: 5px 7px; color: #f1f1f4; background: #101018; border: 1px solid #383848; border-radius: 6px; }
  .full { grid-column: 1 / -1; }
  .side { display: flex; gap: 2px; padding: 2px; background: #101018; border: 1px solid #383848; border-radius: 6px; }
  .side button { flex: 1; padding: 5px; border-radius: 5px; color: #a3a3b5; }
  .side button[aria-pressed="true"] { background: #262633; color: #f1f1f4; font-weight: 600; }
  .amount { display: flex; flex-direction: column; gap: 4px; }
  .pcts { display: flex; gap: 4px; }
  .pcts button { flex: 1; padding: 3px 0; border-radius: 5px; background: #262633; color: #a3a3b5; }
  .pcts button:hover { color: #f1f1f4; }
  .check { flex-direction: row; align-items: center; gap: 6px; grid-column: 1 / -1; color: #f1f1f4; }
  .check input { width: 14px; min-height: 14px; }
  .error-text { grid-column: 1 / -1; margin: 0; color: #ff8585; }
  .actions { grid-column: 1 / -1; display: flex; gap: 6px; }
  .actions button { padding: 6px 12px; border-radius: 6px; background: #262633; }
  .actions .save { background: #f5a24b; color: #1a1206; font-weight: 600; }
  .actions .delete { margin-left: auto; color: #ff8585; }
`;

const TEMPLATE = `
  <style>${CSS}</style>
  <section class="bar" aria-label="Quick Presets">
    <header>
      <h2>Quick Presets</h2>
      <button class="add" type="button">+ Add</button>
    </header>
    <div class="chips"></div>
    <p class="status" role="status" hidden></p>
    <div class="editor" hidden>
      <label class="full">Name (optional)<input class="f-name" maxlength="${MAX_NAME_LENGTH}" autocomplete="off"></label>
      <div class="side full" role="group" aria-label="Deposit side">
        <button class="s-sol" type="button" aria-pressed="true">SOL</button>
        <button class="s-token" type="button" aria-pressed="false">Token</button>
        <button class="s-ratio" type="button" aria-pressed="false">Ratio</button>
      </div>
      <div class="amount">
        <label><span class="f-amount-label">SOL amount</span><input class="f-amount" inputmode="decimal" autocomplete="off"></label>
        <div class="pcts token-pcts" hidden>
          ${TOKEN_PCT_SHORTCUTS.map((pct) => `<button type="button" data-pct="${pct}">${pct}%</button>`).join('')}
        </div>
      </div>
      <div class="amount ratio-row" hidden>
        <label><span class="f-share-label">SOL share %</span><input class="f-share" inputmode="numeric" autocomplete="off"></label>
        <div class="pcts share-pcts">
          ${SOL_SHARE_SHORTCUTS.map((share) => `<button type="button" data-share="${share}">${ratioLabel(share)}</button>`).join('')}
        </div>
      </div>
      <label>Strategy<select class="f-strategy"></select></label>
      <label>Range type
        <select class="f-mode">
          <option value="percent">Min %</option>
          <option value="bins">Total bins (not on DLMM Pro)</option>
        </select>
      </label>
      <label><span class="f-value-label">Min %</span><input class="f-value" inputmode="decimal" autocomplete="off"></label>
      <label class="max-row" hidden>Max %<input class="f-max" inputmode="decimal" autocomplete="off"></label>
      <label class="check autofill-row"><input class="f-autofill" type="checkbox">Keep Auto-Fill on (off = single-sided SOL)</label>
      <p class="error-text" role="alert" hidden></p>
      <div class="actions">
        <button class="save" type="button">Save</button>
        <button class="cancel" type="button">Cancel</button>
        <button class="delete" type="button">Delete</button>
      </div>
    </div>
  </section>
`;

export class PresetBar {
  readonly host = document.createElement('div');
  private readonly root = this.host.attachShadow({ mode: 'closed' });
  private presets: Preset[] = [];
  private busy = false;
  private poolKind: PoolKind = 'dlmm';
  private editingId: string | null = null;
  private side: Side = 'sol';

  constructor(private readonly handlers: BarHandlers) {
    this.root.innerHTML = TEMPLATE;
    for (const strategy of STRATEGIES) {
      this.strategyField.add(new Option(strategy === 'Wave' ? 'Wave (Pro only)' : strategy, strategy));
    }

    // Keep typing and clicks here from reaching Meteora's own handlers.
    for (const type of ['keydown', 'keyup', 'keypress', 'click']) {
      this.host.addEventListener(type, (event) => event.stopPropagation());
    }

    this.get('.add').addEventListener('click', () => this.openEditor(null));
    this.get('.cancel').addEventListener('click', () => this.closeEditor());
    this.get('.save').addEventListener('click', () => this.save());
    this.get('.delete').addEventListener('click', () => {
      if (this.editingId) this.handlers.onDelete(this.editingId);
      this.closeEditor();
    });
    this.modeField.addEventListener('change', () => this.switchMode());
    this.get('.s-sol').addEventListener('click', () => this.switchSide('sol'));
    this.get('.s-token').addEventListener('click', () => this.switchSide('token'));
    this.get('.s-ratio').addEventListener('click', () => this.switchSide('ratio'));
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.token-pcts button')) {
      button.addEventListener('click', () => {
        this.amountField.value = button.dataset.pct!;
      });
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.share-pcts button')) {
      button.addEventListener('click', () => {
        this.shareField.value = button.dataset.share!;
        this.syncShareLabel();
      });
    }
    this.shareField.addEventListener('input', () => this.syncShareLabel());
  }

  private get<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }

  private get nameField() { return this.get<HTMLInputElement>('.f-name'); }
  private get amountField() { return this.get<HTMLInputElement>('.f-amount'); }
  private get strategyField() { return this.get<HTMLSelectElement>('.f-strategy'); }
  private get modeField() { return this.get<HTMLSelectElement>('.f-mode'); }
  private get valueField() { return this.get<HTMLInputElement>('.f-value'); }
  private get maxField() { return this.get<HTMLInputElement>('.f-max'); }
  private get shareField() { return this.get<HTMLInputElement>('.f-share'); }
  private get autoFillField() { return this.get<HTMLInputElement>('.f-autofill'); }

  setPresets(presets: Preset[]): void {
    this.presets = presets;
    this.renderChips();
  }

  setBusy(busy: boolean): void {
    this.busy = busy;
    this.renderChips();
  }

  /** Presets that can't run on this kind of pool are dimmed. Clicking one still explains why. */
  setPoolKind(kind: PoolKind): void {
    if (kind === this.poolKind) return;
    this.poolKind = kind;
    this.renderChips();
  }

  setStatus(message: string, kind: StatusKind): void {
    const status = this.get('.status');
    status.textContent = message;
    status.className = `status ${kind}`;
    status.hidden = message === '';
  }

  private renderChips(): void {
    const chips = this.get('.chips');
    chips.replaceChildren();
    if (this.presets.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'No presets yet. Add one to get started.';
      chips.append(empty);
      return;
    }
    for (const preset of this.presets) {
      const label = presetLabel(preset);
      const unsupported = unsupportedReason(preset, this.poolKind);
      const apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'apply';
      apply.textContent = label;
      apply.title = unsupported
        ? `${presetDetails(preset)}\n${unsupported}`
        : presetDetails(preset);
      apply.disabled = this.busy;
      apply.addEventListener('click', () => this.handlers.onApply(preset));

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'edit';
      edit.textContent = '✎';
      edit.title = 'Edit';
      edit.setAttribute('aria-label', `Edit ${label}`);
      edit.addEventListener('click', () => this.openEditor(preset));

      const chip = document.createElement('div');
      chip.className = unsupported ? 'chip unsupported' : 'chip';
      chip.append(apply, edit);
      chips.append(chip);
    }
  }

  private openEditor(preset: Preset | null): void {
    this.editingId = preset?.id ?? null;
    this.nameField.value = preset?.name ?? '';
    this.amountField.value = !preset ? '' : String(this.amountValue(preset));
    this.shareField.value = preset?.side === 'ratio' ? String(preset.solPct) : '';
    this.strategyField.value = preset?.strategy ?? 'Bid Ask';
    this.modeField.value = preset?.range.mode === 'bins' ? 'bins' : 'percent';
    this.valueField.value = !preset ? '' : String(this.rangeValue(preset));
    this.maxField.value = preset?.range.mode === 'minMax' ? String(preset.range.maxPct) : '';
    this.autoFillField.checked = preset?.autoFill ?? false;
    this.showEditorError('');
    this.setSide(preset?.side ?? 'sol');
    this.get('.delete').hidden = preset === null;
    this.get('.editor').hidden = false;
    this.nameField.focus();
  }

  private closeEditor(): void {
    this.editingId = null;
    this.get('.editor').hidden = true;
  }

  private amountValue(preset: Preset): number {
    if (preset.side === 'token') return preset.tokenPct;
    return preset.side === 'ratio' ? preset.totalSol : preset.sol;
  }

  private rangeValue({ range }: Preset): number {
    if (range.mode === 'percent' || range.mode === 'minMax') return range.minPct;
    return range.mode === 'maxPercent' ? range.maxPct : range.bins;
  }

  private get percentLabel(): string {
    return this.side === 'token' ? 'Max %' : 'Min %';
  }

  /** A typed amount or percentage means something different on the other side. */
  private switchSide(side: Side): void {
    if (side === this.side) return;
    this.amountField.value = '';
    if (this.modeField.value === 'percent') this.valueField.value = '';
    this.maxField.value = '';
    this.showEditorError('');
    this.setSide(side);
  }

  /** A bin count means something different as a percentage, so 69 bins must not become +69%. */
  private switchMode(): void {
    this.valueField.value = '';
    this.maxField.value = '';
    this.showEditorError('');
    this.syncModeLabel();
  }

  private setSide(side: Side): void {
    this.side = side;
    const isToken = side === 'token';
    const isRatio = side === 'ratio';
    this.get('.s-sol').setAttribute('aria-pressed', String(side === 'sol'));
    this.get('.s-token').setAttribute('aria-pressed', String(isToken));
    this.get('.s-ratio').setAttribute('aria-pressed', String(isRatio));
    this.get('.f-amount-label').textContent = isToken
      ? '% of token balance'
      : isRatio
        ? 'Total position (SOL)'
        : 'SOL amount';
    this.get('.token-pcts').hidden = !isToken;
    this.get('.ratio-row').hidden = !isRatio;
    this.get('.autofill-row').hidden = side !== 'sol';
    this.modeField.options[0]!.text = isRatio ? 'Min % and Max %' : this.percentLabel;
    this.syncModeLabel();
    this.syncShareLabel();
  }

  private syncModeLabel(): void {
    const usesPercent = this.modeField.value === 'percent';
    this.get('.f-value-label').textContent = usesPercent ? this.percentLabel : 'Total bins';
    this.get('.max-row').hidden = !(this.side === 'ratio' && usesPercent);
  }

  private syncShareLabel(): void {
    const share = Number(this.shareField.value.trim() || Number.NaN);
    this.get('.f-share-label').textContent =
      Number.isInteger(share) && share >= 1 && share <= 99
        ? `SOL share % (token ${100 - share}%)`
        : 'SOL share %';
  }

  private showEditorError(message: string): void {
    const error = this.get('.error-text');
    error.textContent = message;
    error.hidden = message === '';
  }

  private save(): void {
    const value = Number(this.valueField.value.trim() || Number.NaN);
    const name = this.nameField.value.trim();
    const amount = Number(this.amountField.value.replace('%', '').trim() || Number.NaN);
    const usesPercent = this.modeField.value === 'percent';
    const base = {
      id: this.editingId ?? crypto.randomUUID(),
      ...(name ? { name } : {}),
      strategy: this.strategyField.value as Strategy,
    };
    const preset: Preset =
      this.side === 'token'
        ? {
            ...base,
            side: 'token',
            tokenPct: amount,
            autoFill: false,
            range: usesPercent ? { mode: 'maxPercent', maxPct: value } : { mode: 'bins', bins: value },
          }
        : this.side === 'ratio'
          ? {
              ...base,
              side: 'ratio',
              totalSol: amount,
              solPct: Number(this.shareField.value.replace('%', '').trim() || Number.NaN),
              autoFill: false,
              range: usesPercent
                ? { mode: 'minMax', minPct: value, maxPct: Number(this.maxField.value.trim() || Number.NaN) }
                : { mode: 'bins', bins: value },
            }
          : {
              ...base,
              sol: amount,
              autoFill: this.autoFillField.checked,
              range: usesPercent ? { mode: 'percent', minPct: value } : { mode: 'bins', bins: value },
            };
    const problem = validatePreset(preset);
    if (problem) {
      this.showEditorError(problem);
      return;
    }
    this.handlers.onSave(preset);
    this.closeEditor();
  }
}
