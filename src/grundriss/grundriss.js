/* Grundrisse: Treppenbibliothek, Wohnungszonen um den Kern und Raumeinteilung (aus der bisherigen App übernommen),
   neu gesteuert durch den Wohnungsmix je Geschoss. Koordinaten im Rahmen des Baukörpers: x längs, y quer, Wohnseite unten.
   Braucht Clipper (src/core/geo.js) und die Zonenvorgaben P; die Mixlogik liegt in src/modell/wohnungen.js. */
function ySpans(poly, x) {
  const ys = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i+1) % poly.length]; if ((p[0] > x) !== (q[0] > x)) ys.push(p[1] + (q[1]-p[1]) * (x - p[0]) / (q[0] - p[0])); }
  ys.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < ys.length; i += 2) out.push([ys[i], ys[i+1]]); return out;
}
const PW = {outer: 0.35, part: 0.12, unit: 0.25, wet: 2.4, corr: 1.6, coreW: 5.8, coreD: 6.2, kue: 2.8, bad: 2.6, du: 1.9, minZi: 12, wohnMin: 4.6};
const rectR = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function clipPoly(a, b) {
  const k = new CL.Clipper(); k.AddPath(toCP(a), CL.PolyType.ptSubject, true); k.AddPath(toCP(b), CL.PolyType.ptClip, true);
  const o = new CL.Paths(); k.Execute(CL.ClipType.ctIntersection, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
  return o.map(fromCP).filter(r => area(r) > 0.05);
}
function planFrame(ring, prm = {}) {
  let ang = 0, lmax = 0;
  ring.forEach((a, i) => { const b = ring[(i+1) % ring.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l > lmax) { lmax = l; ang = Math.atan2(b[1]-a[1], b[0]-a[0]); } });
  const c = Math.cos(-ang), s = Math.sin(-ang), rot = r => r.map(p => [p[0]*c - p[1]*s, p[0]*s + p[1]*c]);
  const [x0, y0, x1, y1] = bbox(rot(ring)), tf = r => rot(r).map(p => [p[0] - x0, p[1] - y0]);
  const south = rot([[0, -1]])[0], north = rot([[0, 1]])[0];
  const R = tf(ring), N0 = inset(R, PW.outer) || R, [nx0, ny0, nx1, ny1] = bbox(N0);
  const deep = prm.deep ?? (ny1 - ny0 > 15.5), nC = prm.nC ?? Math.max(1, Math.round((nx1 - nx0) / 28)), ym = (ny0 + ny1) / 2;
  const frontLow = south[1] < 0; // Wohnseite (eher Süden) unten
  const cores = [];
  for (let i = 0; i < nC; i++) {
    const xc = Math.max(nx0 + PW.coreW/2, Math.min(nx1 - PW.coreW/2, nx0 + (nx1 - nx0) * (i + 0.5 + (prm.coreOff || 0)) / nC)), sp = ySpans(N0, xc).sort((a, b) => (b[1]-b[0]) - (a[1]-a[0]))[0] || [ny0, ny1];
    const y0c = deep ? ym - PW.coreD/2 : frontLow ? sp[1] - PW.coreD : sp[0];
    cores.push({x0: xc - PW.coreW/2, x1: xc + PW.coreW/2, y0: y0c, y1: y0c + PW.coreD});
  }
  return {prm, tf, R, N0, L: x1 - x0, D: y1 - y0, nx0, ny0, nx1, ny1, ym, deep, frontLow, north, cores};
}
function spanAt(N, x) { return ySpans(N, x).sort((a, b) => (b[1]-b[0]) - (a[1]-a[0]))[0] || null; }
function diffPoly(a, b) {
  const k = new CL.Clipper(); k.AddPath(toCP(a), CL.PolyType.ptSubject, true); k.AddPath(toCP(b), CL.PolyType.ptClip, true);
  const o = new CL.Paths(); k.Execute(CL.ClipType.ctDifference, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
  return o.map(fromCP).filter(r => sarea(r) > 0.05);
}
/* a ohne alle Flächen in bs in einem Zug: zusammenhängende Schnitte (Wände, die sich berühren) trennen so auch dort, wo ein einzelnes Stück nur ein Loch gäbe */
function diffMulti(a, bs) {
  const k = new CL.Clipper(); k.AddPath(toCP(a), CL.PolyType.ptSubject, true); for (const b of bs) k.AddPath(toCP(b), CL.PolyType.ptClip, true);
  const o = new CL.Paths(); k.Execute(CL.ClipType.ctDifference, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
  return o.map(fromCP).filter(r => sarea(r) > 0.05);
}
function planDeco(F, fs) {
  const L = F.L, D = F.D, Y = y => D - y, dy = -fs*2.2, dx = -fs*2.2; let g = '';
  g += `<line x1="0" y1="${Y(dy)}" x2="${L}" y2="${Y(dy)}" stroke="#000" stroke-width="${fs*0.05}"/>${[0, L].map(x => `<line x1="${x}" y1="${Y(dy) - fs*0.4}" x2="${x}" y2="${Y(dy) + fs*0.4}" stroke="#000" stroke-width="${fs*0.05}"/>`).join('')}<text x="${L/2}" y="${Y(dy) - fs*0.4}" font-size="${fs*0.85}" text-anchor="middle">${f1(L)} m</text>`;
  g += `<line x1="${dx}" y1="${Y(0)}" x2="${dx}" y2="${Y(D)}" stroke="#000" stroke-width="${fs*0.05}"/>${[0, D].map(y => `<line x1="${dx - fs*0.4}" y1="${Y(y)}" x2="${dx + fs*0.4}" y2="${Y(y)}" stroke="#000" stroke-width="${fs*0.05}"/>`).join('')}<text x="${dx - fs*0.5}" y="${Y(D/2)}" font-size="${fs*0.85}" text-anchor="middle" transform="rotate(-90 ${dx - fs*0.5} ${Y(D/2)})">${f1(D)} m</text>`;
  const nx = L + fs*2.6, ny = Y(D) + fs*2.2, an = Math.atan2(F.north[0], F.north[1]) * 180/Math.PI;
  g += `<g transform="translate(${nx} ${ny}) rotate(${an})"><circle r="${fs*1.1}" fill="#fff" stroke="#000" stroke-width="${fs*0.06}"/><path d="M0 ${-fs*1.1} L${fs*0.4} ${fs*0.5} L0 ${fs*0.25} L${-fs*0.4} ${fs*0.5} Z" fill="#000"/><text x="0" y="${-fs*1.4}" font-size="${fs*0.8}" text-anchor="middle" font-weight="600">N</text></g>`;
  g += `<rect x="${L - 10}" y="${Y(dy) + fs*1.2}" width="5" height="${fs*0.35}" fill="#000"/><rect x="${L - 5}" y="${Y(dy) + fs*1.2}" width="5" height="${fs*0.35}" fill="#fff" stroke="#000" stroke-width="${fs*0.05}"/><text x="${L}" y="${Y(dy) + fs*2.6}" font-size="${fs*0.7}" text-anchor="end">10 m</text>`;
  return g;
}
const AZ = {N: 0, NO: 45, O: 90, SO: 135, S: 180, SW: 225, W: 270, NW: 315};
// Rahmen in Entwurfskoordinaten: Wohnseite immer unten; Himmelsrichtung, Lärm und Aussicht je Fassade
function zpG(F, ringLocal, flip0) {
  const flip = flip0 ?? !F.frontLow, H = F.D, nv = F.north, ev = [nv[1], -nv[0]], az = n => (Math.atan2(n[0] * ev[0] + n[1] * ev[1], n[0] * nv[0] + n[1] * nv[1]) * 180 / Math.PI + 360) % 360;
  const azS = {lo: az([0, flip ? 1 : -1]), hi: az([0, flip ? -1 : 1]), le: az([-1, 0]), ri: az([1, 0])}, dd = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const sun = {}, noise = {}, view = {}; for (const k in azS) { const a = azS[k]; sun[k] = 0.12 + 0.88 * Math.pow((1 - Math.cos(a * Math.PI / 180)) / 2, 0.75) + (a > 180 && a < 300 ? 0.05 : 0); noise[k] = P.laermSeite in AZ && dd(a, AZ[P.laermSeite]) <= 50; view[k] = P.aussichtSeite in AZ && dd(a, AZ[P.aussichtSeite]) <= 50; }
  const ctx = {sun, noise, view, azS, hasNoise: P.laermSeite in AZ, hasView: P.aussichtSeite in AZ}, fy = r => flip ? r.map(p => [p[0], H - p[1]]).reverse() : r;
  const R = fy(ringLocal), N = inset(R, PW.outer) || R, [x0, y0, x1, y1] = bbox(N);
  const xs = N.map(p => p[0]).sort((a, b) => a - b), cuts = []; for (const x of xs) if (x - x0 > 2.2 && x1 - x > 2.2 && (!cuts.length || x - cuts[cuts.length - 1] > 1.5)) cuts.push(x);
  return {F, flip, H, fy, R, N, x0, y0, x1, y1, W: x1 - x0, cuts, A: area(N), ...ctx};
}
/* ---------- Kernbibliothek: Treppenhäuser nach den vom Architekten gut bewerteten Referenzen (Swiss Dwellings) ----------
   Regeln: Laufbreite und Podest mind. 1.2 m, keine gewendelten Stufen, Ecken als Podeste, Läufe bündig mit der Liftfront,
   Lift auf Geschossniveau, Fläche hinter dem Lift geht an eine Wohnung. Alle Auswahlkriterien sind weich. */
const KBT = {
  Z2K: {name: 'Zweiläufig, Lift am Kopf', kurz: 'zweiläufig · Lift am Kopf', fit: {1: 0.6, 2: 1, 3: 0.45, 4: 0.2}, gen: 0.3},
  Z2S: {name: 'Zweiläufig, Lift seitlich', kurz: 'zweiläufig · Lift seitlich', fit: {1: 0.5, 2: 0.8, 3: 0.85, 4: 0.8, 5: 0.6}, gen: 0.6},
  Z2A: {name: 'Zweiläufig, Lift im Treppenauge', kurz: 'zweiläufig · Lift im Treppenauge', fit: {1: 0.5, 2: 0.8, 3: 0.8, 4: 0.75, 5: 0.55}, gen: 0.8},
  E1S: {name: 'Einläufig, Lift seitlich', kurz: 'einläufig · Lift seitlich', fit: {1: 0.4, 2: 0.7, 3: 1, 4: 0.9, 5: 1}, gen: 0.7},
  E1K: {name: 'Einläufig, Lift am Kopf', kurz: 'einläufig · Lift am Kopf', fit: {1: 0.4, 2: 0.65, 3: 0.7, 4: 1, 5: 0.6}, gen: 0.7},
  U3: {name: 'Dreiläufig um den Lift, Eckpodeste', kurz: 'dreiläufig um den Lift', fit: {1: 0.5, 2: 0.75, 3: 0.7, 4: 0.7}, gen: 1}
};
const KBW = 0.2; // Kernwand
// Geometrie eines Kerntyps in lokalen Innenmassen: p quer, q in die Tiefe (q = 0 liegt bei Fassadenlage an der Fassade)
/* da, db: Zugabe in Breite und Tiefe über die Mindestmasse hinaus. Gestreckt wird an der Mitte des Geschossvorplatzes:
   Was dahinter liegt, rückt mit, was die Linie quert (Vorplatz, Podest, Treppenauge), wird breiter bzw. tiefer. */
function kbGeom(typ, da = 0, db = 0) {
  const g = kbGeom0(typ); da = Math.max(0, Math.min(8, +da || 0)); db = Math.max(0, Math.min(8, +db || 0)); if (!da && !db) return g;
  const h = g.els.find(e => e.t === 'hall') || {r: [0, 0, g.a, g.b]}, sp = (h.r[0] + h.r[2]) / 2, sq = (h.r[1] + h.r[3]) / 2;
  const st = r => [r[0] + (r[0] > sp ? da : 0), r[1] + (r[1] > sq ? db : 0), r[2] + (r[2] > sp ? da : 0), r[3] + (r[3] > sq ? db : 0)];
  return {...g, a: g.a + da, b: g.b + db, els: g.els.map(e => ({...e, r: st(e.r)})), parts: g.parts.map(st)};
}
function kbGeom0(typ) {
  const lux = P.produkt === 'luxus', fw = lux ? 1.35 : 1.2, pd = lux ? 1.5 : 1.2, hw = lux ? 1.8 : 1.5, tr = 0.27, LW = 1.7, LD = 1.9;
  const nR = Math.max(15, Math.min(20, Math.round((KB_H || 3) / 0.175))), els = [], parts = [];
  const E = (t, r, x = {}) => els.push({t, r, ...x});
  if (typ === 'Z2A') {
    /* Zwei gegenläufige Läufe links und rechts des Lifts, das Zwischenpodest läuft an der Fassade hinter dem Lift durch.
       Liftfront bündig mit An- und Austritt, Lifttüre auf den Geschossvorplatz. Ist der Lauf länger als der Schacht tief, gehört der Rest zum Zwischenpodest. */
    const n1 = Math.ceil(nR / 2), f = Math.max((n1 - 1) * tr, LD), a = 2 * fw + LW, b = pd + f + hw;
    E('land', [0, 0, a, pd]); if (f - LD > 0.01) E('land', [fw, pd, fw + LW, pd + f - LD]);
    E('run', [0, pd, fw, pd + f], {ax: 'q', n: n1 - 1, d: 1}); E('run', [a - fw, pd, a, pd + f], {ax: 'q', n: nR - n1 - 1, d: -1});
    E('lift', [fw, pd + f - LD, fw + LW, pd + f]); E('hall', [0, pd + f, a, b], {acc: true}); parts.push([0, 0, a, b]);
    return {a, b, els, parts, nR, fw, pd};
  }
  if (typ === 'Z2K' || typ === 'Z2S') {
    const n1 = Math.ceil(nR / 2), f = (n1 - 1) * tr, a1 = 2 * fw + 0.1;
    E('land', [0, 0, a1, pd]); E('run', [0, pd, fw, pd + f], {ax: 'q', n: n1 - 1, d: 1}); E('run', [fw + 0.1, pd, a1, pd + f], {ax: 'q', n: nR - n1 - 1, d: -1});
    if (typ === 'Z2K') { const b = pd + f + hw + LD; E('hall', [0, pd + f, a1, pd + f + hw], {acc: true}); E('lift', [(a1 - LW) / 2, pd + f + hw, (a1 + LW) / 2, b]);
      parts.push([0, 0, a1, pd + f + hw], [(a1 - LW) / 2, pd + f + hw, (a1 + LW) / 2, b]); return {a: a1, b, els, parts, nR, fw, pd}; }
    const a = a1 + 0.15 + LW, b = pd + f + hw; E('hall', [0, pd + f, a, b], {acc: true}); E('lift', [a1 + 0.15, Math.max(0, pd + f - LD), a, pd + f]);
    parts.push([0, 0, a1, pd + f], [0, pd + f, a, b], [a1 + 0.15, Math.max(0, pd + f - LD), a, pd + f]); return {a, b, els, parts, nR, fw, pd};
  }
  if (typ === 'E1S' || typ === 'E1K') {
    const Lt = 2 * pd + (nR - 1) * tr, hw1 = lux ? 1.5 : 1.3, b0 = fw + 0.1 + hw1;
    E('land', [0, 0, pd, fw], {acc: true}); E('run', [pd, 0, Lt - pd, fw], {ax: 'p', n: nR - 1, d: 1}); E('land', [Lt - pd, 0, Lt, fw], {acc: true}); E('hall', [0, fw + 0.1, Lt, b0], {acc: true}); E('gap', [0, fw, pd, fw + 0.1]); E('gap', [Lt - pd, fw, Lt, fw + 0.1]);
    parts.push([0, 0, Lt, b0]);
    if (typ === 'E1S') { E('lift', [Lt - LW, b0, Lt, b0 + LD]); parts.push([Lt - LW, b0, Lt, b0 + LD]); return {a: Lt, b: b0 + LD, els, parts, nR, fw, pd}; }
    E('lift', [Lt, b0 - LW, Lt + LD, b0]); parts.push([Lt, b0 - LW, Lt + LD, b0]); return {a: Lt + LD, b: b0, els, parts, nR, fw, pd};
  }
  // U3: drei Läufe um den Lift, Ecken als Podeste
  const ns = Math.ceil((nR - 5) / 2), nt = nR - 2 * ns, ls = (ns - 1) * tr, lt = (nt - 1) * tr, a = 2 * fw + LW, b = fw + LD + hw;
  E('land', [0, 0, a, fw]); E('land', [0, fw, fw, fw + LD - ls]); E('land', [a - fw, fw, a, fw + LD - ls]);
  E('run', [0, fw + LD - ls, fw, fw + LD], {ax: 'q', n: ns - 1, d: -1}); E('run', [a - fw, fw + LD - ls, a, fw + LD], {ax: 'q', n: ns - 1, d: 1}); E('run', [fw + (LW - lt) / 2, 0, fw + (LW + lt) / 2, fw], {ax: 'p', n: nt - 1, d: 1});
  E('lift', [fw, fw, fw + LW, fw + LD]); E('hall', [0, fw + LD, a, b], {acc: true}); parts.push([0, 0, a, b]);
  return {a, b, els, parts, nR, fw, pd};
}
const kbR = r => Array.isArray(r[0]) ? r : rectR(r[0], r[1], r[2], r[3]); // Rechteck [x0, y0, x1, y1] oder schon ein Polygon
const kbRot = (p, c, deg) => { const a = deg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * co - y * si, c[1] + x * si + y * co]; };
const kbGeo = c => c.geo || c.parts; // Umriss der Kernteile, bei frei gedrehtem Kern als Polygone
const kbIn = (parts, N) => { let a = 0, t = 0; for (const r of parts) { const q = kbR(r); t += area(q); for (const c of clipPoly(q, N)) a += area(c); } return t ? a / t : 0; };
// Kern setzen: pos 'lo' | 'hi' (Fassade unten/oben im Plan) | 'in' (innenliegend)
function kbPlace(G, typ, cx, pos, o = {}) {
  const g = kbGeom(typ, o.da, o.db), t = KBW, A = g.a + 2 * t, B = g.b + 2 * t, rr = (((+o.r || 0) % 360) + 360) % 360, r90 = (Math.round(rr / 90) * 90) % 360, wr = rr - Math.round(rr / 90) * 90, r180 = r90 === 180 || r90 === 270, sw = !!o.swap !== (r90 === 90 || r90 === 270), sx = sw ? B : A, sy = sw ? A : B, dx = +o.dx || 0, dy = +o.dy || 0;
  if (sx > G.x1 - G.x0 - 1 || sy > G.y1 - G.y0 + 0.01) return null;
  let x0 = Math.max(G.x0, Math.min(G.x1 - sx, cx + dx - sx / 2)), sp = spanAt(G.N, x0 + sx / 2) || [G.y0, G.y1]; const fy = (pos === 'hi' ? true : pos === 'lo' ? false : !!o.fy) !== r180, fx = (!!o.fx !== r180) !== !!o.m;
  const mk = y0 => { const M = r => { const c = [[r[0] + t, r[1] + t], [r[2] + t, r[3] + t]].map(([p, q]) => sw ? [x0 + (fx ? B - q : q), y0 + (fy ? A - p : p)] : [x0 + (fx ? A - p : p), y0 + (fy ? B - q : q)]); return [Math.min(c[0][0], c[1][0]), Math.min(c[0][1], c[1][1]), Math.max(c[0][0], c[1][0]), Math.max(c[0][1], c[1][1])]; };
    const parts = g.parts.map(r => M([r[0] - t, r[1] - t, r[2] + t, r[3] + t]));
    const els = g.els.map(e => { const r = M(e.r), ax = e.ax ? ((e.ax === 'p') !== sw ? 'x' : 'y') : null; let d = e.d || 0; if (ax) { const flip = e.ax === 'p' ? (sw ? fy : fx) : (sw ? fx : fy); if (flip) d = -d; } return {...e, r, ax, d}; });
    if (Math.abs(wr) < 0.05) return {parts, els};
    // frei gedreht: Teile als Polygone um die Mitte des Kerns
    const rc = [x0 + sx / 2, y0 + sy / 2];
    return {parts, els, rc, geo: parts.map(r => kbR(r).map(q => kbRot(q, rc, wr)))}; };
  const yb = pos === 'lo' ? sp[0] : pos === 'hi' ? sp[1] - sy : (sp[0] + sp[1]) / 2 - sy / 2;
  let y0 = Math.max(sp[0], Math.min(sp[1] - sy, yb + dy)), c = mk(y0), ok = kbIn(kbGeo(c), G.N) > 0.985;
  for (let s = 0.25; !ok && s <= 2.5 && pos !== 'in' && !dy; s += 0.25) { y0 = pos === 'lo' ? sp[0] + s : sp[1] - sy - s; c = mk(y0); ok = kbIn(kbGeo(c), G.N) > 0.985; }
  // verwinkelter Umriss (z. B. zwei versetzt zusammengebaute Teile): passt der Kern an der Stelle nicht, seitlich die nächste passende Stelle suchen
  if (!ok && !dx) { const xA = x0; for (const sh of [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3, 4, -4]) { x0 = Math.max(G.x0, Math.min(G.x1 - sx, xA + sh)); sp = spanAt(G.N, x0 + sx / 2) || [G.y0, G.y1];
      const yb2 = pos === 'lo' ? sp[0] : pos === 'hi' ? sp[1] - sy : (sp[0] + sp[1]) / 2 - sy / 2; if (sp[1] - sp[0] < sy) continue; y0 = Math.max(sp[0], Math.min(sp[1] - sy, yb2 + dy)); c = mk(y0); ok = kbIn(kbGeo(c), G.N) > 0.985; if (ok) break; } }
  if (!ok) return null;
  const bb = c.geo ? bbox(c.geo.flat()) : [Math.min(...c.parts.map(r => r[0])), Math.min(...c.parts.map(r => r[1])), Math.max(...c.parts.map(r => r[2])), Math.max(...c.parts.map(r => r[3]))];
  const p2 = pos !== 'in' && (pos === 'lo' ? bb[1] - sp[0] : sp[1] - bb[3]) >= 1.5 ? 'in' : pos;
  return {typ, pos: p2, o, parts: c.parts, els: c.els, geo: c.geo || null, rc: c.rc || null, rot: c.geo ? wr : 0, bb, x0: bb[0], y0: bb[1], x1: bb[2], y1: bb[3], cx: (bb[0] + bb[2]) / 2, cy: (bb[1] + bb[3]) / 2, A: c.parts.reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0), nR: g.nR, kb: true, dim: {sw, sx, sy, da: Math.max(0, +o.da || 0), db: Math.max(0, +o.db || 0)}};
}
const kbZi = A => A < 47 ? 1.5 : A < 68 ? 2.5 : A < 88 ? 3.5 : A < 109 ? 4.5 : A < 135 ? 5.5 : 6.5;
const kbDir = az => ['Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'][Math.round(az / 45) % 8];
// Wohnungszonen eines Abschnitts um seinen Kern: Enden durchgesteckt oder geteilt, dazu Mittelwohnungen vor dem Kern
function kbUnits(G, seg, c, n, target) {
  const X0 = seg.sx0, X1 = seg.sx1, Y0 = G.y0 - 1, Y1 = G.y1 + 1, GD = Math.max(1, G.y1 - G.y0), nz = v => +v || 0, kl = (v, a, b) => Math.max(a, Math.min(b, v)), TM = 8, rects = [], mids = [], midS = [], walls = [];
  /* Trennwände schliessen am Treppenhaus an und laufen von dort zur Fassade. Jede Wand lässt sich verschieben (w…) und an der Fassade
     auslenken (Schrägstellung, …k = Versatz des Fassadenendes in m). Auch die Grenze zwischen zwei Treppenhäusern darf schräg stehen (k0, k1). */
  const XL = y => X0 + nz(seg.k0) * (y - G.y0) / GD, XR = y => X1 + nz(seg.k1) * (y - G.y0) / GD;
  const xa = Math.max(X0 + 2.5, c.x0), xb = Math.min(X1 - 2.5, c.x1), xsv = d => xa <= xb ? kl(c.cx + nz(seg.wx) + d, xa, xb) : kl(c.cx + nz(seg.wx) + d, X0 + 2.5, X1 - 2.5), xsL = xsv(nz(seg.xa)), xsH = xsv(nz(seg.xb)), xs = (xsL + xsH) / 2; // Stück lo und Stück hi je für sich verschiebbar
  const dLo = c.y0 - G.y0, dHi = G.y1 - c.y1, xl = dLo > 0.5 ? kl(nz(seg.xl), -TM, TM) : 0, xh = dHi > 0.5 ? kl(nz(seg.xh), -TM, TM) : 0;
  const xw = y => y <= c.y0 ? xsL + (dLo > 0.5 ? xl * (c.y0 - y) / dLo : 0) : y >= c.y1 ? xsH + (dHi > 0.5 ? xh * (y - c.y1) / dHi : 0) : xsL + (xsH - xsL) * (y - c.y0) / Math.max(0.01, c.y1 - c.y0);
  /* Eckpunkte in einer Trennwand (seg.pt[Wand] = [{t, o}]): t = Lage längs der geraden Wand vom Treppenhaus (0) zur Fassade (1), o = Abstand quer dazu in m.
     So bleiben die Enden am Treppenhaus und an der Fassade, und die Ecken gehen mit, wenn die Wand verschoben oder schräg gestellt wird. */
  const PT = (key, a, b) => { const l = (seg.pt || {})[key]; if (!l || !l.length) return []; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = [-dy / L, dx / L]; return l.slice().sort((p, q) => p.t - q.t).map(p => [a[0] + dx * p.t + n[0] * p.o, a[1] + dy * p.t + n[1] * p.o]); };
  /* Frei gesetzte Ansatzpunkte (seg.an[Wand] = {k: Punkt am Treppenhaus, f: Punkt an der Fassade}) ersetzen die Enden der Wand */
  const AN = seg.an || {}; let frei = Object.keys(AN).length > 0; const EN = (key, a, b) => [(AN[key] || {}).k || a, (AN[key] || {}).f || b];
  const eLo = EN('xa', [xsL, c.y0], [xsL + xl, G.y0]), eHi = EN('xb', [xsH, c.y1], [xsH + xh, G.y1]);
  const ptLo = dLo > 0.5 ? PT('xa', eLo[0], eLo[1]) : [], ptHi = dHi > 0.5 ? PT('xb', eHi[0], eHi[1]) : [];
  const xpath = (ya, yb) => [[xw(ya), ya], ...ptLo.slice().reverse().filter(p => p[1] > ya + 0.05 && p[1] < Math.min(yb, c.y0) - 0.05), ...(ya < c.y0 && c.y0 < yb ? [[xsL, c.y0]] : []), ...(ya < c.y1 && c.y1 < yb ? [[xsH, c.y1]] : []), ...ptHi.filter(p => p[1] > Math.max(ya, c.y1) + 0.05 && p[1] < yb - 0.05), [xw(yb), yb]];
  const side = s => G.sun[s] + (G.view[s] ? 0.4 : 0) - (G.noise[s] ? 0.4 : 0), best = side('lo') >= side('hi') ? 'lo' : 'hi';
  const mid = s => { const dep = s === 'lo' ? dLo : dHi; if (dep < 4.2) return false; const w = Math.max(c.x1 - c.x0, 5.6, Math.min((X1 - X0) * 0.42, (target * 0.62) / dep)), m0 = Math.max(X0, c.cx - w / 2), m1 = Math.min(X1, c.cx + w / 2), mx0 = Math.max(X0, Math.min(m1 - 3, m0 + nz(seg.wl))), mx1 = Math.min(X1, Math.max(mx0 + 3, m1 + nz(seg.wr)));
    const f = (dep + 1) / dep, a = kl(nz(seg.lk), -TM, TM), b = Math.max(kl(nz(seg.rk), -TM, TM), mx0 + a + 2.5 - mx1); // an der Fassade mindestens 2.5 m breit
    /* Rückwand der Mittelwohnung (gegen das Treppenhaus): von Hand verschiebbar (wm, in m), mindestens 2.5 m Wohnungstiefe, höchstens bis zur anderen Seite des Kerns */
    const yk = s === 'lo' ? c.y0 : c.y1, ym = s === 'lo' ? kl(yk + nz(seg.wm), G.y0 + 2.5, c.y1) : kl(yk + nz(seg.wm), c.y0, G.y1 - 2.5), tt = Math.abs(ym - yk) * (s === 'lo' ? (ym < yk ? 1 : -1) : (ym > yk ? 1 : -1)) / dep, xA = mx0 + a * tt, xB = mx1 + b * tt;
    /* Die Mittelwohnung hat links und rechts je eine Wand: Sie setzt am Treppenhaus an, läuft als Rückwand bis zur Ecke und von dort zur Fassade.
       Die Ecke ist von Anfang an drin und lässt sich wie jede Ecke ziehen oder löschen; die Ansatzpunkte gleiten um das Treppenhaus und der Fassade entlang. */
    const yf = s === 'lo' ? G.y0 : G.y1, um = l => l.slice().reverse(), sp = seg.pt || {}, TO = (A, B, p) => { const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2); return {t: Math.round(((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2 * 1000) / 1000, o: Math.round(((p[0] - A[0]) * -dy + (p[1] - A[1]) * dx) / L * 100) / 100}; };
    const seite = (key, xE, xK, xF) => { const ecke = Math.abs(xE - xK) > 0.05 && (key === 'l' ? xE < xK : xE > xK), [A, B] = EN(key, [ecke ? xK : xE, ym], [xF, yf]), d0 = ecke ? [[xE, ym]] : [], eigen = sp[key] !== undefined; if (eigen) frei = true;
      return {t: key, tk: key + 'k', pk: key, pts: eigen ? PT(key, A, B) : d0, pt0: d0.map(q => TO(A, B, q)), a: A, b: B}; };
    const wL = seite('l', xA, c.x0, mx0 + a), wR = seite('r', xB, c.x1, mx1 + b);
    mids.push(s === 'lo' ? [[mx0 + a * f, Y0], [mx1 + b * f, Y0], [xB, ym], [xA, ym]] : [[xA, ym], [xB, ym], [mx1 + b * f, Y1], [mx0 + a * f, Y1]]); midS.push([s, mx0, mx1]);
    walls.push(wL, wR); return true; };
  const hl = c.els.find(e => e.t === 'hall'), yb0 = c.pos === 'in' ? (hl && !c.rot ? (hl.r[1] + hl.r[3]) / 2 : c.cy) : c.pos === 'lo' ? c.y1 : c.y0;
  const ysOf = d => { const v = yb0 + nz(seg.wy) + d, a = Math.max(G.y0 + 2, c.y0), b = Math.min(G.y1 - 2, c.y1); return a <= b ? kl(v, a, b) : kl(v, G.y0 + 2, G.y1 - 2); };
  const T = li => rects.push([li ? [[XL(Y0), Y0], ...xpath(Y0, Y1), [XL(Y1), Y1]] : [[XR(Y0), Y0], [XR(Y1), Y1], ...xpath(Y0, Y1).reverse()]]);
  const SP = li => { const ys = ysOf(nz(li ? seg.yl : seg.yr)), xs = xw(ys), xo = li ? G.x0 : G.x1, len = Math.max(0.5, Math.abs(xs - xo)), k = kl(nz(li ? seg.ylk : seg.yrk), -TM, TM), xe = li ? XL(ys) : XR(ys), ye = ys + k * Math.abs(xs - xe) / len;
    const xc = li ? Math.min(xs, c.x0) : Math.max(xs, c.x1), pk = li ? 'yl' : 'yr', [wa, wb] = EN(pk, [xc, ys + k * Math.abs(xs - xc) / len], [xo, ys + k]), pY = PT(pk, wa, wb);
    rects.push([[li ? [XL(Y0), Y0] : [XR(Y0), Y0], ...xpath(Y0, ys), ...pY, [xe, ye]]]); rects.push([[[xe, ye], ...pY.slice().reverse(), ...xpath(ys, Y1), li ? [XL(Y1), Y1] : [XR(Y1), Y1]]]);
    walls.push({t: pk, tk: li ? 'ylk' : 'yrk', ax: 'y', pk, pts: pY, a: wa, b: wb, pre: [xs, ys]}); };
  if (n <= 1) rects.push([[[XL(Y0), Y0], [XR(Y0), Y0], [XR(Y1), Y1], [XL(Y1), Y1]]]);
  else if (n === 2) { T(1); T(0); }
  else if (n === 3) { const s = c.pos === 'in' ? best : c.pos === 'lo' ? 'hi' : 'lo'; if (mid(s)) { T(1); T(0); } else if (xs - X0 >= X1 - xs) { SP(1); T(0); } else { T(1); SP(0); } }
  else { SP(1); SP(0); if (n >= 5 && c.pos === 'in') mid(best); }
  for (const m of mids) rects.push([m, 'M']);
  // Längswand: je ein Stück beidseits des Kerns. Wo sie in einer Mittelwohnung liegt, wirkt sie nicht, also dort kein Griff
  if (n > 1) for (const [s, d, x] of [['lo', dLo, xsL], ['hi', dHi, xsH]]) if (d > 0.5 && !midS.some(m => m[0] === s && x > m[1] + 0.3 && x < m[2] - 0.3)) walls.push(s === 'lo' ? {t: 'xa', tk: 'xl', pk: 'xa', pts: ptLo, a: eLo[0], b: eLo[1]} : {t: 'xb', tk: 'xh', pk: 'xb', pts: ptHi, a: eHi[0], b: eHi[1]});
  /* Sind Ansatzpunkte frei gesetzt, entstehen die Wohnungen aus den Wänden selbst: Jede Wand (mit ihren Ecken, über die Fassade hinaus verlängert)
     schneidet das Geschoss; die Stücke zwischen den Wänden sind die Wohnungen. Durch das Treppenhaus hindurch bleiben die Wände verbunden. */
  if (frei && n > 1 && !seg.teile) { const W = t => walls.find(w => w.pk === t), cuts = [], lin = w => { const l = [w.a, ...w.pts, w.b], p = l[l.length - 2], q = l[l.length - 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [...l, [q[0] + (q[0] - p[0]) / L * 1.5, q[1] + (q[1] - p[1]) / L * 1.5]]; };
    const wa = W('xa'), wb = W('xb'); cuts.push([...(wa ? lin(wa).reverse() : dLo <= 0.5 ? [[xsL, Y0], [xsL, c.y0]] : [[xsL, c.y0]]), ...(wb ? lin(wb) : dHi <= 0.5 ? [[xsH, c.y1], [xsH, Y1]] : [[xsH, c.y1]])]);
    for (const w of walls) if (w.pk === 'yl' || w.pk === 'yr') cuts.push([w.pre, ...lin(w)]);
    const wl = W('l'), wr = W('r'); if (wl && wr) { cuts.push(lin(wl), lin(wr)); if (!((AN.l || {}).k && (AN.r || {}).k)) cuts.push([wl.a, wr.a]); }
    const quads = kbGeo(c).map(kbR); for (const l of cuts) for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.02) continue; const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], h = 0.01, e = 0.02, v = (o, sx, sn) => [o[0] + u[0] * sx - u[1] * sn, o[1] + u[1] * sx + u[0] * sn]; quads.push([v(p, -e, -h), v(q, e, -h), v(q, e, h), v(p, -e, h)]); }
    let dom = clipPoly([[XL(Y0), Y0], [XR(Y0), Y0], [XR(Y1), Y1], [XL(Y1), Y1]], G.N).flatMap(d => diffMulti(d, quads)).map(q => sarea(q) < 0 ? q.slice().reverse() : q).filter(q => area(q) > 1.5);
    // Reihenfolge und Nummern der Wohnungen wie ohne freie Ansatzpunkte: jede Wohnung übernimmt den Platz der bisherigen, die sie am meisten überdeckt
    const alt = rects.map(([r, isM]) => { let ps = clipPoly(kbR(r), G.N); if (!isM) for (const m of mids) ps = ps.flatMap(q => diffPoly(q, kbR(m))); return {ps, isM}; }), neu = [];
    for (const o of alt) { let best = null; dom.forEach((q, i) => { const ov = o.ps.reduce((t, r) => t + clipPoly(q, r).reduce((x, y) => x + area(y), 0), 0); if (ov > 0.5 && (!best || ov > best.ov)) best = {ov, i}; }); if (best) { neu.push([dom[best.i], o.isM]); dom.splice(best.i, 1); } }
    for (const q of dom) neu.push([q]);
    rects.length = 0; mids.length = 0; for (const [q, isM] of neu) rects.push(isM ? [q, 'M'] : [q]); }
  // Wohnungen je Gebäudeteil: die Umrisse der Teile sind die Wohnungen, der Kern trennt, Trennwände entfallen
  if (seg.teile) { rects.length = 0; mids.length = 0; walls.length = 0; for (const t of seg.teile) rects.push([t]); }
  const units = [], acc = c.els.filter(e => e.acc).map(e => [e.r[0] - KBW - 0.3, e.r[1] - KBW - 0.3, e.r[2] + KBW + 0.3, e.r[3] + KBW + 0.3]);
  for (const [r, isM] of rects) {
    let polys = clipPoly(kbR(r), G.N);
    if (!isM) for (const m of mids) polys = polys.flatMap(q => diffPoly(q, kbR(m)));
    for (const p of kbGeo(c)) polys = polys.flatMap(q => diffPoly(q, kbR(p)));
    polys = polys.map(q => area(q) < 0 || sarea(q) < 0 ? q.slice().reverse() : q).filter(q => area(q) > 1.5).sort((a, b) => area(b) - area(a));
    if (!polys.length) continue;
    const hole = polys.reduce((s, q) => s + kbGeo(c).reduce((t, p) => t + clipPoly(kbR(p), q).reduce((v, k) => v + area(k), 0), 0), 0), A = polys.reduce((s, q) => { const i = inset(q, PW.unit / 2); return s + (i ? area(i) : 0); }, 0) - hole, bb = bbox(polys.flat()), sides = [];
    if (bb[1] <= G.y0 + 0.8) sides.push('lo'); if (bb[3] >= G.y1 - 0.8) sides.push('hi'); if (bb[0] <= G.x0 + 0.8) sides.push('le'); if (bb[2] >= G.x1 - 0.8) sides.push('ri');
    let door = null, zug = 'kein', bA = 0;
    const RT = pt => c.rot ? kbRot(pt, c.rc, c.rot) : pt, inP = pt => !kbGeo(c).some(p => Array.isArray(p[0]) ? pip(pt, p) : pt[0] > p[0] && pt[0] < p[2] && pt[1] > p[1] && pt[1] < p[3]) && polys.some(q => pip(pt, q)), cu = centroid(polys[0]); let bd = 1e9;
    for (const e of c.els) if (e.acc) { const r = e.r, o = KBW + 0.25, w = KBW / 2; for (const f of [0.5, 0.2, 0.8]) for (const [wp, tp] of [[[r[0] - w, r[1] + (r[3] - r[1]) * f], [r[0] - o, r[1] + (r[3] - r[1]) * f]], [[r[2] + w, r[1] + (r[3] - r[1]) * f], [r[2] + o, r[1] + (r[3] - r[1]) * f]], [[r[0] + (r[2] - r[0]) * f, r[1] - w], [r[0] + (r[2] - r[0]) * f, r[1] - o]], [[r[0] + (r[2] - r[0]) * f, r[3] + w], [r[0] + (r[2] - r[0]) * f, r[3] + o]]]) { const tq = RT(tp); if (inP(tq)) { const d = Math.hypot(tq[0] - cu[0], tq[1] - cu[1]) + (e.t === 'hall' ? 0 : 3); if (d < bd) { bd = d; door = RT(wp); zug = 'ok'; } } } }
    if (!door) { const a = [c.bb[0] - 0.35, c.bb[1] - 0.35, c.bb[2] + 0.35, c.bb[3] + 0.35]; for (const q of polys) for (const k of clipPoly(q, kbR(a))) if (area(k) > Math.max(0.15, bA)) { bA = area(k); door = centroid(k); zug = 'indirekt'; } }
    const flags = []; if (zug === 'indirekt') flags.push('Zugang nur über ein Entrée entlang dem Kern'); if (zug === 'kein') flags.push('kein Zugang vom Treppenhaus'); if (A < 35) flags.push('zu klein');
    if (sides.length === 1) flags.push('einseitig ' + kbDir(G.azS[sides[0]])); if (sides.length && sides.every(s => G.noise[s])) flags.push('nur zur Lärmseite');
    units.push({polys, poly: polys[0], A, zi: kbZi(A), k: kbZi(A) - 1.5, sides, door, zug, flags, rooms: [], mitte: !!isM, lab: (() => { const l = centroid(polys[0]); if (l[0] < c.x0 - 1.5 || l[0] > c.x1 + 1.5 || l[1] < c.y0 - 1.5 || l[1] > c.y1 + 1.5) return l; const o = [[c.x0 - bb[0], [(c.x0 + bb[0]) / 2, c.cy]], [bb[2] - c.x1, [(c.x1 + bb[2]) / 2, c.cy]], [(c.y0 - bb[1]) * 0.7, [c.cx, (c.y0 + bb[1]) / 2]], [(bb[3] - c.y1) * 0.7, [c.cx, (c.y1 + bb[3]) / 2]]].sort((a, b) => b[0] - a[0]); return o[0][1]; })(), ori: sides.map(s => kbDir(G.azS[s])).join(' + ')});
  }
  units.walls = walls;
  return units;
}
const kbUQ = (G, u) => { let q = 1; if (u.sides.length === 1) q *= 0.75; if (u.sides.length && Math.max(...u.sides.map(s => G.sun[s])) < 0.35) q *= 0.6; if (u.sides.length && u.sides.every(s => G.noise[s])) q *= 0.7; if (u.zug === 'indirekt') q *= 0.7; if (u.zug === 'kein') q *= 0.2; if (u.A < 35) q *= 0.4; if (!u.sides.length) q *= 0.2; return q; };
// Wohnungsvorlagen aus den Referenzgrundrissen (Torfeld Süd, Hirzenberg, Inizia, Mythenpark, Seefeld) und den Bewertungen:
// Zimmer in Fassadenbändern rechtwinklig zur Fassade (höchstens 18 m², wenn möglich ab 12 m²), Nasszellen in der Mittelzone am Korridor,
// Wohnen/Essen/Küche als offener Rest, Tag und Nacht getrennt. Jedes Zimmer ist vom Korridor (mind. 1.2 m) oder vom Wohnraum zugänglich.
function wvLayout(G, c, u, ohneEingang) {
  u.rooms = []; u.win = []; u.kit = null; u.liv = null; const fl0 = u.flags.slice();
  const P0 = inset(u.poly, PW.unit / 2), lo = u.sides.includes('lo'), hi = u.sides.includes('hi'), thr = lo && hi; if (!P0 || u.A < 28 || (!lo && !hi)) return;
  const [bx0, by0, bx1, by1] = bbox(P0), w = bx1 - bx0, E = 2.5, smp = [0, 1, 2, 3, 4, 5, 6].map(i => spanAt(P0, bx0 + w * (i + 0.5) / 7)).filter(Boolean), med = a => a.sort((x, y) => x - y)[a.length >> 1] || 0, oL0 = med(smp.map(q => q[0] - by0)), oH0 = med(smp.map(q => by1 - q[1])), oLo = oL0 <= E ? oL0 : 0, oHi = oH0 <= E ? oH0 : 0, D = by1 - by0 - oLo - oHi, cin = thr && c.x0 > bx0 + 2.5 && c.x1 < bx1 - 2.5, cvE = x => (clipPoly(kbR([x, by0, x + 2.5, by1]), P0)[0] ? area(clipPoly(kbR([x, by0, x + 2.5, by1]), P0)[0]) : 0) / (2.5 * (by1 - by0)), cvL = cin ? cvE(bx0) : 1, cvR = cin ? cvE(bx1 - 2.5) : 1, cL = cin ? (Math.abs(cvL - cvR) > 0.05 ? cvL < cvR : c.cx - bx0 >= bx1 - c.cx) : Math.abs(c.cx - bx0) <= Math.abs(c.cx - bx1);
  const sc = s => G.sun[s] + (G.view[s] ? 0.4 : 0) - (G.noise[s] ? 0.4 : 0);
  const aS = thr ? (c.pos === 'lo' ? 'hi' : c.pos === 'hi' ? 'lo' : sc('lo') >= sc('hi') ? 'lo' : 'hi') : lo ? 'lo' : 'hi', bS = aS === 'lo' ? 'hi' : 'lo', aLo = aS === 'lo', eS = cL ? 'ri' : 'le', endF = u.sides.includes(eS);
  const X = t => cL ? bx0 + t : bx1 - t, Y = v => aLo ? by0 + oLo + v : by1 - oHi - v;
  const Wd = (u0, v0, u1, v1) => [Math.min(X(u0), X(u1)), Math.min(Y(v0), Y(v1)), Math.max(X(u0), X(u1)), Math.max(Y(v0), Y(v1))];
  const cut = r => clipPoly(kbR(Wd(...r)), P0).sort((a, b) => area(b) - area(a))[0] || null;
  const cov = r => { const q = cut(r); return q ? area(q) / Math.max(0.01, (r[2] - r[0]) * (r[3] - r[1])) : 0; };
  const start = (v0, v1, full) => { const h = full ? 0 : (v1 - v0) / 2, a = v0 < D / 2 ? v0 + h : v0, b = v0 < D / 2 ? v1 : v1 - h; for (let t = 0; t < w - 1; t += 0.25) if (cov([t, a, t + 0.5, b]) > 0.93) return t; return w; };
  const dU = u.door ? (cL ? u.door[0] - bx0 : bx1 - u.door[0]) : 0, dV = u.door ? (aLo ? u.door[1] - by0 - oLo : by1 - oHi - u.door[1]) : D;
  const cs = P.produkt === 'luxus' ? 1.45 : 1.25, need = Math.max(0, Math.round((u.soll || kbZi(u.A)) - 1.5));
  const MIN = {zi: 9, bad: 3, du: 2.4, red: 1.8};
  const add = (t, r, door, o = {}) => { if (r[2] - r[0] < 1.2 || r[3] - r[1] < 1.2) return null; if (o.fac === aS) r = [r[0], -E, r[2], r[3]]; else if (o.fac) r = [r[0], r[1], r[2], D + E]; const q = cut(r); if (!q) return null; const a = area(q); if (a < MIN[t] || a < (r[2] - r[0]) * (Math.min(r[3], D) - Math.max(r[1], 0)) * 0.6) return null;
    const rm = {t, r: Wd(...r), poly: q, A: a * 0.95, door: door ? [X(door[0]), Y(door[1])] : null, ...o}; u.rooms.push(rm); if (o.fac) { const b = bbox(q), m = (b[2] - b[0]) * (t === 'zi' ? 0.22 : 0.3); u.win.push({s: o.fac, a: b[0] + m, b: b[2] - m}); } return rm; };
  const winU = (s, a, b, f = 0.15) => { const x0 = Math.min(X(a), X(b)), x1 = Math.max(X(a), X(b)), L = x1 - x0; if (L <= 1.6) return; const k = Math.max(1, Math.round(L / 3.2)), st = L / k; for (let i = 0; i < k; i++) { const p = x0 + st * i + st * f, q = x0 + st * (i + 1) - st * f, m = (p + q) / 2; if (c.pos === s && m > c.x0 - 0.3 && m < c.x1 + 0.3) continue; u.win.push({s, a: p, b: q}); } };
  const winV = (a, b) => { if (!endF || b - a < 1.6) return; const y0 = Math.min(Y(a), Y(b)), y1 = Math.max(Y(a), Y(b)), m = (y1 - y0) * 0.2; u.win.push({s: eS, a: y0 + m, b: y1 - m}); };
  /* Raumeinteilung in Bändern parallel zur Fassade (t längs ab Wohnungseingang, v quer ab Wohnfassade):
     Zimmer rechtwinklig an der Fassade, höchstens 18 m², am vom Eingang entfernten Ende; davor ein Korridor von mind. 1.2 m,
     der offen in den Wohnraum übergeht; Nasszellen in der Mittelzone am Korridor. Jedes Zimmer hat seine Tür am Korridor oder
     am Wohnraum. Liegt die Wohnungstür seitlich am Treppenhaus, kommen Bad (rund 6 m²) und Dusche/WC (rund 3 m²) neben den Eingang
     in die Verlängerung des Treppenhauses. Was übrig bleibt, gehört zum Wohnraum; Abstellräume werden keine gesetzt. */
  let kit = null, lu0 = 0, lu1 = w, lv = D / 2;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), ZMAX = 18;
  // Nasszellen neben dem Wohnungseingang in der Verlängerung des Treppenhauses: Bad rund 6 m², dazu bei grösseren Wohnungen Dusche/WC rund 3 m²
  const lager = [], hat = {}, bel = (t0, v0, t1, v1) => lager.some(q => t0 < q[2] - 0.05 && t1 > q[0] + 0.05 && v0 < q[3] - 0.05 && v1 > q[1] + 0.05);
  if (u.door && !ohneEingang) {
    const tc = [cL ? c.x0 - bx0 : bx1 - c.x1, cL ? c.x1 - bx0 : bx1 - c.x0], vc = [aLo ? c.y0 - by0 - oLo : by1 - oHi - c.y1, aLo ? c.y1 - by0 - oLo : by1 - oHi - c.y0];
    const sd = Math.abs(dU - tc[1]) < 0.5 ? 1 : Math.abs(dU - tc[0]) < 0.5 ? -1 : 0;
    if (sd && dV > vc[0] - 0.3 && dV < vc[1] + 0.3) {
      const iu = [Math.max(0, vc[0], dV - 3.3), dV - 0.7], io = [dV + 0.7, Math.min(D, vc[1], dV + 3.3)], ob = io[1] - io[0] >= iu[1] - iu[0], iv = ob ? io : iu, h = iv[1] - iv[0], vt = ob ? iv[0] : iv[1];
      if (h >= 1.7) { let t = sd > 0 ? tc[1] : tc[0];
        for (const [k, a] of [['bad', u.A < 60 ? 4.8 : 6], ...(u.A >= 85 || need >= 3 ? [['du', 3]] : [])]) { const b = cl(a / h, 1.3, 3.2), r = sd > 0 ? [t, iv[0], t + b, iv[1]] : [t - b, iv[0], t, iv[1]]; if (cov(r) < 0.93 || !add(k, r, [(r[0] + r[2]) / 2, vt])) break; lager.push(r); hat[k] = 1; t += sd * b; } }
    }
  }
  const frei = (t0, v0, t1, v1) => !u.door || !(dU > t0 - 0.35 && dU < t1 + 0.35 && dV > v0 - 0.35 && dV < v1 + 0.35); // Wohnungstür nicht verbauen
  // Feld der Breite b im Band v0..v1, möglichst weit vom Eingang: grösstes t0, bei dem es ganz in der Wohnung liegt
  const feld = (bis, b, v0, v1, ab = 0) => { for (let t1 = bis; t1 - b >= ab - 0.01; t1 -= 0.25) if (cov([t1 - b, v0 + 0.05, t1, v1 - 0.05]) >= 0.93 && frei(t1 - b, v0, t1, v1) && !bel(t1 - b, v0, t1, v1)) return t1 - b; return null; };
  // Zimmer setzen; wird es über 18 m² (schräge Fassade), schmaler machen. Gibt den Anfang des Zimmers zurück.
  const zimmer = (t1, b, v0, v1, fac, tv, ab) => { let t0 = feld(t1, b, v0, v1, ab); if (t0 == null) return null; let rm = add('zi', [t0, v0, t0 + b, v1], [t0 + Math.min(0.8, b / 2), tv], {fac});
    if (rm && rm.A > ZMAX) { u.rooms.pop(); u.win.pop(); const b2 = Math.max(2.4, b * (ZMAX - 0.4) / rm.A); t0 = t0 + b - b2; rm = add('zi', [t0, v0, t0 + b, v1].map((x, k) => k === 2 ? t0 + b2 : x), [t0 + Math.min(0.8, b2 / 2), tv], {fac}); }
    return rm ? t0 : null; };
  const nass = [['bad', 6, 1.9, 2.8], ...(u.A >= 85 || need >= 3 ? [['du', 3.2, 1.3, 1.8]] : [])].filter(x => !hat[x[0]]);
  // Nasszelle in einem Band an der Fassade: kompakt halten. Wird sie mit dem Zwickel einer schrägen Fassade zu gross, schmaler;
  // ist das Band dafür zu tief, belegt sie nur den Teil am Korridor und der Rest davor bleibt beim Wohnraum.
  const CAP = {bad: 7.5, du: 4.2};
  const zelle = (k, t1, b, bmin, v0, v1, fac, ab) => { const vd = fac === aS ? v1 : v0;
    for (let x = b; x >= bmin - 0.01; x -= 0.2) { const t0 = feld(t1, x, v0, v1, ab); if (t0 == null) continue; const rm = add(k, [t0, v0, t0 + x, v1], [t0 + x / 2, vd], {fac}); if (!rm) continue; if (rm.A / 0.95 <= CAP[k]) return t0; u.rooms.pop(); u.win.pop(); }
    const d = Math.min(v1 - v0, k === 'bad' ? 2.6 : 2.2);
    for (let x = cl((k === 'bad' ? 6 : 3.2) / d, bmin, b + 0.6); x >= bmin - 0.01; x -= 0.2) { const t0 = feld(t1, x, v0, v1, ab); if (t0 != null && add(k, fac === aS ? [t0, v1 - d, t0 + x, v1] : [t0, v0, t0 + x, v0 + d], [t0 + x / 2, vd])) return t0; }
    return null; };
  const wlMin = u.A < 62 ? 3.6 : 4.2, WLK = 3.3; // Fassadenbreite des Wohnraums: Richtwert und unterste Grenze, damit alle Zimmer Platz finden
  // n Zimmer nebeneinander vom Ende her; passt die Breite b nicht (Kern, Wohnungstür), schrittweise schmaler bis bmin
  const reihe = (n, t, b, bmin, v0, v1, fac, tv, ab) => { for (let i = 0; i < n; i++) { let t0 = null; for (let x = b; t0 == null && x >= bmin - 0.01; x -= 0.2) t0 = zimmer(t, x, v0, v1, fac, tv, ab); if (t0 == null) break; t = t0; } return t; };
  // Anfang eines Bandes: hinter dem Kern und, wenn die Wohnungstür in diesem Band liegt, hinter der Tür
  const ab = (s0, v0, v1) => u.door && dV > v0 - 0.4 && dV < v1 + 0.4 ? Math.max(s0, dU + 0.6) : s0;
  if (thr) {
    // durchgesteckt: Zimmer an der Fassade B, Wohnen an der Fassade A; weitere Zimmer am Ende der Fassade A
    const mid = D >= 10.2, mz = mid ? cl((D - cs) * 0.2, 2.0, 2.6) : 0, rdB = mid ? Math.min(4.6, (D - cs - mz) / 2) : cl((D - cs) / 2, 3.0, 3.6), dA = D - rdB - cs - mz, vB = D - rdB, dAr = Math.min(dA, 4.8);
    const cmin = Math.max(2.5, 10 / rdB), cmax = Math.min(4.4, (ZMAX - 0.5) / rdB), cminA = Math.max(2.5, 10 / Math.max(2.4, dAr)), cmaxA = Math.min(4.2, (ZMAX - 0.5) / Math.max(2.4, dAr));
    const sA = start(0, dA), sB = ab(start(vB, D), vB, D), nz = mid ? [] : nass.map(x => [x[0], cl(x[1] / rdB, x[0] === 'bad' ? 1.6 : 1.2, x[0] === 'bad' ? 2.4 : 1.9)]), nzL = nz.reduce((a, x) => a + x[1], 0);
    // zuerst Zimmer ab 12 m² an der Fassade B, dann an der Fassade A; reicht das nicht, schmalere Zimmer
    const LB = Math.max(0, w - sB - nzL), kA = (wl, c) => dAr >= 2.6 ? Math.max(0, Math.floor((w - sA - wl) / c)) : 0;
    const nB1 = Math.min(need, Math.floor(LB / Math.max(cmin, 12 / rdB))), c12A = Math.max(cminA, 12 / Math.max(2.4, dAr)), nA0 = Math.min(need - nB1, kA(wlMin, c12A)), nA1 = Math.max(nA0, Math.min(need - nB1, kA(WLK, c12A)));
    const nB = Math.max(0, Math.min(need - nA1, Math.floor(LB / cmin))), nA = Math.max(0, Math.min(need - nB, kA(WLK, cminA))), wlA = nA > nA0 ? WLK : wlMin;
    let cwB = nB ? cl((w - sB - nzL) / nB, cmin, cmax) : 0; if (nB && w - sB - nzL - nB * cwB < 2.6) cwB = Math.min((ZMAX - 0.4) / rdB, (w - sB - nzL) / nB); // schmalen Rest den Zimmern geben
    const cwA = nA ? cl(13.5 / dAr, cminA, Math.max(cminA, Math.min(cmaxA, (w - sA - wlA) / nA))) : 0;
    let tB = w, tA = w;
    tB = reihe(nB, tB, cwB, cmin, vB, D, bS, vB, sB); tA = reihe(nA, tA, cwA, cminA, 0, dAr, aS, dAr, sA + WLK);
    let tW = null;
    if (mid) { let t = tA; for (const [k, a, b0, b1] of nass) { const b = cl(a / mz, b0, b1), t0 = feld(t, b, dA, dA + mz, Math.max(sA, 0)); if (t0 == null) continue; if (add(k, [t0, dA, t0 + b, dA + mz], [t0 + b / 2, dA + mz])) { t = t0; tW = t0; } }
      if (tW != null) kit = [tW, dA - 0.6, Math.min(tA - 0.1, tW + 3.4), dA]; }
    else { for (const [k, b] of nz) { const t0 = zelle(k, tB, b, k === 'bad' ? 1.6 : 1.2, vB, D, bS, sB); if (t0 != null) tB = t0; }
      // kein Platz neben den Zimmern (Kern, Wohnungstür): Bad am Ende der Wohnfassade, Tür zum Korridor
      if (!u.rooms.some(r => r.t === 'bad')) { const t0 = zelle('bad', tA, cl(5.5 / dAr, 1.7, 2.4), 1.7, 0, dAr, aS, sA + WLK); if (t0 != null) tA = t0; } }
    if (!kit) kit = tB - sB >= 3 ? [tB - 0.6, vB + 0.4, tB, D - 0.5] : [tA - 0.6, 0.6, tA, Math.max(1.8, Math.min(dA, 3.8) - 0.3)];
    winU(aS, sA, tA, 0.15); if (tB - sB > 1.6) winU(bS, sB, tB, 0.15); if (tA >= w - 0.01) winV(0.6, Math.max(1.4, dA - 0.4));
    lu0 = sA; lu1 = tA; lv = dA / 2;
  } else {
    // einseitig: Wohnen und Zimmer nebeneinander an der Fassade, Korridor dahinter, Nasszellen und Küche in der Rückzone
    const back = D >= 6.9, rd = back ? Math.min(4.8, D - cs - 1.9) : Math.max(2.6, D - cs), vK = rd + cs, mzb = back ? D - vK : 0;
    const cmin = Math.max(2.5, 10 / rd), cmax = Math.min(4.4, (ZMAX - 0.5) / rd), sA = ab(start(0, rd), 0, rd), sM = back ? start(vK, D, true) : 0;
    const nz = back ? [] : [['bad', cl(6 / rd, 1.6, 2.4)], ...(u.A >= 85 ? [['du', cl(3.2 / rd, 1.2, 1.9)]] : [])].filter(x => !hat[x[0]]), nzL = nz.reduce((a, x) => a + x[1], 0);
    const L1 = w - sA - nzL, n1 = Math.max(0, Math.min(need, Math.floor((L1 - wlMin) / Math.max(cmin, 12 / rd)))), n = Math.max(n1, Math.min(need, Math.floor((L1 - WLK) / cmin))), wl0 = n > n1 ? WLK : wlMin;
    const wlT = n > n1 ? WLK : Math.max(wlMin, Math.min(7.5, 0.42 * u.A / D)), cw = n ? cl((L1 - wlT) / n, cmin, cmax) : 0;
    let tR = w;
    tR = reihe(n, tR, cw, cmin, 0, rd, aS, rd, sA + wl0 + nzL);
    const tZ = tR; let tW = w;
    if (back) { for (const [k, a, b0, b1] of nass) { const b = cl(a / mzb, b0, b1), t0 = feld(tW, b, vK, D, sM); if (t0 == null) continue; if (add(k, [t0, vK, t0 + b, D], [t0 + b / 2, vK])) tW = t0; }
      const k1 = tW - 0.2, k0 = Math.max(sM + 0.2, k1 - 3.4), tuer = u.door && dV >= D - 0.5 && dU > k0 - 0.9 && dU < k1 + 0.9;
      kit = tuer ? (dU - 0.9 - k0 >= 1.8 ? [k0, D - 0.6, dU - 0.9, D] : [tW - 0.6, vK + 0.3, tW, D - 0.3]) : [k0, D - 0.6, k1, D]; }
    else { for (const [k, b] of nz) { const t0 = zelle(k, tR, b, k === 'bad' ? 1.6 : 1.2, 0, rd, aS, sA + WLK); if (t0 != null) tR = t0; }
      kit = [tR - 0.6, 0.8, tR, Math.max(2, Math.min(rd, 3.8))]; }
    winU(aS, sA, tR, 0.15); if (tR >= w - 0.01) winV(0.8, Math.max(1.6, rd - 0.4));
    lu0 = sA; lu1 = tR; lv = Math.min(D / 2, rd * 0.55);
  }
  if (kit) { const q = cut(kit); if (q && area(q) > 1) u.kit = bbox(q); }
  const sum = u.rooms.reduce((s, r) => s + r.A / 0.95, 0), nz = u.rooms.filter(r => r.t === 'zi').length; u.liv = Math.max(0, u.A - sum); u.zi = nz + 1.5; u.k = nz; if (u.soll && u.zi < u.soll) u.flags.push(`nur ${f1(u.zi)} statt ${f1(u.soll)} Zimmer möglich`);
  for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) { const lp = [X(lu0 + (lu1 - lu0) * f), Y(lv)]; if (pip(lp, P0) && !u.rooms.some(r => pip(lp, r.poly))) { u.lab = lp; break; } }
  const kl = u.rooms.filter(r => r.t === 'zi' && r.A < 11.5).length; if (kl) u.flags.push(kl + ' Zimmer unter 12 m²'); const gr = u.rooms.filter(r => r.t === 'zi' && r.A > ZMAX + 0.05).length; if (gr) u.flags.push(gr + ' Zimmer über 18 m²'); if (u.liv < 24 && u.A > 45) u.flags.push('Wohnraum knapp'); if (!u.rooms.some(r => r.t === 'bad' || r.t === 'du')) u.flags.push('keine Nasszelle');
  // Nasszellen am Eingang nur, wenn dadurch kein Zimmer verloren geht: sonst die Einteilung ohne sie
  if (lager.length && nz < need) { const a = {rooms: u.rooms, win: u.win, kit: u.kit, liv: u.liv, zi: u.zi, k: u.k, lab: u.lab, flags: u.flags}; u.flags = fl0.slice(); wvLayout(G, c, u, true); if (u.rooms.filter(r => r.t === 'zi').length <= nz) Object.assign(u, a); }
}
const WVN = {zi: 'Zi', bad: 'Bad', du: 'Du', red: 'Red.', ku: 'Küche'}, WVL = {zi: 'Zimmer', bad: 'Bad', du: 'Dusche', red: 'Reduit', ku: 'Küche'};
/* Kücheneinrichtung: in sich rechtwinklig (k = [x0, y0, x1, y1]), um ihre Mitte um w Grad gedreht */
const kitEcken = (k, w) => { const c = [(k[0] + k[2]) / 2, (k[1] + k[3]) / 2], a = (+w || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a); return kbR(k).map(p => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co]); };
function wvSVG(fl, Y, fs) {
  let g = '', lab = ''; const P2 = p => p[0].toFixed(2) + ',' + Y(p[1]).toFixed(2), o = PW.outer, sw = N => N.map(p => [p[1], p[0]]);
  for (const u of fl.units) {
    for (const r of u.rooms || []) { g += `<polygon points="${r.poly.map(P2).join(' ')}" fill="${r.t === 'zi' ? '#fff' : r.t === 'red' ? '#ececec' : r.t === 'ku' ? '#f7f2e6' : '#dfeaf0'}" stroke="#111" stroke-width="0.12" stroke-linejoin="miter"/>`;
      const [cx, cy] = centroid(r.poly); lab += r.t === 'zi' || r.t === 'ku' ? `<text x="${cx.toFixed(2)}" y="${(Y(cy) + fs * 0.25).toFixed(2)}" font-size="${fs * 0.7}" text-anchor="middle" fill="#222">${r.t === 'ku' ? 'Küche' : 'Zi'} ${f1(r.A)} m²</text>` : `<text x="${cx.toFixed(2)}" y="${(Y(cy) + fs * 0.2).toFixed(2)}" font-size="${fs * 0.52}" text-anchor="middle" fill="#345">${WVN[r.t]}<tspan x="${cx.toFixed(2)}" dy="${(fs * 0.62).toFixed(2)}">${f1(r.A)} m²</tspan></text>`;
      if (r.door) { const [x, y] = r.door, d0 = r.dd || [1, 0], dd = r.dsp ? [-d0[0], -d0[1]] : d0; let n = [-dd[1], dd[0]]; if ((cx - x) * n[0] + (cy - y) * n[1] < 0) n = [-n[0], -n[1]];
        const h = [x - 0.42 * dd[0], y - 0.42 * dd[1]], e = [x + 0.42 * dd[0], y + 0.42 * dd[1]], t = [h[0] + n[0] * 0.84, h[1] + n[1] * 0.84], c2 = [e[0] + n[0] * 0.84, e[1] + n[1] * 0.84];
        g += `<line x1="${h[0].toFixed(2)}" y1="${Y(h[1]).toFixed(2)}" x2="${e[0].toFixed(2)}" y2="${Y(e[1]).toFixed(2)}" stroke="#fff" stroke-width="0.17"/><path d="M${P2(h)} L${P2(t)} Q${P2(c2)} ${P2(e)}" fill="none" stroke="#555" stroke-width="0.03"/>`; } }
    for (const kt of u.kits || []) { const k = kt.k, q = k[2] - k[0] >= k[3] - k[1]; g += `<g${kt.w ? ` transform="rotate(${(-kt.w).toFixed(2)} ${((k[0] + k[2]) / 2).toFixed(2)} ${Y((k[1] + k[3]) / 2).toFixed(2)})"` : ''}><rect x="${k[0].toFixed(2)}" y="${Y(k[3]).toFixed(2)}" width="${(k[2] - k[0]).toFixed(2)}" height="${(k[3] - k[1]).toFixed(2)}" fill="#d9d4c8" stroke="#555" stroke-width="0.03"/>`;
      for (let t = (q ? k[0] : k[1]) + 0.6; t < (q ? k[2] : k[3]) - 0.15; t += 0.6) g += q ? `<line x1="${t.toFixed(2)}" y1="${Y(k[1]).toFixed(2)}" x2="${t.toFixed(2)}" y2="${Y(k[3]).toFixed(2)}" stroke="#555" stroke-width="0.03"/>` : `<line x1="${k[0].toFixed(2)}" y1="${Y(t).toFixed(2)}" x2="${k[2].toFixed(2)}" y2="${Y(t).toFixed(2)}" stroke="#555" stroke-width="0.03"/>`; g += '</g>'; }
  }
  return [g, lab];
}
/* Räume von Hand: ov = {sig, p: {Raum: [[x, y], …]}, d: {Raum: [dx0, dy0, dx1, dy1]}, x: {Raum: 1}, n: [{t, p, d}], k: [x0, y0, x1, y1], t: {Raum: [x, y]}}.
   p ersetzt den Umriss eines Raums durch ein frei gezeichnetes Polygon (auf die Wohnung zugeschnitten), d verschiebt die Seiten des Raumrechtecks
   (ältere Stände), x entfernt einen Raum, n fügt Räume hinzu (d: Lage der Tür), k setzt das Küchenmöbel, t setzt die Tür eines Raums an die Wand beim Punkt. Gilt nur, solange die automatische Einteilung dieselbe
   ist (sig), sonst würden die Änderungen auf andere Räume treffen. Jeder Raum trägt seinen Schlüssel (key): Index der Automatik oder n0, n1, … */
