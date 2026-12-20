/* Baurechtlicher Rahmen der Parzelle: anrechenbare Grundstücksfläche, Abstände je Parzellenkante, Baubereich
   (Gabarit im Grundriss), zulässige Höhe und Nutzungsziffer. Der Nutzer zeichnet die Baukörper selbst; hier wird
   nichts optimiert. Liest S (Ort) und P (Zonenvorgaben). */
const GAB_H = 2.85; // knappste übliche Geschosshöhe für die Geschosszahl im Gabarit

function baurecht() {
  if (!S.parcel) return null;
  const ring = S.parcel.ring, OE = S.parcel.n === 1 ? S.oereb : null, A = (OE && +OE.landArea) || area(ring);
  // Flächen ausserhalb der Bauzone (Wald, Landwirtschaft, Freihaltezone …) zählen nicht zur anrechenbaren Grundstücksfläche
  const NBZ = /Wald|Landwirtschaft|Freihalte|Reserve|Gew(ä|ae)sser|Erholung/i, nbz = OE && OE.zones ? OE.zones.filter(z => z.area > 0 && NBZ.test(z.txt)) : [];
  let nonBZ = nbz.reduce((s2, z) => s2 + z.area, 0); if (nonBZ >= A - 1) nonBZ = 0;
  // Waldabstand: Waldabstandslinie, sonst Abstand von der Waldfläche (amtliche Vermessung)
  const waldF = (S.lc || []).filter(f => /Wald|bestockt/i.test(f.art)).map(f => f.rings[0]);
  let waldCut = [], wald = null;
  if (S.wl && S.wl.length) {
    for (const l of S.wl) {
      // Waldseite: dort liegt der Wald näher an der Linie (sonst die kleinere Parzellenhälfte)
      const sg = linienSeite(l.pts, waldF.concat((S.wg || []).filter(g => g.pts.length > 3 && Math.hypot(g.pts[0][0] - g.pts.at(-1)[0], g.pts[0][1] - g.pts.at(-1)[1]) < 0.5).map(g => g.pts))) || kleinereSeite(l.pts, ring);
      waldCut.push(...seitenFlaeche(l.pts, sg, 400));
    }
    wald = {typ: 'linie'};
  } else if (+P.waldAbstand > 0 && waldF.length) {
    const buf = offsetPolys(waldF, +P.waldAbstand);
    if (clipMany([ring], buf, CL.ClipType.ctIntersection).some(r => area(r) > 1)) { waldCut = buf; wald = {typ: 'abstand', d: +P.waldAbstand}; }
  }
  // PBG § 259 Abs. 2 (Übergangsrecht): Wald und Waldabstandsflächen mehr als 15 m hinter der Waldabstandslinie fallen ausser Ansatz
  let wald259 = 0;
  if (P.regime === 'ZH' && waldCut.length) {
    const deep = wald.typ === 'linie' ? clipMany(waldCut, bufferLines(S.wl.map(l => l.pts), 15), CL.ClipType.ctDifference) : offsetPolys(waldF, Math.max(0, +P.waldAbstand - 15));
    const aus = clipMany([ring], clipMany(deep, waldF, CL.ClipType.ctUnion), CL.ClipType.ctIntersection).reduce((a2, r) => a2 + area(r), 0);
    const nbzW = nbz.filter(z => /Wald/i.test(z.txt)).reduce((a2, z) => a2 + z.area, 0);
    if (aus > nbzW + 1) { wald259 = aus - nbzW; if (nonBZ + wald259 >= A - 1) wald259 = 0; }
  }
  const aGSF = Math.max(1, A - nonBZ - wald259 - (+P.aGSFabzug || 0));
  const useBL = P.baulinie === 'ja' && S.bl && S.bl.length;
  // Abstand je Parzellenkante; mit Baulinie gilt an der Strasse die Baulinie statt des Strassenabstands
  // Eine Strassenkante ist durch eine Baulinie gedeckt, wenn auf mindestens der halben Kantenlänge senkrecht hinter der Kante
  // (bis 25 m in die Parzelle, bis 5 m davor) eine Baulinie liegt, die ungefähr gleich läuft wie die Kante. Sonst gilt dort der Strassenabstand.
  const cw = sarea(ring) < 0 ? -1 : 1, schnitt = (p, q, a, b) => { const d = (q[0]-p[0]) * (b[1]-a[1]) - (q[1]-p[1]) * (b[0]-a[0]); if (Math.abs(d) < 1e-9) return false; const t = ((a[0]-p[0]) * (b[1]-a[1]) - (a[1]-p[1]) * (b[0]-a[0])) / d, u = ((a[0]-p[0]) * (q[1]-p[1]) - (a[1]-p[1]) * (q[0]-p[0])) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
  const offen = []; // Stücke gedeckter Kanten, hinter denen die Baulinie fehlt (Linie endet vorher): dort gilt der Strassenabstand
  const gedeckt = S.edgeType.map((t, i) => { if (!useBL || t !== 's') return false; const a = ring[i], b = ring[(i+1) % ring.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]); if (L < 1e-6) return false;
    const e = [(b[0]-a[0]) / L, (b[1]-a[1]) / L], n = [-e[1] * cw, e[0] * cw], sp = L < 2 ? [[(a[0]+b[0]) / 2, (a[1]+b[1]) / 2]] : samplePath([a, b], 2);
    const hinter = q => { const p0 = [q[0] - n[0] * 5, q[1] - n[1] * 5], p1 = [q[0] + n[0] * 25, q[1] + n[1] * 25]; return S.bl.some(l => l.pts.some((c, k) => { const d = l.pts[k+1]; if (!d) return false; const ll = Math.hypot(d[0]-c[0], d[1]-c[1]); return ll > 1e-6 && Math.abs(((d[0]-c[0]) * e[0] + (d[1]-c[1]) * e[1]) / ll) >= 0.7 && schnitt(p0, p1, c, d); })); };
    const h = sp.map(hinter), ok = h.filter(Boolean).length >= sp.length / 2;
    if (ok && L >= 2) for (let k = 0; k < h.length; k++) if (!h[k]) { let m = k; while (m + 1 < h.length && !h[m + 1]) m++; const p0 = k === 0 ? sp[0] : [(sp[k-1][0] + sp[k][0]) / 2, (sp[k-1][1] + sp[k][1]) / 2], p1 = m === h.length - 1 ? sp[m] : [(sp[m][0] + sp[m+1][0]) / 2, (sp[m][1] + sp[m+1][1]) / 2]; if (Math.hypot(p1[0]-p0[0], p1[1]-p0[1]) >= 2) offen.push([p0, p1]); k = m; }
    return ok; });
  const dist = S.edgeType.map((t, i) => gedeckt[i] ? 0 : ({k: +P.gaK, g: +P.gaG, s: +P.gaS, '0': 0}[t]));
  let bb = baubereich(ring, dist);
  if (offen.length && +P.gaS > 0) bb = clipMany(bb, bufferLines(offen, +P.gaS), CL.ClipType.ctDifference).filter(r => area(r) > 1);
  if (useBL) {
    const strU = S.streets || [], nah = q => punktRing(q, ring) <= 40;
    for (const l of S.bl) {
      // Strassenseite der Baulinie: von der Linie aus liegt dort die Strasse näher (sonst die kleinere Parzellenhälfte). Gebaut wird auf der anderen Seite.
      const sg = linienSeite(l.pts, strU, nah) || linienSeite(l.pts, strU) || kleinereSeite(l.pts, ring);
      l.seite = sg; bb = clipMany(bb, seitenFlaeche(l.pts, sg, 80), CL.ClipType.ctDifference);
    }
    bb = bb.filter(r => area(r) > 1);
    // Reste, die nur über eine Ecke am Baubereich hängen oder jenseits der verlängerten Baulinie liegen (Parzellenecke zwischen zwei Baulinien), fallen weg
    if (bb.length) {
      const kern = offsetPolys(bb, -0.3); bb = kern.length ? clipMany(bb, offsetPolys(kern, 0.45), CL.ClipType.ctIntersection).filter(r => area(r) > 1) : bb;
      if (bb.length > 1) { const gr = bb.slice().sort((a, b) => area(b) - area(a))[0], m = centroid(gr);
        const verl = S.bl.map(l => { const p = l.pts, n = p.length, v = (a, b) => { const d = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [b[0] + (b[0]-a[0]) / d * 40, b[1] + (b[1]-a[1]) / d * 40]; }; return [v(p[1], p[0]), ...p, v(p[n-2], p[n-1])]; });
        bb = bb.filter(r => r === gr || !verl.some(p => p.some((a, k) => k + 1 < p.length && schnitt(centroid(r), m, a, p[k+1])))); }
    }
  }
  // Gewässerraum: nicht überbaubar
  let gwr = null;
  if (S.gwr && S.gwr.length && bb.length) {
    const ohne = bb.reduce((a, r) => a + area(r), 0);
    const mit = clipMany(bb, S.gwr.map(g => g.ring), CL.ClipType.ctDifference).filter(r => area(r) > 1), v = ohne - mit.reduce((a, r) => a + area(r), 0);
    if (v > 0.5) { bb = mit; gwr = {verlust: v}; }
  }
  if (waldCut.length) {
    const ohne = bb.reduce((a, r) => a + area(r), 0);
    bb = clipMany(bb, waldCut, CL.ClipType.ctDifference).filter(r => area(r) > 1);
    wald.verlust = ohne - bb.reduce((a, r) => a + area(r), 0);
  }
  // Zulässige Höhe; Hangzuschlag ab 10 % Neigung über dem Baubereich
  let slope = 0;
  if (S.terrain && bb.length) {
    const big = bb.slice().sort((a, b) => area(b) - area(a))[0], tz = samplePerim(big, 2).map(p => H(p[0], p[1]));
    const [x0, y0, x1, y1] = bbox(big), D = Math.max(1, Math.min(x1 - x0, y1 - y0));
    slope = (Math.max(...tz) - Math.min(...tz)) / D * 100;
  }
  const limH = +P.maxH + (slope >= 10 ? +P.hang || 0 : 0);
  const red = Math.min(100, Math.max(0, +P.reduktion || 0)), lim0 = ohneZiffer() ? Infinity : +P.zifferVal * aGSF, lim = lim0 * (1 - red / 100);
  const nGab = Math.max(0, Math.floor((limH - (+P.dachAufbau || 0)) / GAB_H + 1e-6)); // Vollgeschosse, die unter der Höhe Platz haben
  return {A, aGSF, nonBZ, wald259, nbz, wald, waldCut, gwr, dist, gedeckt, bb, bbA: bb.reduce((a, r) => a + area(r), 0), useBL, slope, limH, lim0, lim, red, nGab,
    uezMax: +P.uez > 0 ? +P.uez * aGSF : Infinity, gruenMin: +P.gruenZ > 0 ? +P.gruenZ * aGSF : 0};
}

