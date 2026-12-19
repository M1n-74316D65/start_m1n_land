import { workspaceManager } from '../lib/WorkspaceManager.js';
import { UsageTracker } from '../lib/UsageTracker.js';
import { CONFIG } from '../config.js';

const searchTemplate = document.createElement('template');
searchTemplate.innerHTML = `
  <style>
    :host {
      position: fixed;
      inset: 0;
      z-index: 100;
      pointer-events: none;
    }

    input,
    button {
      appearance: none;
      background: transparent;
      border: 0;
      display: block;
      outline: 0;
      font-family: inherit;
    }

    .dialog {
      align-items: center;
      background: transparent;
      border: none;
      display: none;
      flex-direction: column;
      height: 100dvh;
      max-height: 100dvh;
      max-width: 100%;
      margin: 0;
      box-sizing: border-box;
      overflow-y: auto;
      justify-content: center;
      left: 0;
      padding: var(--layout-inset-y) var(--layout-inset-x);
      top: 0;
      width: 100%;
      opacity: 0;
      transform: translateY(var(--space-sm));
      transition:
        opacity var(--duration-slow) var(--ease-out),
        transform var(--duration-slow) var(--ease-out);
    }

    .dialog::backdrop {
      background: var(--color-scrim);
      opacity: 0;
      transition: opacity var(--duration-normal) var(--ease-out);
    }

    .dialog[open]::backdrop {
      opacity: 1;
    }

    .dialog[open] {
      display: flex;
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }

    @media (prefers-reduced-motion: reduce) {
      .dialog,
      .dialog[open] {
        transform: none;
      }

      .suggestion {
        animation: none;
        opacity: 1;
      }

      .spinner[visible] {
        animation: none;
      }
    }

    .form {
      width: 100%;
      max-width: var(--layout-search-max);
      margin: 0;
    }

    .search-panel {
      background: var(--color-background);
      border: 1px solid var(--color-field);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-panel);
      overflow: hidden;
    }

    .input-container {
      position: relative;
      display: flex;
      align-items: center;
      border-bottom: 1px solid var(--color-border);
    }

    .input {
      color: var(--color-text);
      font-family: var(--font-family-display);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-normal);
      letter-spacing: var(--letter-spacing);
      padding: var(--space-lg) calc(6 * var(--space-lg)) var(--space-lg) var(--space-lg);
      min-height: calc(var(--input-height) + var(--space-sm));
      border-radius: 0;
      text-align: left;
      width: 100%;
      box-sizing: border-box;
      background: transparent;
      border: none;
    }

    .input:focus {
      outline: none;
    }

    .input-container:focus-within {
      border-bottom-color: var(--color-accent);
    }

    @media (pointer: coarse) {
      .clear-btn {
        width: var(--control-min-height);
        height: var(--control-min-height);
      }
    }

    .input::placeholder {
      color: var(--color-text-muted);
      text-transform: none;
      letter-spacing: var(--letter-spacing);
      font-size: var(--font-size-md);
    }

    .input-trailing {
      position: absolute;
      right: var(--space-lg);
      top: 50%;
      transform: translateY(-50%);
      display: inline-flex;
      align-items: center;
      gap: var(--space-sm);
    }

    .search-workspace {
      color: var(--color-text-muted);
      font: var(--font-size-xs) var(--font-family-mono);
      letter-spacing: var(--letter-spacing-label);
      padding: var(--space-xs) var(--space-sm);
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      white-space: nowrap;
      user-select: none;
    }

    .clear-btn {
      width: var(--key-size);
      height: var(--key-size);
      display: none;
      align-items: center;
      justify-content: center;
      color: var(--color-text-muted);
      background: transparent;
      border: 1px solid transparent;
      cursor: pointer;
      transition:
        background var(--duration-fast) var(--ease-out),
        color var(--duration-fast) var(--ease-out),
        border-color var(--duration-fast) var(--ease-out);
    }

    .clear-btn[visible] {
      display: flex;
    }

    .clear-btn:hover {
      background: var(--color-focus);
      color: var(--color-text);
      border-color: var(--color-border);
    }

    .clear-btn:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
      color: var(--color-text);
    }

    .spinner {
      display: none;
      width: var(--space-lg);
      height: var(--space-lg);
      border-radius: 50%;
      border: 1px solid var(--color-border);
      border-top-color: var(--color-accent);
      border-right-color: var(--color-accent);
      pointer-events: none;
    }

    .spinner[visible] {
      display: block;
      animation: spin calc(3 * var(--duration-slow)) linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .search-mode[data-kind="idle"] { display: none; }

    .search-mode {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      padding: var(--space-sm) var(--space-lg);
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface);
      font-family: var(--font-family-display);
      font-size: var(--font-size-xs);
      letter-spacing: var(--letter-spacing);
      color: var(--color-text-subtle);
      min-height: var(--key-size);
      box-sizing: border-box;
    }

    .search-mode-kind {
      color: var(--color-accent);
      font-family: var(--font-family-mono);
      font-weight: var(--font-weight-bold);
      flex-shrink: 0;
    }

    .search-mode-kind::before {
      content: '↗ ';
    }

    .search-mode-detail {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--color-text);
    }

    .suggestions-wrapper {
      min-height: 0;
    }

    .suggestion-status {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .suggestions-wrapper:has(.suggestion) {
      min-height: var(--space-2xl);
    }

    .suggestions {
      display: flex;
      flex-direction: column;
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .suggestions li + li {
      border-top: 1px solid var(--color-border-subtle);
    }

    .suggestions .suggestion-group-wrap {
      border-top: none;
    }

    .suggestions li + .suggestion-group-wrap {
      border-top: 1px solid var(--color-border-subtle);
    }

    .suggestion-group {
      display: flex;
      flex-direction: column;
      list-style: none;
      margin: 0;
      padding: 0;
    }

    .suggestion-group-label {
      padding: var(--space-sm) var(--space-lg) var(--space-xs);
      color: var(--color-text-muted);
      font: var(--font-size-xs) var(--font-family-mono);
      letter-spacing: var(--letter-spacing-label);
      text-transform: uppercase;
    }

    .suggestion-group .suggestion-group-label + li {
      border-top: none;
    }

    .suggestion {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      color: var(--color-text-subtle);
      cursor: pointer;
      font-family: var(--font-family-display);
      font-size: var(--font-size-sm);
      letter-spacing: var(--letter-spacing);
      padding: var(--space-md) var(--space-lg);
      min-height: var(--control-min-height);
      width: 100%;
      box-sizing: border-box;
      text-align: left;
      transition: background var(--duration-normal) var(--ease-out);
      white-space: nowrap;
      overflow: hidden;
      outline: 0;
      background: transparent;
      border: none;
      opacity: 0;
      animation: suggestionIn var(--duration-normal) var(--ease-out) forwards;
      touch-action: manipulation;
    }

    .suggestion-body {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .suggestion:nth-child(1) { animation-delay: calc(var(--duration-fast) / 4); }
    .suggestion:nth-child(2) { animation-delay: calc(var(--duration-fast) / 2); }
    .suggestion:nth-child(3) { animation-delay: calc(var(--duration-fast) * 3 / 4); }
    .suggestion:nth-child(4) { animation-delay: var(--duration-fast); }

    @keyframes suggestionIn {
      to { opacity: 1; }
    }

    .suggestion:focus-visible,
    .suggestion:hover {
      color: var(--color-text);
      background: var(--color-focus);
    }

    .suggestion:focus-visible {
      box-shadow: inset 0 0 0 1px var(--color-accent);
      outline: none;
    }

    .suggestion:active {
      background: var(--color-focus);
    }

    .suggestion .key {
      display: inline-block;
      color: var(--color-text-subtle);
      font: var(--font-size-xs) var(--font-family-mono);
      font-weight: var(--font-weight-bold);
      letter-spacing: var(--letter-spacing-label);
      text-transform: uppercase;
      min-width: var(--key-size);
      margin-right: var(--space-sm);
    }

    .suggestion .key::before {
      content: '[';
      color: var(--color-text-muted);
    }

    .suggestion .key::after {
      content: ']';
      color: var(--color-text-muted);
    }

    .match {
      color: var(--color-text);
      font-weight: var(--font-weight-bold);
    }

    .suggestion-enter {
      flex-shrink: 0;
      margin-left: auto;
      padding: var(--space-xs) var(--space-sm);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      color: var(--color-text-muted);
      font: var(--font-size-xs) var(--font-family-mono);
      opacity: 0;
      transition: opacity var(--duration-fast) var(--ease-out);
    }

    .suggestion:first-child .suggestion-enter,
    .suggestion:focus-visible .suggestion-enter,
    .suggestion:focus .suggestion-enter {
      opacity: 1;
    }

    .search-panel-footer {
      display: flex;
      align-items: center;
      gap: var(--space-lg);
      padding: var(--space-sm) var(--space-lg);
      border-top: 1px solid var(--color-border);
      background: var(--color-background);
    }

    .search-panel-footer:empty {
      display: none;
    }

    .footer-hint {
      display: inline-flex;
      align-items: center;
      gap: var(--space-xs);
      color: var(--color-text-muted);
      font: var(--font-size-xs) var(--font-family-display);
      letter-spacing: var(--letter-spacing-label);
    }

    .footer-hint kbd {
      font-family: var(--font-family-mono);
      color: var(--color-text-subtle);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      padding: var(--space-xs) var(--space-sm);
      background: var(--color-surface);
    }

    .footer-hint:last-child {
      margin-left: auto;
    }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } .suggestion { opacity: 1; } }
  </style>
  <dialog class="dialog" aria-label="Search your workspace">
    <form autocomplete="off" class="form" method="dialog" spellcheck="false">
      <div class="search-panel">
        <div class="input-container">
          <input
            class="input"
            aria-label="Command or search"
            type="text"
            role="combobox"
            aria-expanded="false"
            aria-controls="search-suggestions"
            aria-autocomplete="list"
            placeholder="Type a command or search…"
          />
          <div class="input-trailing">
            <button type="button" class="clear-btn" aria-label="Clear search">×</button>
            <div class="spinner" aria-hidden="true"></div>
            <span class="search-workspace"></span>
          </div>
        </div>
        <div class="search-mode" data-kind="idle" aria-live="polite">
          <span class="search-mode-kind"></span>
          <span class="search-mode-detail"></span>
        </div>
        <div class="suggestions-wrapper" aria-busy="false">
          <menu class="suggestions" id="search-suggestions" role="listbox"></menu>
          <span class="suggestion-status" role="status"></span>
        </div>
        <div class="search-panel-footer">
          <span class="footer-hint"><kbd>↑↓</kbd> navigate</span>
          <span class="footer-hint"><kbd>↵</kbd> open</span>
          <span class="footer-hint"><kbd>esc</kbd> close</span>
        </div>
      </div>
    </form>
  </dialog>
`;