const wvSig = u => u.sig || u.rooms.map(r => r.t + (r.r0 || r.r).map(v => v.toFixed(1)).join(',')).join(';');
function wvAnpassen(u, ov) {
  (u.rooms || []).forEach((r, i) => { r.key = String(i); }); u.kits = u.kit ? [{k: u.kit, w: 0, key: 'a'}] : [];
  if (!ov || !u.rooms || ov.sig !== wvSig(u)) return; const P0 = inset(u.poly, PW.unit / 2); if (!P0) return; u.sig = ov.sig;
  const zuschnitt = pl => { const q = clipPoly(pl, P0).sort((a, b) => area(b) - area(a))[0]; if (!q || area(q) < 1) return null;
    // von Hand gesetzte Ecken auf einer geraden Wand behalten (der Zuschnitt entfernt sie sonst)
    for (const v of pl) { if (q.some(c => Math.hypot(c[0] - v[0], c[1] - v[1]) < 0.05)) continue; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2 : -1; if (t > 0 && t < 1 && Math.hypot(a[0] + dx * t - v[0], a[1] + dy * t - v[1]) < 0.02) { q.splice(i + 1, 0, [v[0], v[1]]); break; } } }
    return q; };
  // Tür an die Innenwand des Umrisses setzen, die dem Bezugspunkt am nächsten liegt
  const tuer = (rm, q, ref) => { let best = null; q.forEach((a, i) => { const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.1) return; const e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.max(0.5, Math.min(L - 0.5, (ref[0] - a[0]) * e[0] + (ref[1] - a[1]) * e[1])), p = [a[0] + e[0] * t, a[1] + e[1] * t];
      const o1 = [p[0] + e[1] * 0.3, p[1] - e[0] * 0.3], o2 = [p[0] - e[1] * 0.3, p[1] + e[0] * 0.3], aus = pip(o1, q) ? o2 : o1; if (!pip(aus, P0)) return; const d = Math.hypot(p[0] - ref[0], p[1] - ref[1]); if (!best || d < best.d) best = {d, p, e}; });
    rm.door = best ? best.p : null; rm.dd = best ? best.e : null; };
  // von Hand gesetzte Tür: an die Wand des Raums, die dem Punkt am nächsten liegt
  const tuerFest = (rm, ref) => { if (!Array.isArray(ref)) return; let best = null; const q = rm.poly; q.forEach((a, i) => { const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.95) return; const e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.max(0.45, Math.min(L - 0.45, (ref[0] - a[0]) * e[0] + (ref[1] - a[1]) * e[1])), p = [a[0] + e[0] * t, a[1] + e[1] * t], d = Math.hypot(p[0] - ref[0], p[1] - ref[1]); if (!best || d < best.d) best = {d, p, e}; });
    if (best) { rm.door = best.p; rm.dd = best.e; } };
  for (const ri in ov.d || {}) { const rm = u.rooms[ri], d = ov.d[ri]; if (!rm || !d) continue; const r0 = rm.r, r = r0.map((v, i) => v + (+d[i] || 0)); if (r[2] - r[0] < 0.9 || r[3] - r[1] < 0.9) continue;
    const q = clipPoly(kbR(r), P0).sort((a, b) => area(b) - area(a))[0]; if (!q || area(q) < 1) continue;
    if (rm.door) { let [x, y] = rm.door; if (Math.abs(y - r0[1]) < 0.3) y = r[1]; else if (Math.abs(y - r0[3]) < 0.3) y = r[3]; rm.door = [Math.max(r[0] + 0.5, Math.min(r[2] - 0.5, x)), y]; }
    rm.r0 = r0; rm.r = r; rm.poly = q; rm.A = area(q) * 0.95; }
  for (const ri in ov.p || {}) { const rm = u.rooms[ri], pl = ov.p[ri]; if (!rm || !Array.isArray(pl) || pl.length < 3) continue; const q = zuschnitt(pl); if (!q) continue;
    if (rm.door) tuer(rm, q, rm.door);
    rm.r0 = rm.r0 || rm.r; rm.r = bbox(q); rm.poly = q; rm.A = area(q) * 0.95; }
  if (Array.isArray(ov.k) && ov.k.length === 4 && ov.k.every(Number.isFinite)) u.kit = ov.k.slice();
  // Kücheneinrichtung: Drehwinkel (kw), entfernt (kx), weitere Möbel (kn: [{k, w}])
  if (ov.kx) u.kit = null; u.kits = u.kit ? [{k: u.kit, w: +ov.kw || 0, key: 'a'}] : [];
  (ov.kn || []).forEach((o, i) => { if (o && Array.isArray(o.k) && o.k.length === 4 && o.k.every(Number.isFinite)) u.kits.push({k: o.k.slice(), w: +o.w || 0, key: 'n' + i}); });
  const ref = u.lab || centroid(P0);
  (ov.n || []).forEach((nr, i) => { if (!nr || !WVN[nr.t] || !Array.isArray(nr.p) || nr.p.length < 3) return; const q = zuschnitt(nr.p); if (!q) return; const rm = {t: nr.t, key: 'n' + i, r: bbox(q), poly: q, A: area(q) * 0.95, door: null, neu: true}; rm.r0 = rm.r; tuer(rm, q, ref); tuerFest(rm, nr.d); u.rooms.push(rm); });
  for (const key in ov.t || {}) { const rm = u.rooms[key]; if (rm && rm.key === key) tuerFest(rm, ov.t[key]); }
  for (const rm of u.rooms) if ((ov.ts || {})[rm.key]) rm.dsp = true; // Türanschlag gespiegelt
  for (const key in ov.ty || {}) { const rm = u.rooms.find(r => r.key === key); if (rm && WVN[ov.ty[key]]) rm.t = ov.ty[key]; } // Nutzung des Raums von Hand
  if (ov.x) u.rooms = u.rooms.filter(r => !ov.x[r.key]);
  const nz = u.rooms.filter(r => r.t === 'zi').length; u.zi = nz + 1.5; u.k = nz;
  u.liv = Math.max(0, u.A - u.rooms.reduce((a, r) => a + r.A / 0.95, 0)); u.flags = u.flags.filter(f => !/Zimmer (unter|über)|Wohnraum knapp|Zimmer möglich|keine Nasszelle/.test(f));
  if (u.soll && u.zi < u.soll) u.flags.push(`nur ${f1(u.zi)} statt ${f1(u.soll)} Zimmer möglich`);
  const kl = u.rooms.filter(r => r.t === 'zi' && r.A < 11.5).length; if (kl) u.flags.push(kl + ' Zimmer unter 12 m²'); const gr = u.rooms.filter(r => r.t === 'zi' && r.A > 18.05).length; if (gr) u.flags.push(gr + ' Zimmer über 18 m²'); if (u.liv < 24 && u.A > 45) u.flags.push('Wohnraum knapp'); if (!u.rooms.some(r => r.t === 'bad' || r.t === 'du')) u.flags.push('keine Nasszelle');
}
/* Raumstempel der Wohnung (Name, Fläche, Wohnraum): Lage im freien Wohnraum, ohne Zimmer, Nasszellen, Küche und andere Stempel zu überdecken.
   Bleibt an der bisherigen Stelle, wenn sie frei ist; sonst die freieste Stelle in der Nähe. */
