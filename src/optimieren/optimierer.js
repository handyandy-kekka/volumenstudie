/* Automatischer Vorschlag für die Aussenhülle (Etappe 1). Reine Funktionen ohne Bildschirm und ohne Clipper,
   laufen auch in Node (tests/optimierer.test.js). Koordinaten lokal in m, y nach Norden.

   Vorgehen: Aus dem Baubereich entstehen Zeilen und Punkthäuser in wenigen Richtungen (den Kanten des Baubereichs
   folgend), Tiefen und Teilungen. Jede Anordnung wird als Modell aufgebaut, mit der bestehenden Prüfung
   (src/pruefen/pruefung.js) geprüft, wo nötig zurückgeschnitten und auf die Zielausnützung gekürzt. Nur Anordnungen
   ohne Verstoss werden bewertet: vermietbare Fläche, Ausrichtung und Belichtung, Einfachheit.

   Eingabe
     env  {ring, edgeType, P, bb: [Ring] (Baubereich), lim, limH, aGSF, useBL, strasse, art, H: (x, y) => Terrain, dgS}
     opt  {reserve 0.03, bMin 12, bStelle 6, kante 3, attika true, drittel true (bündiger Attika-Anteil nach den Zonenvorgaben), drittelLage 'ecke' (oder 'mitte'), hang true (am Hang: Keller bergseitig im EG, Wohnräume talseitig im UG), bruestung 1, wohnTiefe 8, gewerbeEG false, aussicht (Azimut in Grad oder null), egTief 1 (Boden EG höchstens so tief unter dem mittleren Terrain),
           laerm (Azimut, null oder 'auto' = Strassenseite), maxKoerper, gewichte {f, o, e}, maxAnordnungen, zeit (ms)}
   Ergebnis {varianten: [{titel, koerper: [Baukörper, lokal], werte, punkte, text}], geprueft, gueltig, grund} */
