/* Schnitte A (längs) und B (quer) durch das Modell: Terrain, Geschosse aller geschnittenen Baukörper,
   Parzellengrenzen und zulässige Höhe über dem gewachsenen Terrain im Baubereich. */
function schnittAchsen() {
  if (!S.parcel) return null;
  const ks = APP.modell ? APP.modell.koerper.filter(k => k.fp.length >= 3) : [], k = (APP.aktiv && kById(APP.aktiv)) || ks[0];
  let o, ang;
  if (k) { const r = lvToLoc(k.fp); o = centroid(r); let best = 0; r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }); }
  else { o = centroid(S.parcel.ring); ang = hauptachse(); }
  // Blickrichtung einheitlich: Achse zeigt nach Osten bzw. Norden
  const ost = w => w[0] < -1e-9 || (Math.abs(w[0]) < 1e-9 && w[1] < 0) ? [-w[0], -w[1]] : w;
  const u = ost([Math.cos(ang), Math.sin(ang)]), v = ost([-u[1], u[0]]);
  return {o, u, v, k};
}
function schnittSVG(o, u, titel) {
  const br = APP.br, pr = segHits(S.parcel.ring, o, u); if (pr.length < 2) return '';
  const t0 = pr[0] - 6, t1 = pr[pr.length - 1] + 6, at = t => [o[0] + u[0] * t, o[1] + u[1] * t], Z = t => { const p = at(t); return H(p[0], p[1]); };
  const N = Math.max(40, Math.ceil((t1 - t0) / 0.5)), ter = [...Array(N + 1)].map((_, i) => { const t = t0 + (t1 - t0) * i / N; return [t, Z(t)]; });
  const pairs = ts => { const o2 = []; for (let i = 0; i + 1 < ts.length; i += 2) if (ts[i + 1] - ts[i] > 0.02) o2.push([ts[i], ts[i + 1]]); return o2; };
  const koerper = [];
  for (const k of APP.modell ? APP.modell.koerper : []) { if (k.fp.length < 3) continue;
    const fl = M.stapel(k, egKote(k)).map(g => ({...g, sp: pairs(segHits(lvToLoc(g.ring), o, u))})).filter(g => g.sp.length);
    if (fl.length) koerper.push({k, fl, eg: egKote(k)}); }
  const dach = +P.dachAufbau || 0;
  let zMin = Math.min(...ter.map(p => p[1])), zMax = Math.max(...ter.map(p => p[1])) + (br ? br.limH : 0) + 1;
  for (const b of koerper) for (const g of b.fl) { zMin = Math.min(zMin, g.z0); zMax = Math.max(zMax, g.z1 + dach); }
  zMin -= 2.5; zMax += 2.5;
  const W = t1 - t0, Hh = zMax - zMin, F = Math.max(0.55, W / 85), X = t => (t - t0).toFixed(2), Y = z => (zMax - z).toFixed(2);
  const T = (t, z, txt, o2 = {}) => `<text x="${X(t)}" y="${Y(z)}" font-size="${(F * (o2.k || 1)).toFixed(2)}" text-anchor="${o2.a || 'middle'}" dominant-baseline="middle" fill="${o2.fill || '#000'}" paint-order="stroke" stroke="#fff" stroke-width="${(F * 0.25).toFixed(2)}">${esc(txt)}</text>`;
  let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${Hh.toFixed(2)}" font-family="Inter, system-ui, sans-serif">`;
  // Zulässige Höhe über dem gewachsenen Terrain im Baubereich
  if (br) for (const q of br.bb) for (const [a, b] of pairs(segHits(q, o, u))) { const pts = ter.filter(p => p[0] >= a && p[0] <= b); const all = [[a, Z(a)], ...pts, [b, Z(b)]];
    h += `<polygon points="${[...all.map(p => X(p[0]) + ',' + Y(p[1] + br.limH)), ...all.slice().reverse().map(p => X(p[0]) + ',' + Y(p[1]))].join(' ')}" fill="#00ce00" fill-opacity="0.07"/><polyline points="${all.map(p => X(p[0]) + ',' + Y(p[1] + br.limH)).join(' ')}" fill="none" stroke="#00a000" stroke-width="${F * 0.12}" stroke-dasharray="${F * 0.6} ${F * 0.4}"/>`;
    h += T(a + F * 0.3, Z(a) + br.limH + F * 0.9, `zulässige ${P.regime === 'ZH' ? 'Gebäudehöhe' : 'Fassadenhöhe'} ${f2(br.limH)} m`, {fill: '#008a00', k: 0.85, a: 'start'}); }
  // Baukörper
  for (const b of koerper) {
    for (const g of b.fl) for (const [a, c] of g.sp) {
      const top = g === b.fl[b.fl.length - 1] && g.art !== 'UG' ? dach : 0;
      h += `<rect x="${X(a)}" y="${Y(g.z1 + top)}" width="${(c - a).toFixed(2)}" height="${(g.h + top).toFixed(2)}" fill="${g.art === 'UG' ? '#bbbbbb' : '#e0483b'}" fill-opacity="${g.art === 'UG' ? 0.45 : 0.75}" stroke="#5a120c" stroke-width="${F * 0.1}"/>`;
      if (c - a > F * 5) h += T((a + c) / 2, g.z0 + g.h / 2, `${g.name} · ${f2(g.h)} m`, {k: 0.8});
    }
    const obs = b.fl.filter(g => g.art !== 'UG'), all = b.fl.flatMap(g => g.sp), tR = Math.max(...all.map(p => p[1])), tL = Math.min(...all.map(p => p[0]));
    if (obs.length) { const topZ = obs[obs.length - 1].z1 + dach;
      h += T(tR + F * 0.5, b.eg, `OK EG ${f2(b.eg)}`, {a: 'start', k: 0.8}) + T(tR + F * 0.5, topZ, `OK Dach ${f2(topZ)}`, {a: 'start', k: 0.8}) + T((tL + tR) / 2, topZ + F * 1.1, b.k.name, {k: 1}); }
  }
  // Terrain
  h += `<polygon points="${ter.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')} ${X(t1)},${Y(zMin)} ${X(t0)},${Y(zMin)}" fill="#8a7f70" fill-opacity="0.16"/><polyline points="${ter.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="none" stroke="#000" stroke-width="${F * 0.14}"/>`;
  // Parzellengrenzen
  for (const t of pr) h += `<line x1="${X(t)}" y1="${Y(zMax - 0.8)}" x2="${X(t)}" y2="${Y(zMin + 0.5)}" stroke="#000" stroke-width="${F * 0.08}" stroke-dasharray="${F} ${F * 0.3} ${F * 0.2} ${F * 0.3}"/>` + T(t, zMax - 0.8 + F * 0.2, 'Grenze', {k: 0.8});
  h += T(t0 + F * 0.4, zMin + F, `${titel} · Terrain ${f2(Math.min(...ter.map(p => p[1])))} bis ${f2(Math.max(...ter.map(p => p[1])))} m ü. M.`, {a: 'start', k: 0.85, fill: '#555'});
  return h + '</svg>';
}
function renderSchnitte() {
  const el = $('#secs'), ax = S.parcel && S.terrain ? schnittAchsen() : null;
  if (!ax) { el.innerHTML = '<p class="note">Noch keine Parzelle geladen.</p>'; return; }
  const ri = v => { const a = (Math.atan2(v[0], v[1]) * 180 / Math.PI + 360) % 360; return ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(a / 45) % 8]; };
  const S2 = [['A', ax.u, `Schnitt A–A, längs${ax.k ? ' durch ' + ax.k.name : ''}, rechts ist ${ri(ax.u)}`], ['B', ax.v, `Schnitt B–B, quer${ax.k ? ' durch ' + ax.k.name : ''}, rechts ist ${ri(ax.v)}`]];
  el.innerHTML = `<p class="note">Die Schnitte laufen durch den gewählten Baukörper (sonst durch den ersten). Im Plan zeigt «Schnittlinien» ihre Lage.</p><div class="secs">` + S2.map(([n, u, t]) => `<figure><figcaption><span>${esc(t)}</span><a data-sec="${n}" style="cursor:pointer;text-decoration:underline">SVG speichern</a></figcaption><div id="sec-${n}">${schnittSVG(ax.o, u, t)}</div></figure>`).join('') + '</div>';
}
document.addEventListener('click', e => { const n = e.target.dataset && e.target.dataset.sec; if (!n) return; const svg = $('#sec-' + n + ' svg'); if (svg) dl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML), dateiname('schnitt-' + n, 'svg')); });