/* Abstand eines Punkts zu einer Strecke bzw. zum Rand eines Rings */
function punktStrecke(p, a, b) { const dx = b[0]-a[0], dy = b[1]-a[1], l2 = dx*dx + dy*dy, t = l2 ? Math.max(0, Math.min(1, ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / l2)) : 0; return Math.hypot(p[0] - a[0] - dx*t, p[1] - a[1] - dy*t); }
function punktRing(p, ring) { if (pip(p, ring)) return 0; let d = Infinity; ring.forEach((a, i) => { d = Math.min(d, punktStrecke(p, a, ring[(i+1) % ring.length])); }); return d; }
/* Rückfall ohne Strassen- oder Waldflächen: die Seite, die den kleineren Teil der Parzelle abschneidet */
function kleinereSeite(pts, ring) { const A = sg => clipMany([ring], seitenFlaeche(pts, sg, 80), CL.ClipType.ctIntersection).reduce((a, r) => a + area(r), 0); return A(1) <= A(-1) ? 1 : -1; }
/* Keine Nutzungsziffer: ausdrücklich oder Wert 0 (z. B. Kern- und Quartiererhaltungszonen) */
function ohneZiffer() { return P.ziffer === 'none' || !(+P.zifferVal > 0); }
/* Höhenlage OK fertig Boden EG eines Baukörpers. Bezug ist das mittlere gewachsene Terrain entlang der Fassade.
   egModus 'auto': Mittel + 0.15 m; 'kote': feste Kote in m ü. M.
   Eine Kote, die mehr als 30 m vom Terrain abweicht, gilt als Fehleingabe und wird nicht verwendet. */