(function (root) {
  const M = root.VS_MODELL || require('../modell/modell.js'), PR = root.VS_PRUEFUNG || require('../pruefen/pruefung.js');
  const sarea = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const area = r => Math.abs(sarea(r));
  const umfang = r => r.reduce((s, p, i) => s + Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1]), 0);
  const ccw = r => sarea(r) < 0 ? r.slice().reverse() : r;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const pip = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const WAND = 0.35, KERN = 24, WHG = 95, EG_OFFSET = 0.15;

  /* Polygon an einer Geraden schneiden: behalten wird die Seite (x − p0) · n ≥ 0. Liefert alle Teilstücke (auch bei einspringenden Ecken). */
  function clipHalf(ring, p0, n) {
    const d = ring.map(p => { const v = (p[0] - p0[0]) * n[0] + (p[1] - p0[1]) * n[1]; return Math.abs(v) < 1e-7 ? 1e-7 : v; });
    if (d.every(x => x > 0)) return [ring]; if (d.every(x => x < 0)) return [];
    const u = [-n[1], n[0]], out = [];
    ring.forEach((a, i) => { const j = (i + 1) % ring.length, b = ring[j], da = d[i], db = d[j];
      if (da > 0) out.push({p: a});
      if ((da > 0) !== (db > 0)) { const s = da / (da - db), q = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; out.push({p: q, x: true, t: dot(q, u), aus: da > 0}); } });
    const xs = out.filter(o => o.x).sort((a, b) => a.t - b.t); for (let j = 0; j + 1 < xs.length; j += 2) { xs[j].partner = xs[j + 1]; xs[j + 1].partner = xs[j]; }
    out.forEach((o, i) => { o.i = i; });
    const res = [];
    for (const start of out) { if (start.seen) continue; const r = []; let cur = start, guard = 0;
      while (cur && !cur.seen && guard++ < 10000) { cur.seen = true; r.push(cur.p); cur = cur.x && cur.aus && cur.partner ? cur.partner : out[(cur.i + 1) % out.length]; }
      if (r.length >= 3 && area(r) > 0.5) res.push(r); }
    return res;
  }
  const clipMulti = (rings, p0, n) => rings.flatMap(r => clipHalf(r, p0, n));
  /* Ausschnitt quer (v zwischen y0 und y1) und längs (u zwischen x0 und x1) zur Richtung u */
  function ausschnitt(rings, u, v, y0, y1, x0, x1) {
    let r = rings;
    if (y0 != null) r = clipMulti(r, [v[0] * y0, v[1] * y0], v);
    if (y1 != null) r = clipMulti(r, [v[0] * y1, v[1] * y1], [-v[0], -v[1]]);
    if (x0 != null) r = clipMulti(r, [u[0] * x0, u[1] * x0], u);
    if (x1 != null) r = clipMulti(r, [u[0] * x1, u[1] * x1], [-u[0], -u[1]]);
    return r;
  }
  const spanne = (ring, u) => { const a = ring.map(p => dot(p, u)); return [Math.min(...a), Math.max(...a)]; };
  /* Breite quer zur Richtung u an der Stelle x */
  function breiteBei(ring, u, v, x) {
    const ys = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], da = dot(a, u) - x, db = dot(b, u) - x; if ((da > 0) !== (db > 0)) { const s = da / (da - db); ys.push(dot(a, v) + (dot(b, v) - dot(a, v)) * s); } });
    ys.sort((a, b) => a - b); let w = 0; for (let i = 0; i + 1 < ys.length; i += 2) w += ys[i + 1] - ys[i]; return w;
  }
  /* Punkte auf einer Linie und fast gleiche Punkte entfernen */
  function vereinfachen(ring) {
    let r = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05; });
    for (let pass = 0; pass < 3; pass++) r = r.filter((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
      return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / (l1 * l2 || 1) > 0.012; });
    return r;
  }
  /* Baukörper aus einem Stück formen: Enden unter der Stellenbreite abschneiden, kurze Fassadenstücke an den Enden wegschneiden,
     Mindestbreite über den grösseren Teil der Länge verlangen. Liefert den Ring oder null. */
  function formen(ring, u, v, o) {
    let r = vereinfachen(ccw(ring));
    for (let lauf = 0; lauf < 8; lauf++) {
      if (r.length < 3 || area(r) < o.bMin * o.bMin * 0.8) return null;
      const [xa, xb] = spanne(r, u), L = xb - xa; if (L < o.bMin - 0.01) return null;
      const n = Math.max(8, Math.ceil(L / 0.5)), w = []; for (let i = 0; i < n; i++) w.push(breiteBei(r, u, v, xa + (i + 0.5) * L / n));
      let i0 = 0, i1 = n - 1; while (i0 < n && w[i0] < o.bStelle) i0++; while (i1 >= 0 && w[i1] < o.bStelle) i1--;
      if (i1 - i0 < 2) return null;
      /* Schräge Enden sind in Ordnung (dort läuft die Breite aus). Gekappt wird nur eine lange Spitze von mehr als 6 m. */
      if (i0 * L / n <= 6) i0 = 0; if ((n - 1 - i1) * L / n <= 6) i1 = n - 1;
      if (i0 > 0 || i1 < n - 1) { const t = ausschnitt([r], u, v, null, null, i0 > 0 ? xa + i0 * L / n : null, i1 < n - 1 ? xa + (i1 + 1) * L / n : null).sort((a, b) => area(b) - area(a))[0]; if (!t) return null; r = vereinfachen(ccw(t)); continue; }
      if (w.slice(Math.ceil(6 * n / L), n - Math.ceil(6 * n / L)).some(x => x < o.bStelle - 0.01)) return null;   // Einschnürung in der Mitte
      if (w.filter(x => x >= o.bMin - 0.05).length < 0.6 * n) return null;
      const kurz = r.map((p, i) => ({i, p, q: r[(i + 1) % r.length]})).filter(e => Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]) < o.kante - 0.01);
      if (!kurz.length) return r;
      const e = kurz[0], ex = [dot(e.p, u), dot(e.q, u)], m = (ex[0] + ex[1]) / 2;
      let t;
      if (m < xa + 0.35 * L) t = ausschnitt([r], u, v, null, null, Math.max(...ex) + 0.02, null); else if (m > xb - 0.35 * L) t = ausschnitt([r], u, v, null, null, null, Math.min(...ex) - 0.02); else return null;
      t = t.sort((a, b) => area(b) - area(a))[0]; if (!t) return null; r = vereinfachen(ccw(t));
    }
    return null;
  }
  /* Gebogene Ränder des Baubereichs begradigen (keine gekurvten Fassaden): Ring nach Douglas-Peucker vereinfachen und jede neue Kante
     so weit nach innen rücken, dass sie nirgends über den ursprünglichen Rand hinausgeht. */
  function begradigen(ring, eps) {
    const n = ring.length; if (n < 7) return ring;
    let i0 = 0, i1 = 0, best = -1; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(ring[i][0] - ring[j][0], ring[i][1] - ring[j][1]); if (d > best) { best = d; i0 = i; i1 = j; } }
    const keep = new Set([i0, i1]), abw = (p, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l; };   // > 0: links der Kante = innen
    const dp = (a, b) => { let m = -1, md = eps; for (let i = (a + 1) % n; i !== b; i = (i + 1) % n) { const d = Math.abs(abw(ring[i], ring[a], ring[b])); if (d > md) { md = d; m = i; } } if (m >= 0) { keep.add(m); dp(a, m); dp(m, b); } };
    dp(i0, i1); dp(i1, i0);
    const idx = [...keep].sort((a, b) => a - b); if (idx.length === n) return ring;
    const neu = idx.map(i => ring[i]), d = idx.map((a, k) => { const b = idx[(k + 1) % idx.length]; let m = 0; for (let i = (a + 1) % n; i !== b; i = (i + 1) % n) m = Math.max(m, abw(ring[i], ring[a], ring[b])); return m > 0.005 ? m + 0.02 : 0; });
    return versatz(neu, d) || ring;
  }
  /* Ring nach innen versetzen, je Kante um d[i] (Gegenuhrzeigersinn). null, wenn der Ring dabei zusammenfällt. */
  function versatz(ring, d) {
    const n = ring.length, L = ring.map((p, i) => { const q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], nn = [-e[1], e[0]]; return {p: [p[0] + nn[0] * d[i], p[1] + nn[1] * d[i]], e}; });
    const out = L.map((b, i) => { const a = L[(i + n - 1) % n], den = a.e[0] * b.e[1] - a.e[1] * b.e[0];
      if (Math.abs(den) < 1e-6) return b.p; const t = ((b.p[0] - a.p[0]) * b.e[1] - (b.p[1] - a.p[1]) * b.e[0]) / den; return [a.p[0] + a.e[0] * t, a.p[1] + a.e[1] * t]; });
    if (sarea(out) <= 1) return null;
    for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n]; if ((q[0] - p[0]) * L[i].e[0] + (q[1] - p[1]) * L[i].e[1] < 0.3) return null; }
    return out;
  }
  /* Attika nach den Zonenvorgaben: ringsum zurückgesetzt oder nur an den fiktiven Traufseiten. rk0: zusätzlicher Rückversatz. */
  function attikaRing(fp, P, hATT, plus, drittel, lage = 'ecke') {
    const laengs = P.attikaModus === 'laengs' || P.attikaModus === 'laengs-h2', rk = (P.attikaModus === 'laengs-h2' ? (hATT + (+P.dachAufbau || 0)) / 2 : +P.attikaRueck || 2) + 0.02 + (plus || 0);
    const gb = laengs ? PR.giebel(fp, +P.firstFrei || 1)[0] : null;
    const d = fp.map((_, i) => gb && gb[i] ? 0 : rk), q = versatz(fp, d); if (!q || !drittel || plus || !(+P.attikaBuendig > 0)) return q;
    /* Dachaufbauten: Die Zonenvorgaben (BZO, P.attikaBuendig) sagen, auf welchem Anteil einer zurückgesetzten Fassade die Attika bis an die Fassade
       reichen darf (Stadt Zürich: ein Drittel, Art. 7a Abs. 1 BZO mit PBG § 292). Ohne Angabe gibt es kein bündiges Stück.
       Lage 'ecke': Das bündige Stück liegt am Ende der Fassade in der Gebäudeecke, das gibt die besseren Grundrisse. Neben einer Giebelseite
       schliesst es an diese an (beim Rechteck liegen die beiden Stücke übers Kreuz); sind beide Fassaden einer Ecke zurückgesetzt, teilen sie
       sich die Ecke. Wo keine Ecke frei ist, und bei Lage 'mitte', liegt das Stück in der Fassadenmitte. */
    const n = fp.length, anteil = Math.min(0.5, +P.attikaBuendig) - 0.013, v = i => (i + n) % n;
    const E = fp.map((a, i) => { const b = fp[v(i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nn = [-e[1], e[0]], w = L * anteil, pos = p => (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1];
      return {L, w, e, s0: pos(q[i]), s1: pos(q[v(i + 1)]), ok: d[i] > 0 && w >= 3, auf: t => [a[0] + e[0] * t, a[1] + e[1] * t], innen: t => [a[0] + e[0] * t + nn[0] * d[i], a[1] + e[1] * t + nn[1] * d[i]]}; });
    const konvex = i => E[v(i - 1)].e[0] * E[i].e[1] - E[v(i - 1)].e[1] * E[i].e[0] > 0.2;   // Ecke i liegt zwischen den Kanten i − 1 und i
    const ende = i => E[i].ok && konvex(v(i + 1)) && E[i].s0 < E[i].L - E[i].w - 0.5, anfang = i => E[i].ok && konvex(i) && E[i].s1 > E[i].w + 0.5;
    const wo = fp.map(() => null);
    if (lage === 'ecke') {
      for (let i = 0; i < n; i++) if (!(d[v(i + 1)] > 0) && ende(i)) wo[i] = 'ende';
      for (let i = 0; i < n; i++) if (!wo[i] && !(d[v(i - 1)] > 0) && anfang(i)) wo[i] = 'anfang';
      for (let i = 0; i < n; i++) { const j = v(i + 1); if (!wo[i] && !wo[j] && j !== i && d[j] > 0 && ende(i) && anfang(j)) { wo[i] = 'ende'; wo[j] = 'anfang'; } }
    }
    for (let i = 0; i < n; i++) if (!wo[i] && E[i].ok && E[i].s0 <= (E[i].L - E[i].w) / 2 - 0.5 && E[i].s1 >= (E[i].L + E[i].w) / 2 + 0.5) wo[i] = 'mitte';
    const out = [];
    for (let i = 0; i < n; i++) { const k = E[i], vor = wo[v(i - 1)] === 'ende', an = wo[i] === 'anfang';
      out.push(vor || an ? fp[i] : q[i]);
      if (an) out.push(k.auf(k.w), k.innen(k.w));
      else if (wo[i] === 'mitte') { const t0 = (k.L - k.w) / 2, t1 = t0 + k.w; out.push(k.innen(t0), k.auf(t0), k.auf(t1), k.innen(t1)); }
      else if (wo[i] === 'ende') out.push(k.innen(k.L - k.w), k.auf(k.L - k.w)); }
    return out;
  }

  /* Sonne je Himmelsrichtung (Azimut 0 = Norden, 180 = Süden): Süden 1, Ost und West rund 0.7, Norden 0.1 */
  const sonne = az => 0.1 + 0.9 * Math.pow((1 - Math.cos(az * Math.PI / 180)) / 2, 0.6);
  const naehe = (az, ziel) => ziel == null ? 0 : Math.max(0, Math.cos((az - ziel) * Math.PI / 180));
  const azimut = n => (Math.atan2(n[0], n[1]) * 180 / Math.PI + 360) % 360;
  const RICHTUNG = az => ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(az / 45) % 8];

  function vorschlagen(env, opt = {}) {
    const P = env.P, o = {reserve: 0.03, bMin: 12, bStelle: 6, kante: 3, attika: true, drittel: true, drittelLage: 'ecke', hang: true, bruestung: 1, wohnTiefe: 8, gewerbeEG: false, aussicht: null, laerm: 'auto', egTief: 1, maxKoerper: 0, maxAnordnungen: 700, zeit: 8000, feinschliff: 6, staffeln: true, feinVersuche: 250, feinBis: 2500, ...opt};
    const G = {f: 0.5, o: 0.3, e: 0.2, ...(opt.gewichte || {})}, t0 = Date.now();
    const bb = (env.bb || []).map(ccw).map(r => begradigen(r, 1)).filter(r => area(r) > o.bMin * o.bMin * 0.8);
    if (!bb.length) return {varianten: [], geprueft: 0, gueltig: 0, grund: `Der Baubereich ist zu klein für einen Baukörper von ${o.bMin} m Breite.`};
    const dach = +P.dachAufbau || 0, HD = M.H_DEF, gap = (+P.gebAbst > 0 ? +P.gebAbst : 2 * +P.gaK) + 0.03;
    const ctx = {ring: env.ring, edgeType: env.edgeType, P, useBL: env.useBL, aGSF: env.aGSF, lim: env.lim, limH: env.limH, art: env.art || (() => ''), strasse: env.strasse || []};
    const mitAttika = o.attika && +P.dg > 0, attMax = +P.attikaMax > 0 && +P.attikaMax < 1 ? +P.attikaMax : 0;
    /* Lärmseite: ohne Angabe die Strassenseite (längste Strassenkante) */
    let laerm = o.laerm;
    if (laerm === 'auto') { laerm = null; let best = 0; const R = ccw(env.ring), flip = R !== env.ring;
      env.ring.forEach((a, i) => { if (env.edgeType[i] !== 's') return; const b = env.ring[(i + 1) % env.ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l <= best) return; best = l; const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; laerm = azimut(flip ? [-e[1], e[0]] : [e[1], -e[0]]); }); }
    const ziel = env.lim < Infinity ? env.lim * (1 - o.reserve) : Infinity;

    /* ---------- Modell aus Fussabdrücken ---------- */
    function terrain(fp) { const tz = []; fp.forEach((a, i) => { const b = fp[(i + 1) % fp.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = 0; k < n; k++) tz.push(env.H(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); });
      return {min: Math.min(...tz), max: Math.max(...tz), mean: tz.reduce((a, b) => a + b, 0) / tz.length}; }
    /* st: je Baukörper {fp, dn (Geschosse weniger), att (false = ohne Attika), plus (Attika weiter zurück)} */
    function bauen(teile) {
      const koerper = [], ks = [], egVon = new Map();
      for (const t of teile) {
        /* Höhenlage: Boden EG auf dem mittleren Terrain + 0.15 m. Am Hang wird er so weit abgesenkt (höchstens o.egTief unter das mittlere
           Terrain), dass die Geschosse unter der zulässigen Höhe ab dem tiefsten Terrainpunkt Platz haben. */
        const T = terrain(t.fp), eg0 = T.mean + EG_OFFSET, egMax = n => T.min + env.limH - dach - (HD.EG + (n - 1) * HD.VG) - 0.005; let n = Math.max(0, Math.round(+P.vg || 0));
        while (n >= 1 && Math.min(eg0, egMax(n)) < T.mean - o.egTief) n--;
        n -= t.dn || 0; if (n < 1) return null;
        const eg = Math.min(eg0, Math.floor(egMax(n) * 100) / 100), tief = eg < eg0 - 0.005;
        const k = M.neuerKoerper(t.fp, {nVG: n, nUG: 1, attika: false, nutzungEG: o.gewerbeEG ? 'gewerbe' : 'wohnen', ...(tief ? {egKote: eg} : {})}, koerper); t.egUnter = tief ? T.mean - eg : 0;
        if (mitAttika && t.att !== false) { let q = attikaRing(k.fp, P, HD.ATT, t.plus, o.drittel, o.drittelLage);
          for (let z = 0.25; attMax && q && area(q) > attMax * area(k.fp) - 0.6 && z <= 8; z += 0.25) q = attikaRing(k.fp, P, HD.ATT, (t.plus || 0) + z);   // Flächenanteil der Zone einhalten
          if (q && area(q) >= 60 && (!attMax || area(q) <= attMax * area(k.fp) - 0.5)) k.geschosse.push({art: 'ATT', h: HD.ATT, umriss: q}); }
        /* Hang nutzen. Fenster gibt es, wo der Boden eines Geschosses höchstens o.bruestung (1 m, eine Brüstungshöhe) unter dem gewachsenen Terrain liegt.
           - Erdgeschoss: Der Keller ist keine Vorgabe, sondern ergibt sich aus der Maximierung. t.kq (0 … 1) sagt, wie viel vom bergseitigen Teil Keller
             ist; rechnen() wählt den kleinsten Wert, mit dem die Ausnützung eingehalten ist. Bergseitig ist, was näher an einer Fassade liegt, an der das
             Terrain über dem Boden des Erdgeschosses steht, als an einer anderen (t.kMax, Anteil der Geschossfläche). Keller zählt nicht zur Ausnützung und nicht zur vermietbaren Fläche.
           - Untergeschoss: Wohnräume talseitig, höchstens o.wohnTiefe (8 m) hinter einer belichteten Fassade, wo die Zone ein anrechenbares
             Untergeschoss kennt (sonst ersetzt es ein Vollgeschoss). Der Rest ist Keller. */
        t.ugW = 0; t.egK = 0; t.kMax = 0;
        if (o.hang && T.max - T.min > 0.3) { const F = area(k.fp);
          const anteile = (z, br) => { const hell = [], dunkel = []; k.fp.forEach((a, i) => { const b = k.fp[(i + 1) % k.fp.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 1.5)); for (let j = 0; j < m; j++) { const p = [a[0] + (b[0] - a[0]) * (j + 0.5) / m, a[1] + (b[1] - a[1]) * (j + 0.5) / m]; (env.H(p[0], p[1]) <= z + br ? hell : dunkel).push(p); } });
            if (!hell.length) return {wohn: 0, berg: 1}; if (dunkel.length < 2) return {wohn: 1, berg: 0};
            const xs = k.fp.map(p => p[0]), ys = k.fp.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), st = Math.max(1, Math.sqrt(F) / 22), r2 = o.wohnTiefe * o.wohnTiefe, d2 = (l, x, y) => l.reduce((m, h) => Math.min(m, (h[0] - x) * (h[0] - x) + (h[1] - y) * (h[1] - y)), Infinity); let n = 0, w = 0, bg = 0;
            for (let x = x0 + st / 2; x < x1; x += st) for (let y = y0 + st / 2; y < y1; y += st) { if (!pip([x, y], k.fp)) continue; n++; const dh = d2(hell, x, y); if (dh <= r2) w++; if (d2(dunkel, x, y) < dh) bg++; }
            return n ? {wohn: w / n, berg: bg / n} : {wohn: 1, berg: 0}; };
          const e = anteile(eg, 0.05); t.kMax = e.berg;
          if (t.kq > 0 && e.berg > 0.02) { const g = k.geschosse.find(x => x.art === 'VG'); g.keller = Math.round(t.kq * e.berg * 1000) / 10; t.egK = F * g.keller / 100; }
          if (Math.round(+P.ug || 0) >= 1 && t.ug !== false) { const a = anteile(eg - HD.UG, o.bruestung).wohn; if (a * F >= 40) { const ug = k.geschosse.find(g => g.art === 'UG'); ug.keller = Math.max(0, Math.round((1 - a) * 100)); t.ugW = F * (1 - ug.keller / 100); } } }
        koerper.push(k); egVon.set(k.id, eg); t.id = k.id; t.T = T; t.eg = eg;
      }
      const K = M.kennzahlen({koerper}, P, k => egVon.get(k.id), env.dgS || 0);
      koerper.forEach((k, i) => { const t = teile[i]; ks.push({id: k.id, name: k.name, fp: k.fp, st: M.stapel(k, t.eg), eg: t.eg, tMin: t.T.min, tMax: t.T.max, tMean: t.T.mean, kz: K.je[i]}); });
      return {koerper, ks, K};
    }
    /* Ziffern eingehalten (mit Reserve auf der Ausnützung)? */
    function zifferOk(K) {
      if ((P.ziffer === 'AZ' || P.ziffer === 'GFZ') && K.aGF > ziel + 0.5) return false;
      if (P.ziffer === 'BMZ' && K.Vo > ziel + 0.5) return false;
      if (+P.uez > 0 && K.F > +P.uez * env.aGSF) return false;
      if (+P.gruenZ > 0 && env.aGSF - K.F < +P.gruenZ * env.aGSF) return false;
      if (+P.dgAnteil > 0 && env.lim < Infinity && K.je.reduce((s, x) => s + (x.aATT || 0), 0) > +P.dgAnteil * env.lim) return false;
      return true;
    }
    /* Ein Ende um das Mass m (längs gemessen) zurücknehmen: parallel zur Stirnfassade, damit schräge Enden schräg bleiben und kein Knick entsteht */
    function endeKappen(fp, u, dir, m) {
      let e = null; fp.forEach((p, i) => { const q = fp[(i + 1) % fp.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ne = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], cs = dir * (ne[0] * u[0] + ne[1] * u[1]); if (cs > 0.5 && (!e || cs * l > e.cs * e.l)) e = {p, ne, cs, l}; });
      const [xa, xb] = spanne(fp, u), r = e ? clipHalf(fp, [e.p[0] - e.ne[0] * m * e.cs, e.p[1] - e.ne[1] * m * e.cs], [-e.ne[0], -e.ne[1]]) : dir > 0 ? clipHalf(fp, [u[0] * (xb - m), u[1] * (xb - m)], [-u[0], -u[1]]) : clipHalf(fp, [u[0] * (xa + m), u[1] * (xa + m)], u);
      return r.sort((a, b) => area(b) - area(a))[0] || null;
    }
    /* Alle Baukörper längs auf den Anteil s kürzen (anker: 0 = vom Ende, 1 = vom Anfang, 0.5 = beidseits) */
    function kuerzen(teile, s, anker) {
      const out = [];
      for (const t of teile) { const [xa, xb] = spanne(t.fp, t.u), L = xb - xa, Ln = Math.max(o.bMin, L * s); if (Ln >= L - 0.02) { out.push({...t}); continue; }
        let r = t.fp; if (anker > 0) r = r && endeKappen(r, t.u, -1, (L - Ln) * anker); if (anker < 1) r = r && endeKappen(r, t.u, 1, (L - Ln) * (1 - anker));
        const f = r && formen(r, t.u, t.v, o); if (!f) return null; out.push({...t, fp: f}); }
      return out;
    }
    const verst = l => l.filter(x => x.stufe === 'verstoss');
    /* Eine Anordnung fertig rechnen: Abstände herstellen, auf die Zielausnützung kürzen, prüfen. null, wenn sie nicht aufgeht. */
    function abstaende(teile0) {
      let teile = teile0.map(t => ({...t})), B = null;
      for (let lauf = 0; lauf < 10; lauf++) {
        B = bauen(teile); if (!B) return null;
        const v = verst(PR.pruefen(ctx, B.ks)).filter(x => !['ziffer', 'uez', 'gruen', 'dgAnteil'].includes(x.regel)); if (!v.length) break;
        if (lauf === 9) return null;
        let geaendert = false;
        for (const x of v) { const t = teile.find(q => q.id === x.id); if (!t) return null;
          if (x.regel === 'vollgeschosse' && t.ugW > 0) { t.ug = false; geaendert = true; continue; }
          if (x.regel === 'attika' || x.regel === 'gesamthoehe' || x.regel === 'dachgeschosse') { if (x.regel === 'attika' && (t.plus || 0) < 1.5) t.plus = (t.plus || 0) + 0.5; else t.att = false; geaendert = true; continue; }
          if (x.regel === 'laenge') { const L = PR.minRect(t.fp).L, r = kuerzen([t], (+P.laengeMax - 0.1) / L, 0.5); if (!r) return null; t.fp = r[0].fp; geaendert = true; continue; }
          if ((x.regel === 'grenzabstand' || x.regel === 'strassenabstand' || x.regel === 'mehrhoehe') && x.geo && x.geo.typ === 'seg' && x.fehlt > 0) {
            const a = x.geo.a, b = x.geo.b, d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 0.02) return null;
            const n = [(a[0] - b[0]) / d, (a[1] - b[1]) / d], c = x.fehlt + 0.03;
            /* Wenn eine Fassade ungefähr gleich läuft wie die Grenze, wird sie parallel zurückgenommen (die Form bleibt einfach), sonst die Ecke gekappt */
            let kante = null; t.fp.forEach((p, i) => { const q = t.fp[(i + 1) % t.fp.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ne = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], cs = -(ne[0] * n[0] + ne[1] * n[1]); if (cs < 0.8) return;
              const tt = Math.max(0, Math.min(1, ((a[0] - p[0]) * (q[0] - p[0]) + (a[1] - p[1]) * (q[1] - p[1])) / (l * l))), dist = Math.hypot(a[0] - p[0] - (q[0] - p[0]) * tt, a[1] - p[1] - (q[1] - p[1]) * tt); if (dist < 4.5 && (!kante || cs > kante.cs)) kante = {p, ne, cs}; });
            const r = (kante ? clipHalf(t.fp, [kante.p[0] - kante.ne[0] * c / kante.cs, kante.p[1] - kante.ne[1] * c / kante.cs], [-kante.ne[0], -kante.ne[1]]) : clipHalf(t.fp, [a[0] + n[0] * c, a[1] + n[1] * c], n)).sort((p, q) => area(q) - area(p))[0], f = r && formen(r, t.u, t.v, o);
            if (f) t.fp = f; else if ((t.dn || 0) < (t.dn0 || 0) + 1) t.dn = (t.dn || 0) + 1; else t.weg = true; geaendert = true; continue; }
          return null;
        }
        if (!geaendert) return null;
        if (teile.some(t => t.weg)) { teile = teile.filter(t => !t.weg); if (!teile.length) return null; }
      }
      return {teile, B};
    }
    function rechnen(basis, anker, mitKeller) {
      let teile = basis.teile, B = basis.B;
      /* Bergseitiger Keller im Erdgeschoss: so wenig wie nötig, damit die Ausnützung aufgeht; reicht auch der ganze bergseitige Teil nicht, wird zusätzlich gekürzt */
      if (!zifferOk(B.K) && mitKeller) { const mit = q => { const k = teile.map(t => ({...t, kq: q})), b = bauen(k); return b ? {k, b} : null; }, voll = mit(1);
        if (!voll || !(voll.b.K.aGF < B.K.aGF - 1)) return null;            // kein bergseitiger Teil: dasselbe wie ohne Keller
        if (zifferOk(voll.b.K)) { let lo = 0, hi = 1, gut = voll; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, p = mit(m); if (p && zifferOk(p.b.K)) { hi = m; gut = p; } else lo = m; } teile = gut.k; B = gut.b; }
        else { teile = voll.k; B = voll.b; } }
      if (!zifferOk(B.K)) {
        const sMin = Math.max(...teile.map(t => { const [xa, xb] = spanne(t.fp, t.u); return o.bMin / (xb - xa); }));
        let lo = Math.min(1, sMin), hi = 1, gut = null;
        const probe = s => { const k = kuerzen(teile, s, anker), b = k && bauen(k); return b && zifferOk(b.K) ? {k, b} : null; };
        gut = probe(lo); if (!gut) return null;
        for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, p = probe(m); if (p) { lo = m; gut = p; } else hi = m; }
        teile = gut.k; B = gut.b;
      }
      else if (basis.fertig) return basis.fertig === 1 ? null : basis.fertig;   // ungekürzt: für alle Anker dasselbe
      const rest = verst(PR.pruefen(ctx, B.ks)), R = rest.length ? null : {teile, ...B}; if (B === basis.B) basis.fertig = R || 1;
      return R;
    }

    /* ---------- Bewertung ---------- */
    function messen(R) {
      let verm = 0, kerne = 0, fass = 0, ecken = 0, oSum = 0, oGew = 0, durch = 0, ugW = 0, egK = 0; const je = [];
      R.koerper.forEach((k, i) => {
        const t = R.teile[i], fl = k.geschosse.filter(g => g.art !== 'UG').map(g => g.umriss || k.fp), netto0 = area(k.fp) - umfang(k.fp) * WAND, nW = Math.max(1, Math.round(netto0 / WHG));
        const [xa, xb] = spanne(k.fp, t.u), L = xb - xa, B = area(k.fp) / L, nK = Math.max(1, Math.ceil(nW / 4), Math.ceil(L / 45));
        let v = 0; for (const r of fl) { v += Math.max(0, area(r) - umfang(r) * WAND - nK * KERN); fass += umfang(r) * 2.9; }
v += (t.ugW || 0) * 0.9 - (t.egK || 0); ugW += t.ugW || 0; egK += t.egK || 0;
        fass += 2 * area(k.fp);                                                               // Dach und Bodenplatte gehören zur Hülle
        /* Ausrichtung: Wert je Fassade aus Sonne, Aussicht und Lärm; schmale Körper wohnen durch, tiefe über Eck */
        const seiten = k.fp.map((p, j) => { const q = k.fp[(j + 1) % k.fp.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), az = azimut([(q[1] - p[1]) / l, -(q[0] - p[0]) / l]); return {l, az, s: sonne(az) + 0.3 * naehe(az, o.aussicht), w: sonne(az) + 0.3 * naehe(az, o.aussicht) - 0.4 * naehe(az, laerm)}; });
        const lang = seiten.filter(s => Math.abs(Math.cos(s.az * Math.PI / 180) * t.v[1] + Math.sin(s.az * Math.PI / 180) * t.v[0]) > 0.7);
        const sA = lang.filter(s => Math.cos(s.az * Math.PI / 180) * t.v[1] + Math.sin(s.az * Math.PI / 180) * t.v[0] > 0), sB = lang.filter(s => !sA.includes(s)), mit = (l, key) => { const g = l.reduce((a, s) => a + s.l, 0); return g ? l.reduce((a, s) => a + s[key] * s.l, 0) / g : 0; };
        let wert, anteil;
        if (B <= 15.5 && sA.length && sB.length) { const a = mit(sA, 'w'), b = mit(sB, 'w'); wert = a >= b ? 0.65 * a + 0.35 * mit(sB, 's') : 0.65 * b + 0.35 * mit(sA, 's'); anteil = 1; }
        else { anteil = Math.min(1, 4 / nW); const top = seiten.slice().sort((a, b) => b.w * b.l - a.w * a.l).slice(0, 2); wert = anteil * mit(top, 'w') + (1 - anteil) * mit(seiten, 'w'); }
        const ori = 0.5 * anteil + 0.5 * Math.max(0, Math.min(1, wert / 1.15));
        verm += v; kerne += nK; ecken += k.fp.length; oSum += ori * v; oGew += v; durch += anteil * v;
        je.push({name: k.name, egUnter: t.egUnter || 0, L, B, nVG: k.geschosse.filter(g => g.art === 'VG').length, att: k.geschosse.some(g => g.art === 'ATT'), nK, nW, v});
      });
      return {verm, ugW, egK, kerne, fass, ecken, n: R.koerper.length, ori: oGew ? oSum / oGew : 0, durch: oGew ? durch / oGew : 0, je, aGF: R.K.aGF, GF: R.K.GF, F: R.K.F, Vo: R.K.Vo};
    }

    /* ---------- Anordnungen erzeugen ---------- */
    const richtungen = (() => { const l = []; for (const r of [...bb, ccw(env.ring)]) r.forEach((p, i) => { const q = r[(i + 1) % r.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 6) return; let a = Math.atan2(q[1] - p[1], q[0] - p[0]); a = ((a % Math.PI) + Math.PI) % Math.PI;
        const f = l.find(x => Math.min(Math.abs(x.a - a), Math.PI - Math.abs(x.a - a)) < 0.09); if (f) f.len += len; else l.push({a, len}); });
      return l.sort((a, b) => b.len - a.len).slice(0, 4).map(x => x.a); })();
    /* Raster: auf kleinen Baubereichen fein (jeder Meter Tiefe, Lage in Schritten von 1.5 m), auf grossen grob, weil dort sehr viele Anordnungen
       entstehen; den Rest holt der Feinschliff. */
    const fein = bb.reduce((s, r) => s + area(r), 0) < o.feinBis, TIEFEN = fein ? [12, 13, 14, 15, 16, 17, 18, 19, 20] : [12, 13, 14, 15, 16, 18, 20], LAGEN = fein ? [0, 1.5, 3, 4.5, 6, 8, 10] : [0, 3, 6, 10];
    const anordnungen = [], gesehen = new Set();
    const merken = (teile, info) => { if (!teile.length || (o.maxKoerper > 0 && teile.length > o.maxKoerper)) return; const sig = teile.map(t => t.fp.map(p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2)).join(' ')).sort().join('|'); if (gesehen.has(sig)) return; gesehen.add(sig); anordnungen.push({teile, info, F: teile.reduce((s, t) => s + area(t.fp), 0)}); };
    for (const a of richtungen) {
      const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]]; let v0 = Infinity, v1 = -Infinity; for (const r of bb) { const s = spanne(r, v); v0 = Math.min(v0, s[0]); v1 = Math.max(v1, s[1]); }
      const D = v1 - v0;
      for (const T of TIEFEN) { if (T > D + 0.01) continue; const punkt = T > 16, nMax = Math.max(1, Math.floor((D + gap) / (T + gap)));
        for (const oben of [false, true]) for (const sh of LAGEN) { if (sh > 0 && sh + T > D) continue;
          const reihen = []; for (let i = 0; i < nMax; i++) { const y = oben ? v1 - sh - T - i * (T + gap) : v0 + sh + i * (T + gap); if (y < v0 - 0.01 || y + T > v1 + 0.01) break; reihen.push(ausschnitt(bb, u, v, y, y + T, null, null)); }
          if (!reihen.length) continue;
          for (const nSeg of punkt ? [0] : [1, 2, 3]) {
            const jeReihe = reihen.map(stuecke => { const out = []; for (const st of stuecke) { const [xa, xb] = spanne(st, u), L = xb - xa; let n = nSeg || Math.max(1, Math.ceil((L + gap) / (1.3 * T + gap)));
                if (+P.laengeMax > 0) n = Math.max(n, Math.ceil((L + gap) / (+P.laengeMax - 0.5 + gap)));
                const ls = (L - (n - 1) * gap) / n; if (ls < o.bMin) { if (nSeg > 1) return null; n = 1; }
                for (let k = 0; k < n; k++) { const x0 = xa + k * ((L - (n - 1) * gap) / n + gap), piece = n === 1 ? [st] : ausschnitt([st], u, v, null, null, x0, x0 + (L - (n - 1) * gap) / n); for (const pc of piece) { const f = formen(pc, u, v, o); if (f) out.push({fp: f, u, v}); } } }
              return out; });
            if (jeReihe.some(r => r === null)) continue;
            for (let nR = 1; nR <= reihen.length; nR++) merken(jeReihe.slice(0, nR).flat(), {a, T, nR, nSeg, punkt});
          }
        }
      }
    }
    if (!anordnungen.length) return {varianten: [], geprueft: 0, gueltig: 0, grund: `Im Baubereich hat kein Baukörper von mindestens ${o.bMin} m Breite Platz.`};
    /* Reihenfolge: zuerst, was am meisten Fläche verspricht; dazwischen einfache Anordnungen, damit auch sie geprüft werden */
    anordnungen.sort((x, y) => y.F - x.F);
    /* Eine fertig zurückgeschnittene Anordnung in allen Spielarten rechnen. Am Hang ist nichts vorgegeben: mit und ohne Keller im Erdgeschoss,
       mit und ohne Wohnräume im Untergeschoss – die Bewertung entscheidet. Gibt true zurück, wenn sie ungekürzt aufgeht. */
    function auswerten(basis, info, dn) { let voll = false;
      const basen = [basis]; if (o.hang && basis.teile.some(t => t.ugW > 0)) { const k = basis.teile.map(t => ({...t, ug: false})), b = bauen(k); if (b) basen.push({teile: k, B: b}); }
      for (const bs of basen) for (const mitKeller of o.hang ? [true, false] : [false]) { let ganz = false;
        for (const anker of [0, 1, 0.5]) { const R = rechnen(bs, anker, mitKeller); if (!R) continue; const m = messen(R); gueltig.push({R, m, info, dn, anker, basis});
          if (R.teile === bs.teile) { ganz = true; if (bs === basis) voll = true; break; }
          if (mitKeller && R.teile.every((t, i) => Math.abs(area(t.fp) - area(bs.teile[i].fp)) < 0.5)) break; }   // nicht gekürzt: die Anker ergeben dasselbe
        if (ganz) break; }
      return voll; }
    const konvex = r => r.every((p, i) => { const q = r[(i + 1) % r.length], w = r[(i + 2) % r.length]; return (q[0] - p[0]) * (w[1] - q[1]) - (q[1] - p[1]) * (w[0] - q[0]) > -1e-6; });
    const imBB = r => { let best = null; for (const g of bb) { let teile = [g]; r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; teile = teile.flatMap(x => clipHalf(x, p, n)); }); for (const x of teile) if (!best || area(x) > area(best)) best = x; } return best; };
    function wachsen(basis) {
      let teile = basis.teile.map(t => ({...t})), B = basis.B, gewachsen = false, versuche = 0;
      const sauber = b => b && !verst(PR.pruefen(ctx, b.ks)).some(x => !['ziffer', 'uez', 'gruen', 'dgAnteil'].includes(x.regel));
      for (const schritt of [0.5, 0.25]) for (let runde = 0, weiter = true; weiter && runde < 12; runde++) { weiter = false;
        for (let i = 0; i < teile.length; i++) { const t = teile[i]; if (!konvex(ccw(t.fp))) continue; const r0 = ccw(t.fp);
          for (let e = 0; e < r0.length; e++) { if (Date.now() - t0 > o.zeit * 1.5) return gewachsen ? {teile, B} : null;
            const r = ccw(teile[i].fp); if (e >= r.length) break; const gr = versatz(r, r.map((_, j) => j === e ? -schritt : 0)), in_ = gr && imBB(gr), fm = in_ && formen(in_, t.u, t.v, o);
            if (!fm || area(fm) < area(r) + 0.2 || fm.length > r.length) continue;
            if ((versuche += teile.length) > o.feinVersuche) return gewachsen ? {teile, B} : null; const neu = teile.map((x, j) => j === i ? {...x, fp: fm} : {...x}), b = bauen(neu); if (!sauber(b)) continue;
            teile = neu; B = b; gewachsen = true; weiter = true; } } }
      return gewachsen ? {teile, B} : null;
    }
    function staffeln(R0) {
      let teile = R0.teile.map(t => ({...t})), B = R0, verm = messen(R0).verm, gestuft = false, aufwand = 0;
      const passt = k => { aufwand += k.length; let b = bauen(k); if (!b) return null; const v = verst(PR.pruefen(ctx, b.ks)); if (v.some(x => x.regel !== 'ziffer')) return null; if (!v.length && zifferOk(b.K)) return {k, b};
        if (!o.hang) return null; const mit = q => { aufwand += k.length; const kk = k.map(t => ({...t, kq: Math.max(q, t.kq || 0)})), bb2 = bauen(kk); return bb2 && zifferOk(bb2.K) && !verst(PR.pruefen(ctx, bb2.ks)).length ? {k: kk, b: bb2} : null; };
        let gut = mit(1); if (!gut) return null; let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, p = mit(m); if (p) { hi = m; gut = p; } else lo = m; } return gut; };
      for (let i = 0; i < teile.length; i++) { const r0 = ccw(teile[i].fp); if (!konvex(r0)) continue;
        for (let e = 0; e < r0.length; e++) { if (Date.now() - t0 > o.zeit * 1.8 || aufwand > o.feinVersuche) break;
          const a = r0[e], b = r0[(e + 1) % r0.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.min(+P.mlzAb, L - 2 * o.kante); if (w < 6) continue;
          const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nn = [u[1], -u[0]], t0b = (L - w) / 2, pkt = (t, d) => [a[0] + u[0] * t + nn[0] * d, a[1] + u[1] * t + nn[1] * d];
          for (const d of [3, 2.6, 2.3, 2, 1.8, 1.6]) { const v1 = pkt(t0b, d), v2 = pkt(t0b + w, d); if (!bb.some(g => pip(v1, g) && pip(v2, g))) continue;
            /* im aktuellen Ring die Kante a–b durch a, Fuss, Vorsprung, Fuss, b ersetzen */
            const cur = ccw(teile[i].fp), j = cur.findIndex(p => Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.01); if (j < 0 || Math.hypot(cur[(j + 1) % cur.length][0] - b[0], cur[(j + 1) % cur.length][1] - b[1]) > 0.01) break;
            const neuFp = [...cur.slice(0, j + 1), pkt(t0b, 0), v1, v2, pkt(t0b + w, 0), ...cur.slice(j + 1)], k = teile.map((x, q) => q === i ? {...x, fp: neuFp} : {...x}), p = passt(k); if (!p) continue;
            const Rn = {teile: p.k, ...p.b}, vn = messen(Rn).verm; if (vn > verm + 1) { teile = p.k; B = Rn; verm = vn; gestuft = true; } break; } } }
      return gestuft ? B : null;
    }
    const einfach = anordnungen.filter(x => x.teile.length === 1), liste = []; { const rest = anordnungen.filter(x => x.teile.length > 1); let i = 0, j = 0; while (i < rest.length || j < einfach.length) { if (i < rest.length) liste.push(rest[i++]); if (i < rest.length) liste.push(rest[i++]); if (j < einfach.length) liste.push(einfach[j++]); } }

    /* ---------- Rechnen, prüfen, bewerten ---------- */
    const gueltig = []; let geprueft = 0;
    for (const A of liste) {
      if (geprueft >= o.maxAnordnungen || Date.now() - t0 > o.zeit) break; geprueft++;
      for (const dn of [0, 1]) { const basis = abstaende(A.teile.map(t => ({...t, dn, dn0: dn}))); if (!basis) continue;
        if (auswerten(basis, A.info, dn) && dn === 0 && ziel === Infinity) break; }
    }
    /* Feinschliff: Die besten Anordnungen wachsen Fassade um Fassade in kleinen Schritten (0.5 m, dann 0.25 m), solange alle Abstände eingehalten
       sind. Das holt heraus, was das grobe Raster und das Zurückschneiden liegen lassen, zum Beispiel beim Mehrlängenzuschlag, wo jede Fassade
       den Abstand der Nachbarfassaden mitbestimmt. Danach wird neu gerechnet: Ein grösserer Fussabdruck kann Keller im Erdgeschoss verlangen. */
    { const vor = gueltig.slice().sort((x, y) => y.m.verm - x.m.verm), basen = []; for (const g of vor) { if (g.basis.B.K.aGF > ziel * 1.1) continue;   // muss ohnehin stark gekürzt werden: Wachsen bringt nichts
        if (!basen.some(x => x.basis === g.basis)) basen.push(g); if (basen.length >= o.feinschliff) break; }
      for (const g of basen) { if (Date.now() - t0 > o.zeit * 1.5) break; const w = wachsen(g.basis); if (w) auswerten(w, g.info, g.dn); } }
    /* Staffelung (ABV § 24, Figur 7.6): Ein vorspringender Fassadenteil zählt für den Mehrlängenzuschlag nur mit seiner eigenen Länge. Bei den
       besten Ergebnissen wird darum je Fassade ein mittlerer Teil von höchstens der zuschlagsfreien Länge (P.mlzAb) vorgeschoben, so weit Abstände
       und Baubereich es zulassen. Der grössere Fussabdruck wird über den Kelleranteil im Erdgeschoss mit der Ausnützung in Einklang gebracht.
       Übernommen wird ein Vorsprung nur, wenn er mehr vermietbare Fläche gibt. */
    if (o.staffeln && +P.mlzAb > 0) { const vor = gueltig.slice().sort((x, y) => y.m.verm - x.m.verm).slice(0, o.feinschliff);
      for (const g of vor) { if (Date.now() - t0 > o.zeit * 1.8) break; const R = staffeln(g.R); if (R) gueltig.push({R, m: messen(R), info: g.info, dn: g.dn, anker: g.anker, basis: g.basis}); } }
    if (!gueltig.length) return {varianten: [], geprueft, gueltig: 0, grund: 'Keine der geprüften Anordnungen hält alle Regeln ein. Zonenvorgaben und Kantentypen prüfen.'};
    const vMax = Math.max(...gueltig.map(g => g.m.verm)), nMin = Math.min(...gueltig.filter(g => g.m.verm >= 0.9 * vMax).map(g => g.m.n)), fMin = Math.min(...gueltig.map(g => g.m.fass / g.m.verm));
    for (const g of gueltig) { const m = g.m;
      g.p = {f: m.verm / vMax, o: m.ori, e: 0.35 * Math.min(1, 4 / (m.ecken / m.n)) + 0.35 * Math.min(1, nMin / m.n) + 0.3 * fMin / (m.fass / m.verm)};
      g.p.total = 100 * (G.f * g.p.f + G.o * g.p.o + G.e * g.p.e); }
    gueltig.sort((a, b) => b.p.total - a.p.total);
    /* Drei Varianten, die sich unterscheiden: die beste nach Punkten, dann die stärkste je Kriterium unter den übrigen */
    const gleich = (a, b) => { if (a.R.koerper.length !== b.R.koerper.length || Math.abs(a.info.a - b.info.a) > 0.01) return false; const fl = g => g.R.koerper.map(k => area(k.fp) * 100 + k.geschosse.length).sort((x, y) => x - y), fa = fl(a), fb = fl(b); return fa.every((x, i) => Math.abs(x - fb[i]) < 0.08 * x); };
    const wahl = [{g: gueltig[0], titel: 'Bester Vorschlag'}], best = gueltig[0];
    const frei = () => gueltig.filter(g => !wahl.some(w => gleich(w.g, g)) && g.p.total >= best.p.total - 15 && g.p.f >= 0.9);   // Alternativen dürfen höchstens 10 % Fläche kosten
    for (const [key, titel] of [['f', 'Grösste Fläche'], ['o', 'Beste Ausrichtung'], ['e', 'Einfachste Form']]) { if (wahl.length >= 3) break; const k = frei().filter(g => g.p[key] > best.p[key] + 0.02).sort((a, b) => b.p[key] - a.p[key] || b.p.total - a.p.total)[0]; if (k) wahl.push({g: k, titel}); }
    while (wahl.length < 3) { const k = frei()[0]; if (!k) break; wahl.push({g: k, titel: 'Alternative'}); }
    if (wahl.length < 2) { const k = gueltig.filter(g => !wahl.some(w => gleich(w.g, g)) && g.p.f >= 0.8)[0]; if (k) wahl.push({g: k, titel: 'Alternative'}); }   // wenigstens eine zweite Variante zum Vergleichen
    const f0 = x => String(Math.round(x)), f1 = x => (Math.round(x * 10) / 10).toFixed(1);
    const varianten = wahl.slice(0, 3).map(({g, titel}) => {
      const m = g.m, aus = env.lim < Infinity ? (P.ziffer === 'BMZ' ? m.Vo : m.aGF) / env.lim : null;
      const begrenzt = aus != null && aus >= 1 - o.reserve - 0.015 ? `Die Ausnützung ist bis auf die Reserve von ${f0(o.reserve * 100)} % ausgeschöpft.` : aus != null ? `Baubereich, Abstände und Höhe begrenzen: Die Ausnützung wird nur zu ${f0(aus * 100)} % erreicht.` : 'Die Zone kennt keine Nutzungsziffer, es begrenzen Baubereich, Abstände und Höhe.';
      const grp = new Map(); for (const x of m.je) { const key = `${Math.round(x.L)} × ${Math.round(x.B)} m, ${x.nVG} Vollgeschosse${x.att ? ' und Attika' : ''}, ${x.nK} Treppenh${x.nK > 1 ? 'äuser' : 'aus'}`; grp.set(key, (grp.get(key) || []).concat(x.name)); }
      const form = [...grp].map(([key, namen]) => `${namen.length > 3 ? namen.length + ' Häuser' : namen.join(', ')}: ${namen.length > 1 ? 'je ' : ''}${key}`).join('; ');
      const tiefste = Math.max(...m.je.map(x => x.egUnter)), hang = tiefste > 0.05 ? ` Am Hang liegt der Boden des Erdgeschosses bis ${f1(tiefste)} m unter dem mittleren Terrain, damit die Geschosse unter der zulässigen Höhe Platz haben.` : '';
      const text = `${m.n === 1 ? 'Ein Baukörper' : m.n + ' Baukörper'}, Längsrichtung ${RICHTUNG(((90 - g.info.a * 180 / Math.PI) % 180 + 180) % 180)}–${RICHTUNG((((90 - g.info.a * 180 / Math.PI) % 180 + 180) % 180) + 180)}. ${form}. Vermietbare Fläche rund ${f0(m.verm)} m², davon ${f0(m.durch * 100)} % mit Durchwohnen oder über Eck. ${begrenzt}${hang}${m.egK > 1 ? ` Bergseitig sind rund ${f0(m.egK)} m² des Erdgeschosses Keller: so viel, wie die Ausnützung verlangt, sie zählen nicht dazu.` : ''}${m.ugW > 1 ? ` Im Untergeschoss liegen talseitig rund ${f0(m.ugW)} m² Wohnräume.` : ''}${g.R.koerper.some(k => !konvex(ccw(k.fp))) ? ' Die Fassade ist gestaffelt (ABV § 24): Der vorspringende Teil zählt für den Mehrlängenzuschlag nur mit seiner eigenen Länge.' : ''}`;
      return {titel, koerper: g.R.koerper, text, werte: {ugWohnen: m.ugW, egKeller: m.egK, aGF: m.aGF, GF: m.GF, F: m.F, lim: env.lim, ausschoepfung: aus, vermietbar: m.verm, koerper: m.n, treppenhaeuser: m.kerne, durchEck: m.durch, je: m.je},
        punkte: {flaeche: Math.round(g.p.f * 100), ausrichtung: Math.round(g.p.o * 100), einfachheit: Math.round(g.p.e * 100), total: Math.round(g.p.total)}};
    });
    return {varianten, geprueft, gueltig: gueltig.length, grund: '', laerm, ms: Date.now() - t0};
  }
  /* Unabhängige Nachprüfung fertiger Baukörper (für Tests): Verstösse nach src/pruefen/pruefung.js */
  function nachpruefen(env, koerper) {
    const egVon = new Map(), ks0 = koerper.map(k => { const tz = []; k.fp.forEach((a, i) => { const b = k.fp[(i + 1) % k.fp.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let j = 0; j < n; j++) tz.push(env.H(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n)); });
      const tMean = tz.reduce((a, b) => a + b, 0) / tz.length, eg = k.egModus === 'kote' ? +k.egKote : tMean + EG_OFFSET; egVon.set(k.id, eg); return {k, eg, tMin: Math.min(...tz), tMax: Math.max(...tz), tMean}; });
    const K = M.kennzahlen({koerper}, env.P, k => egVon.get(k.id), env.dgS || 0);
    const ks = ks0.map((x, i) => ({id: x.k.id, name: x.k.name, fp: x.k.fp, st: M.stapel(x.k, x.eg), eg: x.eg, tMin: x.tMin, tMax: x.tMax, tMean: x.tMean, kz: K.je[i]}));
    return {K, verstoesse: PR.pruefen({ring: env.ring, edgeType: env.edgeType, P: env.P, useBL: env.useBL, aGSF: env.aGSF, lim: env.lim, limH: env.limH, art: env.art || (() => ''), strasse: env.strasse || []}, ks).filter(x => x.stufe === 'verstoss')};
  }
  const api = {vorschlagen, nachpruefen, clipHalf, formen, versatz, begradigen, attikaRing, sonne};
  root.VS_OPTIMIERER = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
