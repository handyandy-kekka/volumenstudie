/* Zeichnungseditor (2D-Plan): Parzelle, Grenzabstände, Baulinien, mögliche Geschosse, Baukörper zeichnen und bearbeiten.
   Arbeitet in lokalen Koordinaten (m, x = Ost, y = Nord); die Baukörper liegen im Modell in LV95. SVG-y = −y. */
const ED = {geschoss: null, tool: 'sel', vb: null, drag: null, draft: [], hover: null, snap: null, vSel: null, mess: [], num: '', stat: null, lay: {hoehe: true, abst: true, umg: true, verst: true, proj: true}};
const ETYP = {k: 'klein', g: 'gross', s: 'Strasse', '0': 'kein'}, ENEXT = {k: 'g', g: 's', s: '0', '0': 'k'};
const HZ_COL = ['#ffffff', '#eef8ee', '#d8f0d8', '#bfe6bf', '#a4dba4', '#88cf88', '#6cc26c', '#52b552', '#3aa63a', '#279627'];

const edSvg = () => $('#ed');
/* Bearbeitet wird der Fussabdruck oder, wenn beim gewählten Baukörper ein Geschoss gewählt ist, dessen eigener Umriss */
const edG = k => APP.aktiv === k.id && ED.geschoss != null && k.geschosse[ED.geschoss] ? k.geschosse[ED.geschoss] : null;
const fpLoc = k => lvToLoc(k.fp);
const kLoc = k => { const g = edG(k); return lvToLoc(g && g.umriss ? g.umriss : k.fp); };
const kSetLoc = (k, ring) => { const g = edG(k); if (g) { g.umriss = locToLv(ring); if (g.art === 'ATT') g.auto = false; } else k.fp = locToLv(ring); };
const edScale = () => { const s = edSvg(); return s && ED.vb ? s.clientWidth / ED.vb[2] : 1; }; // px je m
const fs = px => px / edScale(); // Grösse in m für px auf dem Bildschirm
function edWorld(e) { const s = edSvg(), pt = s.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(s.getScreenCTM().inverse()); return [q.x, -q.y]; }
const P2 = p => `${p[0].toFixed(3)},${(-p[1]).toFixed(3)}`;
const ptsAttr = r => r.map(P2).join(' ');
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0; return {d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), q: [a[0] + t * dx, a[1] + t * dy], t}; }
const fmtL = L => f2(L) + ' m';

/* ---------- Ansicht ---------- */
/* Liegt die Parzelle (teilweise) im Ausschnitt? Sonst wird beim Öffnen des Plans automatisch zentriert. */
function edParzelleSichtbar() { if (!S.parcel || !edVbOk()) return false; const [x0, y0, x1, y1] = bbox(S.parcel.ring), v = ED.vb; return x1 > v[0] && x0 < v[0] + v[2] && -y0 > v[1] && -y1 < v[1] + v[3] && v[2] < (x1 - x0 + y1 - y0) * 40; }
const edVbOk = () => ED.vb && ED.vb.every(Number.isFinite) && ED.vb[2] > 0.5 && ED.vb[3] > 0.5;
function edFit() {
  if (!S.parcel) return; const s = edSvg(); if (!s || !s.clientWidth) return;
  const [x0, y0, x1, y1] = bbox(S.parcel.ring), m = Math.max(8, (x1 - x0 + y1 - y0) * 0.12), W = x1 - x0 + 2 * m, Hh = y1 - y0 + 2 * m, ar = s.clientWidth / s.clientHeight;
  let w = W, h = Hh; if (w / h < ar) w = h * ar; else h = w / ar;
  ED.vb = [(x0 + x1) / 2 - w / 2, -(y0 + y1) / 2 - h / 2, w, h]; ED.w = s.clientWidth; edRender();
}
function edZoom(f, cx, cy) { const v = ED.vb; ED.vb = [cx - (cx - v[0]) * f, cy - (cy - v[1]) * f, v[2] * f, v[3] * f]; edRender(); }

/* ---------- Fang ---------- */
function edSnapGeom(exclId) {
  const pts = [], lines = [], add = (r, lab, closed = true) => { r.forEach((p, i) => { pts.push({p, lab}); if (closed || i < r.length - 1) lines.push({a: p, b: r[(i + 1) % r.length], lab}); }); };
  if (!S.parcel) return {pts, lines};
  add(S.parcel.ring, 'Parzelle');
  if (APP.br) for (const q of APP.br.bb) add(q, 'Grenzabstand');
  if (P.baulinie === 'ja') for (const l of S.bl || []) add(l.pts, 'Baulinie', false);
  for (const l of S.wl || []) add(l.pts, 'Waldabstandslinie', false);
  for (const k of APP.modell ? APP.modell.koerper : []) if (k.fp.length >= 3 && (k.id !== exclId || edG(k))) add(fpLoc(k), k.name);
  for (const n of S.neigh || []) if (!n.own && n.ring.length >= 3 && nbSichtbar(n)) add(n.ring, n.proj ? 'Projektiertes Gebäude' : 'Nachbargebäude');
  return {pts, lines};
}
function edSnap(p, e, exclId) {
  if (e && e.altKey) return {p, lab: null};
  const G = ED.sg || (ED.sg = edSnapGeom(exclId)), rP = fs(11), rL = fs(8);
  let best = null;
  for (const c of G.pts) { const d = dist(p, c.p); if (d < rP && (!best || d < best.d)) best = {d, p: c.p, lab: c.lab + ', Ecke'}; }
  if (best) return best;
  for (const c of G.lines) { const s = segDist(p, c.a, c.b); if (s.d < rL && (!best || s.d < best.d)) best = {d: s.d, p: s.q, lab: c.lab}; }
  return best || {p, lab: null};
}
/* Richtung auf Achsen einrasten: Hauptachse der Parzelle, rechtwinklig dazu und parallel zur nächsten Parzellenkante */
function edAxes() { const r = S.parcel.ring, a = []; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (dist(p, q) > 2) a.push(Math.atan2(q[1] - p[1], q[0] - p[0])); }); return a; }
function edAngleSnap(from, p, e) {
  if (e && (e.altKey || e.shiftKey)) return p;
  const L = dist(from, p); if (L < 1e-6) return p;
  const ang = Math.atan2(p[1] - from[1], p[0] - from[0]); let best = null;
  for (const a0 of edAxes()) for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2, d = Math.abs(Math.atan2(Math.sin(ang - a), Math.cos(ang - a))); if (d < 4 * Math.PI / 180 && (!best || d < best.d)) best = {d, a}; }
  return best ? [from[0] + L * Math.cos(best.a), from[1] + L * Math.sin(best.a)] : p;
}
function edNearestAxis(p) { const r = S.parcel.ring; let best = null; r.forEach((a, i) => { const b = r[(i + 1) % r.length], s = segDist(p, a, b); if (dist(a, b) > 2 && (!best || s.d < best.d)) best = {d: s.d, ang: Math.atan2(b[1] - a[1], b[0] - a[0])}; }); return best ? best.ang : 0; }