function wvStempel(fl, fs, mitZimmer) {
  const w = fs * 7.4, h0 = fs * 1.6, h1 = fs * 2.3, gesetzt = [], inR = (p, r) => p[0] > r[0] && p[0] < r[2] && p[1] > r[1] && p[1] < r[3];
  for (const u of fl.units) { if (!u.lab) continue; const reg = u.polys.map(p => inset(p, PW.unit / 2)).filter(Boolean), rooms = mitZimmer ? (u.rooms || []) : [], kit = mitZimmer ? u.kit : null; if (!reg.length) { u.stempel = u.lab; continue; }
    const straf = c => { let s = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const p = [c[0] - w / 2 + w * i / 6, c[1] - h1 + (h0 + h1) * j / 3]; if (!reg.some(q => pip(p, q))) s += 3; else if (rooms.some(r => pip(p, r.poly)) || (kit && inR(p, kit))) s += 2; if (gesetzt.some(r => inR(p, r))) s += 2; } return s; };
    let best = {c: u.lab, s: straf(u.lab), d: 0};
    if (best.s) { const B = reg.map(bbox), x0 = Math.min(...B.map(b => b[0])), y0 = Math.min(...B.map(b => b[1])), x1 = Math.max(...B.map(b => b[2])), y1 = Math.max(...B.map(b => b[3]));
      for (let x = x0 + 0.4; x < x1; x += 0.4) for (let y = y0 + 0.4; y < y1; y += 0.4) { const c = [x, y], s = straf(c), d = Math.hypot(x - u.lab[0], y - u.lab[1]); if (s < best.s || (s === best.s && d < best.d && best.c !== u.lab)) best = {c, s, d}; } }
    u.stempel = best.c; gesetzt.push([best.c[0] - w / 2, best.c[1] - h1, best.c[0] + w / 2, best.c[1] + h0]); }
}
/* Fenster als eigener Schritt nach der Raumeinteilung: je Fassadenstück (Kante des Geschossumrisses) parallel zur Wand, auch wenn sie schräg steht.
   Zimmer bekommen ein Fenster in der Mitte ihrer Fassade, der Wohnraum eine Reihe. Liefert Vierecke in der Aussenwand. */
