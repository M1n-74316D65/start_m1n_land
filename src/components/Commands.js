import { workspaceManager } from '../lib/WorkspaceManager.js';
import { UsageTracker } from '../lib/UsageTracker.js';
import { CONFIG } from '../config.js';

const PROMOTED_COUNT = 2;

const commandsTemplate = document.createElement('template');
commandsTemplate.innerHTML = `
  <style>
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }
    .commands-shell {
      width: 100%;
      min-width: 0;
      container-type: inline-size;
    }
    .commands {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-lg);
      list-style: none;
      margin: 0;
      padding: 0;
    }
    @container (min-width: 36rem) {
      .commands {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    .commands > li {
      min-width: 0;
    }
    .commands-empty {
      grid-column: 1 / -1;
      color: var(--color-text-muted);
      font-size: var(--font-size-sm);
      padding: var(--space-md) 0;
    }
    .command {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      min-height: var(--control-min-height);
      height: 100%;
      padding: var(--space-xs) var(--space-sm);
      box-sizing: border-box;
      text-decoration: none;
      color: var(--color-text);
      border-bottom: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-sm);
      transition:
        background var(--duration-fast) var(--ease-out),
        border-color var(--duration-fast) var(--ease-out);
    }
    .command:hover,
    .command:active {
      background: var(--color-focus);
      border-bottom-color: var(--color-field);
    }
    .command:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 3px;
      background: var(--color-focus);
    }
    .key {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--key-size);
      height: var(--key-size);
      flex-shrink: 0;
      color: var(--color-text-muted);
      font: var(--font-size-xs) var(--font-family-mono);
      text-transform: uppercase;
      transition: color var(--duration-fast) var(--ease-out);
    }
    .key::before {
      content: '[';
    }
    .key::after {
      content: ']';
    }
    .name {
      min-width: 0;
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: var(--font-size-md);
    }
    .command:hover .key {
      color: var(--color-accent);
    }
    @media (max-width: 399px) {
      .commands {
        column-gap: var(--space-md);
      }
      .command {
        padding-inline: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <div class="commands-shell">
    <nav aria-label="Workspace shortcuts">
      <menu class="commands"></menu>
    </nav>
  </div>
`;

const commandTemplate = document.createElement('template');
commandTemplate.innerHTML = `
  <li>
    <a class="command" rel="noopener noreferrer">
      <span class="key"></span>
      <span class="name"></span>
    </a>
  </li>
`;

export class Commands extends HTMLElement {
  #activeWorkspaceId;
  #boundWorkspaceChange;
  #switchAnimation;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(commandsTemplate.content.cloneNode(true));
    this.#activeWorkspaceId = workspaceManager.activeWorkspaceId;
    this.#initializeEventListeners();
  }

  connectedCallback() {
    this.render();
  }

  #initializeEventListeners() {
    this.#boundWorkspaceChange = (e) => {
      this.#activeWorkspaceId = e.detail.workspaceId;
      this.rerender();
    };
    window.addEventListener('workspacechange', this.#boundWorkspaceChange);
  }

  disconnectedCallback() {
    if (this.#boundWorkspaceChange) {
      window.removeEventListener('workspacechange', this.#boundWorkspaceChange);
    }
  }

  #renderEmpty(commandsContainer) {
    const empty = document.createElement('li');
    empty.className = 'commands-empty';
    empty.textContent = `No shortcuts in ${workspaceManager.activeWorkspace?.name || 'this workspace'}.`;
    commandsContainer.replaceChildren(empty);
    commandsContainer.style.display = 'grid';
  }

  render() {
    const commandsContainer = this.shadowRoot.querySelector('.commands');
    const fragment = this.createCommandsFragment();
    const count = fragment.children.length;

    if (count === 0) {
      this.#renderEmpty(commandsContainer);
      return;
    }

    commandsContainer.appendChild(fragment);
  }

  rerender() {
    const commandsContainer = this.shadowRoot.querySelector('.commands');
    if (!commandsContainer) return;

    const swap = () => {
      const fragment = this.createCommandsFragment();
      if (fragment.children.length === 0) {
        this.#renderEmpty(commandsContainer);
        return;
      }
      commandsContainer.replaceChildren(fragment);
      commandsContainer.style.display = 'grid';
    };

    const startOpacity = getComputedStyle(commandsContainer).opacity;
    this.#switchAnimation?.cancel();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swap();
      return;
    }

    const fadeOut = commandsContainer.animate(
      [{ opacity: startOpacity }, { opacity: 0 }],
      {
        duration: 120,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }
    );
    this.#switchAnimation = fadeOut;
    fadeOut.finished
      .then(() => {
        swap();
        const fadeIn = commandsContainer.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          {
            duration: 180,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards',
          }
        );
        this.#switchAnimation = fadeIn;
        return fadeIn.finished.then(() => fadeIn.cancel());
      })
      .catch(() => {});
  }

  /** Top N keys: recent first, fill with frequent. */
  #getPromotedKeys(commandKeys) {
    const promoted = [];
    const seen = new Set();

    for (const { commandKey } of UsageTracker.getRecentCommands(
      commandKeys,
      PROMOTED_COUNT
    )) {
      if (!seen.has(commandKey)) {
        promoted.push(commandKey);
        seen.add(commandKey);
      }
    }

    if (promoted.length < PROMOTED_COUNT) {
      for (const { commandKey } of UsageTracker.getFrequentCommands(
        commandKeys,
        PROMOTED_COUNT * 2
      )) {
        if (!seen.has(commandKey)) {
          promoted.push(commandKey);
          seen.add(commandKey);
          if (promoted.length >= PROMOTED_COUNT) break;
        }
      }
    }

    return promoted;
  }

  createCommandsFragment() {
    const fragment = document.createDocumentFragment();
    const workspaceCommands = workspaceManager.getCommandsForWorkspace(
      this.#activeWorkspaceId
    );

    const entries = [];
    for (const [key, command] of workspaceCommands.entries()) {
      if (!command.name || !command.url) continue;
      entries.push([key, command]);
    }

    const keys = entries.map(([key]) => key);
    const promotedKeys = this.#getPromotedKeys(keys);
    const promotedSet = new Set(promotedKeys);

    const ordered = [
      ...promotedKeys
        .map((key) => entries.find(([k]) => k === key))
        .filter(Boolean),
      ...entries.filter(([key]) => !promotedSet.has(key)),
    ];

    for (const [key, { name, url }] of ordered) {
      fragment.appendChild(this.createCommandElement(key, name, url));
    }
    return fragment;
  }

  createCommandElement(key, name, url) {
    const clone = commandTemplate.content.cloneNode(true);
    const command = clone.querySelector('.command');
    command.href = url;
    if (CONFIG.openLinksInNewTab) command.target = '_blank';
    command.addEventListener('click', () => {
      UsageTracker.recordUsage(key);
    });
    clone.querySelector('.key').innerText = key;
    clone.querySelector('.name').innerText = name;
    return clone;
  }
}

customElements.define('commands-component', Commands);