/* ---------- Statische Ebenen: Umgebung und mögliche Geschosse ---------- */
function edEgRef() { const k = APP.aktiv && kById(APP.aktiv); if (k) return egKote(k); const br = APP.br; if (!br || !br.bb.length || !S.terrain) return 0; const tz = br.bb.flatMap(q => samplePerim(q, 2)).map(p => H(p[0], p[1])); return tz.reduce((a, b) => a + b, 0) / tz.length + EG_OFFSET; }
function nVGmoeglich(avail) { const vg = APP.aktiv && kById(APP.aktiv) ? kById(APP.aktiv).geschosse.filter(g => g.art === 'VG') : []; const hE = vg[0] ? vg[0].h : 3, hO = vg[1] ? vg[1].h : 2.85; return avail < hE ? 0 : 1 + Math.floor((avail - hE) / hO + 1e-6); }
function edStatic() {
  const br = APP.br, eg = edEgRef(), key = [S.parcel && S.parcel.nr, br && br.bbA, br && br.limH, P.dachAufbau, f2(eg), S.lc.length, S.neigh.length, ED.lay.proj, APP.aktiv].join('|');
  if (ED.stat && ED.stat.key === key) return ED.stat;
  let umg = '', hz = '', used = new Set();
  for (const s of S.streets || []) umg += `<polygon points="${ptsAttr(s)}" fill="#efefef" stroke="none"/>`;
  for (const n of S.neigh || []) if (n.ring.length >= 3 && nbSichtbar(n)) umg += `<polygon points="${ptsAttr(n.ring)}" fill="${n.own ? 'none' : '#dcdcdc'}" stroke="#9a9a9a" stroke-width="1" ${n.own ? 'stroke-dasharray="3 3"' : n.proj ? 'stroke-dasharray="6 3"' : ''} vector-effect="non-scaling-stroke"/>`;
  if (br && br.bb.length && S.terrain) {
    const [x0, y0, x1, y1] = br.bb.map(bbox).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
    const st = Math.max(0.75, Math.sqrt((x1 - x0) * (y1 - y0)) / 60), dach = +P.dachAufbau || 0;
    for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) {
      const c = [x + st / 2, y + st / 2]; if (!pipAny(c, br.bb)) continue;
      const n = nVGmoeglich(H(c[0], c[1]) + br.limH - dach - eg); used.add(n);
      hz += `<rect x="${x.toFixed(2)}" y="${(-y - st).toFixed(2)}" width="${(st + 0.02).toFixed(2)}" height="${(st + 0.02).toFixed(2)}" fill="${HZ_COL[Math.max(0, Math.min(HZ_COL.length - 1, n))]}"/>`;
    }
  }
  ED.stat = {key, umg, hz, used: [...used].sort((a, b) => a - b), eg};
  return ED.stat;
}

/* ---------- Mehrlängenzuschlag für den gewählten Baukörper: Abstand je Parzellenkante aus der Fassadenlänge ---------- */
function edMLZ(k) {
  if (!(+P.mlzAb > 0) || !k || k.fp.length < 3) return [];
  const r = S.parcel.ring, br = APP.br, ring = fpLoc(k), out = [];
  r.forEach((a, i) => {
    const t = S.edgeType[i]; if (t !== 'k' && t !== 'g') return;
    const b = r[(i + 1) % r.length], L = dist(a, b); if (L < 0.5) return;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], pr = ring.map(q => q[0] * u[0] + q[1] * u[1]), fl = Math.max(...pr) - Math.min(...pr);
    const d0 = br.dist[i], d = Math.min(Math.max(d0, +P.mlzMax || 1e9), d0 + Math.max(0, fl - +P.mlzAb) * (+P.mlzFaktor || 1 / 3));
    if (d > d0 + 0.05) out.push({i, d, d0, fl, a: [a[0] - u[1] * d, a[1] + u[0] * d], b: [b[0] - u[1] * d, b[1] + u[0] * d]});
  });
  return out;
}

