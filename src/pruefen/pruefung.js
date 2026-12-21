/* Prüfung der gezeichneten Baukörper gegen die Zonenvorgaben. Reine Funktionen ohne Bildschirm und ohne Clipper,
   laufen auch in Node (tests/pruefung.test.js). Koordinaten lokal in m.

   Eingabe
     ctx  {ring, edgeType: ['k'|'g'|'s'|'0'], P (Zonenvorgaben), useBL, aGSF, lim, limH, art: key => Artikel,
           strasse: [Linienzug] (Verkehrsbaulinien, sonst Strassengrenze; für die Tiefe von 20 m nach PBG § 270 Abs. 2)}
     ks   [{id, name, fp, st: [{art, name, ring, z0, z1, h}], eg, tMin, tMax, tMean, kz: {aGF, Vo, F, nVG, nATT, nUG, okVG, okDach}}]
   Ergebnis: Liste {stufe: 'verstoss' | 'hinweis', regel, id, name, text, art, geo}
     geo {typ: 'seg', a, b} (Messlinie) oder {typ: 'ring', ring} (Fläche) oder null */
(function (root) {
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1), f2 = x => (Math.round(x * 100) / 100).toFixed(2), f0 = x => String(Math.round(x));
  const sarea = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const area = r => Math.abs(sarea(r));
  const pip = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function ptSeg(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0, q = [a[0] + t * dx, a[1] + t * dy]; return {d: Math.hypot(p[0] - q[0], p[1] - q[1]), q}; }
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const segX = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  /* Kleinster Abstand zwischen zwei Strecken mit den beiden nächsten Punkten */
  function segSeg(a, b, c, d) {
    if (segX(a, b, c, d)) return {d: 0, p: a, q: a};
    let best = null; const tryIt = (p, s0, s1, flip) => { const r = ptSeg(p, s0, s1); if (!best || r.d < best.d) best = flip ? {d: r.d, p: r.q, q: p} : {d: r.d, p, q: r.q}; };
    tryIt(a, c, d); tryIt(b, c, d); tryIt(c, a, b, true); tryIt(d, a, b, true);
    return best;
  }
  /* Kleinster Abstand Polygon zu Strecke bzw. Polygon zu Polygon (0, wenn sie sich schneiden oder eines im anderen liegt) */
  function ringSeg(ring, c, d) { let best = null; for (let i = 0; i < ring.length; i++) { const r = segSeg(ring[i], ring[(i + 1) % ring.length], c, d); if (!best || r.d < best.d) best = r; } return best; }
  function ringRing(A, B) { let best = null; for (let i = 0; i < B.length; i++) { const r = ringSeg(A, B[i], B[(i + 1) % B.length]); if (!best || r.d < best.d) best = r; } if (best.d > 0 && (pip(A[0], B) || pip(B[0], A))) return {d: 0, p: A[0], q: A[0]}; return best; }
  /* Kleinstes umschliessendes Rechteck über die Kantenrichtungen: Länge, Breite, Achse */
  function minRect(ring) { let best = null; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.05) return; const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], a = ring.map(r => r[0] * u[0] + r[1] * u[1]), b = ring.map(r => -r[0] * u[1] + r[1] * u[0]), w = Math.max(...a) - Math.min(...a), h = Math.max(...b) - Math.min(...b); if (!best || w * h < best.L * best.B - 1e-9) best = w >= h ? {L: w, B: h, u} : {L: h, B: w, u: [-u[1], u[0]]}; }); return best || {L: 0, B: 0, u: [1, 0]}; }
  const extent = (ring, u) => { const a = ring.map(r => r[0] * u[0] + r[1] * u[1]); return Math.max(...a) - Math.min(...a); };

  /* Grenzabstand je Parzellenkante inkl. Mehrlängenzuschlag aus der Fassadenlänge entlang der Kante */
  function abstandSoll(ctx, i, fp, k) {
    const P = ctx.P, t = ctx.edgeType[i], a = ctx.ring[i], b = ctx.ring[(i + 1) % ctx.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (t === '0' || L < 0.5) return null;
    if (t === 's') return ctx.useBL ? null : {d: +P.gaS, d0: +P.gaS, mlz: 0, typ: 's'};
    const d0 = t === 'g' ? +P.gaG : +P.gaK; let d = d0, fl = 0;
    if (+P.mlzAb > 0) { fl = extent(fp, [(b[0] - a[0]) / L, (b[1] - a[1]) / L]); d = Math.min(Math.max(d0, +P.mlzMax || 1e9), d0 + Math.max(0, fl - +P.mlzAb) * (+P.mlzFaktor || 1 / 3)); }
    const voll = d, red = abstandMinderung(ctx, k, d);
    return {d: voll - red.m, d0, mlz: voll - d0, fl, typ: t, red: red.m, weg: red.weg};
  }
  /* Herabsetzung des Grenzabstands (Stadt Zürich, BZO Art. 15): je weggelassenes und nicht durch ein Untergeschoss ersetztes Vollgeschoss
     P.gaRed Meter weniger, höchstens bis zum kantonalen Mindestmass von 3.5 m, sofern auch die Gebäudehöhe je weggelassenes Geschoss um
     P.gaRedH (3 m) unter der zulässigen bleibt. Untergeschosse zählen vorsichtshalber alle als Ersatz. */
  function abstandMinderung(ctx, k, d) {
    const P = ctx.P, r = +P.gaRed || 0; if (!(r > 0) || !k || !k.kz || !k.kz.nVG || d <= 3.5) return {m: 0, weg: 0};
    let weg = Math.max(0, Math.round(+P.vg || 0) - k.kz.nVG - (k.kz.nUG || 0)); const h = k.kz.okVG + (+P.dachAufbau || 0) - k.tMin;
    while (weg > 0 && h > ctx.limH - weg * (+P.gaRedH || 3) + 0.005) weg--;
    return {m: Math.min(weg * r, d - 3.5), weg};
  }
  /* Lage einer Parzellenkante in Worten (Norden ist oben, y nach Norden) */
  function seite(ring, i) {
    const a = ring[i], b = ring[(i + 1) % ring.length], cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const w = Math.atan2((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy) * 180 / Math.PI;
    return ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][((Math.round(w / 45) % 8) + 8) % 8];
  }
  /* Mehrlängenzuschlag je Fassadenteil (ABV §§ 23, 24, Figuren 7.5 bis 7.7). Wird nur gerechnet, wenn die einfache Rechnung mit der ganzen
     Gebäudeseite nicht aufgeht. Je Fassadenrichtung (jede Fassade von mindestens 1 m Länge):
     - Die massgebende Länge eines Fassadenpunkts reicht über alle Fassadenteile gleicher Blickrichtung, die auf seiner Höhe oder weiter vorn
       liegen: Der vorspringende Teil zählt nur mit sich selbst, der zurückliegende wird durch die vorspringenden hindurch gemessen.
     - Abgewinkelte Fassaden gelten als unendlich feine Abtreppung (§ 24 Abs. 3): Der Zuschlag wächst entlang der Schräge.
     - Rücksprünge bis 1.5 m Tiefe zählen nicht als Staffelung (vorsichtige Annahme, vgl. ABV § 6d für das harmonisierte Recht).
     - Zwei Vorsprünge gelten nur je für sich, wenn der Einschnitt dazwischen breiter ist als zweimal der Grundabstand (Figur 7.6 unten).
     - Gemessen wird rechtwinklig zur Fassade; über die Gebäudeecken gilt nur der Grundabstand (prüft der Aufrufer).
     Rückgabe: der grösste Fehlbetrag {fehlt, soll, ist, d0, mlz, fl, p, q, red, weg} oder null. */
  function mlzJeFassadenteil(ctx, i, k, d0) {
    const P = ctx.P, A = ctx.ring[i], B = ctx.ring[(i + 1) % ctx.ring.length], fp = k.fp, n = fp.length, sg = sarea(fp) >= 0 ? 1 : -1, ST = 0.5, TIEF = 1.5;
    const E = fp.map((p, j) => { const q = fp[(j + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return {p, q, l, e: l > 0 ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l] : [1, 0], m: l > 0 ? [sg * (q[1] - p[1]) / l, -sg * (q[0] - p[0]) / l] : [0, 0]}; });
    const S = []; E.forEach((s, j) => { if (s.l < 0.2) return; const c = Math.max(1, Math.round(s.l / ST)); for (let x = 0; x < c; x++) { const t = (x + 0.5) / c; S.push({p: [s.p[0] + (s.q[0] - s.p[0]) * t, s.p[1] + (s.q[1] - s.p[1]) * t], j, w: s.l / c}); } });
    const rx = B[0] - A[0], ry = B[1] - A[1]; let worst = null;
    E.forEach((s, j) => { if (s.l < 1) return; if (E.slice(0, j).some(o => o.l >= 1 && o.m[0] * s.m[0] + o.m[1] * s.m[1] > 0.9995)) return;   // gleiche Richtung schon gerechnet
      const den = s.m[0] * ry - s.m[1] * rx; if (Math.abs(den) < 1e-9) return;
      const M = S.filter(x => E[x.j].m[0] * s.m[0] + E[x.j].m[1] * s.m[1] > 0.5).map(x => ({...x, y: x.p[0] * s.m[0] + x.p[1] * s.m[1], x: x.p[0] * s.e[0] + x.p[1] * s.e[1]})).sort((a, b) => a.x - b.x);
      for (const pt of M) {
        const t = ((A[0] - pt.p[0]) * ry - (A[1] - pt.p[1]) * rx) / den, u = ((A[0] - pt.p[0]) * s.m[1] - (A[1] - pt.p[1]) * s.m[0]) / den; if (t < -0.01 || u < -1e-6 || u > 1 + 1e-6) continue;
        const vorn = M.filter(q => q.y >= pt.y - TIEF), ix = vorn.indexOf(pt); let lo = ix, hi = ix; const luecke = 2 * d0 + ST;
        while (lo > 0 && vorn[lo].x - vorn[lo - 1].x <= luecke) lo--; while (hi < vorn.length - 1 && vorn[hi + 1].x - vorn[hi].x <= luecke) hi++;
        const fl = vorn[hi].x - vorn[lo].x + (vorn[hi].w + vorn[lo].w) / 2, voll = Math.min(Math.max(d0, +P.mlzMax || 1e9), d0 + Math.max(0, fl - +P.mlzAb) * (+P.mlzFaktor || 1 / 3)), red = abstandMinderung(ctx, k, voll), soll = voll - red.m;
        if (t < soll - 0.01 && (!worst || soll - t > worst.fehlt)) worst = {fehlt: soll - t, soll, ist: t, d0, mlz: voll - d0, fl, p: pt.p, q: [pt.p[0] + s.m[0] * t, pt.p[1] + s.m[1] * t], red: red.m, weg: red.weg}; } });
    return worst;
  }
  function grenzabstand(ctx, k) {
    const out = [];
    ctx.ring.forEach((a, i) => {
      const soll = abstandSoll(ctx, i, k.gp || k.fp, k); if (!soll) return;
      const r = ringSeg(k.fp, a, ctx.ring[(i + 1) % ctx.ring.length]), aussen = !pip(k.fp[0], ctx.ring) && r.d > 0;
      if (r.d >= soll.d - 0.01 && !aussen) return;
      /* Gestaffelte oder abgewinkelte Fassaden: Zuschlag je Fassadenteil; über die Ecken und seitlich gilt der Grundabstand */
      if (!aussen && soll.mlz > 0.005 && soll.typ !== 's' && (!k.gp || k.gp === k.fp)) { const g0 = soll.d0 - abstandMinderung(ctx, k, soll.d0).m;
        if (r.d >= g0 - 0.01) { const w = mlzJeFassadenteil(ctx, i, k, soll.d0); if (!w) return;
          out.push({stufe: 'verstoss', regel: 'grenzabstand', id: k.id, name: k.name,
            text: `${soll.typ === 'g' ? 'Grosser Grenzabstand' : 'Grenzabstand'} zur Grenze im ${seite(ctx.ring, i)}: ${f2(w.ist)} m statt ${f2(w.soll)} m${w.mlz > 0.005 ? ` (Grundabstand ${f1(w.d0)} m + Mehrlängenzuschlag ${f2(w.mlz)} m für ${f1(w.fl)} m Fassadenteil, ABV § 24)` : ''}${w.red > 0.005 ? ` (um ${f2(w.red)} m herabgesetzt: ${w.weg} Vollgeschoss${w.weg > 1 ? 'e' : ''} weggelassen)` : ''}`,
            art: ctx.art(w.mlz > 0.005 ? 'mlzAb' : soll.typ === 'g' ? 'gaG' : 'gaK'), geo: {typ: 'seg', a: w.p, b: w.q}, fehlt: w.fehlt}); return; } }
      const was = soll.typ === 's' ? 'Strassenabstand' : soll.typ === 'g' ? 'Grosser Grenzabstand' : 'Grenzabstand';
      out.push({stufe: 'verstoss', regel: soll.typ === 's' ? 'strassenabstand' : 'grenzabstand', id: k.id, name: k.name,
        text: `${was} zur Grenze im ${seite(ctx.ring, i)}: ${f2(r.d)} m statt ${f2(soll.d)} m${soll.mlz > 0.005 ? ` (Grundabstand ${f1(soll.d0)} m + Mehrlängenzuschlag ${f2(soll.mlz)} m für ${f1(soll.fl)} m Fassade)` : ''}${soll.red > 0.005 ? ` (um ${f2(soll.red)} m herabgesetzt: ${soll.weg} Vollgeschoss${soll.weg > 1 ? 'e' : ''} weggelassen)` : ''}`,
        art: ctx.art(soll.typ === 's' ? 'gaS' : soll.mlz > 0.005 ? 'mlzAb' : soll.typ === 'g' ? 'gaG' : 'gaK'), geo: {typ: 'seg', a: r.p, b: r.q}, fehlt: soll.d - r.d});
    });
    if (k.fp.some(p => !pip(p, ctx.ring)) && !out.length) out.push({stufe: 'verstoss', regel: 'grenzabstand', id: k.id, name: k.name, text: 'Baukörper ragt über die Parzellengrenze', art: '', geo: null});
    return out;
  }
  /* Grenzabstand infolge Mehrhöhe, je Geschoss (Gebäudeteil, auch Attika) und Parzellenkante.
     - Kanton, PBG § 270 Abs. 2: ab 12 m über Terrain vergrössert sich der Abstand weiter hinten als 20 m ab der Verkehrsbaulinie und rückwärtig
       um die Mehrhöhe, höchstens auf 16.5 m. Die Mehrhöhe kommt zum Grenzabstand der BZO dazu (Grundabstand, mindestens 3.5 m, mit
       Mehrlängenzuschlag): VB.2019.00309, Stadt Zürich W6, 14.35 m Höhe ergibt 5 m + 2.35 m = 7.35 m. Seitlich innerhalb der 20 m gibt es
       keine Mehrhöhe. Abschaltbar mit P.p270 = 'nein'.
     - BZO: Grundabstand + Mehrlängenzuschlag + Mehrhöhenzuschlag (ABV § 21), falls die Gemeinde einen kennt (P.mhzAb, mhzFaktor, mhzMax).
     Massgebend ist das Grössere. § 260 Abs. 3 PBG (Überschreitung der zulässigen Höhe) gehört nicht hierher: Sondernutzungsplan und Arealüberbauung.
     Höhe: Oberkante des Geschosses über dem tiefsten Terrainpunkt am Baukörper. Rückwärtig ist eine Kante, die ungefähr parallel zur Strasse läuft;
     ohne bekannte Strassenlinie gilt jede Kante als rückwärtig. */
  function mehrhoehe(ctx, k) {
    const P = ctx.P, out = [], kant = P.p270 !== 'nein', mhzAb = +P.mhzAb || 0; if (!kant && !(mhzAb > 0)) return out;
    const sl = [], dach = +P.dachAufbau || 0; for (const l of ctx.strasse || []) for (let j = 0; j + 1 < l.length; j++) sl.push([l[j], l[j + 1]]);
    const tiefe = p => sl.reduce((m, s) => Math.min(m, ptSeg(p, s[0], s[1]).d), Infinity);
    const stuetz = ring => { const o = []; ring.forEach((p, j) => { const q = ring[(j + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5)); for (let x = 0; x < n; x++) o.push([p[0] + (q[0] - p[0]) * x / n, p[1] + (q[1] - p[1]) * x / n]); }); return o; };
    const oben = k.st.filter(g => g.art !== 'UG'), top = oben[oben.length - 1];
    /* Kein Geschoss über 12 m und kein kommunaler Mehrhöhenzuschlag: nichts zu prüfen (spart bei Parzellen mit vielen Kanten Rechenzeit) */
    if (!(mhzAb > 0) && !oben.some(g => g.z1 + (g === top ? dach : 0) - k.tMin > 12.005)) return out;
    ctx.ring.forEach((a, i) => {
      const t = ctx.edgeType[i]; if (t === 's' || t === '0') return; const b = ctx.ring[(i + 1) % ctx.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), base = abstandSoll(ctx, i, k.gp || k.fp, k); if (!base) return;
      let rueck = true; if (sl.length) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let bs = null; for (const s of sl) { const d = ptSeg(m, s[0], s[1]).d; if (!bs || d < bs.d) bs = {d, s}; } const ls = Math.hypot(bs.s[1][0] - bs.s[0][0], bs.s[1][1] - bs.s[0][1]) || 1; rueck = Math.abs(((b[0] - a[0]) * (bs.s[1][0] - bs.s[0][0]) + (b[1] - a[1]) * (bs.s[1][1] - bs.s[0][1])) / (L * ls)) >= 0.7; }
      let worst = null;
      for (const g of oben) { const h = g.z1 + (g === top ? dach : 0) - k.tMin, mhz = mhzAb > 0 ? Math.max(0, h - mhzAb) * (+P.mhzFaktor || 1) : 0; let bzo = base.d + mhz; if (+P.mhzMax > 0) bzo = Math.min(bzo, Math.max(base.d, +P.mhzMax));
        const g0 = Math.max(3.5, base.d), kz = kant && h > 12.005 ? Math.max(g0, Math.min(16.5, g0 + h - 12)) : 0, rAll = ringSeg(g.ring, a, b);
        if (mhz > 0.005 && rAll.d < bzo - 0.01 && (!worst || bzo - rAll.d > worst.fehlt)) worst = {fehlt: bzo - rAll.d, soll: bzo, r: rAll, g, h, src: 'bzo', mhz, kz};
        if (kz > bzo + 0.005) { let r = rAll; if (!rueck) { r = null; for (const p of stuetz(g.ring)) { if (tiefe(p) <= 20) continue; const x = ptSeg(p, a, b); if (!r || x.d < r.d) r = {d: x.d, p, q: x.q}; } }
          if (r && r.d < kz - 0.01 && (!worst || kz - r.d > worst.fehlt)) worst = {fehlt: kz - r.d, soll: kz, r, g, h, src: 'kanton', bzo, mhz, g0}; } }
      if (!worst) return; const w = worst, wo = `Grenzabstand zur Grenze im ${seite(ctx.ring, i)}, ${w.g.name} (Oberkante ${f2(w.h)} m über dem tiefsten Terrainpunkt): ${f2(w.r.d)} m statt ${f2(w.soll)} m. `;
      const bzoT = `BZO: ${f1(base.d0)} m${base.mlz > 0.005 ? ` + Mehrlängenzuschlag ${f2(base.mlz)} m` : ''}${w.mhz > 0.005 ? ` + Mehrhöhenzuschlag ${f2(w.mhz)} m (ab ${f1(mhzAb)} m Höhe)` : ''}${base.mlz > 0.005 || w.mhz > 0.005 ? ` = ${f2(w.src === 'bzo' ? w.soll : w.bzo)} m` : ''}`;
      out.push({stufe: 'verstoss', regel: 'mehrhoehe', id: k.id, name: k.name, fehlt: w.fehlt, geo: {typ: 'seg', a: w.r.p, b: w.r.q}, herkunft: w.src === 'kanton' ? 'Kanton' : 'BZO',
        text: w.src === 'kanton' ? wo + `Grenzabstand ${f2(w.g0)} m + ${f2(w.h - 12)} m Mehrhöhe über 12 m (Kanton, PBG § 270 Abs. 2)${w.soll < w.g0 + w.h - 12 - 0.005 ? ', begrenzt auf das Höchstmass von 16.5 m' : ''}, ${rueck ? (sl.length ? 'rückwärtige Grenze' : 'als rückwärtig behandelt, weil keine Strassenlinie bekannt ist') : `seitliche Grenze, Gebäudeteil weiter hinten als 20 m ab ${ctx.useBL ? 'Baulinie' : 'Strassengrenze'}`}. Grenzabstand ohne Mehrhöhe nach ${bzoT}.`
          : wo + `Massgebend ist die ${bzoT}.${w.kz ? ` Mit Mehrhöhe nach Kanton (PBG § 270 Abs. 2): ${f2(w.kz)} m.` : ''}`,
        art: w.src === 'kanton' ? 'PBG § 270 Abs. 2' : (ctx.art('mhzAb') || 'BZO, ABV § 21')});
    });
    return out;
  }
  /* Gebäudeabstand zwischen eigenen Baukörpern: Summe der Grenzabstände, sofern nichts anderes vorgegeben ist */
  function gebaeudeabstand(ctx, ks) {
    const out = [], P = ctx.P, soll = +P.gebAbst > 0 ? +P.gebAbst : 2 * +P.gaK;
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const r = ringRing(ks[i].fp, ks[j].fp);
      if (r.d < 0.05) { const A = ks[i], B = ks[j], v = Math.abs((A.eg || 0) - (B.eg || 0)), hG = Math.min(...[A, B].flatMap(x => (x.st || []).filter(g => g.art === 'VG').map(g => g.h)), 9);
        out.push({stufe: 'hinweis', regel: 'gebaeudeabstand', id: A.id, name: A.name + ' / ' + B.name, art: v > 0.05 ? 'PBG § 275 Abs. 1' : ctx.art('gebAbst'), geo: null,
          text: 'Baukörper berühren oder überschneiden sich: gelten als zusammengebaut. Gebäudelänge, Grenzabstand und Mehrlängenzuschlag werden gemeinsam geprüft, Höhe, Geschosszahl und Untergeschoss je Gebäudeteil.' + (v > 0.05 ? ` Höhenversatz ${f2(v)} m.` + (v < hG - 0.05 ? ' Der Versatz ist kleiner als ein Geschoss: Ob die Teile damit als gestaffelt gelten und je für sich gezählt werden, ist rechtlich offen.' : '') : '')}); continue; }
      if (r.d < soll - 0.01) out.push({stufe: 'verstoss', regel: 'gebaeudeabstand', id: ks[i].id, id2: ks[j].id, name: ks[i].name + ' / ' + ks[j].name,
        text: `Gebäudeabstand ${f2(r.d)} m statt ${f2(soll)} m${+P.gebAbst > 0 ? '' : ' (Summe der Grenzabstände)'}`, art: ctx.art('gebAbst'), geo: {typ: 'seg', a: r.p, b: r.q}});
    }
    return out;
  }
  function hoehen(ctx, k) {
    const out = [], P = ctx.P, ZH = P.regime === 'ZH', dach = +P.dachAufbau || 0, wort = ZH ? 'Gebäudehöhe' : 'Fassadenhöhe';
    if (!k.kz.nVG) return out;
    const h = k.kz.okVG + dach - k.tMin;
    if (h > ctx.limH + 0.005) out.push({stufe: 'verstoss', regel: 'hoehe', id: k.id, name: k.name, text: `${wort} ${f2(h)} m statt höchstens ${f2(ctx.limH)} m, gemessen ab dem tiefsten gewachsenen Terrain an der Fassade (${f2(k.tMin)} m ü. M.)`, art: ctx.art('maxH'), geo: {typ: 'ring', ring: k.fp}});
    const ges = k.kz.okDach - k.tMin, gMax = ZH ? ctx.limH + (+P.firstH || 0) : +P.gesamtH;
    if (k.kz.nATT && gMax > 0 && ges > gMax + 0.005) out.push({stufe: 'verstoss', regel: 'gesamthoehe', id: k.id, name: k.name, text: ZH ? `Attika reicht ${f2(ges)} m über das tiefste Terrain, das Dachprofil erlaubt ${f2(gMax)} m (Gebäudehöhe + ${f1(+P.firstH)} m)` : `Gesamthöhe ${f2(ges)} m statt höchstens ${f2(gMax)} m`, art: ctx.art(ZH ? 'firstH' : 'gesamtH'), geo: null});
    if (+P.egMax > 0 && k.eg - k.tMin > +P.egMax + 0.005) out.push({stufe: 'hinweis', regel: 'eg', id: k.id, name: k.name, text: `Boden EG liegt ${f2(k.eg - k.tMin)} m über dem tiefsten gewachsenen Boden (Richtwert ${f2(+P.egMax)} m). Am Hang ist das nur ein Hinweis; ersetzt ein Untergeschoss ein Vollgeschoss, darf der Boden darüber höher liegen`, art: ctx.art('egMax'), geo: null});
    return out;
  }
  function geschosse(ctx, k) {
    const out = [], P = ctx.P;
    /* Untergeschosse: zählt als Geschoss, wenn es Wohn- oder Arbeitsräume hat (Kelleranteil unter 100 %) oder zu weit aus dem gewachsenen Boden ragt.
       Altes Recht (PBG § 276 Abs. 1): mehrheitlich über dem Boden = mehr als die halbe Geschosshöhe; neues Recht (§ 275 Abs. 3): im Mittel mehr als 2.5 m. */
    const ZH = P.regime === 'ZH', ugs = k.st.filter(g => g.art === 'UG').map(g => {
      const heraus = g.z1 - k.tMean, thr = +P.ugHeraus > 0 ? +P.ugHeraus : ZH ? g.h / 2 : 2.5, wohn = g.keller != null && g.keller < 100, lage = heraus > thr + 0.005;
      return {g, heraus, thr, wohn, lage, zaehlt: wohn || lage};
    });
    const nZ = ugs.filter(u => u.zaehlt).length, frei = Math.max(0, Math.round(+P.ug || 0)), ers = Math.max(0, nZ - frei), artUG = ZH ? 'PBG § 276 (Übergangsrecht), ABV Anhang 2 § 9' : 'PBG § 275 Abs. 3, § 276';
    if (k.kz.nVG + ers > +P.vg) out.push({stufe: 'verstoss', regel: 'vollgeschosse', id: k.id, name: k.name, text: ers ? `${k.kz.nVG} Vollgeschosse und ${ers} anrechenbare${ers > 1 ? '' : 's'} Untergeschoss${ers > 1 ? 'e' : ''}, ${ers > 1 ? 'die' : 'das'} ein Vollgeschoss ersetz${ers > 1 ? 'en' : 't'}, statt höchstens ${P.vg} Vollgeschosse` : `${k.kz.nVG} Vollgeschosse statt höchstens ${P.vg}`, art: ers ? artUG : ctx.art('vg'), geo: {typ: 'ring', ring: k.fp}});
    if (k.kz.nATT > +P.dg) out.push({stufe: 'verstoss', regel: 'dachgeschosse', id: k.id, name: k.name, text: `${k.kz.nATT} Attikageschoss, zulässig ${P.dg} Dach- bzw. Attikageschoss`, art: ctx.art('dg'), geo: null});
    const ugMax = +P.ugMax || 1.5;
    for (const u of ugs) {
      if (u.zaehlt) out.push({stufe: 'hinweis', regel: 'ug', id: k.id, name: k.name, text: `${u.g.name} zählt als Geschoss: ${u.wohn ? `es hat Wohn- oder Arbeitsräume (Keller ${Math.round(u.g.keller)} %)` : `es ragt im Mittel ${f2(u.heraus)} m aus dem gewachsenen Boden (mehr als ${f2(u.thr)} m)`}. ${frei ? `Die Zone erlaubt ${frei} anrechenbare${frei > 1 ? '' : 's'} Untergeschoss${frei > 1 ? 'e' : ''}.` : 'Die Zone erlaubt kein anrechenbares Untergeschoss, es ersetzt ein Vollgeschoss.'}${u.lage && !u.wohn ? ' An die Ausnützung wird seine Fläche erst angerechnet, wenn der Kelleranteil des Geschosses gesetzt ist.' : ''}`, art: artUG, geo: null});
      else if (u.g.z1 - k.tMin > ugMax + 0.005) out.push({stufe: 'hinweis', regel: 'ug', id: k.id, name: k.name, text: `${u.g.name} (Keller, nicht anrechenbar) ragt am tiefsten Punkt ${f2(u.g.z1 - k.tMin)} m aus dem gewachsenen Boden. Sichtbar sein dürfen höchstens ${f1(ugMax)} m über dem gestalteten Boden`, art: 'PBG § 293 Abs. 1', geo: null});
    }
    return out;
  }
  function gebaeudelaenge(ctx, k) {
    const max = +ctx.P.laengeMax; if (!(max > 0) || (k.gp && !k.gErst)) return [];
    const r = minRect(k.gp || k.fp); if (r.L <= max + 0.01) return [];
    return [{stufe: 'verstoss', regel: 'laenge', id: k.id, name: k.gName || k.name, text: `Gebäudelänge ${f2(r.L)} m statt höchstens ${f2(max)} m${k.gp ? ' (zusammengebaute Gebäudeteile gemeinsam)' : ''}`, art: ctx.art('laengeMax'), geo: {typ: 'ring', ring: k.fp}}];
  }
  /* Zusammengebaute Baukörper (Gebäudeteile, die sich berühren) bilden ein Gebäude: gp = Eckpunkte aller Teile, für Länge und Mehrlängenzuschlag */
  function gruppen(ks) {
    const g = ks.map((_, i) => i), f = i => g[i] === i ? i : (g[i] = f(g[i]));
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (ringRing(ks[i].fp, ks[j].fp).d < 0.05) g[f(i)] = f(j);
    ks.forEach((k, i) => { const m = ks.filter((_, j) => f(j) === f(i)); delete k.gp; delete k.gErst; delete k.gName; if (m.length > 1) { k.gp = m.flatMap(x => x.fp); k.gErst = m[0] === k; k.gName = m.map(x => x.name).join(' / '); } });
    return ks;
  }
  /* Fiktive Giebelseiten eines Flachdachs (ABV Figur 6.4): Man denkt sich ein Satteldach, der First folgt der Längsrichtung.
     Giebelseite ist eine Stirnseite: beide Ecken ausspringend, die beiden Nachbarseiten laufen gegenläufig und sind mindestens so lang.
     Beim Rechteck sind das die beiden kurzen Seiten, beim L die Stirnseiten der beiden Schenkel; alle anderen Seiten (auch im inneren
     Winkel) sind Traufseiten. Ist das Rechteck höchstens so gestreckt wie `frei` (Quadrat 1, Stadt Zürich 4:3), ist die Firstrichtung
     frei: dann gibt es zwei Lesarten. Rückgabe: Liste von Lesarten, je ein Wahrheitswert pro Kante (true = Giebelseite). */
  function giebel(ring, frei = 1) {
    const n = ring.length, E = ring.map((p, i) => { const q = ring[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); return {L, u: L > 0 ? [dx / L, dy / L] : [0, 0]}; });
    let A = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }); const sg = A >= 0 ? 1 : -1;
    const konvex = (a, b) => sg * (a.u[0] * b.u[1] - a.u[1] * b.u[0]) > 0.3;
    const g = E.map((e, i) => { const p = E[(i + n - 1) % n], q = E[(i + 1) % n]; return e.L > 0.2 && konvex(p, e) && konvex(e, q) && p.u[0] * q.u[0] + p.u[1] * q.u[1] < -0.7 && Math.min(p.L, q.L) >= e.L * 0.98; });
    if (n === 4 && E.every((e, i) => konvex(e, E[(i + 1) % 4]))) {
      const a = Math.max(E[0].L, E[2].L), b = Math.max(E[1].L, E[3].L), r = Math.max(a, b) / Math.max(0.01, Math.min(a, b));
      if (r <= frei + 0.01) return [[true, false, true, false], [false, true, false, true]];
      return [a >= b ? [false, true, false, true] : [true, false, true, false]];
    }
    /* Rechteck mit kleinen Staffelungen (Vor- und Rücksprünge an den Längsseiten, mindestens 85 % des umschreibenden Rechtecks): Die Dachform
       bleibt die des Rechtecks. Giebelseiten sind die Stirnseiten ganz aussen; die kurzen Rückwände der Staffelung sind es nicht. Annahme. */
    { const mr = minRect(ring), u = mr.u, recht = E.every(e => e.L < 0.2 || Math.abs(e.u[0] * u[0] + e.u[1] * u[1]) > 0.995 || Math.abs(e.u[0] * u[0] + e.u[1] * u[1]) < 0.1);
      if (n > 4 && recht && mr.L * mr.B > 0 && Math.abs(A) / 2 >= 0.85 * mr.L * mr.B) {
        /* ax = Firstrichtung. Giebelseite: rechtwinklig zum First und ganz aussen; sie muss an beiden Enden über mindestens 85 % der Breite gerade durchlaufen. */
        const lesart = ax => { const q = [-ax[1], ax[0]], pa = ring.map(p => p[0] * ax[0] + p[1] * ax[1]), lo = Math.min(...pa), hi = Math.max(...pa), pq = ring.map(p => p[0] * q[0] + p[1] * q[1]), w = Math.max(...pq) - Math.min(...pq); let l0 = 0, l1 = 0;
          const g = E.map((e, i) => { if (!(e.L > 0.2 && Math.abs(e.u[0] * ax[0] + e.u[1] * ax[1]) < 0.1)) return false; if (Math.abs(pa[i] - lo) < 0.1) { l0 += e.L; return true; } if (Math.abs(pa[i] - hi) < 0.1) { l1 += e.L; return true; } return false; });
          return l0 >= 0.85 * w && l1 >= 0.85 * w ? g : null; };
        const les = [lesart(u), mr.L / Math.max(0.01, mr.B) <= frei + 0.01 ? lesart([-u[1], u[0]]) : null].filter(Boolean);
        if (les.length) return les; } }
    return [g];
  }
  /* Attika: Rückversatz gegenüber dem obersten Vollgeschoss, fassadenbündige Anteile, Flächenanteil */
  function attika(ctx, k) {
    const out = [], P = ctx.P, att = k.st.filter(g => g.art === 'ATT').pop(), vg = k.st.filter(g => g.art === 'VG').pop(); if (!att || !vg) return out;
    const rk = P.attikaModus === 'laengs-h2' ? (att.h + (+P.dachAufbau || 0)) / 2 : +P.attikaRueck || 0, nurLaengs = P.attikaModus === 'laengs' || P.attikaModus === 'laengs-h2', ax = minRect(vg.ring).u;
    /* Gemessen wird rechtwinklig zur Fassade nach innen (das Profil), nicht zum nächsten Punkt der Attika: so stören die Seitenwände eines
       fassadenbündigen Stücks nicht. Der bündige Anteil wird je Fassade gezählt (PBG § 292: ein Drittel der betreffenden Fassadenlänge). */
    let n = 0, buendig = 0, nah = 0, dMin = 1e9, wo = null, bMax = 0;
    const sg = area(vg.ring) && vg.ring.reduce((t, p, i) => { const q = vg.ring[(i + 1) % vg.ring.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) >= 0 ? 1 : -1;
    const strahl = (p, nn) => { let d = 1e9; att.ring.forEach((c, x) => { const e = att.ring[(x + 1) % att.ring.length], rx = e[0] - c[0], ry = e[1] - c[1], den = nn[0] * ry - nn[1] * rx;
      if (Math.abs(den) < 1e-9) { const r = ptSeg(p, c, e); if (r.d < 0.15) d = Math.min(d, 0); return; }
      const t = ((c[0] - p[0]) * ry - (c[1] - p[1]) * rx) / den, u = ((c[0] - p[0]) * nn[1] - (c[1] - p[1]) * nn[0]) / den; if (u >= -1e-6 && u <= 1 + 1e-6 && t >= -0.15) d = Math.min(d, Math.max(0, t)); }); return d; };
    const lesarten = nurLaengs ? giebel(vg.ring, +P.firstFrei || 1) : [null], zaehl = gb => { n = 0; buendig = 0; nah = 0; dMin = 1e9; wo = null; bMax = 0;
    vg.ring.forEach((a, i) => { const b = vg.ring[(i + 1) % vg.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) return;
      const laengs = gb ? !gb[i] : true, m = Math.max(1, Math.round(L / 0.5)), nn = [-sg * (b[1] - a[1]) / L, sg * (b[0] - a[0]) / L]; let bk = 0;
      for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = strahl(p, nn);
        n++; if (d < 0.15 && !laengs) continue; if (d < 0.15) { buendig++; bk++; } else if (d < rk - 0.05 && (!nurLaengs || laengs)) { nah++; if (d < dMin) { dMin = d; wo = {typ: 'seg', a: p, b: [p[0] + nn[0] * d, p[1] + nn[1] * d]}; } } }
      if (L >= 3) bMax = Math.max(bMax, bk / m); });
      return {n, buendig, nah, dMin, wo, bMax}; };
    { const best = lesarten.map(zaehl).sort((x, y) => x.nah - y.nah || x.bMax - y.bMax)[0]; ({n, buendig, nah, dMin, wo, bMax} = best); }
    const geregelt = +P.attikaBuendig > 0, mx = geregelt ? +P.attikaBuendig : P.regime === 'ZH' ? 1 / 3 : 0.5, mxNah = 0.02;
    if (rk > 0 && n && nah / n > mxNah) out.push({stufe: 'verstoss', regel: 'attika', id: k.id, name: k.name, text: `Attika: Rückversatz ${f2(dMin)} m statt ${f2(rk)} m${nurLaengs ? ' an den fiktiven Traufseiten' : ''} (auf ${f0(nah / n * 100)} % der Fassade)`, art: ctx.art('attikaProfil') || ctx.art('attikaRueck'), geo: wo});
    if (n && bMax > mx + 0.03) out.push({stufe: nurLaengs && rk > 0 ? 'verstoss' : 'hinweis', regel: 'attika', id: k.id, name: k.name, text: `Attika auf ${f0(bMax * 100)} % einer Fassade fassadenbündig: als Dachaufbauten je Fassade höchstens ${Math.abs(mx - 1 / 3) < 0.01 ? '1/3' : mx === 0.5 ? 'die Hälfte' : f0(mx * 100) + ' %'}${geregelt ? '' : ', sofern die BZO nichts anderes bestimmt'}`, art: (geregelt && ctx.art('attikaBuendig')) || 'PBG § 292', geo: null});
    if (+P.attikaMax > 0 && +P.attikaMax < 1 && area(att.ring) > +P.attikaMax * area(vg.ring) + 0.5) out.push({stufe: 'verstoss', regel: 'attika', id: k.id, name: k.name, text: `Attika ${f0(area(att.ring))} m² statt höchstens ${f0(+P.attikaMax * area(vg.ring))} m² (${f0(+P.attikaMax * 100)} % des obersten Vollgeschosses)`, art: ctx.art('attikaMax'), geo: {typ: 'ring', ring: att.ring}});
    return out;
  }
  function ziffern(ctx, ks) {
    const out = [], P = ctx.P, sum = key => ks.reduce((s, k) => s + k.kz[key], 0); if (!ks.length) return out;
    const aGF = sum('aGF'), Vo = sum('Vo'), F = sum('F'), z = P.ziffer, zw = f2(+P.zifferVal);
    if ((z === 'AZ' || z === 'GFZ') && aGF > ctx.lim + 0.5) out.push({stufe: 'verstoss', regel: 'ziffer', id: null, name: 'Alle Baukörper', text: `${z === 'AZ' ? 'Ausnützung' : 'Geschossfläche'}: ${f0(aGF)} m² statt höchstens ${f0(ctx.lim)} m² (${z} ${f2(aGF / ctx.aGSF)} statt ${zw}), ${f0(aGF - ctx.lim)} m² zu viel`, art: ctx.art('zifferVal'), geo: null});
    if (z === 'BMZ' && Vo > ctx.lim + 0.5) out.push({stufe: 'verstoss', regel: 'ziffer', id: null, name: 'Alle Baukörper', text: `Baumasse: ${f0(Vo)} m³ statt höchstens ${f0(ctx.lim)} m³ (BMZ ${f2(Vo / ctx.aGSF)} statt ${zw})`, art: ctx.art('zifferVal'), geo: null});
    if (+P.uez > 0 && F > +P.uez * ctx.aGSF + 0.5) out.push({stufe: 'verstoss', regel: 'uez', id: null, name: 'Alle Baukörper', text: `Überbauung: ${f0(F)} m² Fussabdruck statt höchstens ${f0(+P.uez * ctx.aGSF)} m² (ÜZ ${f2(F / ctx.aGSF)} statt ${f2(+P.uez)})`, art: ctx.art('uez'), geo: null});
    if (+P.gruenZ > 0 && ctx.aGSF - F < +P.gruenZ * ctx.aGSF - 0.5) out.push({stufe: 'verstoss', regel: 'gruen', id: null, name: 'Alle Baukörper', text: `Grünfläche: nach Abzug der Fussabdrücke bleiben ${f0(ctx.aGSF - F)} m², verlangt sind ${f0(+P.gruenZ * ctx.aGSF)} m² (${f0(+P.gruenZ * 100)} %)`, art: ctx.art('gruenZ'), geo: null});
    const aAtt = ks.reduce((s, k) => s + (k.kz.aATT || 0), 0);
    if (+P.dgAnteil > 0 && aAtt > +P.dgAnteil * ctx.lim + 0.5 && ctx.lim < Infinity) out.push({stufe: 'verstoss', regel: 'dgAnteil', id: null, name: 'Alle Baukörper', text: `Dach-/Attikageschoss ${f0(aAtt)} m² statt höchstens ${f0(+P.dgAnteil * ctx.lim)} m² (${f0(+P.dgAnteil * 100)} % der zulässigen aGF)`, art: ctx.art('dgAnteil'), geo: null});
    return out;
  }
  function pruefen(ctx, ks) {
    const out = []; gruppen(ks);
    for (const k of ks) out.push(...grenzabstand(ctx, k), ...mehrhoehe(ctx, k), ...hoehen(ctx, k), ...geschosse(ctx, k), ...gebaeudelaenge(ctx, k), ...attika(ctx, k));
    out.push(...gebaeudeabstand(ctx, ks), ...ziffern(ctx, ks));
    return out;
  }
  const api = {seite, pruefen, gruppen, grenzabstand, mehrhoehe, gebaeudeabstand, hoehen, geschosse, gebaeudelaenge, attika, giebel, ziffern, abstandSoll, abstandMinderung, ringSeg, ringRing, minRect};
  root.VS_PRUEFUNG = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