function wvFenster(fl) {
  const out = [], N = fl.N, o = PW.outer, ein = 0.35 + PW.unit / 2, st = 0.25;
  for (let i = 0; i < N.length; i++) { const p = N[i], q = N[(i + 1) % N.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1.2) continue;
    const e = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; let n = [e[1], -e[0]]; if (pip([(p[0] + q[0]) / 2 + n[0] * 0.2, (p[1] + q[1]) / 2 + n[1] * 0.2], N)) n = [-n[0], -n[1]]; // n zeigt nach aussen
    const K = Math.floor(L / st), wo = k => { const s0 = (k + 0.5) * st, pt = [p[0] + e[0] * s0 - n[0] * ein, p[1] + e[1] * s0 - n[1] * ein]; for (let ui = 0; ui < fl.units.length; ui++) { const u = fl.units[ui]; if (!u.rooms || !u.polys.some(g => pip(pt, g))) continue; const ri = u.rooms.findIndex(r => pip(pt, r.poly)); return ri >= 0 ? (u.rooms[ri].t === 'zi' ? ui + ':' + ri : null) : (u.liv != null ? ui + ':w' : null); } return null; };
    const setze = (a, b) => out.push([[p[0] + e[0] * a, p[1] + e[1] * a], [p[0] + e[0] * b, p[1] + e[1] * b], [p[0] + e[0] * b + n[0] * o, p[1] + e[1] * b + n[1] * o], [p[0] + e[0] * a + n[0] * o, p[1] + e[1] * a + n[1] * o]]);
    let k0 = 0, cur = K ? wo(0) : null;
    for (let k = 1; k <= K; k++) { const w = k < K ? wo(k) : '#'; if (w === cur) continue;
      if (cur) { const a = k0 * st, b = k * st, l = b - a;
        if (cur.endsWith(':w')) { if (l > 1.6) { const m = Math.max(1, Math.round(l / 3.2)), d = l / m; for (let j = 0; j < m; j++) setze(a + d * j + d * 0.15, a + d * (j + 1) - d * 0.15); } }
        else if (l >= 1.5) { const f = Math.max(1, l * 0.56), mm = (a + b) / 2; setze(mm - f / 2, mm + f / 2); } }
      k0 = k; cur = w; }
  }
  return out;
}
function kbSVG(id, F, fl, opt = {}) {
  const L = F.L, D = F.D, fs = Math.max(L, D, 18) / 58, m = fs * 5, Y = y => D - y;
  const pts = r => r.map(p => p[0].toFixed(2) + ',' + Y(p[1]).toFixed(2)).join(' '), poly = (r, fill, ex = '') => `<polygon points="${pts(r)}" fill="${fill}" ${ex}/>`;
  const ln = (a, b, w, c = '#000') => `<line x1="${a[0].toFixed(2)}" y1="${Y(a[1]).toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${Y(b[1]).toFixed(2)}" stroke="${c}" stroke-width="${w}"/>`;
  const rc = (r, fill, sc = 'none', sw = 0) => `<rect x="${r[0].toFixed(2)}" y="${Y(r[3]).toFixed(2)}" width="${(r[2] - r[0]).toFixed(2)}" height="${(r[3] - r[1]).toFixed(2)}" fill="${fill}" stroke="${sc}" stroke-width="${sw}"/>`;
  let g = '', lab = '';
  if (opt.ghost) g += poly(opt.ghost, '#f7f7f7', `stroke="#777" stroke-width="0.08" stroke-dasharray="0.4 0.25"`);
  g += poly(fl.R, '#111') + poly(fl.N, opt.empty ? '#fff' : '#111');
  if (fl.ug) { g += poly(fl.N, fl.Awohn > 0.5 ? UG_FARBE.wohnen : UG_FARBE.keller); }
  const TINT = ['#fbf7ee', '#f1f6fa', '#f6f3fa', '#f0f7f1', '#fbf2f0'];
  if (!opt.empty) fl.units.forEach((u, i) => { for (const p of u.polys) { const q = inset(p, PW.unit / 2); if (q) g += poly(q, TINT[i % TINT.length]); } });
  if (!opt.empty) wvStempel(fl, fs, opt.zimmer !== false);
  if (!opt.empty && opt.zimmer !== false) { const wv = wvSVG(fl, Y, fs); g += wv[0]; lab += wv[1]; }
  if (!opt.empty && opt.zimmer !== false && opt.fenster) for (const w of fl.fenster || (fl.fenster = wvFenster(fl))) g += poly(w, '#fff', 'stroke="#111" stroke-width="0.04"') + ln([(w[0][0] + w[3][0]) / 2, (w[0][1] + w[3][1]) / 2], [(w[1][0] + w[2][0]) / 2, (w[1][1] + w[2][1]) / 2], 0.04, '#111');
  // Zimmer und Nasszellen als Polygone zum Bearbeiten: Fläche (verschieben), jede Wand (quer verschieben) und jede Ecke (frei ziehen)
  if (opt.zwand && !opt.empty && opt.zimmer !== false) fl.units.forEach((u, ui) => (u.rooms || []).forEach((rm, ri) => { const q = rm.poly, n = q.length;
    let h = `<g class="zr" data-u="${ui}" data-r="${ri}"><polygon class="zpoly" points="${pts(q)}" fill="#00ce00" fill-opacity="0" style="cursor:move"><title>Raum ziehen: verschieben · Wand ziehen: Wand verschieben · Ecke ziehen: Form ändern · Rechtsklick auf Wand: neue Ecke, auf Ecke: Ecke löschen</title></polygon>`;
    q.forEach((a, i) => { const c = q[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1]; if (Math.hypot(dx, dy) < 0.15) return; const w = ((Math.atan2(-dy, dx) * 180 / Math.PI) % 180 + 180) % 180, cu = w < 22.5 || w >= 157.5 ? 'ns-resize' : w < 67.5 ? 'nwse-resize' : w < 112.5 ? 'ew-resize' : 'nesw-resize';
      h += `<line class="zwand" data-s="${i}" x1="${a[0].toFixed(2)}" y1="${Y(a[1]).toFixed(2)}" x2="${c[0].toFixed(2)}" y2="${Y(c[1]).toFixed(2)}" stroke="#00ce00" stroke-opacity="0" stroke-width="0.4" style="cursor:${cu}"/>`; });
    q.forEach((a, i) => { h += `<circle class="zeck" data-v="${i}" cx="${a[0].toFixed(2)}" cy="${Y(a[1]).toFixed(2)}" r="0.2" fill="#fff" stroke="#00ce00" stroke-width="0.07" style="cursor:crosshair"/>`; });
    if (rm.door) h += `<circle class="ztuer" cx="${rm.door[0].toFixed(2)}" cy="${Y(rm.door[1]).toFixed(2)}" r="0.42" fill="#00ce00" fill-opacity="0" style="cursor:grab"><title>Tür ziehen: der Wand entlang oder an eine andere Wand des Raums · Doppelklick: Türanschlag spiegeln</title></circle>`;
    g += h + '</g>'; }));
  // Küchenmöbel: Fläche (verschieben, Doppelklick dreht um 90°) und beide Enden (Länge ändern)
  if (opt.zwand && !opt.empty && opt.zimmer !== false) fl.units.forEach((u, ui) => (u.kits || []).forEach((kt, ki) => { const k = kt.k, cx = (k[0] + k[2]) / 2, cy = (k[1] + k[3]) / 2, gew = opt.ksel && opt.ksel.u === ui && opt.ksel.k === ki; const q = k[2] - k[0] >= k[3] - k[1], en = e => q ? [e ? k[2] - 0.22 : k[0] - 0.08, k[1], e ? k[2] + 0.08 : k[0] + 0.22, k[3]] : [k[0], e ? k[3] - 0.22 : k[1] - 0.08, k[2], e ? k[3] + 0.08 : k[1] + 0.22];
    const R = (r, cls, ex) => `<rect class="${cls}" x="${r[0].toFixed(2)}" y="${Y(r[3]).toFixed(2)}" width="${(r[2] - r[0]).toFixed(2)}" height="${(r[3] - r[1]).toFixed(2)}" ${ex}/>`;
    const gr = q ? [cx, k[3] + 0.9] : [k[2] + 0.9, cy], ga = q ? [cx, k[3]] : [k[2], cy];
    g += `<g class="zk${gew ? ' sel' : ''}" data-u="${ui}" data-k="${ki}"${kt.w ? ` transform="rotate(${(-kt.w).toFixed(2)} ${cx.toFixed(2)} ${Y(cy).toFixed(2)})"` : ''}>${R(k, 'zkf', `fill="#00ce00" fill-opacity="${gew ? 0.25 : 0}" style="cursor:move"`).replace('/>', '><title>Küche ziehen: verschieben · an einem Ende ziehen: Länge ändern · anklicken: wählen und am grünen Punkt drehen · Doppelklick: um 90° drehen</title></rect>')}${[0, 1].map(e => R(en(e), 'zkend', `data-e="${e}" fill="#00ce00" fill-opacity="0" style="cursor:${q ? 'ew-resize' : 'ns-resize'}"`)).join('')}${gew ? `<line x1="${ga[0].toFixed(2)}" y1="${Y(ga[1]).toFixed(2)}" x2="${gr[0].toFixed(2)}" y2="${Y(gr[1]).toFixed(2)}" stroke="#00ce00" stroke-width="0.07"/><circle class="zkdreh" cx="${gr[0].toFixed(2)}" cy="${Y(gr[1]).toFixed(2)}" r="0.3" fill="#fff" stroke="#00ce00" stroke-width="0.1" style="cursor:grab"><title>Ziehen zum Drehen, rastet parallel zu den Fassaden ein (Alt: frei)</title></circle>` : ''}</g>`; }));
  if (opt.wand && !opt.empty) (fl.walls || []).forEach((w, wi) => { const q = w.ax === 'y', f = w.t === 's' || w.mitte ? 0.5 : 0.3, mx = w.a[0] + (w.b[0] - w.a[0]) * f, my = w.a[1] + (w.b[1] - w.a[1]) * f, len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), fe = 1 - Math.min(0.25, 0.7 / Math.max(0.1, len)), ex = w.a[0] + (w.b[0] - w.a[0]) * fe, ey = w.a[1] + (w.b[1] - w.a[1]) * fe;
    let griff = null; const ecken = w.pts && w.pts.length; if (ecken) { let bl = -1; const l = [w.a, ...w.pts, w.b]; for (let j = 0; j + 1 < l.length; j++) { const d = Math.hypot(l[j + 1][0] - l[j][0], l[j + 1][1] - l[j][1]); if (d > bl) { bl = d; griff = [(l[j][0] + l[j + 1][0]) / 2, (l[j][1] + l[j + 1][1]) / 2, Math.abs(l[j + 1][1] - l[j][1]) < Math.abs(l[j + 1][0] - l[j][0])]; } } }
    const gx = griff ? griff[0] : mx, gy = griff ? griff[1] : my, pkA = w.pk ? ` data-pk="${w.pk}" data-a="${w.a[0].toFixed(3)},${w.a[1].toFixed(3)}" data-b="${w.b[0].toFixed(3)},${w.b[1].toFixed(3)}"${w.pt0 && w.pt0.length ? ` data-p0='${JSON.stringify(w.pt0)}'` : ''}` : '';
    const li = ex => ecken ? `<polyline points="${pts([w.a, ...w.pts, w.b])}" fill="none" stroke="#00ce00" ${ex}/>` : `<line data-lid="wl${wi}" x1="${w.a[0].toFixed(2)}" y1="${Y(w.a[1]).toFixed(2)}" x2="${w.b[0].toFixed(2)}" y2="${Y(w.b[1]).toFixed(2)}" stroke="#00ce00" ${ex}/>`;
    g += `<g class="wand" data-wt="${w.t}" data-wi="${w.i}"${pkA} data-ax="${q ? 'y' : 'x'}" style="cursor:${q ? 'ns-resize' : 'ew-resize'}"><title>Trennwand: am eckigen Griff verschieben${w.pk ? ' · Rechtsklick auf die Linie: neue Ecke' : ''} · Rechtsklick auf den Griff: Wand entfernen</title>${li('stroke-opacity="0" stroke-width="0.9"')}${li('stroke-width="0.07" stroke-dasharray="0.35 0.25"')}<rect x="${(gx - (q ? 0.55 : 0.22)).toFixed(2)}" y="${(Y(gy) - (q ? 0.22 : 0.55)).toFixed(2)}" width="${q ? 1.1 : 0.44}" height="${q ? 0.44 : 1.1}" rx="0.15" fill="#fff" stroke="#00ce00" stroke-width="0.12"/></g>`;
    if (w.pk) for (const [en, v] of [['k', w.a], ['f', w.b]]) g += `<g class="wanker" data-pk="${w.pk}" data-wi="${w.i}" data-end="${en}"><circle cx="${v[0].toFixed(2)}" cy="${Y(v[1]).toFixed(2)}" r="0.3" fill="#00ce00" stroke="#fff" stroke-width="0.1" style="cursor:grab"><title>${en === 'k' ? 'Ansatzpunkt am Treppenhaus: rund um das Treppenhaus schieben' : 'Ansatzpunkt an der Fassade: der Fassade entlang schieben'}</title></circle></g>`;
    if (!w.pk && w.tk && len > 1.5) g += `<g class="wand" data-wt="${w.tk}" data-wi="${w.i}" data-ax="${q ? 'y' : 'x'}" data-ln="wl${wi}" style="cursor:${q ? 'ns-resize' : 'ew-resize'}"><title>Wandende an der Fassade ziehen: Wand schräg stellen</title><circle cx="${ex.toFixed(2)}" cy="${Y(ey).toFixed(2)}" r="0.34" fill="#fff" stroke="#00ce00" stroke-width="0.12"/></g>`; 
    if (ecken) w.pts.forEach((v, j) => { g += `<g class="wecke"${pkA} data-wi="${w.i}" data-j="${j}"><circle cx="${v[0].toFixed(2)}" cy="${Y(v[1]).toFixed(2)}" r="0.28" fill="#fff" stroke="#00ce00" stroke-width="0.1" style="cursor:crosshair"><title>Ecke ziehen: Form der Trennwand ändern · Rechtsklick: Ecke löschen</title></circle></g>`; }); });
  fl.cores.forEach((c, ci) => { g += `<g class="kern" data-kern="${ci}" style="cursor:move">`;
    if (!c.kb) { g += rc([c.x0, c.y0, c.x1, c.y1], '#fff', '#111', 0.2); g += '</g>'; return; }
    g += `<g${c.rot ? ` transform="rotate(${(-c.rot).toFixed(2)} ${c.rc[0].toFixed(2)} ${Y(c.rc[1]).toFixed(2)})"` : ''}>`;
    for (const p of c.parts) g += rc(p, '#111');
    for (const e of c.els) {
      const r = e.r;
      if (e.t === 'hall') g += rc(r, '#f6dede');
      else if (e.t === 'land' || e.t === 'gap') g += rc(r, '#fff');
      else if (e.t === 'lift') g += rc(r, '#111') + rc([r[0] + 0.15, r[1] + 0.15, r[2] - 0.15, r[3] - 0.15], '#fff') + ln([r[0] + 0.15, r[1] + 0.15], [r[2] - 0.15, r[3] - 0.15], 0.03, '#555') + ln([r[0] + 0.15, r[3] - 0.15], [r[2] - 0.15, r[1] + 0.15], 0.03, '#555');
      else if (e.t === 'run') { g += rc(r, '#fff', '#111', 0.04); const nT = Math.max(1, e.n);
        if (e.ax === 'x') { for (let i = 1; i < nT; i++) { const x = r[0] + (r[2] - r[0]) * i / nT; g += ln([x, r[1]], [x, r[3]], 0.025, '#333'); } const ym = (r[1] + r[3]) / 2, a = e.d > 0 ? r[0] : r[2], b = e.d > 0 ? r[2] : r[0], s = e.d > 0 ? 1 : -1; g += ln([a + s * 0.1, ym], [b - s * 0.1, ym], 0.03, '#555') + ln([b - s * 0.1, ym], [b - s * 0.4, ym + 0.18], 0.03, '#555') + ln([b - s * 0.1, ym], [b - s * 0.4, ym - 0.18], 0.03, '#555'); }
        else { for (let i = 1; i < nT; i++) { const y = r[1] + (r[3] - r[1]) * i / nT; g += ln([r[0], y], [r[2], y], 0.025, '#333'); } const xm = (r[0] + r[2]) / 2, a = e.d > 0 ? r[1] : r[3], b = e.d > 0 ? r[3] : r[1], s = e.d > 0 ? 1 : -1; g += ln([xm, a + s * 0.1], [xm, b - s * 0.1], 0.03, '#555') + ln([xm, b - s * 0.1], [xm + 0.18, b - s * 0.4], 0.03, '#555') + ln([xm, b - s * 0.1], [xm - 0.18, b - s * 0.4], 0.03, '#555'); } }
    }
    g += '</g>';
    if (opt.sel === ci) g += `<line x1="${c.cx.toFixed(2)}" y1="${Y(c.bb[3]).toFixed(2)}" x2="${c.cx.toFixed(2)}" y2="${(Y(c.bb[3]) - 1.3).toFixed(2)}" stroke="#00ce00" stroke-width="0.1"/><circle class="kdreh" data-kern="${ci}" data-cx="${c.cx.toFixed(2)}" data-cy="${Y(c.cy).toFixed(2)}" cx="${c.cx.toFixed(2)}" cy="${(Y(c.bb[3]) - 1.3).toFixed(2)}" r="0.55" fill="#fff" stroke="#00ce00" stroke-width="0.16" style="cursor:grab"><title>Ziehen zum Drehen</title></circle><rect x="${(c.bb[0] - 0.15).toFixed(2)}" y="${(Y(c.bb[3]) - 0.15).toFixed(2)}" width="${(c.bb[2] - c.bb[0] + 0.3).toFixed(2)}" height="${(c.bb[3] - c.bb[1] + 0.3).toFixed(2)}" fill="none" stroke="#00ce00" stroke-width="0.18"/>`;
    g += '</g>';
    if (opt.sel === ci && !c.rot && c.dim) for (const [sd, x, y, q] of [['l', c.bb[0], c.cy, 0], ['r', c.bb[2], c.cy, 0], ['b', c.cx, c.bb[1], 1], ['t', c.cx, c.bb[3], 1]])
      g += `<rect class="kgr" data-kern="${ci}" data-side="${sd}" x="${(x - (q ? 0.55 : 0.2)).toFixed(2)}" y="${(Y(y) - (q ? 0.2 : 0.55)).toFixed(2)}" width="${q ? 1.1 : 0.4}" height="${q ? 0.4 : 1.1}" rx="0.12" fill="#fff" stroke="#00ce00" stroke-width="0.14" style="cursor:${q ? 'ns-resize' : 'ew-resize'}"><title>Ziehen: Treppenhaus breiter oder tiefer machen (nicht kleiner als die Mindestmasse)</title></rect>`;
  });
  // Balkone und Loggien: aussen eine dünne Platte, innerhalb der Fassade offen zur Fassade und gegen die Wohnung eine Wand
  for (const b of fl.balkon || []) { for (const q of b.out) g += poly(q, '#f1f4f8', 'stroke="#111" stroke-width="0.05"');
    for (const q of b.inn) { g += poly(q, '#f1f4f8'); q.forEach((a, i) => { const c = q[(i + 1) % q.length]; if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 0.05) return; const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; let dR = 1e9; fl.R.forEach((v, j) => { dR = Math.min(dR, ptSegD(m, v, fl.R[(j + 1) % fl.R.length])); });
        g += `<line x1="${a[0].toFixed(2)}" y1="${Y(a[1]).toFixed(2)}" x2="${c[0].toFixed(2)}" y2="${Y(c[1]).toFixed(2)}" stroke="#111" stroke-width="${dR < 0.06 ? 0.05 : 0.22}" stroke-linecap="${dR < 0.06 ? 'butt' : 'square'}"/>`; }); }
    const gr = [...b.inn, ...b.out].sort((p, q) => area(q) - area(p))[0]; if (gr) { const c = centroid(gr); lab += `<text x="${c[0].toFixed(2)}" y="${Y(c[1]).toFixed(2)}" font-size="${(fs * 0.7).toFixed(2)}" text-anchor="middle" fill="#234">${b.name}<tspan x="${c[0].toFixed(2)}" dy="${(fs * 0.85).toFixed(2)}">${f1(b.A)} m²</tspan></text>`; } }
  // Keller: hangseitige Zone im Erdgeschoss oder im Untergeschoss, in eigener Farbe
  if (fl.keller && fl.keller.length && (fl.ug || !opt.empty)) { const zs = fl.keller.flatMap(q => clipPoly(q, fl.N)).filter(q => area(q) > 0.3), gr = zs.slice().sort((p, q) => area(q) - area(p))[0];
    for (const q of zs) g += poly(q, UG_FARBE.keller, fl.ug && !(fl.Awohn > 0.5) ? '' : `stroke="#111" stroke-width="0.2"`);
    if (gr) { const c = centroid(gr); lab += `<text x="${c[0].toFixed(2)}" y="${Y(c[1]).toFixed(2)}" font-size="${(fs * 0.8).toFixed(2)}" text-anchor="middle" fill="${UG_FARBE.text}">Keller<tspan x="${c[0].toFixed(2)}" dy="${(fs * 0.95).toFixed(2)}">${f0(fl.Akeller)} m²</tspan></text>`; }
    if (fl.ug && fl.Awohn > 0.5) { const rest = zs.reduce((l, z) => l.flatMap(q => diffPoly(q, z)), [fl.N]).sort((p, q) => area(q) - area(p))[0]; if (rest) { const c = centroid(rest); lab += `<text x="${c[0].toFixed(2)}" y="${Y(c[1]).toFixed(2)}" font-size="${(fs * 0.8).toFixed(2)}" text-anchor="middle" fill="#3d4a2a">Wohn- oder Arbeitsräume<tspan x="${c[0].toFixed(2)}" dy="${(fs * 0.95).toFixed(2)}">${f0(fl.Awohn)} m²</tspan></text>`; } } }
  // Hauseingang: Verkehrsfläche, zur Fassade und zum Treppenhaus offen, gegen die Wohnungen eine Trennwand
  for (const z of fl.zugang || []) { if (!z.poly) continue; const c = centroid(z.licht);
    g += poly(z.licht, '#fff3c4') + z.auf.map(o => poly(o.r, '#fff3c4')).join('');
    lab += `<text x="${c[0].toFixed(2)}" y="${Y(c[1]).toFixed(2)}" font-size="${(fs * 0.78).toFixed(2)}" text-anchor="middle" fill="#7a5c00">Hauseingang<tspan x="${c[0].toFixed(2)}" dy="${(fs * 0.95).toFixed(2)}">${f1(z.A)} m²</tspan></text>`; }
  for (const u of opt.empty ? [] : fl.units) {
    if (u.door) g += `<circle cx="${u.door[0].toFixed(2)}" cy="${Y(u.door[1]).toFixed(2)}" r="0.3" fill="${u.zug === 'ok' ? '#fff' : '#fde9a8'}" stroke="#111" stroke-width="0.07"/><circle cx="${u.door[0].toFixed(2)}" cy="${Y(u.door[1]).toFixed(2)}" r="0.09" fill="#111"/>`;
    const [lx, ly] = u.stempel || u.lab, bad = u.zug === 'kein' || u.A < 35;
    lab += `<text x="${lx.toFixed(2)}" y="${(Y(ly) - fs * 0.5).toFixed(2)}" font-size="${fs * 1.05}" text-anchor="middle" font-weight="600" fill="${bad ? '#d00' : '#111'}">Whg ${u.tag}</text><text x="${lx.toFixed(2)}" y="${(Y(ly) + fs * 0.75).toFixed(2)}" font-size="${fs * 0.85}" text-anchor="middle" fill="#333">${f0(u.A)} m² · ${f1(u.soll || u.zi)} Zi</text><text x="${lx.toFixed(2)}" y="${(Y(ly) + fs * 1.85).toFixed(2)}" font-size="${fs * 0.72}" text-anchor="middle" fill="#666">${u.liv != null && opt.zimmer !== false ? 'Wohnen/Küche ' + f0(u.liv) + ' m²' : esc(u.ori)}</text>`;
  }
  if (fl.label) { const [lx, ly] = centroid(fl.N); lab += `<text x="${lx.toFixed(2)}" y="${(Y(ly) + fs * 2.2).toFixed(2)}" font-size="${fs * 0.75}" text-anchor="middle" fill="#444">${esc(fl.label)}</text>`; }
  g += lab + planDeco(F, fs);
  let vx0 = -m, vy0 = -fs * 3, vx1 = L + m, vy1 = D + m + fs * 3; for (const b of fl.balkon || []) for (const q of b.p) { vx0 = Math.min(vx0, q[0] - 0.8); vx1 = Math.max(vx1, q[0] + 0.8); vy0 = Math.min(vy0, Y(q[1]) - 0.8); vy1 = Math.max(vy1, Y(q[1]) + 0.8); }
  return `<svg id="${id}" viewBox="${vx0} ${vy0} ${vx1 - vx0} ${vy1 - vy0}" xmlns="http://www.w3.org/2000/svg" font-family="Inter, Arial, sans-serif" style="width:100%;max-height:100%;background:#fff">${g}</svg>`;
}