/* ---------- Zeichnen ---------- */
function edRender() {
  const s = edSvg(); if (!s) return;
  if (!S.parcel) { s.innerHTML = ''; $('#ed-leg').innerHTML = ''; $('#ed-empty').style.display = 'flex'; return; }
  $('#ed-empty').style.display = 'none';
  if (!s.clientWidth) return; // Reiter nicht sichtbar
  if (!edVbOk()) { ED.vb = null; edFit(); return; }
  if (ED.gFor !== APP.aktiv) { ED.geschoss = null; ED.gFor = APP.aktiv; }
  edGeschossBar();
  s.setAttribute('viewBox', ED.vb.join(' '));
  const br = APP.br, st = edStatic(), r = S.parcel.ring, F = fs(12), act = APP.aktiv && kById(APP.aktiv);
  const T = (p, txt, o = {}) => `<text x="${p[0].toFixed(2)}" y="${(-p[1]).toFixed(2)}" font-size="${(o.size || F).toFixed(3)}" text-anchor="middle" dominant-baseline="middle" ${o.cls ? `class="${o.cls}"` : 'pointer-events="none"'} ${o.data || ''} fill="${o.fill || '#000'}" ${o.halo === false ? '' : 'paint-order="stroke" stroke="#fff" stroke-width="' + (F * 0.3).toFixed(3) + '"'} ${o.rot != null ? `transform="rotate(${o.rot} ${p[0].toFixed(2)} ${(-p[1]).toFixed(2)})"` : ''}>${esc(txt)}</text>`;
  const rotOf = (a, b) => { let d = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI; if (d > 90) d -= 180; if (d < -90) d += 180; return d; };
  let h = `<defs><pattern id="ed-hatch" width="${fs(6)}" height="${fs(6)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${fs(6)}" height="${fs(6)}" fill="#fff" fill-opacity=".55"/><rect width="${fs(2)}" height="${fs(6)}" fill="#d40000"/></pattern></defs>`;
  if (ED.lay.umg) h += st.umg;
  if (ED.lay.hoehe) h += st.hz;
  h += `<polygon points="${ptsAttr(r)}" fill="none" stroke="#000" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  if (br && ED.lay.abst) {
    for (const q of br.bb) h += `<polygon points="${ptsAttr(q)}" fill="none" stroke="${ACC}" stroke-width="1.6" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>`;
    for (const m of edMLZ(act)) h += `<line x1="${m.a[0]}" y1="${-m.a[1]}" x2="${m.b[0]}" y2="${-m.b[1]}" stroke="#e08a00" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>` + T([(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], `${f1(m.d)} m mit Mehrlängenzuschlag (Fassade ${f1(m.fl)} m)`, {size: F * 0.85, fill: '#a86400', rot: rotOf(m.a, m.b)});
    // Kantentyp und Abstand je Parzellenkante, anklickbar
    r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = dist(a, b); if (L < 2.5) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], mid = [(a[0] + b[0]) / 2 + u[1] * F * 1.4, (a[1] + b[1]) / 2 - u[0] * F * 1.4];
      h += T(mid, `${br.gedeckt && br.gedeckt[i] ? 'Strasse: Baulinie gilt' : ETYP[S.edgeType[i]] + ' ' + f1(br.dist[i]) + ' m'} · ${f1(L)} m`, {size: F * 0.85, cls: 'pe', data: `data-pe="${i}"`, fill: S.edgeType[i] === 's' ? '#555' : '#000', rot: rotOf(a, b)}); });
  }
  if (P.baulinie === 'ja') for (const l of S.bl || []) h += `<polyline points="${ptsAttr(l.pts)}" fill="none" stroke="#d4002a" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  { const wal = (S.wal && S.wal.length ? S.wal : S.wl) || [], ziel = centroid(S.parcel.ring);
    if (ED.lay.umg) for (const g of S.gwr || []) h += `<polygon points="${ptsAttr(g.ring)}" fill="#2a7fd4" fill-opacity="0.12" stroke="#1565c0" stroke-width="1.4" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    if (ED.lay.umg) for (const l of S.wg || []) h += `<polyline points="${ptsAttr(l.pts)}" fill="none" stroke="#1b5e20" stroke-width="2.6" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    for (const l of wal) h += `<polyline points="${ptsAttr(l.pts)}" fill="none" stroke="#2e7d32" stroke-width="2" stroke-dasharray="8 4" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    for (const [ls, t, c, an] of [[(S.gwr || []).map(g => [...g.ring, g.ring[0]]), 'Gewässerraum', '#1565c0', ED.lay.umg], [(S.wg || []).map(l => l.pts), 'Statische Waldgrenze', '#1b5e20', ED.lay.umg], [wal.map(l => l.pts), 'Waldabstandslinie', '#2e7d32', true]]) { const q = an && naechsterPunkt(ls, ziel); if (q) h += T([q[0], q[1] + F * 0.9], t, {size: F * 0.85, fill: c}); } }
  // Baukörper
  for (const k of APP.modell ? APP.modell.koerper : []) {
    if (k.fp.length < 3) continue;
    const ring = fpLoc(k), on = act && act.id === k.id, nVG = k.geschosse.filter(g => g.art === 'VG').length, att = k.geschosse.find(g => g.art === 'ATT'), g = edG(k);
    h += `<polygon class="kp" data-k="${esc(k.id)}" points="${ptsAttr(ring)}" fill="#e0483b" fill-opacity="${g ? 0.22 : on ? 0.7 : 0.5}" stroke="${on && !g ? '#000' : '#8c1d14'}" stroke-width="${on && !g ? 2 : 1.4}" ${g ? 'stroke-dasharray="6 3"' : ''} vector-effect="non-scaling-stroke"/>`;
    // Teile ausserhalb des Baubereichs (Grundabstände, Baulinie, Wald) rot schraffiert
    if (br && br.bb.length && ED.lay.verst) for (const q of clipMany([sarea(ring) < 0 ? ring.slice().reverse() : ring], br.bb, CL.ClipType.ctDifference)) if (area(q) > 0.05) h += `<polygon points="${ptsAttr(q)}" fill="url(#ed-hatch)" stroke="#d40000" stroke-width="1.4" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    if (!g) for (const x of k.geschosse) if (x.umriss) h += `<polygon points="${ptsAttr(lvToLoc(x.umriss))}" fill="none" stroke="#8c1d14" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
    const er = on ? kLoc(k) : ring, c = centroid(er);
    if (g) { const nm = M.stapel(k, 0).find(x => x.idx === ED.geschoss).name;
      h += `<polygon class="kp" data-k="${esc(k.id)}" points="${ptsAttr(er)}" fill="#e0483b" fill-opacity="0.7" stroke="#000" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      h += T(c, `${k.name} · ${nm}`, {size: F}) + T([c[0], c[1] - F * 1.25], `${f0(area(er))} m²${g.umriss ? ` · Fussabdruck ${f0(area(ring))} m²` : ' · wie Fussabdruck'}`, {size: F * 0.8, fill: '#333'}); }
    else h += T(c, k.name, {size: F, halo: true}) + T([c[0], c[1] - F * 1.25], `${nVG} VG${att ? ' + Attika' : ''} · ${f0(area(ring))} m²`, {size: F * 0.8, fill: '#333'});
    if (on && ED.tool === 'sel') {
      er.forEach((a, i) => { const b = er[(i + 1) % er.length], L = dist(a, b); if (L < 0.3) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = sarea(er) > 0 ? 1 : -1, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        h += T([mid[0] + u[1] * o * F * 1.1, mid[1] - u[0] * o * F * 1.1], fmtL(L), {size: F * 0.85, cls: 'kl', data: `data-kl="${i}"`, rot: rotOf(a, b)});
        h += `<circle class="hm" data-e="${i}" cx="${mid[0]}" cy="${-mid[1]}" r="${fs(5)}" fill="#fff" stroke="#000" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`; });
      er.forEach((p, i) => { const w = fs(ED.vSel === i ? 10 : 8); h += `<rect class="hv" data-v="${i}" x="${p[0] - w / 2}" y="${-p[1] - w / 2}" width="${w}" height="${w}" fill="${ED.vSel === i ? '#000' : '#fff'}" stroke="#000" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`; });
    }
  }
  // Verstösse: rote Messlinie mit Ist-Mass bzw. roter Umriss
  for (const x of ED.lay.verst ? APP.chk || [] : []) { if (x.stufe !== 'verstoss' || !x.geo) continue;
    if (x.geo.typ === 'seg') { const {a, b} = x.geo, L = dist(a, b); if (L < 0.03) continue;
      h += `<line x1="${a[0]}" y1="${-a[1]}" x2="${b[0]}" y2="${-b[1]}" stroke="#d40000" stroke-width="3" vector-effect="non-scaling-stroke" pointer-events="none"/><circle cx="${a[0]}" cy="${-a[1]}" r="${fs(3)}" fill="#d40000" pointer-events="none"/><circle cx="${b[0]}" cy="${-b[1]}" r="${fs(3)}" fill="#d40000" pointer-events="none"/>`
        + T([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f2(L) + ' m', {size: F * 0.9, fill: '#d40000'}); }
    else if (x.regel !== 'baubereich') h += `<polygon points="${ptsAttr(x.geo.ring)}" fill="none" stroke="#d40000" stroke-width="3.5" vector-effect="non-scaling-stroke" pointer-events="none"/>`; }
  // Schnittlinien A und B
  if (ED.lay.schnitt && typeof schnittAchsen === 'function') { const ax = schnittAchsen(); if (ax) for (const [nm, u] of [['A', ax.u], ['B', ax.v]]) { const ts = segHits(r, ax.o, u); if (ts.length < 2) continue; const a = [ax.o[0] + u[0] * (ts[0] - 3), ax.o[1] + u[1] * (ts[0] - 3)], b = [ax.o[0] + u[0] * (ts[ts.length - 1] + 3), ax.o[1] + u[1] * (ts[ts.length - 1] + 3)];
    h += `<line x1="${a[0]}" y1="${-a[1]}" x2="${b[0]}" y2="${-b[1]}" stroke="#555" stroke-width="1" stroke-dasharray="10 3 2 3" vector-effect="non-scaling-stroke" pointer-events="none"/>` + T(a, nm, {size: F}) + T(b, nm, {size: F}); } }
  // Entwurf (Rechteck oder freie Form im Entstehen)
  const d = ED.draft, hv = ED.hover;
  if (ED.tool === 'rect' && d.length === 1 && hv) { const q = edRectPts(d[0], hv); h += `<polygon points="${ptsAttr(q.ring)}" fill="#e0483b" fill-opacity="0.35" stroke="#000" stroke-width="1.4" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/>` + T(centroid(q.ring), `${f2(q.L)} × ${f2(q.B)} m`, {size: F}); }
  if (ED.tool === 'poly' && d.length) {
    const all = hv ? [...d, hv] : d;
    h += `<polyline points="${ptsAttr(all)}" fill="${d.length > 1 ? 'rgba(224,72,59,.25)' : 'none'}" stroke="#000" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`;
    for (const p of d) h += `<rect x="${p[0] - fs(3)}" y="${-p[1] - fs(3)}" width="${fs(6)}" height="${fs(6)}" fill="#000"/>`;
    if (hv) { const a = d[d.length - 1]; h += T([(a[0] + hv[0]) / 2, (a[1] + hv[1]) / 2 + F], fmtL(dist(a, hv)), {size: F}); }
  }
  // Messen
  if (ED.tool === 'mess' && ED.mess.length) {
    const all = hv && ED.mess.length < 2 ? [...ED.mess, hv] : ED.mess;
    h += `<polyline points="${ptsAttr(all)}" fill="none" stroke="#dd0000" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
    for (const p of all) h += `<circle cx="${p[0]}" cy="${-p[1]}" r="${fs(3.5)}" fill="#dd0000"/>`;
    if (all.length === 2) h += T([(all[0][0] + all[1][0]) / 2, (all[0][1] + all[1][1]) / 2 + F], fmtL(dist(all[0], all[1])), {size: F * 1.05, fill: '#dd0000'});
  }
  if (ED.snap && ED.snap.lab) h += `<circle cx="${ED.snap.p[0]}" cy="${-ED.snap.p[1]}" r="${fs(6)}" fill="none" stroke="#dd0000" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
  s.innerHTML = h;
  // Massstab und Legende
  const sc = edScale(), nice = [1, 2, 5, 10, 20, 50, 100].find(m => m * sc >= 70) || 100;
  $('#ed-scale').innerHTML = `<span style="width:${(nice * sc).toFixed(0)}px"></span>${nice} m`;
  $('#ed-leg').innerHTML = ED.lay.hoehe && st.used.length ? `Mögliche Vollgeschosse bei OK EG ${f2(st.eg)} m ü. M. ${st.used.map(n => `<i style="background:${HZ_COL[Math.min(HZ_COL.length - 1, n)]}"></i>${n}`).join(' ')}` : '';
}
/* Rechteck aus Startpunkt und gegenüberliegender Ecke, ausgerichtet an der nächsten Parzellenkante */
function edRectPts(a, b, ang) {
  ang = ang ?? ED.rAng ?? 0; const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * u[0] + dy * u[1], B = dx * v[0] + dy * v[1];
  return {L: Math.abs(L), B: Math.abs(B), ring: [a, [a[0] + u[0] * L, a[1] + u[1] * L], [a[0] + u[0] * L + v[0] * B, a[1] + u[1] * L + v[1] * B], [a[0] + v[0] * B, a[1] + v[1] * B]]};
}

/* ---------- Werkzeuge ---------- */
function edTool(t) {
  ED.tool = t; ED.draft = []; ED.mess = []; ED.num = ''; ED.vSel = null; edNum();
  document.querySelectorAll('#ed-tb [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  $('#ed-hint').textContent = {sel: 'Baukörper anklicken und ziehen. Ecken und Kantenmitten ziehen. Neue Ecke: Doppelklick oder Rechtsklick auf eine Kante. Ecke löschen: Rechtsklick auf die Ecke, oder anklicken und Entf. Masszahlen und Parzellenkanten anklicken zum Ändern.',
    rect: 'Erste Ecke klicken, zweite Ecke klicken. Oder nach der ersten Ecke Masse eintippen (z. B. 24 12) und Enter. Ausrichtung an der nächsten Parzellenkante; Shift: frei.',
    poly: 'Punkte klicken, mit Klick auf den ersten Punkt, Doppelklick oder Enter schliessen. Länge eintippen und Enter setzt den nächsten Punkt, die Rücktaste nimmt den letzten Punkt zurück. Winkel rasten ein; Shift: frei, Alt: ohne Fang.',
    mess: 'Zwei Punkte klicken. Ecken und Linien werden gefangen.'}[t];
  edRender();
}
function edNum() { const el = $('#ed-num'); el.style.display = ED.num ? 'block' : 'none'; el.textContent = ED.num ? (ED.tool === 'rect' ? 'Masse L B: ' : 'Länge: ') + ED.num + ' m ↵' : ''; }
function edNeuerKoerper(ring) {
  if (area(ring) < 4) return status('Baukörper zu klein.', true);
  undoPush();
  const nVG = Math.max(1, Math.min(+P.vg || 3, APP.br ? APP.br.nGab || 1 : 3)), att = P.roof === 'attika' && +P.dg > 0;
  let k = M.neuerKoerper(locToLv(ring), {nVG, nUG: 1, attika: att}, APP.modell.koerper);
  if (att) { const q = attikaUmriss(k); k.geschosse = k.geschosse.map(g => g.art === 'ATT' ? {...g, umriss: q} : g); if (!q) k = M.geschosseAnpassen(k, {attika: false}); }
  APP.modell.koerper.push(k); APP.aktiv = k.id; ED.draft = []; ED.num = ''; edNum(); geaendert();
  edTool('sel');
}
function edPolyClose() { if (ED.draft.length >= 3) edNeuerKoerper(ED.draft.slice()); }
/* Kante eines Baukörpers auf Länge L bringen: Rechteck bleibt Rechteck (Gegenkante wird mitgeschoben), sonst wandert der Endpunkt */
function edKanteLaenge(k, i, L) {
  const ring = kLoc(k), n = ring.length, a = ring[i], b = ring[(i + 1) % n], L0 = dist(a, b); if (!(L > 0.1) || L0 < 1e-6) return;
  const u = [(b[0] - a[0]) / L0, (b[1] - a[1]) / L0], dL = L - L0;
  const recht = n === 4 && ring.every((p, j) => { const q = ring[(j + 1) % 4], w = ring[(j + 3) % 4]; return Math.abs((q[0] - p[0]) * (w[0] - p[0]) + (q[1] - p[1]) * (w[1] - p[1])) < 1e-3 * dist(p, q) * dist(p, w) + 1e-6; });
  if (recht) { const j = (i + 1) % 4, k2 = (i + 2) % 4; ring[j] = [ring[j][0] + u[0] * dL, ring[j][1] + u[1] * dL]; ring[k2] = [ring[k2][0] + u[0] * dL, ring[k2][1] + u[1] * dL]; }
  else ring[(i + 1) % n] = [a[0] + u[0] * L, a[1] + u[1] * L];
  undoPush(); kSetLoc(k, ring); attikaNachziehen(k); geaendert();
}
/* Attika mit Rückversatz folgt dem Fussabdruck, solange es nicht von Hand gezeichnet ist (Etappe 2) */
function attikaNachziehen(k) { const i = k.geschosse.findIndex(g => g.art === 'ATT'); if (i < 0 || k.geschosse[i].auto === false || edG(k)) return; const q = attikaUmriss(k); if (q) k.geschosse[i] = {...k.geschosse[i], umriss: q}; }
/* Alle Umrisse eines Baukörpers (Fussabdruck und eigene Geschossumrisse) gemeinsam abbilden */
function koerperAbbilden(k, fn) { k.fp = locToLv(lvToLoc(k.fp).map(fn)); for (const g of k.geschosse) if (g.umriss) g.umriss = locToLv(lvToLoc(g.umriss).map(fn)); }
function koerperDrehen(k, grad) { const c = centroid(fpLoc(k)), a = grad * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); koerperAbbilden(k, p => [c[0] + (p[0] - c[0]) * cs - (p[1] - c[1]) * sn, c[1] + (p[0] - c[0]) * sn + (p[1] - c[1]) * cs]); }

