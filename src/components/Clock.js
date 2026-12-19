const clockTemplate = document.createElement('template');
clockTemplate.innerHTML = `
  <style>
    :host {
      display: block;
      min-width: 0;
    }
    .clock-container {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-xs) var(--space-lg);
    }
    .time {
      font: var(--font-weight-display) var(--font-size-clock)/0.9
        var(--font-family-display);
      letter-spacing: var(--letter-spacing-display);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .colon {
      margin: 0 0.015em;
    }
    .date {
      color: var(--color-text-subtle);
      font-size: var(--font-size-sm);
    }
  </style>
  <div class="clock-container">
    <time class="time"></time>
    <span class="date"></span>
  </div>
`;

export class Clock extends HTMLElement {
  #time;
  #date;
  #timeout;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(clockTemplate.content.cloneNode(true));
    this.#time = this.shadowRoot.querySelector('.time');
    this.#date = this.shadowRoot.querySelector('.date');
    this.#updateClock();
  }

  disconnectedCallback() {
    if (this.#timeout) clearTimeout(this.#timeout);
  }

  #updateClock() {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');

    this.#time.innerHTML = `${hours}<span class="colon">:</span>${minutes}`;
    this.#time.dateTime = now.toISOString();
    this.#date.textContent = now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    const msToNextMinute =
      60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 20;
    this.#timeout = setTimeout(() => this.#updateClock(), msToNextMinute);
  }
}

customElements.define('clock-component', Clock);
