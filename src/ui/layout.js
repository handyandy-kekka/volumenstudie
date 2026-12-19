/* Spaltenbreiten: jede Trennlinie zwischen zwei Spalten lässt sich mit der Maus ziehen. Die Breiten werden im Browser gemerkt,
   Doppelklick auf die Trennlinie stellt die Vorgabe wieder her. Die Spalten werden von den Ansichten laufend neu gezeichnet,
   deshalb gibt es keine eigenen Griff-Elemente: die Nähe des Zeigers zur Spaltenkante genügt. */
(() => {
  const KEY = 'vs-spalten', root = document.documentElement;
  const SP = [
    {sel: 'aside', v: '--w-aside', kante: 'r', min: 230},
    {sel: '#ed-side', v: '--w-ed', kante: 'l', min: 200},
    {sel: '#wg-side', v: '--w-wg', kante: 'l', min: 240},
    {sel: '#ber-ed', v: '--w-ber', kante: 'r', min: 240},
    {sel: '.pls', v: '--w-pls', kante: 'l', min: 200}
  ];
  let W = {}; try { W = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  const schmal = () => innerWidth <= 900;
  const setzen = () => { for (const s of SP) { if (W[s.v] && !schmal()) root.style.setProperty(s.v, Math.round(Math.max(s.min, Math.min(W[s.v], innerWidth * .5))) + 'px'); else root.style.removeProperty(s.v); } };
  const merken = () => { try { localStorage.setItem(KEY, JSON.stringify(W)); } catch {} };
  const strich = document.createElement('div'); strich.id = 'spl'; document.body.appendChild(strich);
  function treffer(e) {
    if (schmal()) return null;
    for (const s of SP) {
      const el = document.querySelector(s.sel); if (!el || !el.offsetParent) continue;
      const r = el.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom) continue;
      const x = s.kante === 'r' ? r.right : r.left, d = e.clientX - x;
      if (s.kante === 'r' ? (d >= -1 && d <= 6) : (d >= -6 && d <= 1)) return {s, el, r, x};
    }
    return null;
  }
  const zeigen = t => { if (!t) { strich.style.display = 'none'; root.classList.remove('spl'); return; } strich.style.cssText = `display:block;left:${t.x - 2}px;top:${t.r.top}px;height:${t.r.height}px`; root.classList.add('spl'); };
  let zug = null;
  addEventListener('pointermove', e => {
    if (zug) {
      const max = innerWidth * .5, w = Math.max(zug.s.min, Math.min(max, zug.w0 + (zug.s.kante === 'r' ? 1 : -1) * (e.clientX - zug.x0)));
      W[zug.s.v] = w; root.style.setProperty(zug.s.v, Math.round(w) + 'px');
      const r = zug.el.getBoundingClientRect(); zeigen({x: zug.s.kante === 'r' ? r.right : r.left, r});
      e.preventDefault(); return;
    }
    if (e.buttons) return;
    zeigen(treffer(e));
  }, true);
  addEventListener('pointerdown', e => {
    if (e.button !== 0) return; const t = treffer(e); if (!t) return;
    zug = {s: t.s, el: t.el, x0: e.clientX, w0: t.r.width}; root.classList.add('splz'); e.preventDefault(); e.stopPropagation();
  }, true);
  const ende = () => { if (!zug) return; zug = null; root.classList.remove('splz'); zeigen(null); merken(); dispatchEvent(new Event('resize')); if (window.map && map.invalidateSize) map.invalidateSize(); };
  addEventListener('pointerup', ende, true); addEventListener('pointercancel', ende, true);
  addEventListener('dblclick', e => { const t = treffer(e); if (!t) return; delete W[t.s.v]; merken(); setzen(); zeigen(null); dispatchEvent(new Event('resize')); e.preventDefault(); e.stopPropagation(); }, true);
  addEventListener('resize', setzen);
  setzen();
})();