/* ---------- Ereignisse ---------- */
let edRaf = 0;
function edLive() { if (edRaf) return; edRaf = requestAnimationFrame(() => { edRaf = 0; APP.kpi = M.kennzahlen(APP.modell, P, egKote, dgSchwelle()); pruefeAlles(); renderKPI(); renderChk(); edRender(); build3DKoerper(); }); }
function edDown(e) {
  if (S.parcel && e.button === 2 && ED.tool === 'sel' && APP.aktiv && kById(APP.aktiv)) { // Rechtsklick: Ecke löschen oder auf der Kante einfügen
    const k = kById(APP.aktiv), t = e.target;
    if (t.dataset && t.dataset.v != null) return edEckeLoeschen(k, +t.dataset.v);
    if (edEckeEinfuegen(k, edWorld(e), fs(12)) != null) return geaendert();
  }
  if (!S.parcel || e.button === 1 || e.button === 2) { ED.pan = {x: e.clientX, y: e.clientY, vb: ED.vb.slice()}; edSvg().setPointerCapture(e.pointerId); return; }
  const raw = edWorld(e), t = e.target; ED.sg = null;
  if (ED.tool === 'mess') { const p = edSnap(raw, e).p; if (ED.mess.length >= 2) ED.mess = []; ED.mess.push(p); return edRender(); }
  if (ED.tool === 'rect') {
    let p = edSnap(raw, e).p;
    if (!ED.draft.length) { ED.rAng = e.shiftKey ? 0 : edNearestAxis(p); ED.draft = [p]; return edRender(); }
    return edNeuerKoerper(edRectPts(ED.draft[0], p).ring);
  }
  if (ED.tool === 'poly') {
    let p = edSnap(raw, e).p; if (ED.draft.length && !(ED.snap && ED.snap.lab)) p = edAngleSnap(ED.draft[ED.draft.length - 1], p, e);
    if (ED.draft.length >= 3 && dist(p, ED.draft[0]) < fs(10)) return edPolyClose();
    ED.draft.push(p); return edRender();
  }
  // Auswählen und Bearbeiten
  if (t.dataset.pe != null) { const i = +t.dataset.pe; undoPush(); S.edgeType[i] = ENEXT[S.edgeType[i]]; return geaendert(); }
  if (t.dataset.kl != null) { const k = kById(APP.aktiv), i = +t.dataset.kl, r = kLoc(k), L0 = dist(r[i], r[(i + 1) % r.length]), v = prompt('Länge der Kante in m', f2(L0).replace(/'/g, '')); if (v != null && +v.replace(',', '.') > 0) edKanteLaenge(k, i, +v.replace(',', '.')); return; }
  const k = APP.aktiv && kById(APP.aktiv);
  if (k && ED.einf) { ED.einf = false; const i = edEckeEinfuegen(k, raw, fs(30)); if (i == null) { status('Keine Kante in der Nähe: bitte näher an eine Kante des gewählten Baukörpers klicken.', true); return edRender(); }
    geaendert(); ED.vSel = i; ED.drag = {typ: 'v', i, k: kById(APP.aktiv), start: raw, moved: true}; ED.sg = edSnapGeom(k.id); edSvg().setPointerCapture(e.pointerId); return edRender(); }
  if (k && t.dataset.v != null) { ED.vSel = +t.dataset.v; ED.drag = {typ: 'v', i: +t.dataset.v, k, start: raw}; ED.sg = edSnapGeom(k.id); edSvg().setPointerCapture(e.pointerId); return edRender(); }
  if (k && t.dataset.e != null) { ED.drag = {typ: 'e', i: +t.dataset.e, k, start: raw, ring0: kLoc(k)}; edSvg().setPointerCapture(e.pointerId); return; }
  if (t.classList.contains('kp')) {
    const kk = kById(t.dataset.k); if (APP.aktiv !== kk.id) { APP.aktiv = kk.id; ED.vSel = null; ED.geschoss = null; ED.gFor = kk.id; ED.stat = null; renderKoerper(); build3DKoerper(); }
    ED.drag = {typ: 'k', k: kk, start: raw, ring0: fpLoc(kk), k0: JSON.stringify({fp: kk.fp, um: kk.geschosse.map(g => g.umriss)})}; ED.sg = edSnapGeom(kk.id); edSvg().setPointerCapture(e.pointerId); return edRender();
  }
  if (APP.aktiv) { APP.aktiv = null; ED.vSel = null; ED.stat = null; renderKoerper(); build3DKoerper(); edRender(); }
  ED.pan = {x: e.clientX, y: e.clientY, vb: ED.vb.slice()}; edSvg().setPointerCapture(e.pointerId);
}
function edMove(e) {
  if (ED.pan) { const sc = edScale(), v = ED.pan.vb; ED.vb = [v[0] - (e.clientX - ED.pan.x) / sc, v[1] - (e.clientY - ED.pan.y) / sc, v[2], v[3]]; return edRender(); }
  if (!S.parcel) return;
  const raw = edWorld(e), D = ED.drag;
  if (D) {
    if (!D.moved) { if (dist(raw, D.start) < fs(3)) return; D.moved = true; undoPush(); }
    const ring = D.ring0 ? D.ring0.map(p => p.slice()) : kLoc(D.k);
    if (D.typ === 'v') { const sn = edSnap(raw, e, D.k.id); ED.snap = sn; ring[D.i] = sn.p; }
    if (D.typ === 'e') { const n = ring.length, a = ring[D.i], b = ring[(D.i + 1) % n], L = dist(a, b), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; let off = (raw[0] - D.start[0]) * nx + (raw[1] - D.start[1]) * ny;
      // Kante auf Grenzabstand oder Baulinie einrasten: Abstand der verschobenen Kantenmitte zum Fang
      const mid = [(a[0] + b[0]) / 2 + nx * off, (a[1] + b[1]) / 2 + ny * off], sn = edSnap(mid, e, D.k.id); if (sn.lab) { off = (sn.p[0] - (a[0] + b[0]) / 2) * nx + (sn.p[1] - (a[1] + b[1]) / 2) * ny; ED.snap = {p: [(a[0] + b[0]) / 2 + nx * off, (a[1] + b[1]) / 2 + ny * off], lab: sn.lab}; } else ED.snap = null;
      ring[D.i] = [a[0] + nx * off, a[1] + ny * off]; ring[(D.i + 1) % n] = [b[0] + nx * off, b[1] + ny * off]; }
    if (D.typ === 'k') { let dx = raw[0] - D.start[0], dy = raw[1] - D.start[1]; ED.snap = null;
      for (const p of D.ring0) { const q = [p[0] + dx, p[1] + dy], sn = edSnap(q, e, D.k.id); if (sn.lab) { dx += sn.p[0] - q[0]; dy += sn.p[1] - q[1]; ED.snap = {p: sn.p, lab: sn.lab}; break; } }
      const o = JSON.parse(D.k0); D.k.fp = o.fp.map(p => [p[0] + dx, p[1] + dy]); D.k.geschosse.forEach((g, j) => { g.umriss = o.um[j] ? o.um[j].map(p => [p[0] + dx, p[1] + dy]) : null; }); }
    else { kSetLoc(D.k, ring); attikaNachziehen(D.k); }
    edTip(e, ED.snap && ED.snap.lab); return edLive();
  }
  let p = raw; const sn = edSnap(raw, e); ED.snap = ED.tool === 'sel' ? null : sn; p = sn.p;
  if (ED.tool === 'poly' && ED.draft.length && !sn.lab) p = edAngleSnap(ED.draft[ED.draft.length - 1], p, e);
  ED.hover = p;
  const T = S.terrain && H(p[0], p[1]), br = APP.br;
  const tr = S.terrain, imRaster = tr && p[0] >= tr.X0 && p[0] <= tr.X0 + tr.dx * (tr.nx - 1) && p[1] >= tr.Y0 && p[1] <= tr.Y0 + tr.dy * (tr.ny - 1);
  edTip(e, ED.tool !== 'sel' && sn.lab ? sn.lab + (imRaster ? ` · Terrain ${f2(T)}` : '') : imRaster ? (br && br.bb.length && pipAny(p, br.bb) ? `Terrain ${f2(T)} · zul. Höhe bis ${f2(T + br.limH)} m ü. M.` : `Terrain ${f2(T)} m ü. M.`) : null);
  if (ED.tool !== 'sel') edRender();
}
function edUp(e) {
  if (ED.pan) { ED.pan = null; return; }
  const D = ED.drag; ED.drag = null; ED.snap = null;
  if (D && D.moved) { geaendert(); }
  else if (D) edRender();
}
function edTip(e, txt) { const tip = $('#ed-tip'); if (!txt) { tip.style.display = 'none'; return; } const r = edSvg().getBoundingClientRect(); tip.style.display = 'block'; tip.textContent = txt; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px'; }
function edDbl(e) {
  if (ED.tool === 'poly') { ED.draft.pop(); return edPolyClose(); } // der Doppelklick hat einen Punkt doppelt gesetzt
  const k = APP.aktiv && kById(APP.aktiv); if (!k || ED.tool !== 'sel') return;
  const p = edWorld(e), ring = kLoc(k); let best = null;
  ring.forEach((a, i) => { const s = segDist(p, a, ring[(i + 1) % ring.length]); if (!best || s.d < best.d) best = {...s, i}; });
  if (best && best.d < fs(10) && best.t > 0.02 && best.t < 0.98) { undoPush(); ring.splice(best.i + 1, 0, best.q); kSetLoc(k, ring); ED.vSel = best.i + 1; geaendert(); }
}
function edKey(e) {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (S.view === 'whg') { // Grundriss: nur Rückgängig und Wiederherstellen
    const t = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
    if (t === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (t === 'y') { e.preventDefault(); redo(); }
    return;
  }
  if (S.view !== 'plan') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); return redo(); }
  if (e.key === 'Escape') { ED.einf = false; ED.draft = []; ED.mess = []; ED.num = ''; edNum(); return edRender(); }
  if ((ED.tool === 'rect' || ED.tool === 'poly') && ED.draft.length) {
    if (/^[0-9.,x ]$/.test(e.key)) { ED.num += e.key; edNum(); e.preventDefault(); return; }
    if (e.key === 'Backspace' && ED.num) { ED.num = ED.num.slice(0, -1); edNum(); e.preventDefault(); return; }
    if (e.key === 'Backspace' && ED.tool === 'poly') { ED.draft.pop(); e.preventDefault(); return edRender(); }
    if (e.key === 'Enter') {
      const v = ED.num.replace(/,/g, '.').split(/[x ]+/).filter(Boolean).map(Number); ED.num = ''; edNum();
      if (ED.tool === 'poly' && !v.length) return edPolyClose();
      if (ED.tool === 'rect' && v.length >= 2 && v[0] > 0 && v[1] > 0) {
        const a = ED.draft[0], hv = ED.hover || [a[0] + 1, a[1] + 1], u = [Math.cos(ED.rAng), Math.sin(ED.rAng)], w = [-u[1], u[0]];
        const sL = Math.sign((hv[0] - a[0]) * u[0] + (hv[1] - a[1]) * u[1]) || 1, sB = Math.sign((hv[0] - a[0]) * w[0] + (hv[1] - a[1]) * w[1]) || 1;
        return edNeuerKoerper(edRectPts(a, [a[0] + u[0] * v[0] * sL + w[0] * v[1] * sB, a[1] + u[1] * v[0] * sL + w[1] * v[1] * sB]).ring);
      }
      if (ED.tool === 'poly' && v[0] > 0) { const a = ED.draft[ED.draft.length - 1], hv = ED.hover || [a[0] + 1, a[1]], L = dist(a, hv) || 1; ED.draft.push([a[0] + (hv[0] - a[0]) / L * v[0], a[1] + (hv[1] - a[1]) / L * v[0]]); return edRender(); }
    }
  }
  if (ED.tool === 'sel' && (e.key === 'Delete' || e.key === 'Backspace')) {
    const k = APP.aktiv && kById(APP.aktiv); if (!k) return; e.preventDefault();
    if (ED.vSel != null) return edEckeLoeschen(k, ED.vSel);
    if (confirm(`${k.name} löschen?`)) { undoPush(); APP.modell.koerper = APP.modell.koerper.filter(x => x.id !== k.id); APP.aktiv = null; geaendert(); }
  }
}
function edInit() {
  const s = edSvg();
  s.addEventListener('pointerdown', edDown); s.addEventListener('pointermove', edMove); s.addEventListener('pointerup', edUp); s.addEventListener('pointercancel', edUp);
  s.addEventListener('dblclick', edDbl); s.addEventListener('contextmenu', e => e.preventDefault());
  s.addEventListener('pointerleave', () => { $('#ed-tip').style.display = 'none'; });
  s.addEventListener('wheel', e => { e.preventDefault(); const w = edWorld(e); edZoom(Math.exp(e.deltaY * 0.0015), w[0], -w[1]); }, {passive: false});
  document.addEventListener('keydown', edKey);
  $('#ed-tb').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) edTool(b.dataset.tool); if (b.id === 'ed-bb') baubereichUebernehmen(); if (b.id === 'ed-fit') { ED.vb = null; edFit(); } if (b.id === 'ed-undo') undo(); if (b.id === 'ed-redo') redo(); });
  $('#ed-tb').addEventListener('change', e => { const l = e.target.dataset.lay; if (l) { ED.lay[l] = e.target.checked; if (l === 'verst') { document.querySelectorAll('[data-lay="verst"]').forEach(c => { c.checked = e.target.checked; }); build3DKoerper(); } if (l === 'proj') { document.querySelectorAll('[data-lay="proj"]').forEach(c => { c.checked = e.target.checked; }); build3D(); } edRender(); } });
  const p3 = $('#b-proj'); if (p3) p3.addEventListener('change', e => { ED.lay.proj = e.target.checked; document.querySelectorAll('[data-lay="proj"]').forEach(c => { c.checked = e.target.checked; }); build3D(); edRender(); });
  const v3 = $('#b-verst'); if (v3) v3.addEventListener('change', e => { ED.lay.verst = e.target.checked; document.querySelectorAll('[data-lay="verst"]').forEach(c => { c.checked = e.target.checked; }); build3DKoerper(); edRender(); });
  // Grösse geändert: Massstab halten. Ist der Reiter verborgen (Breite 0), nichts tun, sonst ginge der Ausschnitt verloren.
  new ResizeObserver(() => { const w = s.clientWidth, h = s.clientHeight; if (!w || !h) return; if (!edVbOk()) return edFit(); const sc = ED.vb[2] / (ED.w || w); ED.vb[2] = w * sc; ED.vb[3] = h * sc; ED.w = w; edRender(); }).observe(s);
  edTool('sel');
}