/* ---------- Neu: Grundriss aus dem Wohnungsmix ---------- */
let KB_H = 3; // Geschosshöhe für die Zahl der Steigungen
const WO = VS_WOHNUNGEN, GRC = new Map();
const grCcw = r => sarea(r) < 0 ? r.slice().reverse() : r;
/* Wohnungen eines Treppenhauses: Zonen um den Kern, Typen nach Fläche zugeordnet */
function grTeilen(G, seg, c, liste) {
  const n = Math.min(5, liste.length); if (!n) return [];
  const us = kbUnits(G, seg, c, n, liste.reduce((a, z) => a + WO.ziel(z), 0) / n), typ = WO.zuordnen(us.map(u => u.A), liste);
  us.forEach((u, i) => { u.soll = typ[i] || WO.typNachFlaeche(u.A); const h = WO.groesse(u.A, u.soll); if (h) u.flags.push(h); });
  return us;
}
/* Treppenhaus wählen: Typ, Lage, Anzahl und Stellung so, dass der Mix des Regelgeschosses möglichst gut aufgeht.
   fix {typ, lage: 'fassade' | 'lo' | 'hi' | 'mitte', n, off, dreh: 0 | 90 | 180 | 270, spiegel, dy, je: {Nr: {dx, dy, dreh, spiegel}} je Treppenhaus}: Vorgaben des Benutzers; more: Umrisse der übrigen Geschosse */
