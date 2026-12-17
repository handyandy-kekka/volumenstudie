/* Hilfsfunktionen, LV95-Umrechnung, Geometrie und Clipper. Ohne Bildschirm ausser status(). */
/* ---------- Hilfsfunktionen ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf = d => x => Number.isFinite(x) ? x.toLocaleString('de-CH', {minimumFractionDigits:d, maximumFractionDigits:d}) : '–';
const f0 = nf(0), f1 = nf(1), f2 = nf(2);
const API = 'https://api3.geo.admin.ch/rest/services';
const ACC = '#00ce00';
async function getJSON(u, ms = 25000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, {signal: c.signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({length: n}, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
function status(msg, err) { const s = $('#status'); s.textContent = msg; s.className = err ? 'err' : ''; }
const txt = v => Array.isArray(v) ? (v.find(t => t.Language === 'de') || v[0] || {}).Text || '' : (v && typeof v === 'object' ? v.Text || '' : v || '');
const identify = (E, N, layer, extra = '') => `${API}/all/MapServer/identify?geometry=${E},${N}&geometryType=esriGeometryPoint&layers=all:${layer}&mapExtent=${E-50},${N-50},${E+50},${N+50}&imageDisplay=100,100,96&tolerance=0&sr=2056${extra}`;

/* LV95 <-> WGS84 (Näherungsformeln swisstopo) */
function toWGS(E, N) {
  const y = (E - 2600000) / 1e6, x = (N - 1200000) / 1e6;
  const l = 2.6779094 + 4.728982*y + 0.791484*y*x + 0.1306*y*x*x - 0.0436*y*y*y;
  const p = 16.9023892 + 3.238272*x - 0.270978*y*y - 0.002528*x*x - 0.0447*y*y*x - 0.0140*x*x*x;
  return [p * 100 / 36, l * 100 / 36];
}
function toLV(lat, lon) {
  const p = (lat*3600 - 169028.66) / 10000, l = (lon*3600 - 26782.5) / 10000;
  return [2600072.37 + 211455.93*l - 10938.51*l*p - 0.36*l*p*p - 44.54*l*l*l,
          1200147.07 + 308807.95*p + 3745.25*l*l + 76.63*p*p - 194.56*l*l*p + 119.79*p*p*p];
}

/* Geometrie (lokale Koordinaten in m, x = Ost, y = Nord) */
const sarea = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i+1) % r.length]; a += p[0]*q[1] - q[0]*p[1]; } return a / 2; };
const area = r => Math.abs(sarea(r));
function centroid(r) { let a = 0, cx = 0, cy = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i+1) % r.length], f = p[0]*q[1] - q[0]*p[1]; a += f; cx += (p[0]+q[0])*f; cy += (p[1]+q[1])*f; } return a ? [cx/(3*a), cy/(3*a)] : r[0]; }
function pip(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0]-a[0]) * (pt[1]-a[1]) / (b[1]-a[1]) + a[0]) c = !c; } return c; }
const pipAny = (pt, rings) => rings.reduce((c, r) => pip(pt, r) ? !c : c, false);
function openRing(r) { r = r.map(p => [p[0], p[1]]); const a = r[0], b = r[r.length-1]; if (a[0] === b[0] && a[1] === b[1]) r.pop(); return r; }
const perim = r => r.reduce((s, p, i) => s + Math.hypot(r[(i+1)%r.length][0]-p[0], r[(i+1)%r.length][1]-p[1]), 0);
function samplePerim(r, step) { const out = []; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i+1) % r.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.max(1, Math.ceil(L/step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0]-a[0])*k/n, a[1] + (b[1]-a[1])*k/n]); } return out; }
function samplePath(r, step) { const out = []; for (let i = 0; i + 1 < r.length; i++) { const a = r[i], b = r[i+1], n = Math.max(1, Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0]-a[0])*k/n, a[1] + (b[1]-a[1])*k/n]); } if (r.length) out.push(r[r.length-1]); return out; }
function bufferLines(lines, t) { const co = new CL.ClipperOffset(2, 0.05*SC); for (const l of lines) co.AddPath(toCP(l), CL.JoinType.jtRound, CL.EndType.etOpenRound); const o = new CL.Paths(); co.Execute(o, t*SC); return o.map(fromCP); }
function offsetPolys(rings, d) { const co = new CL.ClipperOffset(2, 0.1*SC); for (const r of rings) co.AddPath(toCP(sarea(r) < 0 ? r.slice().reverse() : r), CL.JoinType.jtRound, CL.EndType.etClosedPolygon); const o = new CL.Paths(); co.Execute(o, d*SC); return o.map(fromCP).map(r => sarea(r) < 0 ? r.slice().reverse() : r).filter(r => area(r) > 0.5); }
function clipMany(subj, clips, type) { const k = new CL.Clipper(); k.AddPaths(subj.map(toCP), CL.PolyType.ptSubject, true); k.AddPaths(clips.map(toCP), CL.PolyType.ptClip, true); const o = new CL.Paths(); k.Execute(type, o, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero); return o.map(fromCP).filter(r => sarea(r) > 0.5); }
/* Fläche auf einer Seite einer Linie (s = +1 links, -1 rechts), W m tief: ein Viereck je Abschnitt und ein Keil je Knick.
   Anders als ein einzelnes grosses Polygon bleibt das auch bei geknickten und gebogenen Linien richtig. Die Linie wird nicht verlängert. */
