(() => {
  const preferenceKey = 'uccaara-animations';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let override;

  function readPreference() {
    try {
      const value = localStorage.getItem(preferenceKey);
      return value === 'on' || value === 'off' ? value : undefined;
    } catch {
      return undefined;
    }
  }

  function applyPreference() {
    const enabled = override ? override === 'on' : !reducedMotion.matches;
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
    const button = document.querySelector('.motion-toggle');
    if (button) {
      button.setAttribute('aria-pressed', String(enabled));
      button.querySelector('[data-motion-state]').textContent = enabled ? 'On' : 'Off';
    }
  }

  override = readPreference();
  applyPreference();
  reducedMotion.addEventListener('change', applyPreference);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) {
      override = readPreference();
      applyPreference();
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.motion-toggle');
    if (!button) return;
    applyPreference();
    button.hidden = false;
    button.addEventListener('click', () => {
      override = document.documentElement.dataset.motion === 'on' ? 'off' : 'on';
      try {
        localStorage.setItem(preferenceKey, override);
      } catch {
        // The toggle still works for the current page.
      }
      applyPreference();
    });
  });
})();