function grKern(F, ring, liste, fix, more) {
  const G = zpG(F, ring, false), W = G.W, Dd = G.y1 - G.y0, n = liste.length, lux = P.produkt === 'luxus', bil = P.produkt === 'preisguenstig';
  const nMin = WO.kerneMin(n), nMax = Math.max(nMin, Math.min(n, Math.floor(W / 9)));
  const nSegs = fix.n ? [Math.max(nMin, Math.min(n, fix.n))] : [...new Set([nMin, Math.round(W / 27), Math.ceil(n / 3)].map(v => Math.max(nMin, Math.min(v, nMax))))];
  const sk = 1 - G.A / Math.max(1, (G.x1 - G.x0) * (G.y1 - G.y0)), Gm = more.map(r => zpG(F, r, false));
  const POS = fix.lage === 'fassade' ? ['lo', 'hi'] : fix.lage === 'lo' || fix.lage === 'hi' ? [fix.lage] : fix.lage === 'mitte' ? ['in'] : ['lo', 'hi', 'in'];
  const build = (nSeg, typ, pos, o, off) => {
    const gruppen = WO.verteilen(liste, nSeg), ant = WO.anteile(gruppen); let x = G.x0;
    const segs = gruppen.map((g, i) => { const sx0 = x, sx1 = i === nSeg - 1 ? G.x1 : x + W * ant[i]; x = sx1; return {sx0, sx1, cx: (sx0 + sx1) / 2 + off * (sx1 - sx0), liste: g}; });
    const cores = segs.map(s => kbPlace(G, typ, s.cx, pos, o)); if (cores.some(c => !c)) return null;
    const units = segs.flatMap((s, i) => { const us = grTeilen(G, s, cores[i], s.liste); us.forEach(u => wvLayout(G, cores[i], u)); return us; }); if (!units.length) return null;
    const coreA = cores.reduce((s, c) => s + c.A, 0), share = coreA / G.A, sd = pos === 'in' ? null : pos;
    const k = {fit: (units.length === n ? 1 : 0.4) * segs.reduce((s, g) => s + (KBT[typ].fit[g.liste.length] || 0.1), 0) / nSeg, mix: WO.mixGuete(units.map(u => u.A), units.map(u => u.soll)),
      zimmer: units.reduce((s, u) => s + Math.min(1, u.zi / u.soll), 0) / units.length,
      eff: 1 - Math.max(0, Math.min(1, (share - 0.07) / 0.12)), tiefe: pos === 'in' ? 0.1 + 0.9 * Math.max(0, Math.min(1, (Dd - 12) / 2.5)) : 1 - 0.7 * Math.max(0, Math.min(1, (Dd - 12.5) / 3.5)),
      kontext: sd ? Math.max(0, Math.min(1, 0.75 - 0.55 * G.sun[sd] - (G.view[sd] ? 0.35 : 0) + (G.noise[sd] ? 0.35 : 0))) : 0.6,
      whg: units.reduce((s, u) => s + kbUQ(G, u), 0) / units.length, attika: Gm.length ? Gm.reduce((s, g) => s + (cores.every(c => kbIn(kbGeo(c), g.N) > 0.97) ? 1 : 0), 0) / Gm.length : 1, gen: KBT[typ].gen};
    const w = {fit: 3, mix: 4, zimmer: 4, eff: bil ? 3 : lux ? 1 : 2, tiefe: 2.5, kontext: 2.5, whg: 3, attika: 2, gen: lux ? 2 : 0};
    let sc = 0, ws = 0; for (const q in w) { sc += w[q] * k[q]; ws += w[q]; } sc = sc / ws * (k.attika < 1 ? 0.75 : 1) + (sk > 0.08 && (typ === 'U3' || typ === 'Z2S') ? 0.03 : 0);
    return {typ, pos, o, off, nSeg, segs, cores, sc, k, share, coreA: coreA / nSeg, side: sd ? kbDir(G.azS[sd]) : null, noise: sd && G.noise[sd]};
  };
  let all = [];
  for (const nSeg of nSegs) for (const typ in KBT) for (const pos of POS) {
    for (const swap of (typ[0] === 'E' || fix.quer ? [false, true] : [false])) for (const fy of (pos === 'in' ? [false, true] : [false])) for (const fx of (typ === 'Z2K' || typ === 'Z2A' || typ === 'U3' ? [false] : [false, true])) { const c = build(nSeg, typ, pos, {swap, fy, fx}, +fix.off || 0); if (c) all.push(c); }
  }
  all.sort((a, b) => b.sc - a.sc);
  const key = c => c.typ + '|' + (c.pos === 'in' ? 'mitte' : 'fassade'), pick = () => { const alts = [], seen = new Set(); for (const c of all) { if (seen.has(key(c))) continue; seen.add(key(c)); alts.push(c); if (alts.length >= 3) break; } return alts; };
  // Stellung des Treppenhauses längs verfeinern, damit grosse und kleine Wohnungen ihre Fläche bekommen
  if (fix.off == null) { for (const c of pick().concat(fix.typ ? all.filter(c => c.typ === fix.typ).slice(0, 1) : [])) for (const off of [-0.18, -0.09, 0.09, 0.18]) { const d = build(c.nSeg, c.typ, c.pos, c.o, off); if (d && d.sc > c.sc + 0.004) all.push(d); } all.sort((a, b) => b.sc - a.sc); }
  const alts = pick(); let ch = fix.typ ? all.find(c => c.typ === fix.typ) : alts[0]; if (!ch) ch = alts[0];
  if (!ch) return {none: true, cores: [], segs: [], alts: [], Dd, W, seiten: {lo: kbDir(G.azS.lo), hi: kbDir(G.azS.hi)}};
  if (!alts.includes(ch)) { const i = alts.findIndex(c => key(c) === key(ch)); if (i >= 0) alts[i] = ch; else alts.push(ch); }
  // Ausrichtung von Hand: drehen, spiegeln, quer verschieben; die Wohnungen folgen
  let manFail = false; const seiten = {lo: kbDir(G.azS.lo), hi: kbDir(G.azS.hi)};
  const je = fix.je || {};
  if (fix.dreh || fix.spiegel || fix.dy || Object.keys(je).length) {
    const cs2 = ch.segs.map((sg, i) => { const j = je[i] || {}, o2 = {...ch.o, r: ((+fix.dreh || 0) + (+j.dreh || 0)) % 360, m: !!fix.spiegel !== !!j.spiegel, dx: +j.dx || 0, dy: (+fix.dy || 0) + (+j.dy || 0), da: +j.da || 0, db: +j.db || 0}, c0 = kbPlace(G, ch.typ, sg.cx, ch.pos, o2); let c = c0;
      // vergrössertes Treppenhaus: hat es mittig keinen Platz, wächst es zur Seite, auf der Platz ist
      if (!c && (o2.da || o2.db)) { const m = Math.max(o2.da, o2.db) / 2; for (const [ax, ay] of [[m, 0], [-m, 0], [0, m], [0, -m], [m, m], [m, -m], [-m, m], [-m, -m]]) { c = kbPlace(G, ch.typ, sg.cx, ch.pos, {...o2, dx: o2.dx + ax, dy: o2.dy + ay}); if (c) break; } }
      if (!c) manFail = true; return c || ch.cores[i]; });
    ch = {...ch, cores: cs2};
  }
  return {...ch, Dd, W, seiten, manFail, frei: !fix.typ, alts: alts.map(c => ({typ: c.typ, pos: c.pos, nSeg: c.nSeg, note: Math.round(c.sc * 100), coreA: c.coreA, share: c.share, side: c.side, noise: c.noise, sel: c.typ === ch.typ && c.pos === ch.pos}))};
}
/* Ein Geschoss mit den gewählten Treppenhäusern. liste: Mix dieses Geschosses oder null (so viele Wohnungen, wie Platz haben) */
function grFloor(F, K, ring, liste, opt) {
  const G = zpG(F, ring, false), fl = {R: G.R, N: G.N, cores: K.cores, units: [], walls: [], hints: [], G}, wd = opt.wand || {}, WS = wd.s || {}, SK = wd.sk || {}, wv = (k, i) => +((wd[k] || {})[i]) || 0;
  if (K.none) return fl;
  if (opt.zugang) fl.zugang = grZugang(opt.zugang, K, fl);
  if (opt.balkon && opt.balkon.length) fl.balkon = grBalkon(opt.balkon, K, fl);
  if (opt.keller && opt.keller.polys.length) { fl.keller = opt.keller.polys.flatMap(q => clipPoly(q, fl.N)).filter(q => area(q) > 0.3); fl.kellerHang = opt.keller.hang; fl.Akeller = opt.keller.A; }
  const gruppen = liste ? WO.verteilen(liste, K.segs.length) : null, target = +P.whgGr || 90;
  // Trennwände von Hand: Grenze zwischen zwei Treppenhäusern (s), Wand längs (x) und quer (y) je Treppenhaus, Seitenwände einer Mittelwohnung (l, r)
  const gr = K.segs.map((s, i) => i === K.segs.length - 1 ? null : Math.max(s.sx0 + 4, Math.min(K.segs[i + 1].sx1 - 4, s.sx1 + (+WS[i] || 0))));
  K.segs.forEach((s, i) => {
    const c = K.cores[i], seg = {sx0: i === 0 ? G.x0 - 1 : gr[i - 1], sx1: i === K.segs.length - 1 ? G.x1 + 1 : gr[i], k0: i === 0 ? 0 : +SK[i - 1] || 0, k1: i === K.segs.length - 1 ? 0 : +SK[i] || 0, wx: wv('x', i), wy: wv('y', i), wl: wv('l', i), wr: wv('r', i), wm: wv('m', i), an: Object.fromEntries(Object.entries(wd.an || {}).filter(([q]) => q.endsWith(':' + i)).map(([q, l]) => [q.split(':')[0], l])), pt: Object.fromEntries(Object.entries(wd.pt || {}).filter(([q]) => q.endsWith(':' + i)).map(([q, l]) => [q.split(':')[0], l])), xa: wv('xa', i), xb: wv('xb', i), xl: wv('xl', i), xh: wv('xh', i), yl: wv('yl', i), yr: wv('yr', i), ylk: wv('ylk', i), yrk: wv('yrk', i), lk: wv('lk', i), rk: wv('rk', i)}, ins = kbIn(kbGeo(c), G.N);
    if (gr[i] != null) fl.walls.push({t: 's', tk: 'sk', i, a: [gr[i], G.y0], b: [gr[i] + (+SK[i] || 0), G.y1]});
    if (ins < 0.97) fl.hints.push('Das Treppenhaus liegt hier teilweise ausserhalb des Geschosses. Rücksprung oder Lage des Treppenhauses anpassen.');
    const As = clipPoly(kbR([seg.sx0, G.y0 - 1, seg.sx1, G.y1 + 1]), G.N).reduce((a, q) => a + area(q), 0) - c.A * ins; if (As < 28) return;
    let us = [];
    if (opt.teile) us = i === 0 ? kbUnits(G, {...seg, sx0: G.x0 - 1, sx1: G.x1 + 1, teile: opt.teile}, c, opt.teile.length, target) : [];
    else if (gruppen) us = grTeilen(G, seg, c, gruppen[i]);
    else for (let n = Math.max(1, Math.min(5, Math.round(As / target))); n >= 1; n--) { us = kbUnits(G, seg, c, n, target); if (us.length && us.every(u => u.zug !== 'kein' && u.A >= 35)) break; }
    // Von Hand entfernte Trennwand: die beiden Wohnungen beidseits der Wand werden zu einer
    const weg = wd.weg || {}, wl = (us.walls || []).filter(w => { if (!weg[w.t + ':' + i]) return true;
      const m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, n = [-(w.b[1] - w.a[1]) / L, (w.b[0] - w.a[0]) / L];
      const an = s => us.find(u => (u.polys || [u.poly]).some(p => pip([m[0] + n[0] * s, m[1] + n[1] * s], p))), A = an(0.6), B = an(-0.6); if (!A || !B || A === B) return true;
      const un = grUnion([...(A.polys || [A.poly]), ...(B.polys || [B.poly])], true).filter(q => q && q.length >= 3).sort((p, q) => area(q) - area(p)); if (!un.length) return true;
      A.polys = un; A.poly = un[0]; A.A = un.reduce((t, q) => t + area(inset(q, PW.unit / 2) || q), 0); A.sides = [...new Set([...A.sides, ...B.sides])]; A.ori = A.sides.map(s => kbDir(G.azS[s])).join(' + '); A.zi = kbZi(A.A); A.k = A.zi - 1.5; delete A.soll; A.lab = centroid(un[0]);
      if (A.zug !== 'ok' && B.zug === 'ok') { A.zug = B.zug; A.door = B.door; } A.flags = A.flags.filter(f => !/Zugang|zu klein/.test(f) || A.zug !== 'ok');
      us.splice(us.indexOf(B), 1); return false; });
    for (const w of wl) fl.walls.push({...w, i});
    us.forEach(u => { if (!u.soll) u.soll = WO.typNachFlaeche(u.A); u.tag = `${opt.prefix}.${fl.units.length + 1}`; if (fl.zugang) grZugangSchnitt(u, fl.zugang); if (fl.balkon) grZugangSchnitt(u, fl.balkon.flatMap(b => b.inn.map(q => ({poly: q}))), 'Loggia'); if (fl.keller) grZugangSchnitt(u, fl.keller.map(q => ({poly: q})), 'Keller'); wvLayout(G, c, u); wvAnpassen(u, (opt.zimmer || {})[fl.units.length]); fl.units.push(u); });
  });
  if (liste && fl.units.length < liste.length) fl.hints.push(`Von ${liste.length} Wohnungen haben hier nur ${fl.units.length} Platz.`);
  return fl;
}
/* Verbund: zusammengebaute Gebäudeteile mit gleich vielen oberirdischen Geschossen teilen sich Grundriss und Treppenhaus (z. B. Split-Level).
   Abschaltbar je Baukörper mit wohnen.verbund = false. Der erste Teil in der Reihenfolge des Modells führt (Mix, Treppenhaus, Wände). */