const suggestionTemplate = document.createElement('template');
suggestionTemplate.innerHTML = `
  <li>
    <button class="suggestion" type="button">
      <span class="suggestion-body"></span>
      <span class="suggestion-enter" aria-hidden="true">↵</span>
    </button>
  </li>
`;

const groupTemplate = document.createElement('template');
groupTemplate.innerHTML = `
  <li class="suggestion-group-wrap">
    <span class="suggestion-group-label"></span>
    <ul class="suggestion-group"></ul>
  </li>
`;

const matchTemplate = document.createElement('template');
matchTemplate.innerHTML = `<span class="match"></span>`;

export class Search extends HTMLElement {
  #dialog;
  #form;
  #input;
  #suggestions;
  #suggestionsWrapper;
  #suggestionStatus;
  #clearBtn;
  #spinner;
  #workspaceLabel;
  #modeEl;
  #modeKind;
  #modeDetail;
  #activeWorkspaceId;
  #previousFocus;
  #isLoading = false;
  #fetchSeq = 0;
  #fetchAbort;
  #suggestionTimer;
  #affordance;
  #affordanceHost;
  #boundAffordanceClick;
  #boundWorkspaceChange;
  #panel;
  #morphAnimation;
  #closing = false;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(searchTemplate.content.cloneNode(true));
    this.#dialog = this.shadowRoot.querySelector('.dialog');
    this.#panel = this.shadowRoot.querySelector('.search-panel');
    this.#form = this.shadowRoot.querySelector('.form');
    this.#input = this.shadowRoot.querySelector('.input');
    this.#suggestions = this.shadowRoot.querySelector('.suggestions');
    this.#suggestionsWrapper = this.shadowRoot.querySelector(
      '.suggestions-wrapper'
    );
    this.#suggestionStatus =
      this.shadowRoot.querySelector('.suggestion-status');
    this.#clearBtn = this.shadowRoot.querySelector('.clear-btn');
    this.#spinner = this.shadowRoot.querySelector('.spinner');
    this.#workspaceLabel = this.shadowRoot.querySelector('.search-workspace');
    this.#modeEl = this.shadowRoot.querySelector('.search-mode');
    this.#modeKind = this.shadowRoot.querySelector('.search-mode-kind');
    this.#modeDetail = this.shadowRoot.querySelector('.search-mode-detail');
    this.#activeWorkspaceId = workspaceManager.activeWorkspaceId;
    this.#updateWorkspaceLabel();
    this.#updateModeFeedback('');
    this.#initializeEventListeners();
  }

  connectedCallback() {
    this.#mountAffordance();
  }

  disconnectedCallback() {
    this.#removeEventListeners();
    this.#unmountAffordance();
  }

  #mountAffordance() {
    this.#affordanceHost = document.getElementById('search-affordance');
    if (!this.#affordanceHost || this.#affordance) return;

    this.#affordance = document.createElement('button');
    this.#affordance.type = 'button';
    this.#affordance.className = 'search-affordance';
    this.#affordance.innerHTML = `
      <span class="search-affordance-label">Type a command or search…</span>
      <span class="search-affordance-hint"><kbd>/</kbd></span>
    `;

    this.#boundAffordanceClick = () => this.#open('');
    this.#affordance.addEventListener('click', this.#boundAffordanceClick);
    this.#affordanceHost.appendChild(this.#affordance);
  }

  #unmountAffordance() {
    if (this.#affordance && this.#boundAffordanceClick) {
      this.#affordance.removeEventListener('click', this.#boundAffordanceClick);
    }
    if (this.#affordance && this.#affordance.parentNode) {
      this.#affordance.parentNode.removeChild(this.#affordance);
    }
    this.#affordance = null;
  }

  #removeEventListeners() {
    if (this.#boundWorkspaceChange) {
      window.removeEventListener('workspacechange', this.#boundWorkspaceChange);
    }
  }

  #initializeEventListeners() {
    this.#dialog.addEventListener('click', (e) => {
      if (e.target === this.#dialog) this.#close({ morph: true });
    });

    this.#dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.#close({ morph: true });
    });

    this.#dialog.addEventListener('close', () => {
      if (this.#previousFocus) this.#previousFocus.focus();
    });

    this.#input.addEventListener('input', () => this.#handleInput());
    this.#input.addEventListener('keydown', (e) => this.#handleKeyDown(e));
    this.#suggestions.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Escape') {
        this.#handleKeyDown(e);
      }
    });

    this.#clearBtn.addEventListener('click', () => {
      this.#fetchAbort?.abort();
      this.#setLoading(false);
      this.#input.value = '';
      this.#input.focus();
      this.#clearSuggestions();
      this.#updateClearButton();
      this.#updateModeFeedback('');
    });

    this.#suggestions.addEventListener('click', (e) => {
      const suggestion = e.target.closest('.suggestion');
      if (!suggestion) return;
      this.#selectSuggestion(suggestion);
    });

    document.addEventListener('keydown', (e) => this.#handleGlobalKeyDown(e));

    this.#boundWorkspaceChange = (e) => {
      this.#activeWorkspaceId = e.detail.workspaceId;
      this.#updateWorkspaceLabel();
      this.#updateModeFeedback(this.#input.value.trim());
    };
    window.addEventListener('workspacechange', this.#boundWorkspaceChange);
  }

  #updateWorkspaceLabel() {
    const workspace = workspaceManager.activeWorkspace;
    this.#workspaceLabel.textContent = workspace ? workspace.name : '';
  }

  #normalizeKey(key) {
    return CONFIG.commandCaseSensitive ? key : key.toUpperCase();
  }

  #workspaceCommands() {
    return workspaceManager.getCommandsForWorkspace(this.#activeWorkspaceId);
  }

  /** Keys are globally unique, so resolution ignores the workspace filter. */
  #globalCommands() {
    const all = new Map();
    for (const workspace of workspaceManager.workspaces) {
      for (const { key, command } of workspace.commands) {
        all.set(key, command);
      }
    }
    return all;
  }

  #isOtherWorkspace(command) {
    return command.workspace && command.workspace !== this.#activeWorkspaceId;
  }

  #detail(command, suffix = '') {
    const base = this.#isOtherWorkspace(command)
      ? `${command.name} · ${command.workspace.charAt(0).toUpperCase() + command.workspace.slice(1)}`
      : command.name;
    return suffix ? `${base} · ${suffix}` : base;
  }

  #searchHost() {
    try {
      return new URL(CONFIG.defaultSearchTemplate).hostname;
    } catch {
      return 'the web';
    }
  }

  /** Preview of what Enter will do — mirrors #executeSearch resolution. */
  #resolveMode(value) {
    if (!value) {
      return {
        kind: 'idle',
        label: '',
        detail: '',
      };
    }

    const commands = this.#globalCommands();
    const searchDelimiterIndex = value.indexOf(CONFIG.commandSearchDelimiter);

    if (searchDelimiterIndex !== -1) {
      const key = value.slice(0, searchDelimiterIndex).trim();
      const query = value.slice(searchDelimiterIndex + 1).trim();
      const command = commands.get(this.#normalizeKey(key));
      if (command && query) {
        if (command.searchTemplate) {
          return {
            kind: 'search-cmd',
            label: 'Search',
            detail: this.#detail(command, query),
          };
        }
        return {
          kind: 'search',
          label: 'Search',
          detail: `${this.#searchHost()} · ${query}`,
        };
      }
    }

    const pathDelimiterIndex = value.indexOf(CONFIG.commandPathDelimiter);
    if (pathDelimiterIndex !== -1 && searchDelimiterIndex === -1) {
      const key = value.slice(0, pathDelimiterIndex).trim();
      const path = value.slice(pathDelimiterIndex + 1).trim();
      const command = commands.get(this.#normalizeKey(key));
      if (command?.url && path) {
        return {
          kind: 'path',
          label: 'Open',
          detail: `${this.#detail(command)} / ${path}`,
        };
      }
    }

    const directCommand = commands.get(this.#normalizeKey(value));
    if (directCommand) {
      return {
        kind: 'go',
        label: 'Open',
        detail: this.#detail(directCommand),
      };
    }

    if (this.#isUrl(value)) {
      return {
        kind: 'url',
        label: 'Open',
        detail: value.startsWith('http') ? value : `https://${value}`,
      };
    }

    return {
      kind: 'search',
      label: 'Search',
      detail: `${this.#searchHost()} · ${value}`,
    };
  }

  #updateModeFeedback(value) {
    const mode = this.#resolveMode(value);
    this.#modeEl.dataset.kind = mode.kind;
    this.#modeKind.textContent = mode.label;
    this.#modeDetail.textContent = mode.detail;
  }

  #handleGlobalKeyDown(event) {
    // Dialog open: ignore. Shadow retargeting makes event.target the host, not the input.
    if (this.#dialog.open) return;
    if (this.#isEditableTarget(event)) return;
    if (this.#isInteractiveTarget(event)) return;

    if (event.key === '/') {
      event.preventDefault();
      this.#open('');
      return;
    }

    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      this.#open(event.key);
    }
  }

  #isInteractiveTarget(event) {
    const path =
      typeof event.composedPath === 'function'
        ? event.composedPath()
        : [event.target];
    for (const el of path) {
      if (!el || el.nodeType !== 1) continue;
      if (
        el.tagName === 'A' ||
        el.tagName === 'BUTTON' ||
        el.tagName === 'SELECT'
      ) {
        return true;
      }
      const role = el.getAttribute ? el.getAttribute('role') : null;
      if (
        role &&
        ['button', 'link', 'tab', 'menuitem', 'option', 'switch'].includes(role)
      ) {
        return true;
      }
    }
    return false;
  }

  #isEditableTarget(event) {
    const path =
      typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (const el of path) {
      if (!el || el.nodeType !== 1) continue;
      const tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable) {
        return true;
      }
    }
    const t = event.target;
    if (!t || !t.tagName) return false;
    return (
      t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable
    );
  }

  #open(initialValue) {
    if (this.#closing) {
      // Reopened mid-exit: keep the dialog, drop the exit morph.
      this.#morphAnimation?.cancel();
      this.#finishMorph();
      this.#closing = false;
      return;
    }
    if (this.#dialog.open) return;
    this.#previousFocus = document.activeElement;
    this.#dialog.showModal();
    this.#input.value = initialValue;
    this.#input.focus();
    this.#updateClearButton();
    this.#updateModeFeedback(initialValue.trim());
    if (initialValue) {
      this.#handleInput();
    } else {
      this.#clearSuggestions();
    }
    this.#morphIn();
  }

  #morphTransform(fromRect, toRect) {
    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    const sx = fromRect.width / Math.max(1, toRect.width);
    const sy = fromRect.height / Math.max(1, toRect.height);
    return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
  }

  #morphIn() {
    if (
      !this.#affordance ||
      !this.#panel ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const from = this.#affordance.getBoundingClientRect();
    const to = this.#panel.getBoundingClientRect();
    if (from.width === 0 || to.width === 0) return;
    this.#panel.style.transformOrigin = '0 0';
    const animation = this.#panel.animate(
      [
        { transform: this.#morphTransform(from, to), opacity: 0.85 },
        { transform: 'none', opacity: 1 },
      ],
      {
        duration: 240,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }
    );
    this.#morphAnimation = animation;
    animation.finished
      .then(() => this.#finishMorph())
      .catch(() => this.#finishMorph());
  }

  #finishMorph() {
    this.#morphAnimation?.cancel();
    this.#morphAnimation = null;
    if (this.#panel) this.#panel.style.transformOrigin = '';
  }

  #close({ morph = false } = {}) {
    if (!this.#dialog.open || this.#closing) return;
    clearTimeout(this.#suggestionTimer);
    this.#fetchAbort?.abort();
    this.#setLoading(false);

    if (
      !morph ||
      !this.#affordance ||
      !this.#panel ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.#dialog.close();
      return;
    }

    const from = this.#panel.getBoundingClientRect();
    const to = this.#affordance.getBoundingClientRect();
    if (from.width === 0 || to.width === 0) {
      this.#dialog.close();
      return;
    }
    this.#closing = true;
    this.#panel.style.transformOrigin = '0 0';
    const animation = this.#panel.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: this.#morphTransform(to, from), opacity: 0.85 },
      ],
      {
        duration: 160,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }
    );
    this.#morphAnimation = animation;
    animation.finished
      .then(() => {
        this.#closing = false;
        this.#finishMorph();
        this.#dialog.close();
      })
      .catch(() => {
        this.#closing = false;
        this.#finishMorph();
      });
  }

  #handleInput() {
    const value = this.#input.value.trim();
    this.#updateClearButton();
    this.#updateModeFeedback(value);

    if (!value) {
      this.#clearSuggestions();
      return;
    }

    this.#fetchSuggestions(value);
  }

  #updateClearButton() {
    const hasValue = this.#input.value.length > 0;
    this.#clearBtn.toggleAttribute('visible', hasValue && !this.#isLoading);
  }

  #handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.#close({ morph: true });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const activeSuggestion = this.#suggestions.querySelector(
        '.suggestion:focus-visible, .suggestion:focus'
      );
      if (activeSuggestion) {
        this.#selectSuggestion(activeSuggestion);
      } else {
        this.#executeSearch(this.#input.value.trim());
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.#navigateSuggestions(event.key === 'ArrowDown' ? 1 : -1);
    }
  }

  #navigateSuggestions(direction) {
    const suggestions = Array.from(
      this.#suggestions.querySelectorAll('.suggestion')
    );
    if (suggestions.length === 0) return;

    const activeIndex = suggestions.findIndex(
      (s) => s === this.shadowRoot.activeElement || s === document.activeElement
    );
    let nextIndex;

    if (activeIndex === -1) {
      nextIndex = direction > 0 ? 0 : suggestions.length - 1;
    } else {
      nextIndex = activeIndex + direction;
      if (nextIndex < 0) nextIndex = suggestions.length - 1;
      if (nextIndex >= suggestions.length) nextIndex = 0;
    }

    suggestions.forEach((s) => s.setAttribute('aria-selected', 'false'));
    suggestions[nextIndex].setAttribute('aria-selected', 'true');
    suggestions[nextIndex].focus();
  }

  #clearSuggestions() {
    clearTimeout(this.#suggestionTimer);
    this.#suggestions.replaceChildren();
    this.#input.setAttribute('aria-expanded', 'false');
    if (this.#suggestionStatus) this.#suggestionStatus.textContent = '';
  }

  #setLoading(isLoading) {
    this.#isLoading = isLoading;
    this.#spinner.toggleAttribute('visible', isLoading);
    this.#suggestionsWrapper.setAttribute(
      'aria-busy',
      isLoading ? 'true' : 'false'
    );
    this.#updateClearButton();
  }

  async #fetchSuggestions(value) {
    const seq = ++this.#fetchSeq;
    this.#fetchAbort?.abort();

    const workspaceCommands = this.#workspaceCommands();
    const matchingCommands = this.#findMatchingCommands(
      value,
      workspaceCommands
    );
    const commandSuggestions = matchingCommands.slice(
      0,
      CONFIG.suggestionLimit
    );

    // Render local command matches immediately without waiting on autocomplete
    this.#renderSuggestions(commandSuggestions, value);

    const remaining = Math.max(
      0,
      CONFIG.suggestionLimit - commandSuggestions.length
    );
    const query = this.#extractQuery(value);
    if (!query || remaining === 0) {
      this.#setLoading(false);
      return;
    }

    // Local matches are already on screen; debounce the network call so a
    // burst of keystrokes costs one request instead of one per key.
    clearTimeout(this.#suggestionTimer);
    this.#suggestionTimer = setTimeout(async () => {
      if (seq !== this.#fetchSeq) return;
      this.#fetchAbort = new AbortController();
      const searchSuggestions = await this.#fetchDuckDuckGoSuggestions(
        query,
        this.#fetchAbort.signal
      );
      if (seq !== this.#fetchSeq) return;

      const allSuggestions = [
        ...commandSuggestions,
        ...searchSuggestions.slice(0, remaining),
      ];

      this.#renderSuggestions(allSuggestions, value);
    }, 150);
  }

  #findMatchingCommands(value, workspaceCommands) {
    const lowerValue = value.toLowerCase();
    const matches = [];

    for (const [key, command] of workspaceCommands.entries()) {
      const keyLower = key.toLowerCase();
      const nameLower = command.name.toLowerCase();

      if (keyLower === lowerValue || nameLower === lowerValue) {
        matches.unshift({
          type: 'command',
          key,
          name: command.name,
          url: command.url,
          searchTemplate: command.searchTemplate,
          exact: true,
        });
      } else if (
        keyLower.startsWith(lowerValue) ||
        nameLower.includes(lowerValue)
      ) {
        matches.push({
          type: 'command',
          key,
          name: command.name,
          url: command.url,
          searchTemplate: command.searchTemplate,
          exact: false,
        });
      }
    }

    return matches;
  }

  #extractQuery(value) {
    const delimiterIndex = value.indexOf(CONFIG.commandSearchDelimiter);
    if (delimiterIndex === -1) return value;
    return value.slice(delimiterIndex + 1).trim();
  }

  async #fetchDuckDuckGoSuggestions(query, signal) {
    if (!query) return [];

    try {
      this.#setLoading(true);
      const response = await fetch(
        `https://duckduckgo.com/ac/?q=${encodeURIComponent(query)}&type=list`,
        { signal }
      );
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      return (data[1] || []).map((suggestion) => ({
        type: 'search',
        query: suggestion,
      }));
    } catch (error) {
      if (error.name === 'AbortError') return [];
      console.warn('Failed to fetch suggestions:', error);
      return [];
    } finally {
      this.#setLoading(false);
    }
  }

  #renderSuggestions(suggestions, inputValue) {
    this.#clearSuggestions();
    if (suggestions.length === 0) return;

    const commandSuggestions = suggestions.filter((s) => s.type === 'command');
    const searchSuggestions = suggestions.filter((s) => s.type === 'search');

    const groups = [];
    if (commandSuggestions.length > 0) {
      groups.push({ label: 'Commands', items: commandSuggestions });
    }
    if (searchSuggestions.length > 0) {
      groups.push({ label: 'Web search', items: searchSuggestions });
    }

    const fragment = document.createDocumentFragment();
    let optionIndex = 0;

    for (const group of groups) {
      const groupClone = groupTemplate.content.cloneNode(true);
      const label = groupClone.querySelector('.suggestion-group-label');
      label.textContent = group.label;
      const groupList = groupClone.querySelector('.suggestion-group');

      group.items.forEach((suggestion) => {
        const clone = suggestionTemplate.content.cloneNode(true);
        const button = clone.querySelector('.suggestion');
        const body = clone.querySelector('.suggestion-body');
        button.setAttribute('role', 'option');
        button.setAttribute('aria-selected', 'false');
        button.id = `search-suggestion-${optionIndex++}`;
        button.dataset.type = suggestion.type;

        if (suggestion.type === 'command') {
          button.dataset.key = suggestion.key;
          button.dataset.url = suggestion.url;
          if (suggestion.searchTemplate) {
            button.dataset.searchTemplate = suggestion.searchTemplate;
          }
          body.innerHTML = `<span class="key">${suggestion.key}</span> ${this.#highlightMatch(suggestion.name, inputValue)}`;
        } else {
          button.dataset.query = suggestion.query;
          body.textContent = suggestion.query;
        }

        groupList.appendChild(clone);
      });

      fragment.appendChild(groupClone);
    }

    this.#suggestions.appendChild(fragment);
    this.#input.setAttribute('aria-expanded', 'true');
    if (this.#suggestionStatus) {
      this.#suggestionStatus.textContent =
        suggestions.length === 1
          ? '1 suggestion available'
          : `${suggestions.length} suggestions available`;
    }
  }

  #highlightMatch(text, query) {
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const index = lowerText.indexOf(lowerQuery);

    if (index === -1 || !query) return text;

    const before = text.slice(0, index);
    const match = text.slice(index, index + query.length);
    const after = text.slice(index + query.length);

    const matchSpan = matchTemplate.content
      .cloneNode(true)
      .querySelector('.match');
    matchSpan.textContent = match;

    return `${before}${matchSpan.outerHTML}${after}`;
  }

  #selectSuggestion(suggestion) {
    const type = suggestion.dataset.type;

    if (type === 'command') {
      const key = suggestion.dataset.key;
      const url = suggestion.dataset.url;
      const typed = this.#input.value.trim();
      const splitAt = typed.search(/[/ ]/);
      if (
        splitAt > 0 &&
        this.#normalizeKey(typed.slice(0, splitAt)) === this.#normalizeKey(key)
      ) {
        this.#executeSearch(this.#input.value.trim());
        return;
      }
      UsageTracker.recordUsage(key);
      this.#navigateTo(url);
    } else {
      const query = suggestion.dataset.query;
      const typed = this.#input.value.trim();
      const splitAt = typed.search(/[/ ]/);
      const scopedKey = splitAt > 0 ? typed.slice(0, splitAt) : '';
      const scoped = scopedKey
        ? this.#globalCommands().get(this.#normalizeKey(scopedKey))
        : null;
      if (scoped?.searchTemplate) {
        this.#executeSearch(`${scopedKey} ${query}`);
      } else {
        this.#executeSearch(query);
      }
    }
  }

  #executeSearch(value) {
    if (!value) return;

    const allCommands = this.#globalCommands();
    const searchDelimiterIndex = value.indexOf(CONFIG.commandSearchDelimiter);

    if (searchDelimiterIndex !== -1) {
      const key = value.slice(0, searchDelimiterIndex).trim();
      const query = value.slice(searchDelimiterIndex + 1).trim();
      const normKey = this.#normalizeKey(key);
      const command = allCommands.get(normKey);

      if (command && query) {
        if (command.searchTemplate) {
          UsageTracker.recordUsage(normKey);
          this.#navigateTo(
            command.url +
              command.searchTemplate.replace('{}', encodeURIComponent(query))
          );
          return;
        }
        // Known key without in-site search: search the web for the query alone.
        this.#navigateTo(
          CONFIG.defaultSearchTemplate.replace('{}', encodeURIComponent(query))
        );
        return;
      }
    }

    const pathDelimiterIndex = value.indexOf(CONFIG.commandPathDelimiter);
    if (pathDelimiterIndex !== -1) {
      const key = value.slice(0, pathDelimiterIndex).trim();
      const path = value.slice(pathDelimiterIndex + 1).trim();
      const normKey = this.#normalizeKey(key);
      const command = allCommands.get(normKey);

      if (command && command.url) {
        UsageTracker.recordUsage(normKey);
        let origin = command.url;
        try {
          origin = new URL(command.url).origin;
        } catch {}
        this.#navigateTo(`${origin}/${path}`);
        return;
      }
    }

    const normValue = this.#normalizeKey(value);
    const directCommand = allCommands.get(normValue);
    if (directCommand) {
      UsageTracker.recordUsage(normValue);
      this.#navigateTo(directCommand.url);
      return;
    }

    for (const [key, command] of allCommands.entries()) {
      if (command.name.toLowerCase() === value.toLowerCase()) {
        UsageTracker.recordUsage(key);
        this.#navigateTo(command.url);
        return;
      }
    }

    if (this.#isUrl(value)) {
      this.#navigateTo(value.startsWith('http') ? value : `https://${value}`);
      return;
    }

    this.#navigateTo(
      CONFIG.defaultSearchTemplate.replace('{}', encodeURIComponent(value))
    );
  }

  #isUrl(value) {
    return /^(https?:\/\/)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/i.test(
      value
    );
  }

  #navigateTo(url) {
    this.#close();
    if (CONFIG.openLinksInNewTab) {
      window.open(url, '_blank');
    } else {
      window.location.href = url;
    }
  }
}

customElements.define('search-component', Search);