/* ---------- Geschosswahl: Fussabdruck oder ein Geschoss des gewählten Baukörpers ---------- */
function edGeschossBar() {
  const el = $('#ed-gs'), k = APP.aktiv && kById(APP.aktiv);
  const key = k ? [k.id, ED.geschoss, ED.vSel != null ? 'v' : '', ED.einf ? 'e' : '', k.geschosse.map(g => g.art + (g.umriss ? 1 : 0) + (g.auto === false ? 'h' : '')).join('')].join('|') : '';
  if (el.dataset.key === key) return; el.dataset.key = key;
  if (!k) { el.innerHTML = '<span class="note">Baukörper wählen, um einzelne Geschosse zu bearbeiten (Rücksprünge, Attika).</span>'; return; }
  const st = M.stapel(k, 0), g = edG(k);
  let h = `<span class="note">${esc(k.name)}:</span><button class="btn ${ED.geschoss == null ? 'on' : ''}" data-g="">Fussabdruck</button>` + st.map(x => `<button class="btn ${ED.geschoss === x.idx ? 'on' : ''}" data-g="${x.idx}" title="${x.eigen ? 'eigener Umriss' : 'wie Fussabdruck'}">${esc(x.name)}${x.eigen ? ' •' : ''}</button>`).join('');
  if (g) h += `<span class="sep"></span>${g.umriss ? '<button class="btn" data-ga="reset">Rücksprung entfernen</button>' : '<span class="note">Ecken oder Kanten nach innen ziehen</span>'}${g.umriss && g.art !== 'ATT' ? '<button class="btn" data-ga="hoch">auf Geschosse darüber übertragen</button>' : ''}${g.art === 'ATT' ? '<button class="btn" data-ga="attika">Attika neu erzeugen</button>' : ''}`;
  h += `<span class="sep"></span><button class="btn ${ED.einf ? 'on' : ''}" data-ga="einf" title="Danach auf eine Kante klicken; die neue Ecke lässt sich gleich ziehen">Ecke einfügen</button><button class="btn" data-ga="vdel" ${ED.vSel == null ? 'disabled' : ''} title="Gewählte Ecke löschen (Entf)">Ecke löschen</button>`;
  el.innerHTML = h;
}
/* Ecke des gewählten Umrisses löschen bzw. auf der nächsten Kante einfügen */
function edEckeLoeschen(k, i) { const r = kLoc(k); if (r.length <= 3) return status('Ein Baukörper braucht mindestens drei Ecken.', true); undoPush(); r.splice(i, 1); kSetLoc(k, r); ED.vSel = null; attikaNachziehen(k); geaendert(); }
function edEckeEinfuegen(k, p, tol) { const ring = kLoc(k); let best = null; ring.forEach((a, i) => { const s = segDist(p, a, ring[(i + 1) % ring.length]); if (!best || s.d < best.d) best = {...s, i}; });
  if (!best || best.d > tol || best.t <= 0.02 || best.t >= 0.98) return null; undoPush(); ring.splice(best.i + 1, 0, best.q); kSetLoc(k, ring); ED.vSel = best.i + 1; return best.i + 1; }