function grVerbund(k) {
  const ks = APP.modell ? APP.modell.koerper.filter(x => x.fp.length >= 3) : [k], nO = x => x.geschosse.filter(g => g.art !== 'UG').map(g => g.art).join(','), aus = x => (x.wohnen || {}).verbund === false;
  if (aus(k) || !ks.includes(k)) return {lead: k, teile: [k]};
  const grp = [k], loc = x => lvToLoc(x.fp); let more = true;
  while (more) { more = false; for (const o of ks) if (!grp.includes(o) && !aus(o) && nO(o) === nO(k) && grp.some(m => VS_PRUEFUNG.ringRing(loc(m), loc(o)).d < 0.05)) { grp.push(o); more = true; } }
  const teile = ks.filter(x => grp.includes(x));
  return {lead: teile[0], teile};
}
function grUnion(rings, alle) {
  const off = (rs, d) => { const co = new CL.ClipperOffset(4, 0.1 * SC); rs.forEach(r => co.AddPath(toCP(sarea(r) < 0 ? r.slice().reverse() : r), CL.JoinType.jtMiter, CL.EndType.etClosedPolygon)); const o = new CL.Paths(); co.Execute(o, d * SC); return o; };
  const o = off(off(rings, 0.03).map(fromCP), -0.03).map(p => fromCP(CL.Clipper.CleanPolygon(p, 2))).filter(r => r.length >= 3 && area(r) > 1).sort((a, b) => area(b) - area(a));
  return alle ? (o.length ? o.filter(r => sarea(r) > 0) : rings) : o[0] || rings[0];
}
/* Podeste eines Treppenhauses gegen die Geschosse der angebauten Teile: Hauptpodeste auf den Geschossen des Teils, in dem es steht,
   Zwischenpodeste je nach Typ (zweiläufig: halbe Höhe; dreiläufig: Drittel; einläufig: keine). Toleranz 0.35 m (zwei Stufen). */
const PODEST_TOL = 0.35;
/* Geschosse, die das Treppenhaus bedient: alle Geschosse des Teils, in dem es steht, samt Untergeschoss. Ohne Untergeschoss führt
   die Treppe für einen tiefer liegenden angebauten Teil trotzdem ein Geschoss weiter nach unten (ab dem Zwischenpodest nutzbar). */
function grLaeufe(heim) { const st = VS_MODELL.stapel(heim, egKote(heim)); if (st.length && st[0].art !== 'UG') st.unshift({art: 'UG', name: 'UG', h: st[0].h, z0: st[0].z0 - st[0].h, z1: st[0].z0, virt: true}); return st; }
function grPodeste(F, K, teile) {
  const out = [], tf = x => F.tf(lvToLoc(x.fp)), ob = x => VS_MODELL.stapel(x, egKote(x)).filter(g => g.art !== 'UG');
  K.cores.forEach((c, i) => {
    const heim = teile.find(x => pip([c.cx, c.cy], tf(x))) || teile[0], br = c.typ[0] === 'Z' ? [0, 0.5] : c.typ === 'U3' ? [0, 1 / 3, 2 / 3] : [0], L = [];
    for (const g of grLaeufe(heim)) for (const b of br) L.push({z: g.z0 + b * g.h, zw: b > 0}); const top = ob(heim).pop(); if (top) L.push({z: top.z1, zw: false});
    for (const o of teile) { if (o === heim) continue; let diff = 0, zw = false;
      for (const g of ob(o)) { let best = null; for (const l of L) { const d = Math.abs(g.z0 - l.z); if (!best || d < best.d) best = {d, zw: l.zw}; } if (best && best.d > diff) diff = best.d; if (best && best.zw) zw = true; }
      const h = (ob(heim)[1] || ob(heim)[0] || {h: 3}).h, versatz = egKote(o) - egKote(heim);
      out.push({kern: i + 1, typ: c.typ, heim: heim.name, teil: o.name, versatz, diff, zw, ok: diff <= PODEST_TOL + 0.005,
        rat: diff <= PODEST_TOL + 0.005 ? '' : c.typ[0] === 'E' ? 'Die einläufige Treppe hat kein Zwischenpodest: zweiläufigen Typ wählen oder die Teile um ein ganzes Geschoss versetzen.' : `Passend wäre ein Versatz von ${f2(h * (c.typ === 'U3' ? 1 / 3 : 0.5))} m (${c.typ === 'U3' ? 'ein Drittel' : 'die Hälfte'} der Geschosshöhe) oder ein Vielfaches davon.`});
    }
  });
  return out;
}
/* Schematischer Schnitt durch ein Treppenhaus: Geschossplatten der Gebäudeteile mit Koten, Geschoss- und Zwischenpodeste, Läufe.
   Beim versetzten Teil steht an jedem Wohnungseingang die Differenz zum nächsten Podest (grün bis PODEST_TOL, sonst rot). */
function grSchnittTreppe(F, K, teile, ci = 0) {
  const c = K.cores[ci]; if (!c) return '';
  const tf = x => F.tf(lvToLoc(x.fp)), ob = x => VS_MODELL.stapel(x, egKote(x)).filter(g => g.art !== 'UG');
  const heim = teile.find(x => pip([c.cx, c.cy], tf(x))) || teile[0], and = teile.filter(x => x !== heim), br = c.typ[0] === 'Z' ? [0, 0.5] : c.typ === 'U3' ? [0, 1 / 3, 2 / 3] : [0];
  const gh = ob(heim); if (!gh.length) return ''; const zTief = Math.min(...teile.flatMap(x => ob(x)).map(g => g.z0)); let L = []; for (const g of grLaeufe(heim)) for (const b of br) L.push({z: g.z0 + b * g.h, b}); L.push({z: gh[gh.length - 1].z1, b: 0});
  { const i0 = L.findIndex(l => l.z >= zTief - PODEST_TOL - 0.01); L = L.slice(Math.max(0, i0 - (i0 > 0 && L[i0].z > zTief + PODEST_TOL ? 1 : 0))); }
  const all = teile.flatMap(x => ob(x)), zMin = Math.min(...all.map(g => g.z0)) - 0.8, zMax = Math.max(...all.map(g => g.z1)) + 0.8;
  const wT = 5.5, wK = 5, x0 = 0, x1 = wT, x2 = wT + wK, x3 = x2 + (and.length ? wT : 0), Y = z => zMax - z, fs = 0.34, d = 0.25;
  const X = b => b === 0 ? [x1, x1 + 1.3] : Math.abs(b - 2 / 3) < 0.01 ? [x1 + 1.85, x1 + 3.15] : [x2 - 1.3, x2];
  let s = `<rect x="${x1}" y="${Y(zMax - 0.8).toFixed(2)}" width="${wK}" height="${(zMax - 0.8 - (zMin + 0.8)).toFixed(2)}" fill="#f7f7f7" stroke="#111" stroke-width="0.08"/>`;
  const platte = (g, xa, xb, anker, name) => `<rect x="${xa}" y="${Y(g.z0).toFixed(2)}" width="${xb - xa}" height="${d}" fill="#111"/><text x="${anker === 'start' ? xa + 0.15 : xb - 0.15}" y="${(Y(g.z0) - 0.18).toFixed(2)}" font-size="${fs}" text-anchor="${anker}" fill="#111">${esc(name)} ${esc(g.name)} · ${f2(g.z0)}</text>`;
  const dach = (g, xa, xb) => `<rect x="${xa}" y="${Y(g.z1).toFixed(2)}" width="${xb - xa}" height="${d}" fill="#777"/>`;
  for (const g of gh) s += platte(g, x0, x1, 'start', heim.name); s += dach(gh[gh.length - 1], x0, x1);
  // Podeste und Läufe
  L.forEach((l, i) => { const [a, b] = X(l.b); s += `<rect x="${a}" y="${Y(l.z).toFixed(2)}" width="${b - a}" height="0.16" fill="${l.b ? '#1565c0' : '#111'}"/>`;
    if (l.b) s += `<text x="${((a + b) / 2).toFixed(2)}" y="${(Y(l.z) - 0.14).toFixed(2)}" font-size="${fs * 0.85}" text-anchor="middle" fill="#1565c0">${f2(l.z)}</text>`;
    const n = L[i + 1]; if (n) { const [na, nb] = X(n.b), p = a < na ? [b, na] : a > na ? [a, nb] : [a, b]; s += `<line x1="${p[0]}" y1="${Y(l.z).toFixed(2)}" x2="${p[1]}" y2="${Y(n.z).toFixed(2)}" stroke="#555" stroke-width="0.07"/>`; } });
  // angebaute Teile: Platten und Differenz zum nächsten Podest
  for (const o of and) { const go = ob(o); for (const g of go) { let best = null; for (const l of L) { const q = Math.abs(g.z0 - l.z); if (!best || q < best.q) best = {q, l}; }
      const ok = best.q <= PODEST_TOL + 0.005, col = ok ? '#008a00' : '#d40000';
      s += platte(g, x2, x3, 'end', o.name) + `<line x1="${x2}" y1="${Y(g.z0).toFixed(2)}" x2="${X(best.l.b)[1]}" y2="${Y(best.l.z).toFixed(2)}" stroke="${col}" stroke-width="0.09" stroke-dasharray="0.2 0.12"/><text x="${x2 + 0.15}" y="${(Y(g.z0) + d + 0.42).toFixed(2)}" font-size="${fs}" fill="${col}">${best.q < 0.005 ? 'Podest bündig' : `${f2(best.q)} m zum ${best.l.b ? 'Zwischenpodest' : 'Podest'} ${f2(best.l.z)}${ok ? '' : ': zu viel'}`}</text>`; }
    if (go.length) s += dach(go[go.length - 1], x2, x3); }
  s += `<text x="${x1 + wK / 2}" y="${(Y(zMax) + 0.45).toFixed(2)}" font-size="${fs}" text-anchor="middle" fill="#555">Treppenhaus ${ci + 1}</text>`;
  return `<svg viewBox="${-0.3} ${-0.1} ${x3 + 0.6} ${(zMax - zMin + 0.3).toFixed(2)}" xmlns="http://www.w3.org/2000/svg" font-family="Inter, Arial, sans-serif" style="width:100%;height:auto;background:#fff;border:1px solid #e3e3e3">${s}</svg>`;
}
/* Hauseingang im Zugangsgeschoss: je Treppenhaus eine frei formbare Fläche vom Treppenhaus zur Fassade (wohnen.zugang = {idx, p: {Kern: Polygon}}).
   Sie ist Verkehrsfläche: was sie von einer Wohnung überdeckt, zählt nicht mehr zur Wohnfläche. Vorschlag: 1.8 m breiter Gang zur näheren Fassade. */
const ptSegD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
function grZugang(zg, K, fl) {
  const out = [];
  K.cores.forEach((c, ci) => {
    let p = (zg.p || {})[ci]; const auto = !p;
    if (!p) { const sp = spanAt(fl.G.N, c.cx) || [fl.G.y0, fl.G.y1], dLo = c.y0 - sp[0], dHi = sp[1] - c.y1, lo = dLo <= dHi; if (Math.min(dLo, dHi) < 0.4) return out.push({ci, poly: null, A: 0, auto: true, direkt: true});
      p = lo ? rectR(c.cx - 0.9, sp[0], c.cx + 0.9, c.y0) : rectR(c.cx - 0.9, c.y1, c.cx + 0.9, sp[1]); }
    let qs = clipPoly(grCcw(p), fl.N); for (const r of kbGeo(c)) qs = qs.flatMap(q => diffPoly(q, kbR(r)));
    const q = qs.sort((a, b) => area(b) - area(a))[0]; if (!q || area(q) <= 0.5) return;
    /* Lichte Fläche: gegen die Wohnungen eine halbe Trennwand zurück, zur Fassade und zum Treppenhaus offen (kein Mauerstück) */
    const ins = inset(q, PW.unit / 2) || q, auf = [], n = q.length, bb = [c.bb[0] - 0.12, c.bb[1] - 0.12, c.bb[2] + 0.12, c.bb[3] + 0.12];
    q.forEach((a, i) => { const b = q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < PW.unit + 0.3) return; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let dN = 1e9; fl.N.forEach((s, j) => { dN = Math.min(dN, ptSegD(m, s, fl.N[(j + 1) % fl.N.length])); });
      const fass = dN < 0.06, kern = !fass && m[0] > bb[0] && m[0] < bb[2] && m[1] > bb[1] && m[1] < bb[3]; if (!fass && !kern) return;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], aus = [u[1], -u[0]], h = PW.unit / 2, dE = c.rot ? KBW : Math.min(0.8, ...c.els.map(e => Math.hypot(Math.max(e.r[0] - m[0], 0, m[0] - e.r[2]), Math.max(e.r[1] - m[1], 0, m[1] - e.r[3])))), t = fass ? PW.outer + 0.02 : Math.max(KBW, dE) + 0.02, p0 = [a[0] + u[0] * h, a[1] + u[1] * h], p1 = [b[0] - u[0] * h, b[1] - u[1] * h];
      auf.push({typ: fass ? 'fassade' : 'kern', r: [[p0[0] - aus[0] * (h + 0.02), p0[1] - aus[1] * (h + 0.02)], [p1[0] - aus[0] * (h + 0.02), p1[1] - aus[1] * (h + 0.02)], [p1[0] + aus[0] * t, p1[1] + aus[1] * t], [p0[0] + aus[0] * t, p0[1] + aus[1] * t]]}); });
    out.push({ci, poly: q, licht: ins, auf, A: area(ins), auto});
  });
  return out;
}
/* Balkone und Loggien eines Geschosses (wohnen.balkon = {Geschoss: [{p: Polygon}]}), frei formbar. Was innerhalb der Fassade liegt, ist Loggia:
   Es wird aus den Wohnungen geschnitten und zählt nicht zur Geschossfläche. Was aussen liegt, ist Balkon. Beides zusammen: Teilloggia.
   Seiten auf der Fassadenlinie sind offen, eine Loggia in der Ecke also auf beiden Seiten. */