const EG_OFFSET = 0.15, EG_KOTE_MAX = 30;
function terrainMittel(k) {
  if (!S.parcel || !S.terrain || k.fp.length < 3) return null;
  const {ox, oy} = S.parcel, tz = samplePerim(k.fp.map(p => [p[0] - ox, p[1] - oy]), 1).map(p => H(p[0], p[1]));
  return tz.reduce((a, b) => a + b, 0) / tz.length;
}
const egZahl = v => v !== null && v !== '' && v !== undefined && Number.isFinite(+v);
function egKote(k) {
  const m = terrainMittel(k);
  if (k.egModus === 'kote' && egZahl(k.egKote) && (m == null || Math.abs(+k.egKote - m) <= EG_KOTE_MAX)) return +k.egKote;
  if (m == null) return 0;
  return m + EG_OFFSET;
}
/* GF und Gebäudevolumen nach der Terrainlinie getrennt: Je Geschoss wird über ein Raster (0.5 m) gemessen, welcher Teil der Geschosshöhe
   über dem gewachsenen Terrain liegt. Das Volumen teilt sich genau so, die Geschossfläche im selben Verhältnis. Der Dachaufbau liegt über Terrain.
   Ohne Terrainmodell: Vollgeschosse und Attika oberirdisch, Untergeschosse unterirdisch. */
