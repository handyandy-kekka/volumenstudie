/* Datenmodell: Projekt, Version, Baukörper, Geschoss. Reine Funktionen ohne Bildschirm, laufen auch in Node (Tests).
   Koordinaten der Baukörper in LV95 (E, N), damit sie unabhängig vom lokalen Ursprung der Parzelle gespeichert sind.

   Projekt  {id, name, key, parzellen: [{nr, egrid, pt}], gemeinde, bfs, angelegt, geaendert, versionen: [Version]}
   Version  {nr, name, notiz, datum, modell, kpi}
   Modell   {v, baurecht: {zoneSel, bzoStand, bauweise, P}, koerper: [Baukörper]}
   Baukörper {id, name, fp: [[E, N], …], egModus: 'auto' | 'kote', egKote, nutzungEG, geschosse: [Geschoss]}
   Geschoss {art: 'UG' | 'VG' | 'ATT', h, umriss: null (= Fussabdruck) oder [[E, N], …]}
   Die Geschosse sind von unten nach oben geordnet; das erste VG ist das EG. */
(function (root) {
  const MODELL_V = 1;
  const H_DEF = {EG: 3.0, VG: 2.85, UG: 2.8, ATT: 2.85};
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const sarea = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const flaeche = r => r && r.length >= 3 ? Math.abs(sarea(r)) : 0;
  const umfang = r => r.reduce((s, p, i) => s + Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1]), 0);

  /* ---------- Modell und Baukörper ---------- */
  function neuesModell(baurecht) { return {v: MODELL_V, baurecht: baurecht ? clone(baurecht) : null, koerper: []}; }

  function geschosseErzeugen({nVG = 3, nUG = 1, attika = false, hEG = H_DEF.EG, hVG = H_DEF.VG, hUG = H_DEF.UG, hATT = H_DEF.ATT} = {}) {
    const g = [];
    for (let i = 0; i < nUG; i++) g.push({art: 'UG', h: hUG, umriss: null});
    for (let i = 0; i < nVG; i++) g.push({art: 'VG', h: i === 0 ? hEG : hVG, umriss: null});
    if (attika) g.push({art: 'ATT', h: hATT, umriss: null});
    return g;
  }

  function neuerKoerper(fp, o = {}, vorhandene = []) {
    const n = vorhandene.length, name = o.name || 'Haus ' + String.fromCharCode(65 + (n % 26)) + (n >= 26 ? Math.floor(n / 26) : '');
    let ring = fp.map(p => [p[0], p[1]]); if (sarea(ring) < 0) ring.reverse();
    return {id: o.id || uid('k'), name, fp: ring, egModus: o.egKote != null ? 'kote' : 'auto', egKote: o.egKote ?? null, nutzungEG: o.nutzungEG || 'wohnen',
      geschosse: geschosseErzeugen(o)};
  }

  /* Anzahl Geschosse ändern; bestehende Höhen und Umrisse bleiben, neue Geschosse übernehmen die Höhe des obersten gleichen Typs */
  function geschosseAnpassen(k, {nVG, nUG, attika}) {
    const by = a => k.geschosse.filter(g => g.art === a);
    const ug = by('UG'), vg = by('VG'), att = by('ATT');
    const nU = nUG ?? ug.length, nV = nVG ?? vg.length, nA = attika == null ? att.length : (attika ? 1 : 0);
    // UG werden von oben gezählt (das oberste UG bleibt), VG von unten
    const ugN = nU <= ug.length ? ug.slice(ug.length - nU).map(clone) : [...Array(nU - ug.length)].map(() => ({art: 'UG', h: (ug[0] || {}).h || H_DEF.UG, umriss: null})).concat(ug.map(clone));
    const vgN = nV <= vg.length ? vg.slice(0, nV).map(clone) : vg.map(clone).concat([...Array(nV - vg.length)].map((_, i) => ({art: 'VG', h: vg.length + i === 0 ? H_DEF.EG : ((vg[vg.length - 1] || {}).h || H_DEF.VG), umriss: null})));
    const attN = nA ? [att[0] ? clone(att[0]) : {art: 'ATT', h: H_DEF.ATT, umriss: null}] : [];
    return {...k, geschosse: [...ugN, ...vgN, ...attN]};
  }

  function geschossName(art, iVG, iUG) { return art === 'UG' ? (iUG > 1 ? iUG + '. UG' : 'UG') : art === 'ATT' ? 'Attika' : iVG === 0 ? 'EG' : iVG + '. OG'; }

  /* Kelleranteil eines Geschosses in % (null = nicht gesetzt: UG ganz Keller, Vollgeschoss ohne Keller) */
  function kellerAnteil(g) { return g.keller == null || g.keller === '' || !isFinite(+g.keller) ? null : Math.max(0, Math.min(100, +g.keller)); }
  /* Geschosse mit Höhenlage: z0/z1 in m ü. M., eg = OK fertig Boden EG */
  function stapel(k, eg) {
    const out = [], ugs = k.geschosse.map((g, idx) => ({g, idx})).filter(x => x.g.art === 'UG');
    let z = eg;
    for (let i = ugs.length - 1, n = 1; i >= 0; i--, n++) { const {g, idx} = ugs[i]; out.unshift({art: 'UG', name: geschossName('UG', 0, n), h: g.h, z0: z - g.h, z1: z, ring: g.umriss || k.fp, eigen: !!g.umriss, idx, keller: kellerAnteil(g)}); z -= g.h; }
    z = eg; let iV = 0;
    k.geschosse.forEach((g, idx) => { if (g.art === 'UG') return; out.push({art: g.art, name: geschossName(g.art, iV, 0), h: g.h, z0: z, z1: z + g.h, ring: g.umriss || k.fp, eigen: !!g.umriss, idx, keller: g.art === 'ATT' ? null : kellerAnteil(g)}); z += g.h; if (g.art === 'VG') iV++; });
    return out;
  }

  /* ---------- Kennzahlen ---------- */
  /* p: Zonenvorgaben (abzug, dgFactor, ugFactor, dgRegel, dachAufbau), dgS: Schwelle je DG/Attika nach PBG § 255 (0 = keine) */
  function kennzahlenKoerper(k, p = {}, eg = 0, dgS = 0) {
    const st = stapel(k, eg), F = flaeche(k.fp);
    let aVG = 0, aATT = 0, aUG = 0, GV = 0, Vo = 0, nVG = 0, nUG = 0, nATT = 0, dgAnr = 0, vgAnr = 0, ugAnr = 0, aKeller = 0, nUGw = 0, aLog = 0;
    const lg = k.loggia || {}; // Loggien innerhalb der Fassade je Geschoss (m²): offen, zählen nicht zur anrechenbaren Geschossfläche
    for (const s of st) {
      const a = flaeche(s.ring), aw = a - Math.min(a, +lg[s.idx] || 0); GV += a * s.h; aLog += a - aw;
      if (s.art === 'VG') { const kel = (s.keller || 0) / 100; aVG += a; nVG++; Vo += a * s.h; vgAnr += aw * (1 - kel); aKeller += a * kel; }
      else if (s.art === 'ATT') { aATT += a; nATT++; Vo += a * s.h; dgAnr += p.dgRegel === 'ueberschuss' && dgS > 0 ? Math.max(0, aw - dgS) : aw; }
      else { aUG += a; nUG++; if (s.keller == null) { ugAnr += a * (+p.ugFactor || 0); aKeller += a; }
        /* Untergeschoss mit Wohn- oder Arbeitsräumen: als anrechenbares UG der Zone zählt nur der Überschuss über die Schwelle (PBG § 255 Abs. 2),
           ersetzt es ein Vollgeschoss (die Zone erlaubt kein weiteres UG), zählt seine Wohnfläche voll (ABV Anhang 2 § 9). Kellerfläche zählt nie. */
        else { const w = a * (1 - s.keller / 100); aKeller += a * s.keller / 100;
          if (w > 0) { nUGw++; ugAnr += nUGw <= Math.round(+p.ug || 0) && p.dgRegel === 'ueberschuss' && dgS > 0 ? Math.max(0, w - dgS) : w; } } }
    }
    const top = st.length ? st[st.length - 1] : null, dach = top && top.art !== 'UG' ? flaeche(top.ring) * (+p.dachAufbau || 0) : 0;
    GV += dach; Vo += dach;
    const GFo = aVG + aATT, GF = GFo + aUG;
    const aGF = vgAnr * (1 - (+p.abzug || 0) / 100) + dgAnr * (p.dgFactor ?? 1) + ugAnr;
    const vgTop = st.filter(s => s.art === 'VG').pop();
    return {F, GF, GFo, GFu: aUG, aVG, aATT, aUG, aKeller, aLog, aGF, GV, Vo, nVG, nUG, nATT, umfang: umfang(k.fp),
      okVG: vgTop ? vgTop.z1 : eg, okDach: (top ? top.z1 : eg) + (+p.dachAufbau || 0), ukUG: st.length ? st[0].z0 : eg};
  }

  function kennzahlen(modell, p = {}, egVon = () => 0, dgS = 0) {
    const je = modell.koerper.map(k => ({id: k.id, name: k.name, ...kennzahlenKoerper(k, p, egVon(k), dgS)}));
    const sum = key => je.reduce((s, x) => s + x[key], 0);
    return {je, aKeller: sum('aKeller'), F: sum('F'), GF: sum('GF'), GFo: sum('GFo'), GFu: sum('GFu'), aGF: sum('aGF'), GV: sum('GV'), Vo: sum('Vo'), n: je.length};
  }

  /* ---------- Projekt und Versionen ---------- */
  function neuesProjekt({name, key, parzellen = [], gemeinde = '', bfs = null}) {
    const t = new Date().toISOString();
    return {id: uid('p'), name: name || 'Projekt', key, parzellen: clone(parzellen), gemeinde, bfs, angelegt: t, geaendert: t, versionen: []};
  }
  /* Speichern legt immer eine neue Version an; bestehende Versionen bleiben unverändert */
  function versionSpeichern(prj, modell, {name, notiz = '', kpi = null} = {}) {
    const nr = prj.versionen.reduce((m, v) => Math.max(m, v.nr), 0) + 1, t = new Date().toISOString();
    const v = {nr, name: name || 'Version ' + nr, notiz, datum: t, modell: clone(modell), kpi: kpi ? clone(kpi) : null};
    return {prj: {...prj, geaendert: t, versionen: [...prj.versionen, v]}, nr};
  }
  function versionHolen(prj, nr) { const v = prj.versionen.find(x => x.nr === nr); return v ? clone(v) : null; }
  function versionLoeschen(prj, nr) { return {...prj, geaendert: new Date().toISOString(), versionen: prj.versionen.filter(v => v.nr !== nr)}; }
  function versionDuplizieren(prj, nr) { const v = versionHolen(prj, nr); if (!v) return {prj, nr: null}; return versionSpeichern(prj, v.modell, {name: 'Kopie von ' + v.name, notiz: v.notiz, kpi: v.kpi}); }
  function versionUmbenennen(prj, nr, name) { return {...prj, versionen: prj.versionen.map(v => v.nr === nr ? {...v, name} : v)}; }

  /* Importierte Datei prüfen; wirft mit verständlicher Meldung */
  function projektPruefen(o) {
    if (!o || typeof o !== 'object') throw new Error('Keine Projektdatei.');
    if (o.format !== 'volumenstudie-projekt') throw new Error('Die Datei ist kein Projekt der Volumenstudie.');
    const p = o.projekt;
    if (!p || !p.id || !p.key || !Array.isArray(p.versionen) || !Array.isArray(p.parzellen)) throw new Error('Projektdatei unvollständig.');
    for (const v of p.versionen) if (!v.modell || !Array.isArray(v.modell.koerper)) throw new Error(`Version ${v.nr} ist beschädigt.`);
    return p;
  }
  /* Einzelne Version als Datei (z. B. eine eingelesene Studie); wird einem offenen Projekt als neue Version angefügt */
  function versionPruefen(o) {
    if (!o || typeof o !== 'object') throw new Error('Keine Versionsdatei.');
    if (o.format === 'volumenstudie-projekt') throw new Error('Die Datei ist ein ganzes Projekt. Bitte über «Projekt importieren» einlesen.');
    if (o.format !== 'volumenstudie-version') throw new Error('Die Datei ist keine Version der Volumenstudie.');
    const v = o.version, ring = r => Array.isArray(r) && r.length >= 3 && r.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
    if (!v || !v.modell || !Array.isArray(v.modell.koerper)) throw new Error('Versionsdatei unvollständig.');
    for (const k of v.modell.koerper) {
      if (!k.id || !ring(k.fp) || !Array.isArray(k.geschosse) || !k.geschosse.length) throw new Error(`Baukörper «${k.name || '?'}» ist beschädigt.`);
      for (const g of k.geschosse) if (!['UG', 'VG', 'ATT'].includes(g.art) || !(g.h > 0) || (g.umriss != null && !ring(g.umriss))) throw new Error(`Geschosse von «${k.name || '?'}» sind beschädigt.`);
    }
    return {name: String(v.name || 'Importierte Version'), notiz: String(v.notiz || ''), modell: clone(v.modell), key: o.key || null, quelle: String(o.quelle || '')};
  }
  const versionExport = (prj, v) => ({format: 'volumenstudie-version', v: 1, exportiert: new Date().toISOString(), key: prj.key, version: {name: v.name, notiz: v.notiz || '', modell: v.modell}});
  const projektExport = prj => ({format: 'volumenstudie-projekt', v: 1, exportiert: new Date().toISOString(), projekt: prj});

  const api = {MODELL_V, H_DEF, flaeche, sarea, umfang, clone, neuesModell, geschosseErzeugen, neuerKoerper, geschosseAnpassen, geschossName, stapel,
    kennzahlenKoerper, kennzahlen, neuesProjekt, versionSpeichern, versionHolen, versionLoeschen, versionDuplizieren, versionUmbenennen, projektPruefen, projektExport, versionPruefen, versionExport};
  root.VS_MODELL = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
