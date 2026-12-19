import { createApp, h, ref } from 'vue';
import Display from './Display.ce.vue';
import { defaults } from './display';
import { track } from './track';
const script = document.currentScript;
const key = script?.dataset.site;
// Keep the data component mounted once, even when SPA navigation replaces the footer.
function mount() {
  if (
    !key ||
    window.top !== window ||
    document.querySelector('pulse-visitor') ||
    /^\/(admin|manage|login|edit|api)(\/|$)/i.test(location.pathname)
  )
    return;
  const host = document.createElement('pulse-visitor');
  const root = host.attachShadow({ mode: 'open' });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('dock.css', script.src).href;
  const target = document.createElement('div');
  target.hidden = true;
  link.onload = () => (target.hidden = false);
  root.append(link, target);
  const stats = ref(null),
    config = ref(null);
  const endpoint = new URL('/api/visit/' + key, script.src).href;
  function place() {
    if (root.querySelector('dialog[open]') && stats.value && config.value.position !== 'hidden')
      return;
    const cfg = config.value;
    if (!stats.value || cfg.position === 'hidden') {
      host.remove();
      return;
    }
    let anchor = script,
      mode = 'before';
    if (cfg.position !== 'auto') {
      anchor =
        document.querySelector('main') || document.querySelector('#app,#root') || document.body;
      mode = cfg.position === 'start' ? 'prepend' : 'append';
    }
    if (!anchor.isConnected || anchor.parentElement === document.head) {
      anchor = document.body;
      mode = 'append';
    }
    const placed = ['append', 'prepend'].includes(mode)
      ? host.parentNode === anchor
      : mode === 'before'
        ? anchor.previousSibling === host
        : anchor.nextSibling === host;
    if (!placed) anchor[mode](host);
  }
  let pending = false;
  new MutationObserver(() => {
    if (pending || host.isConnected || !stats.value || config.value.position === 'hidden') return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      place();
    });
  }).observe(document.body, { childList: true, subtree: true });
  createApp({
    render: () =>
      stats.value
        ? h(Display, {
            config: JSON.stringify(config.value),
            report: JSON.stringify(stats.value),
            onClosed: place,
          })
        : null,
  }).mount(target);
  track(endpoint, (d) => {
    config.value = d?.display || defaults();
    stats.value = d;
    place();
  });
}
mount();
