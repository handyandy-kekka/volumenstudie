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
  // Eine Strassenkante ist durch eine Baulinie gedeckt, wenn die Linie auf mindestens der halben Kantenlänge höchstens 20 m dahinter liegt; sonst gilt dort weiter der Strassenabstand
  const blNah = q => S.bl.some(l => l.pts.some((a, i) => i + 1 < l.pts.length && punktStrecke(q, a, l.pts[i+1]) <= 20));
  const gedeckt = S.edgeType.map((t, i) => { if (!useBL || t !== 's') return false; const sp = samplePath([ring[i], ring[(i+1) % ring.length]], 2); return sp.filter(blNah).length >= sp.length / 2; });
  const dist = S.edgeType.map((t, i) => gedeckt[i] ? 0 : ({k: +P.gaK, g: +P.gaG, s: +P.gaS, '0': 0}[t]));
  let bb = baubereich(ring, dist);
  if (useBL) {
    const strU = S.streets || [], nah = q => punktRing(q, ring) <= 40;
    for (const l of S.bl) {
      // Strassenseite der Baulinie: von der Linie aus liegt dort die Strasse näher (sonst die kleinere Parzellenhälfte). Gebaut wird auf der anderen Seite.
      const sg = linienSeite(l.pts, strU, nah) || linienSeite(l.pts, strU) || kleinereSeite(l.pts, ring);
      l.seite = sg; bb = clipMany(bb, seitenFlaeche(l.pts, sg, 80), CL.ClipType.ctDifference);
    }
    bb = bb.filter(r => area(r) > 1);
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
/* Tiefster und höchster Punkt des gewachsenen Terrains an der Fassade */
function terrainAmFussabdruck(k) {
  if (!S.parcel || !S.terrain || k.fp.length < 3) return {min: 0, max: 0};
  const {ox, oy} = S.parcel, tz = samplePerim(k.fp.map(p => [p[0] - ox, p[1] - oy]), 1).map(p => H(p[0], p[1]));
  return {min: Math.min(...tz), max: Math.max(...tz)};
}
