export function track(url, receive) {
  let token = crypto.randomUUID();
  try {
    const key = 'pulse:' + url;
    const stored = localStorage.getItem(key);
    if (stored && /^[0-9a-f-]{36}$/.test(stored)) token = stored;
    else localStorage.setItem(key, token);
  } catch {}
  const ctrl = new AbortController();
  let pending = false;
  async function load(view) {
    if (pending) return;
    pending = true;
    try {
      const r = await fetch(url, {
        method: 'POST',
        body: JSON.stringify({ view, token }),
        credentials: 'omit',
        referrerPolicy: 'strict-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
      });
      if (!r.ok) throw Error();
      const d = await r.json();
      if (!d.days?.length) throw Error();
      receive(d);
    } catch {
      if (!ctrl.signal.aborted) {
        receive(null);
      }
    } finally {
      pending = false;
    }
  }
  load(true);
  const timer = setInterval(() => {
    if (!document.hidden) load(false);
  }, 45000);
  const resume = () => {
    if (document.visibilityState === 'visible') load(false);
  };
  document.addEventListener('visibilitychange', resume);
  return () => {
    document.removeEventListener('visibilitychange', resume);
    clearInterval(timer);
    ctrl.abort();
  };
}
