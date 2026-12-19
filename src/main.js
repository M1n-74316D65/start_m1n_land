import './styles/fonts.css';
import './styles/variables.css';
import './styles/layout.css';
import { workspaceManager } from './lib/WorkspaceManager.js';
import { getThemeColor } from './pwa-tokens.js';

function showLoadError() {
  if (document.querySelector('.load-error')) return;
  const banner = document.createElement('div');
  banner.className = 'load-error';
  banner.setAttribute('role', 'alert');
  const message = document.createElement('p');
  message.textContent = "Part of this page couldn't load.";
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.textContent = 'Reload';
  reload.addEventListener('click', () => window.location.reload());
  banner.append(message, reload);
  document.querySelector('main')?.appendChild(banner);
}

function checkForSWUpdate() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration().then((registration) => {
      if (registration?.waiting) {
        console.log('New version available');
      }
    });
  }
}

function updatePWACache() {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'UPDATE_CACHE',
    });
    console.log('PWA cache update requested');
  }
}

function initOfflineDetection() {
  if ('onLine' in navigator) {
    if (!navigator.onLine) document.body.classList.add('offline');
    window.addEventListener('offline', () => {
      document.body.classList.add('offline');
      console.log('Offline mode active');
    });
    window.addEventListener('online', () => {
      document.body.classList.remove('offline');
      console.log('Back online');
    });
  }
}

function updateThemeColor() {
  const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const color =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--pwa-theme-color')
      .trim() || getThemeColor(isDark);

  document
    .querySelector(
      `meta[name="theme-color"][media*="${isDark ? 'dark' : 'light'}"]`
    )
    ?.setAttribute('content', color);

  document
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute('content', isDark ? 'black-translucent' : 'default');
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === 'r'
    ) {
      event.preventDefault();
      updatePWACache();
    }

    if (event.altKey && !event.metaKey && /^[1-9]$/.test(event.key)) {
      event.preventDefault();
      const tabIndex = parseInt(event.key) - 1;
      if (tabIndex < workspaceManager.workspaces.length) {
        const workspaceId = workspaceManager.workspaces[tabIndex].id;
        workspaceManager.switchTo(workspaceId);
      }
    }
  });
}

function initThemeListener() {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', updateThemeColor);
  updateThemeColor();
}

function initPWAInstall() {
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    console.log('PWA install available');
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    console.log('PWA installed');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const components = [
    import('./components/Clock.js'),
    import('./components/Tabs.js'),
    import('./components/Commands.js'),
    import('./components/Search.js'),
    import('./components/NewsFeed.js'),
  ];

  Promise.allSettled(components).then((results) => {
    const failed = results.some((result) => result.status === 'rejected');
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error(`Failed to load component ${index}:`, result.reason);
      }
    });
    if (failed) showLoadError();
  });

  checkForSWUpdate();
  initOfflineDetection();
  initKeyboardShortcuts();
  initThemeListener();
  initPWAInstall();
});