function seitenFlaeche(pts, s, W = 80) {
  const out = [], nn = [];
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i+1], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l < 1e-6) { nn.push(null); continue; } const n = [-(b[1]-a[1])/l*s*W, (b[0]-a[0])/l*s*W]; nn.push(n); out.push([a, b, [b[0]+n[0], b[1]+n[1]], [a[0]+n[0], a[1]+n[1]]]); }
  for (let i = 1; i + 1 < pts.length; i++) { const n0 = nn[i-1], n1 = nn[i]; if (n0 && n1 && Math.hypot(n0[0]-n1[0], n0[1]-n1[1]) > W * 0.01) out.push([pts[i], [pts[i][0]+n0[0], pts[i][1]+n0[1]], [pts[i][0]+n1[0], pts[i][1]+n1[1]]]); }
  return out.map(r => sarea(r) < 0 ? r.slice().reverse() : r);
}
/* Auf welcher Seite einer Linie liegen die Flächen (Strasse, Wald, Gewässer) näher? Von der Linie aus wird beidseits schrittweise
   nach aussen getastet; jede Stelle stimmt für die Seite, auf der zuerst eine Fläche liegt. +1 links, -1 rechts, 0 unentschieden. */
function linienSeite(pts, flaechen, nah = null) {
  if (!flaechen || !flaechen.length) return 0;
  const TD = [1, 2.5, 4, 6, 8, 11, 14, 18, 23, 30, 38, 46]; let v = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i+1], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l < 0.2) continue;
    const n = [-(b[1]-a[1])/l, (b[0]-a[0])/l], k = Math.max(1, Math.round(l / 2));
    for (let j = 0; j < k; j++) {
      const q = [a[0] + (b[0]-a[0]) * (j + 0.5) / k, a[1] + (b[1]-a[1]) * (j + 0.5) / k]; if (nah && !nah(q)) continue;
      for (const d of TD) { const L = flaechen.some(f => pip([q[0] + n[0]*d, q[1] + n[1]*d], f)), R = flaechen.some(f => pip([q[0] - n[0]*d, q[1] - n[1]*d], f)); if (L || R) { if (L !== R) v += L ? 1 : -1; break; } }
    }
  }
  return Math.sign(v);
}
// Seite einer Linie als grosses Polygon (s = +1 links, -1 rechts)
function sidePoly(pts, s, W = 400) {
  const n = pts.map((p, i) => { const a = pts[Math.max(0, i-1)], b = pts[Math.min(pts.length-1, i+1)], dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx, dy) || 1; return [-dy/l*s, dx/l*s]; });
  const d0 = [pts[1][0]-pts[0][0], pts[1][1]-pts[0][1]], l0 = Math.hypot(...d0), dn = [pts.at(-1)[0]-pts.at(-2)[0], pts.at(-1)[1]-pts.at(-2)[1]], ln = Math.hypot(...dn);
  const a = [pts[0][0] - d0[0]/l0*W, pts[0][1] - d0[1]/l0*W], z = [pts.at(-1)[0] + dn[0]/ln*W, pts.at(-1)[1] + dn[1]/ln*W];
  const ring = [a, ...pts, z, [z[0] + n.at(-1)[0]*W, z[1] + n.at(-1)[1]*W], ...pts.slice().reverse().map((p, i, arr) => { const k = arr.length - 1 - i; return [p[0] + n[k][0]*W, p[1] + n[k][1]*W]; }), [a[0] + n[0][0]*W, a[1] + n[0][1]*W]];
  return sarea(ring) < 0 ? ring.reverse() : ring;
}
function bbox(pts) { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; }
function segHits(ring, o, dir) { // Schnittpunkte einer Geraden (o + t·dir) mit Polygonrand → t-Werte
  const ts = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1) % ring.length], ex = b[0]-a[0], ey = b[1]-a[1];
    const den = dir[0]*ey - dir[1]*ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0]-o[0])*ey - (a[1]-o[1])*ex) / den, u = ((a[0]-o[0])*dir[1] - (a[1]-o[1])*dir[0]) / den;
    if (u >= 0 && u <= 1) ts.push(t);
  }
  return ts.sort((p, q) => p - q);
}