function edGeschossAktion(a) {
  const k = kById(APP.aktiv);
  if (a === 'einf') { ED.einf = !ED.einf; if (ED.einf) status('Auf eine Kante des Baukörpers klicken, um dort eine Ecke einzufügen.'); return edRender(); }
  if (a === 'vdel') { if (ED.vSel != null) edEckeLoeschen(k, ED.vSel); return; }
  const g = edG(k); if (!g) return;
  undoPush();
  if (a === 'reset') { g.umriss = null; if (g.art === 'ATT') { g.auto = true; g.umriss = attikaUmriss(k); } }
  if (a === 'attika') { const q = attikaUmriss(k); if (!q) return status('Für ein Attika mit diesem Rückversatz ist der Fussabdruck zu klein.', true); g.umriss = q; g.auto = true; }
  if (a === 'hoch') { let n = 0; k.geschosse.forEach((x, i) => { if (i > ED.geschoss && x.art === 'VG') { x.umriss = g.umriss.map(p => p.slice()); n++; } }); status(n ? `Umriss auf ${n} Geschosse darüber übertragen.` : 'Darüber liegt kein Vollgeschoss.'); }
  ED.vSel = null; geaendert();
}
document.addEventListener('click', e => {
  const b = e.target.closest('#ed-gs button'); if (!b) return;
  if (b.dataset.ga) return edGeschossAktion(b.dataset.ga);
  ED.geschoss = b.dataset.g === '' ? null : +b.dataset.g; ED.vSel = null; if (ED.tool !== 'sel') edTool('sel'); else edRender();
});
