(() => {
  'use strict';
  const target = Date.parse('2026-12-16T05:00:00Z');
  const noticedClocks = new WeakSet();
  const originalLabels = new WeakMap();
  const pad = value => String(value).padStart(2, '0');
  function update() {
    const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor(remaining % 86400 / 3600);
    const minutes = Math.floor(remaining % 3600 / 60);
    const seconds = remaining % 60;
    document.querySelectorAll('[data-preview-countdown]').forEach(clock => {
      const timer = clock.querySelector('[data-preview-timer]');
      if (!timer) return;
      const label = clock.querySelector('[data-preview-label]');
      if (label && !originalLabels.has(clock)) originalLabels.set(clock, label.textContent);
      if (remaining === 0) {
        if (label) label.textContent = 'COMMUNITY PREVIEW IS OPEN — RESERVE YOUR PLACE';
        timer.hidden = true;
      } else {
        timer.hidden = false;
        if (label) label.textContent = originalLabels.get(clock);
        timer.textContent = `${pad(days)}d : ${pad(hours)}h : ${pad(minutes)}m : ${pad(seconds)}s`;
        timer.setAttribute('aria-label', `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds until the planned Community Preview target`);
      }
    });
    // The target is a planning date. Only an explicit readiness decision may open access.
    // Never rewrite join links or infer readiness from time or API availability.

  }
  update();
  setInterval(update, 1000);
  document.addEventListener('visibilitychange', update);
})();