/* Clipper */
const SC = 100, CL = ClipperLib;
const toCP = r => r.map(p => ({X: Math.round(p[0]*SC), Y: Math.round(p[1]*SC)}));
const fromCP = r => r.map(p => [p.X/SC, p.Y/SC]);
function baubereich(ring, dists) {
  const clips = [];
  const co = new CL.ClipperOffset(2, 0.1*SC);
  ring.forEach((a, i) => {
    const d = dists[i]; if (!(d > 0)) return;
    const b = ring[(i+1) % ring.length];
    co.Clear(); co.AddPath(toCP([a, b]), CL.JoinType.jtRound, CL.EndType.etOpenRound);
    const sol = new CL.Paths(); co.Execute(sol, d*SC); clips.push(...sol);
  });
  const c = new CL.Clipper(); c.AddPath(toCP(ring), CL.PolyType.ptSubject, true);
  if (clips.length) c.AddPaths(clips, CL.PolyType.ptClip, true);
  const out = new CL.Paths(); c.Execute(CL.ClipType.ctDifference, out, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
  return out.map(fromCP).filter(r => area(r) > 1);
}
function inset(ring, d) {
  if (d <= 0) return ring;
  const co = new CL.ClipperOffset(2, 0.1*SC); co.AddPath(toCP(ring), CL.JoinType.jtMiter, CL.EndType.etClosedPolygon);
  const sol = new CL.Paths(); co.Execute(sol, -d*SC);
  const rs = sol.map(fromCP).filter(r => sarea(r) > 0);
  return rs.sort((a, b) => area(b) - area(a))[0] || null;
}

/* Beschriftungspunkt einer Linie: der Punkt, der dem Ziel am nächsten liegt (optional nur innerhalb eines Rechtecks) */
function naechsterPunkt(lines, ziel, box) {
  let best = null, bd = Infinity;
  for (const l of lines) for (const q of samplePath(l, 2)) { if (box && (q[0] < box[0] || q[1] < box[1] || q[0] > box[2] || q[1] > box[3])) continue; const d = Math.hypot(q[0] - ziel[0], q[1] - ziel[1]); if (d < bd) { bd = d; best = q; } }
  return best;
}