function grBalkon(liste, K, fl) {
  return liste.map((b, i) => { const p = grCcw(b.p); let inn = clipPoly(p, fl.R); for (const c of K.cores || []) for (const r of kbGeo(c)) inn = inn.flatMap(q => diffPoly(q, kbR(r)));
    inn = inn.filter(q => area(q) > 0.05); const out = diffPoly(p, fl.R).filter(q => area(q) > 0.05), Ain = inn.reduce((s, q) => s + area(q), 0), Aout = out.reduce((s, q) => s + area(q), 0);
    return {i, p, inn, out, Ain, Aout, A: Ain + Aout, name: Ain > 0.3 && Aout > 0.3 ? 'Teilloggia' : Ain > 0.3 ? 'Loggia' : 'Balkon'}; });
}
/* Balkon und Loggia berühren immer die Fassade: liegt der Umriss frei (innen oder aussen), wird er auf dem kürzesten Weg an die Fassadenlinie geschoben */
function grBalkonAnFassade(p, R) {
  const q = grCcw(p), inn = clipPoly(q, R).reduce((s, c) => s + area(c), 0), A = area(q); if (inn > 0.02 && inn < A - 0.02) return p; // quert die Fassade
  let best = null; const pr = (v, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2)) : 0; return [a[0] + dx * t, a[1] + dy * t]; };
  for (const v of p) R.forEach((a, i) => { const f = pr(v, a, R[(i + 1) % R.length]), d = Math.hypot(f[0] - v[0], f[1] - v[1]); if (!best || d < best.d) best = {d, v: [f[0] - v[0], f[1] - v[1]]}; });
  for (const v of R) p.forEach((a, i) => { const f = pr(v, a, p[(i + 1) % p.length]), d = Math.hypot(f[0] - v[0], f[1] - v[1]); if (!best || d < best.d) best = {d, v: [v[0] - f[0], v[1] - f[1]]}; });
  if (!best || best.d < 0.03) return p; return p.map(c => [Math.round((c[0] + best.v[0]) * 100) / 100, Math.round((c[1] + best.v[1]) * 100) / 100]);
}
/* Neuer Balkon ('b', 2 m tief aussen), Loggia ('l', 2.5 m tief innen) oder Teilloggia ('t', 1.5 m innen und 1 m Überstand): 3.5 m breit an der längsten Fassade, wo noch nichts steht */
function grBalkonNeu(fl, typ, da) {
  const R = fl.R, n = R.length, br = 3.5, [ti, ta] = typ === 'b' ? [0, 2] : typ === 'l' ? [2.5, 0] : [1.5, 1]; let best = null;
  R.forEach((a, i) => { const b = R[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < br + 0.6) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], aus = [u[1], -u[0]];
    for (const t of [0.5, 0.25, 0.75, 0.12, 0.88]) { const m = Math.max(br / 2 + 0.3, Math.min(L - br / 2 - 0.3, L * t)), at = (s, d) => [Math.round((a[0] + u[0] * (m + s) + aus[0] * d) * 100) / 100, Math.round((a[1] + u[1] * (m + s) + aus[1] * d) * 100) / 100], p = [at(-br / 2, -ti), at(br / 2, -ti), at(br / 2, ta), at(-br / 2, ta)];
      let ov = 0; for (const o of da || []) for (const q of clipPoly(grCcw(p), grCcw(o.p))) ov += area(q); for (const c of fl.cores || []) for (const r of kbGeo(c)) for (const q of clipPoly(grCcw(p), kbR(r))) ov += area(q);
      const sc = L - ov * 100 - Math.abs(t - 0.5) * 2; if (!best || sc > best.sc) best = {sc, p}; } });
  return best ? best.p : null;
}
/* Der Hauseingang wirkt auf die Wohnungen wie eine Trennwand: Er wird aus ihrem Umriss geschnitten, bevor Zimmer und Flächen gerechnet werden. */
function grZugangSchnitt(u, zl, was = 'Hauseingang') {
  let polys = u.polys || [u.poly], ov = 0;
  for (const z of zl) if (z.poly) { for (const p of polys) for (const q of clipPoly(p, z.poly)) ov += area(q); polys = polys.flatMap(p => diffPoly(p, z.poly)); }
  if (ov < 0.3) return;
  polys = polys.filter(q => area(q) > 1.5).sort((a, b) => area(b) - area(a)); if (!polys.length) { u.A = 0; u.flags.push(was === 'Loggia' ? 'von der Loggia ganz überdeckt' : was === 'Keller' ? 'liegt ganz in der Kellerzone' : 'vom Hauseingang ganz überdeckt'); return; }
  u.polys = polys; u.poly = polys[0]; if (was === 'Loggia') u.Alog = ov; else if (was === 'Keller') u.Akel = ov; else u.Azug = ov; u.A = polys.reduce((s, q) => { const i = inset(q, PW.unit / 2); return s + (i ? area(i) : 0); }, 0);
  const l = centroid(polys[0]); if (!pip(u.lab, polys[0])) u.lab = l;
  u.flags.push(`${was} nimmt ${f1(ov)} m² der Fläche`); if (u.A < 30) u.flags.push(`nach Abzug ${was === 'Loggia' ? 'der Loggia' : was === 'Keller' ? 'des Kellers' : 'des Hauseingangs'} zu klein für eine Wohnung`);
}
/* Keller und Untergeschoss: eigene Farben im Grundriss */
const UG_FARBE = {keller: '#d9d3c7', wohnen: '#eef2e2', text: '#5b5346'};
/* Hangseitiger Teil eines Geschosses: Die Kellerzone liegt dort, wo das gewachsene Terrain am höchsten steht. Die Richtung des Hangs kommt aus einer
   Ausgleichsebene durch das Terrain am Umriss; die Trennlinie liegt quer zum Hang und so, dass die Zone den verlangten Anteil der Fläche hat.
   Ohne Terrainmodell oder auf ebenem Terrain: rückwärtige Seite (der Wohnseite abgewandt). loc: Umriss in lokalen Metern, ring: derselbe im Rahmen F. */
function grHangZone(F, loc, ring, anteil) {
  const A = area(ring); if (!(anteil > 0.001) || A < 1) return {polys: [], hang: false, A: 0};
  let d = [0, F.frontLow ? 1 : -1], hang = false;
  if (S.parcel && S.terrain && loc && loc.length >= 3) {
    const ps = samplePerim(loc, 1), hs = ps.map(q => H(q[0], q[1])), n = ps.length, mx = ps.reduce((t, q) => t + q[0], 0) / n, my = ps.reduce((t, q) => t + q[1], 0) / n, mh = hs.reduce((t, v) => t + v, 0) / n;
    let sxx = 0, sxy = 0, syy = 0, sxh = 0, syh = 0; ps.forEach((q, i) => { const x = q[0] - mx, y = q[1] - my, h = hs[i] - mh; sxx += x * x; sxy += x * y; syy += y * y; sxh += x * h; syh += y * h; });
    const det = sxx * syy - sxy * sxy;
    if (Math.abs(det) > 1e-6) { const gx = (sxh * syy - syh * sxy) / det, gy = (syh * sxx - sxh * sxy) / det, st = Math.hypot(gx, gy);
      if (st > 0.01) { const t = F.tf([[0, 0], [gx / st, gy / st]]); d = [t[1][0] - t[0][0], t[1][1] - t[0][1]]; hang = true; } }
  }
  if (anteil > 0.999) return {polys: [ring], hang, A, d};
  const pr = q => q[0] * d[0] + q[1] * d[1], vs = ring.map(pr), lo = Math.min(...vs), hi = Math.max(...vs), c = centroid(ring), W = 4 * (Math.hypot(F.L, F.D) + 10), nx = -d[1], ny = d[0];
  const halb = t => { const o = [c[0] + d[0] * (t - pr(c)), c[1] + d[1] * (t - pr(c))]; return grCcw([[o[0] - nx * W, o[1] - ny * W], [o[0] + nx * W, o[1] + ny * W], [o[0] + nx * W + d[0] * W, o[1] + ny * W + d[1] * W], [o[0] - nx * W + d[0] * W, o[1] - ny * W + d[1] * W]]); };
  const schnitt = t => clipPoly(ring, halb(t)).filter(q => area(q) > 0.05);
  let a = lo, b = hi, polys = [];
  for (let i = 0; i < 28; i++) { const t = (a + b) / 2; polys = schnitt(t); const f = polys.reduce((s, q) => s + area(q), 0) / A; if (Math.abs(f - anteil) < 0.002) break; if (f > anteil) a = t; else b = t; }
  return {polys, hang, A: polys.reduce((s, q) => s + area(q), 0), d};
}
/* Untergeschoss als einfacher Plan: Umriss, Treppenhäuser, Keller hangseitig und (bei einem Kelleranteil unter 100 %) Wohn- oder Arbeitsräume talseitig */
function grUGFloor(F, K, f, loc) {
  const G = zpG(F, f.ring, false), kel = f.keller == null ? 1 : f.keller / 100, z = grHangZone(F, loc, f.ring, kel);
  return {R: G.R, N: G.N, cores: K.none ? [] : K.cores, units: [], walls: [], hints: [], G, ug: true, keller: z.polys, hang: z.hang, Akeller: area(G.R) * kel, Awohn: area(G.R) * (1 - kel)};
}
/* Alle Wohngeschosse eines Baukörpers. Ergebnis {F, K, regel, liste, floors: [{idx, name, art, liste, eigen, gewerbe, fl}], whg: [...]} */
function grundriss(k0) {
  const V = grVerbund(k0), vb = V.teile.length > 1; let k = k0, vbSt = null;
  const W = k.wohnen || {}, key = JSON.stringify([k.fp, k.geschosse, k.nutzungEG, W, P.produkt, P.whgGr, P.laermSeite, P.aussichtSeite, vb ? V.teile.map(x => [x.id, x.fp, x.geschosse, egKote(x), x.name]) : 0]), hit = GRC.get(k.id);
  if (hit && hit.key === key) return hit.res;
  if (vb && V.lead !== k0) { // angebauter Teil: Grundriss und Wohnungen laufen über den führenden Teil
    const F0 = planFrame(grCcw(lvToLoc(k.fp))), res0 = {F: F0, K: {none: true, cores: [], segs: [], alts: []}, regel: null, liste: [], floors: VS_MODELL.stapel(k, 0).filter(g => g.art !== 'UG').map(g => ({idx: g.idx, name: g.name, art: g.art, h: g.h, fl: null})), whg: [], ueber: V.lead.name};
    GRC.set(k.id, {key, res: res0}); return res0;
  }
  if (vb) { // gemeinsamer Umriss je Geschoss über alle Teile
    const lv = x => VS_MODELL.stapel(x, 0).filter(g => g.art !== 'UG'), stL = lv(k), stA = V.teile.map(lv); vbSt = {L: stL, A: stA};
    k = {...k, fp: locToLv(grUnion(V.teile.map(x => lvToLoc(x.fp)))), geschosse: k.geschosse.map((g, idx) => { const i = stL.findIndex(s => s.idx === idx); return i < 0 ? g : {...g, umriss: locToLv(grUnion(stA.map(s => lvToLoc(s[i].ring))))}; })};
  }
  const F = planFrame(grCcw(lvToLoc(k.fp))), stAlle = VS_MODELL.stapel(k, 0), st = stAlle.filter(g => g.art !== 'UG');
  const mk = g => ({idx: g.idx, name: g.name, art: g.art, h: g.h, keller: g.keller, loc: lvToLoc(g.ring), ring: grCcw(F.tf(lvToLoc(g.ring))), gewerbe: g.name === 'EG' && k.nutzungEG === 'gewerbe'});
  const fls = st.map(mk), ugs = stAlle.filter(g => g.art === 'UG').map(mk).filter(f => f.ring.length >= 3);
  const wohn = fls.filter(f => !f.gewerbe && f.ring.length >= 3), vg = wohn.filter(f => f.art === 'VG'), regel = vg.find(f => f.name !== 'EG') || vg[0] || wohn[0];
  let res;
  if (!regel) res = {F, K: {none: true, cores: [], segs: [], alts: []}, regel: null, liste: [], floors: [...ugs.map(f => ({...f, fl: null, ugfl: grUGFloor(F, {none: true}, f, f.loc)})), ...fls.map(f => ({...f, fl: null}))], whg: []};
  else {
    KB_H = regel.h;
    const own = WO.mixListe(W.mix), aR = area(regel.ring), netto = r => area(inset(r, PW.outer) || r), liste = own.length ? own : WO.autoListe(netto(regel.ring), +P.whgGr || 90);
    const more = wohn.filter(f => f !== regel).map(f => f.ring), whg = []; let K = grKern(F, regel.ring, liste, W.kern || {}, more);
    // Verbund mit Höhenversatz: ohne Vorgabe des Typs ein Treppenhaus wählen, dessen Podeste zu beiden Teilen passen
    if (vb && !(W.kern || {}).typ && !K.none && grPodeste(F, K, V.teile).some(p => !p.ok)) for (const t of ['Z2S', 'Z2K', 'Z2A', 'U3']) { const K2 = grKern(F, regel.ring, liste, {...(W.kern || {}), typ: t, quer: true}, more); if (!K2.none && K2.typ === t && grPodeste(F, K2, V.teile).every(p => p.ok)) { K = {...K2, frei: true, wegenStufe: true}; break; } }
    const zg = W.zugang || {}, zIdx = zg.idx === 'kein' ? null : zg.idx != null && wohn.some(x => x.idx === +zg.idx) ? +zg.idx : (wohn[0] || {}).idx;
    const floors = fls.map(f => {
      if (f.gewerbe || f.ring.length < 3) return {...f, fl: null};
      const eig = W.je && W.je[f.idx] ? WO.mixListe(W.je[f.idx]) : null, l = eig && eig.length ? eig : Math.abs(area(f.ring) - aR) < 0.08 * aR ? liste : null;
      const fl = grFloor(F, K, f.ring, l, {prefix: f.art === 'ATT' ? 'A' : f.name === 'EG' ? 'EG' : f.name.replace(/\D/g, '') || f.name, wand: W.wand, zimmer: (W.zimmer || {})[f.idx], zugang: f.idx === zIdx ? zg : null, balkon: (W.balkon || {})[f.idx], keller: f.art !== 'VG' ? null : vb ? (() => { /* Verbund: Kellerzone je Gebäudeteil mit dessen eigenem Anteil und Umriss */ const i = vbSt.L.findIndex(s => s.idx === f.idx), z = {polys: [], hang: false, A: 0}; if (i >= 0) for (const s of vbSt.A) { const g = s[i]; if (!g || !(g.keller > 0)) continue; const loc = lvToLoc(g.ring), t = grHangZone(F, loc, grCcw(F.tf(loc)), g.keller / 100); z.polys.push(...t.polys); z.A += t.A; z.hang = z.hang || t.hang; } return z.polys.length ? z : null; })() : f.keller > 0 ? grHangZone(F, f.loc, f.ring, f.keller / 100) : null, teile: vb && W.teilung === 'teile' ? (() => { const i = vbSt.L.findIndex(s => s.idx === f.idx); return i < 0 ? null : vbSt.A.map(s => grCcw(F.tf(lvToLoc(s[i].ring)))); })() : null});
      for (const u of fl.units) whg.push({haus: k.name, geschoss: f.name, tag: u.tag, zi: u.soll, zimmer: u.zi, A: u.A, ori: u.ori, flags: u.flags});
      return {...f, liste: l, eigen: !!(eig && eig.length), fl};
    });
    floors.unshift(...ugs.map(f => ({...f, fl: null, ugfl: grUGFloor(F, K, f, f.loc)})));
    res = {F, K, regel: regel.idx, liste, auto: !own.length, floors, whg, zugang: zIdx};
    if (!K.none) res.schnitt = K.cores.map((c, ci) => grSchnittTreppe(F, K, vb ? V.teile : [k0], ci));
    if (vb) { // Stufe im Grundriss: Wohnungen über der Stufe und Podeste des Treppenhauses
      const tR = V.teile.map(x => ({x, r: grCcw(F.tf(lvToLoc(x.fp)))})), pod = grPodeste(F, K, V.teile), dz = Math.max(...V.teile.map(egKote)) - Math.min(...V.teile.map(egKote));
      res.verbund = {teile: V.teile.map(x => x.name), umrisse: tR.map(t => t.r), podeste: pod, dz};
      for (const f of floors) if (f.fl) { for (const u of f.fl.units) { const a = tR.map(t => (u.polys || [u.poly]).reduce((s, p) => s + clipPoly(p, t.r).reduce((q, c) => q + area(c), 0), 0)).sort((p, q) => q - p), tot = a.reduce((p, q) => p + q, 0);
          if (dz > 0.05 && tot > 0 && a[1] / tot > 0.15) u.flags.push(`liegt über der Stufe (${f2(dz)} m Versatz): Split-Level-Wohnung`); }
        for (const p of pod) if (!p.ok) f.fl.hints.push(`Treppenhaus ${p.kern}: Podest und Geschossboden von «${p.teil}» liegen ${f2(p.diff)} m auseinander (zulässig ${f2(PODEST_TOL)} m).`); }
      for (const w of whg) w.haus = V.teile.map(x => x.name).join(' + ');
    }
  }
  if (GRC.size > 40) GRC.clear(); GRC.set(k.id, {key, res});
  return res;
}
/* Wohnungen aller Baukörper (für Wohnungsspiegel und Kennwerte) */
function alleWohnungen() { const out = []; for (const k of APP.modell ? APP.modell.koerper : []) if (k.fp.length >= 3) { try { out.push(...grundriss(k).whg); } catch (e) { console.warn('Grundriss', k.name, e); } } return out; }