function terrainTeilung(k) {
  const eg = egKote(k), st = M.stapel(k, eg), r = {GFo: 0, GFu: 0, Vo: 0, Vu: 0};
  const hat = !!(S.parcel && S.terrain), ox = hat ? S.parcel.ox : 0, oy = hat ? S.parcel.oy : 0;
  st.forEach((s, i) => {
    const a = M.flaeche(s.ring); let f = s.art === 'UG' ? 0 : 1;
    if (hat && s.ring.length >= 3 && s.h > 0) {
      const xs = s.ring.map(p => p[0] - ox), ys = s.ring.map(p => p[1] - oy), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const loc = s.ring.map(p => [p[0] - ox, p[1] - oy]), d = Math.max(0.5, Math.max(x1 - x0, y1 - y0) / 120);
      let n = 0, sum = 0;
      for (let x = x0 + d / 2; x < x1; x += d) for (let y = y0 + d / 2; y < y1; y += d) if (pip([x, y], loc)) { n++; sum += Math.max(0, Math.min(1, (s.z1 - H(x, y)) / s.h)); }
      if (n) f = sum / n;
    }
    r.GFo += a * f; r.GFu += a * (1 - f); r.Vo += a * s.h * f; r.Vu += a * s.h * (1 - f);
    if (i === st.length - 1 && s.art !== 'UG') r.Vo += a * (+P.dachAufbau || 0);
  });
  return r;
}
function terrainTeilungAlle() { const r = {GFo: 0, GFu: 0, Vo: 0, Vu: 0}; for (const k of APP.modell.koerper) { if (k.fp.length < 3) continue; const t = terrainTeilung(k); for (const q in r) r[q] += t[q]; } return r; }
/* Tiefster und höchster Punkt des gewachsenen Terrains an der Fassade */
function terrainAmFussabdruck(k) {
  if (!S.parcel || !S.terrain || k.fp.length < 3) return {min: 0, max: 0};
  const {ox, oy} = S.parcel, tz = samplePerim(k.fp.map(p => [p[0] - ox, p[1] - oy]), 1).map(p => H(p[0], p[1]));
  return {min: Math.min(...tz), max: Math.max(...tz)};
}
