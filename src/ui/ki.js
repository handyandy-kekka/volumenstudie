/* KI-Dialog: Entwurf im Gespräch steuern (Baukörper anlegen und ändern, Vergleichsvarianten als Versionen, Wohnungsmix und
   Treppenhäuser). Läuft über das Anthropic-SDK direkt im Browser mit dem eigenen API-Schlüssel der Nutzerin oder des Nutzers;
   der Schlüssel bleibt im localStorage dieses Browsers. Alle Eingriffe laufen über dieselben Funktionen wie die Bedienung von
   Hand und sind mit Rückgängig umkehrbar. */
const KI = {msgs: [], log: [], laeuft: false, client: null, key: null};
const KI_MODELL = 'claude-opus-5-5', KI_SDK = 'https://esm.sh/@anthropic-ai/sdk@1.22.0', KI_LS = 'vs.anthropicKey';
const kiKey = () => { try { return localStorage.getItem(KI_LS) || ''; } catch (e) { return ''; } };
const r2 = v => Math.round(v * 100) / 100, kiRing = q => q.map(p => [r2(p[0]), r2(p[1])]);

const KI_SYSTEM = `Du bist der Entwurfsassistent in der Volumenstudie von kekka, einer App für baurechtliche Machbarkeitsstudien auf Schweizer Parzellen. Du arbeitest für Architektinnen und Immobilienfachleute und steuerst die App über Werkzeuge.

So arbeitest du:
- Lies zuerst mit stand_lesen den aktuellen Stand, bevor du etwas änderst oder beurteilst. Zahlen zu Flächen, Ziffern und Verstössen nennst du nur aus den Antworten der Werkzeuge, nie aus der Schätzung.
- Koordinaten sind lokale Meter: x nach Osten, y nach Norden. Parzelle und Baubereich bekommst du als Eckpunkte in diesem System. Baukörper gehören in den Baubereich; nach jeder Änderung meldet das Werkzeug die Verstösse, und du korrigierst, bis der Entwurf stimmt oder du erklärst, was nicht geht.
- Beschreibt die Person ein Vergleichsprojekt oder eine Variante (zum Beispiel «zwei Zeilen à 12 m Tiefe mit vier Geschossen» oder ein Referenzprojekt mit Kennzahlen), dann sichere zuerst den aktuellen Stand als Version, falls er ungespeicherte Änderungen hat, baue die Variante auf und speichere sie mit einem sprechenden Namen und einem kurzen Kommentar als eigene Version. Die Versionen erscheinen im Reiter «Vergleich» nebeneinander.
- Wohnungen steuerst du mit wohnungen_setzen: Der Mix gilt je Geschoss. Die App legt Treppenhäuser und Wohnungstrennwände selbst; du gibst Mix, Typ, Lage und Anzahl der Treppenhäuser vor und liest danach, was entstanden ist.
- Die Zonenvorgaben änderst du nicht. Was die App nicht kann (zum Beispiel Wirtschaftlichkeit oder Parkierung), sagst du offen.

Antworte auf Deutsch (Schweizer Schreibweise mit ss), knapp und konkret: was du gemacht hast, die wichtigsten Kennzahlen und was offen bleibt.`;

const KI_TOOLS = [
  {name: 'stand_lesen', description: 'Liefert den aktuellen Stand: Parzelle und Baubereich als Eckpunkte (lokale Meter, x Ost, y Nord), Zonenvorgaben, alle Baukörper mit Geschossen, Kennzahlen, Verstösse und Hinweise der baurechtlichen Prüfung, Wohnungsspiegel sowie Projekt und gespeicherte Versionen. Immer zuerst aufrufen und nach grösseren Änderungen wieder.',
    input_schema: {type: 'object', properties: {}, additionalProperties: false}},
  {name: 'baukoerper_anlegen', description: 'Legt einen neuen Baukörper an. Entweder als Rechteck (Mittelpunkt, Länge, Tiefe, Winkel der Längsseite gegen Osten in Grad, Gegenuhrzeigersinn) oder als freie Form mit Eckpunkten. Antwort: Kennzahlen und Verstösse nach der Änderung.',
    input_schema: {type: 'object', properties: {
      name: {type: 'string', description: 'Name, zum Beispiel «Haus A». Ohne Angabe vergibt die App einen.'},
      rechteck: {type: 'object', properties: {mitte: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2}, laenge: {type: 'number'}, tiefe: {type: 'number'}, winkel_grad: {type: 'number'}}, required: ['mitte', 'laenge', 'tiefe'], additionalProperties: false},
      ecken: {type: 'array', description: 'Freie Form: mindestens drei Eckpunkte [x, y] in lokalen Metern.', items: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2}},
      vollgeschosse: {type: 'integer', minimum: 1, maximum: 30}, untergeschosse: {type: 'integer', minimum: 0, maximum: 6}, attika: {type: 'boolean'}},
      required: ['vollgeschosse'], additionalProperties: false}},
  {name: 'baukoerper_aendern', description: 'Ändert oder löscht einen bestehenden Baukörper (über seinen Namen). Nur die genannten Felder ändern sich. Antwort: Kennzahlen und Verstösse nach der Änderung.',
    input_schema: {type: 'object', properties: {
      baukoerper: {type: 'string', description: 'Name des Baukörpers wie in stand_lesen.'}, name_neu: {type: 'string'},
      vollgeschosse: {type: 'integer', minimum: 1, maximum: 30}, untergeschosse: {type: 'integer', minimum: 0, maximum: 6}, attika: {type: 'boolean'},
      verschieben: {type: 'array', description: '[dx, dy] in Metern.', items: {type: 'number'}, minItems: 2, maxItems: 2},
      drehen_grad: {type: 'number', description: 'Drehung um den Schwerpunkt, positiv im Gegenuhrzeigersinn.'},
      ecken: {type: 'array', description: 'Neuer Fussabdruck als Eckpunkte [x, y]. Rücksprünge einzelner Geschosse gehen dabei verloren.', items: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2}},
      attika_ecken: {type: 'array', description: 'Eigener Umriss der Attika als Eckpunkte [x, y], zum Beispiel an den Stirnseiten bündig und auf einem Drittel der Längsseiten bis an die Fassade (Dachaufbauten, PBG § 292). Schaltet die Attika ein. Die Prüfung meldet, wenn Rückversatz oder Drittel verletzt sind.', items: {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2}},
      keller_eg_prozent: {type: 'number', minimum: 0, maximum: 100, description: 'Anteil des Erdgeschosses, der Keller ist (zählt nicht zur Ausnützung). Am Hang bergseitig sinnvoll: der Fussabdruck kann dann wachsen.'},
      keller_ug_prozent: {type: 'number', minimum: 0, maximum: 100, description: 'Anteil des obersten Untergeschosses, der Keller ist. Unter 100 liegen dort Wohnräume.'},
      nutzung_eg: {type: 'string', enum: ['wohnen', 'gewerbe']}, loeschen: {type: 'boolean'}},
      required: ['baukoerper'], additionalProperties: false}},
  {name: 'wohnungen_setzen', description: 'Steuert die Grundrisse eines Baukörpers: Wohnungsmix je Geschoss und Treppenhäuser. Antwort: die entstandenen Wohnungen je Geschoss mit Flächen und Hinweisen.',
    input_schema: {type: 'object', properties: {
      baukoerper: {type: 'string'},
      mix: {type: 'array', description: 'Wohnungen je Geschoss, zum Beispiel [{"zimmer": 3.5, "anzahl": 2}, {"zimmer": 4.5, "anzahl": 1}]. Leeres Feld setzt auf den Vorschlag der App zurück.', items: {type: 'object', properties: {zimmer: {type: 'number', enum: [1.5, 2.5, 3.5, 4.5, 5.5]}, anzahl: {type: 'integer', minimum: 1, maximum: 20}}, required: ['zimmer', 'anzahl'], additionalProperties: false}},
      geschoss: {type: 'string', description: 'Nur für dieses Geschoss (Name wie «EG» oder «2. OG»). Ohne Angabe gilt der Mix für alle Wohngeschosse.'},
      treppenhaus: {type: 'object', properties: {
        typ: {type: 'string', enum: ['auto', 'Z2K', 'Z2S', 'Z2A', 'E1S', 'E1K', 'U3'], description: 'Z2K zweiläufig mit Lift am Kopf, Z2S zweiläufig mit Lift seitlich, Z2A zweiläufig mit Lift im Treppenauge zwischen den Läufen, E1S einläufig mit Lift seitlich, E1K einläufig mit Lift am Kopf, U3 dreiläufig um den Lift.'},
        lage: {type: 'string', enum: ['auto', 'fassade', 'mitte'], description: 'An einer Fassade oder innenliegend.'},
        anzahl: {type: 'integer', minimum: 0, maximum: 8, description: '0 heisst automatisch.'}}, additionalProperties: false}},
      required: ['baukoerper'], additionalProperties: false}},
  {name: 'version_speichern', description: 'Speichert den aktuellen Stand als neue Version des Projekts (legt das Projekt an, falls noch keines offen ist). Für Varianten und Vergleichsprojekte.',
    input_schema: {type: 'object', properties: {name: {type: 'string'}, kommentar: {type: 'string', description: 'Kurzer Kommentar zur Variante, erscheint im Bericht.'}}, required: ['name'], additionalProperties: false}},
  {name: 'version_laden', description: 'Lädt eine gespeicherte Version als Arbeitsstand. Ungespeicherte Änderungen gehen dabei verloren, also vorher sichern.',
    input_schema: {type: 'object', properties: {nr: {type: 'integer'}}, required: ['nr'], additionalProperties: false}},
  {name: 'alles_loeschen', description: 'Entfernt alle Baukörper des Arbeitsstands, um eine neue Variante von Grund auf aufzubauen. Gespeicherte Versionen bleiben erhalten.',
    input_schema: {type: 'object', properties: {}, additionalProperties: false}}
];

/* ---------- Werkzeuge ---------- */
function kiKurz() {
  const K = APP.kpi, br = APP.br;
  return {kennzahlen: K && K.n ? {baukoerper: K.n, aGF_m2: r2(K.aGF), aGF_zulaessig_m2: br && br.lim < Infinity ? r2(br.lim) : null, GF_m2: r2(K.GF), GV_m3: r2(K.GV), fussabdruck_m2: r2(K.F)} : {baukoerper: 0},
    verstoesse: (APP.chk || []).filter(x => x.stufe === 'verstoss').map(x => `${x.name}: ${x.text}`), hinweise: (APP.chk || []).filter(x => x.stufe === 'hinweis').map(x => `${x.name}: ${x.text}`)};
}
function kiWohnungen(k) {
  let g; try { g = grundriss(k); } catch (e) { return {fehler: e.message}; }
  return g.floors.filter(f => f.fl).map(f => ({geschoss: f.name, wohnungen: f.fl.units.map(u => ({zimmer_soll: u.soll, zimmer_moeglich: u.zi != null ? u.zi : undefined, flaeche_m2: r2(u.A || 0), hinweise: u.flags && u.flags.length ? u.flags : undefined})), treppenhaeuser: f.fl.cores.length, hinweise: f.fl.hints || []}));
}
function kiStand() {
  const br = APP.br, p = S.parcel, ZH = P.regime === 'ZH';
  return {parzelle: {nr: p.nr, adresse: S.adresse || null, flaeche_m2: r2(br.A), anrechenbar_m2: r2(br.aGSF), ecken: kiRing(p.ring)},
    baubereich: br.bb.map(kiRing),
    zone: {bezeichnung: (S.oereb && S.oereb.zones || []).map(z => z.txt).join(', '), ziffer: ohneZiffer() ? 'keine' : `${P.ziffer} ${P.zifferVal}`, vollgeschosse_max: +P.vg, dach_oder_attikageschosse: +P.dg, [ZH ? 'gebaeudehoehe_max_m' : 'fassadenhoehe_max_m']: r2(br.limH), grenzabstand_m: +P.gaK, grenzabstand_gross_m: +P.gaG, strassenabstand_m: +P.gaS, mehrlaengenzuschlag_ab_m: +P.mlzAb || null, gebaeudelaenge_max_m: +P.laengeMax || null, gebaeudeabstand: 'Summe der Grenzabstände', attika_rueckversatz_m: +P.attikaRueck || null},
    baukoerper: APP.modell.koerper.map(k => { const kk = APP.kpi && APP.kpi.je.find(x => x.id === k.id), W = k.wohnen || {};
      return {name: k.name, ecken: kiRing(lvToLoc(k.fp)), vollgeschosse: k.geschosse.filter(g => g.art === 'VG').length, untergeschosse: k.geschosse.filter(g => g.art === 'UG').length, attika: k.geschosse.some(g => g.art === 'ATT'), nutzung_eg: k.nutzungEG || 'wohnen', fussabdruck_m2: kk ? r2(kk.F) : null, aGF_m2: kk ? r2(kk.aGF) : null,
        mix_je_geschoss: W.mix ? W.mix.map(m => ({zimmer: m.zi, anzahl: m.n})) : 'Vorschlag der App', treppenhaus: W.kern || 'automatisch', grundrisse: kiWohnungen(k)}; }),
    ...kiKurz(),
    wohnungsspiegel: (() => { const sp = WO.spiegel(alleWohnungen()); return {anzahl: sp.n, wohnflaeche_m2: r2(sp.A), typen: sp.typen.map(t => ({zimmer: t.zi, anzahl: t.n, mittel_m2: r2(t.mittel)}))}; })(),
    projekt: APP.prj ? {name: APP.prj.name, geladene_version: APP.ver, ungespeicherte_aenderungen: !!APP.dirty, versionen: APP.prj.versionen.map(v => ({nr: v.nr, name: v.name, kommentar: v.notiz || ''}))} : null};
}
const kiFind = name => { const ks = APP.modell.koerper, n = String(name || '').trim().toLowerCase(); return ks.find(k => k.name.toLowerCase() === n) || ks.find(k => k.name.toLowerCase().includes(n)) || null; };
function kiRechteck(r) { const [cx, cy] = r.mitte, a = (+r.winkel_grad || 0) * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], L = +r.laenge, B = +r.tiefe; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [cx + u[0] * s * L / 2 + v[0] * t * B / 2, cy + u[1] * s * L / 2 + v[1] * t * B / 2]); }
function kiAttika(k, an) { k = M.geschosseAnpassen(k, {attika: an}); if (!an) return [k, null]; const q = attikaUmriss(k); if (!q) return [M.geschosseAnpassen(k, {attika: false}), 'Für ein Attika mit dem Rückversatz der Zone ist der Fussabdruck zu klein; ohne Attika angelegt.']; k.geschosse = k.geschosse.map(g => g.art === 'ATT' ? {...g, umriss: q} : g); return [k, null]; }
const kiZahl = (v, a, b) => Number.isFinite(+v) && +v >= a && +v <= b;
const kiEcken = e => Array.isArray(e) && e.length >= 3 && e.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));

async function kiWerkzeug(name, a) {
  if (!S.parcel || !APP.br || !APP.modell) throw new Error('Es ist noch keine Parzelle geladen. Die Person muss zuerst eine Adresse suchen.');
  if (name === 'stand_lesen') return kiStand();
  if (name === 'alles_loeschen') { undoPush(); APP.modell.koerper = []; APP.aktiv = null; geaendert(); return kiKurz(); }
  if (name === 'baukoerper_anlegen') {
    if (!kiZahl(a.vollgeschosse, 1, 30)) throw new Error('vollgeschosse fehlt oder liegt nicht zwischen 1 und 30.');
    let fp;
    if (a.rechteck) { const r = a.rechteck; if (!Array.isArray(r.mitte) || r.mitte.length !== 2 || !r.mitte.every(Number.isFinite) || !kiZahl(r.laenge, 2, 400) || !kiZahl(r.tiefe, 2, 400)) throw new Error('rechteck braucht mitte [x, y], laenge und tiefe in Metern.'); fp = kiRechteck(r); }
    else if (kiEcken(a.ecken)) fp = a.ecken; else throw new Error('Entweder rechteck oder ecken (mindestens drei Punkte) angeben.');
    if (area(fp) < 10) throw new Error('Der Fussabdruck ist kleiner als 10 m².');
    let k = M.neuerKoerper(locToLv(fp), {nVG: Math.round(a.vollgeschosse), nUG: a.untergeschosse != null ? Math.round(a.untergeschosse) : 1, attika: false}, APP.modell.koerper), note = null;
    if (a.name && String(a.name).trim()) k.name = String(a.name).trim();
    if (a.attika) [k, note] = kiAttika(k, true);
    undoPush(); APP.modell.koerper.push(k); APP.aktiv = k.id; geaendert();
    return {angelegt: k.name, hinweis: note || undefined, ...kiKurz()};
  }
  if (name === 'baukoerper_aendern') {
    const k0 = kiFind(a.baukoerper); if (!k0) throw new Error(`Baukörper «${a.baukoerper}» nicht gefunden. Vorhanden: ${APP.modell.koerper.map(k => k.name).join(', ') || 'keiner'}.`);
    undoPush();
    if (a.loeschen) { APP.modell.koerper = APP.modell.koerper.filter(x => x.id !== k0.id); APP.aktiv = null; geaendert(); return {geloescht: k0.name, ...kiKurz()}; }
    let k = M.clone(k0), note = null; const hatte = k.geschosse.some(g => g.art === 'ATT');
    if (a.name_neu && String(a.name_neu).trim()) k.name = String(a.name_neu).trim();
    if (kiEcken(a.ecken)) { if (area(a.ecken) < 10) throw new Error('Der Fussabdruck ist kleiner als 10 m².'); k.fp = locToLv(a.ecken); for (const g of k.geschosse) if (g.umriss) g.umriss = null; if (hatte) [k, note] = kiAttika(k, true); }
    if (Array.isArray(a.verschieben) && a.verschieben.length === 2 && a.verschieben.every(Number.isFinite)) koerperAbbilden(k, p => [p[0] + a.verschieben[0], p[1] + a.verschieben[1]]);
    if (Number.isFinite(a.drehen_grad) && a.drehen_grad) koerperDrehen(k, a.drehen_grad);
    if (a.vollgeschosse != null) { if (!kiZahl(a.vollgeschosse, 1, 30)) throw new Error('vollgeschosse muss zwischen 1 und 30 liegen.'); k = M.geschosseAnpassen(k, {nVG: Math.round(a.vollgeschosse)}); }
    if (a.untergeschosse != null) { if (!kiZahl(a.untergeschosse, 0, 6)) throw new Error('untergeschosse muss zwischen 0 und 6 liegen.'); k = M.geschosseAnpassen(k, {nUG: Math.round(a.untergeschosse)}); }
    if (typeof a.attika === 'boolean') [k, note] = kiAttika(k, a.attika);
    if (kiEcken(a.attika_ecken)) { if (area(a.attika_ecken) < 10) throw new Error('Der Umriss der Attika ist kleiner als 10 m².'); if (!k.geschosse.some(g => g.art === 'ATT')) k = M.geschosseAnpassen(k, {attika: true}); k.geschosse.filter(g => g.art === 'ATT').pop().umriss = locToLv(a.attika_ecken); note = null; }
    for (const [feld, art] of [['keller_eg_prozent', 'VG'], ['keller_ug_prozent', 'UG']]) if (a[feld] != null) { if (!kiZahl(a[feld], 0, 100)) throw new Error(feld + ' muss zwischen 0 und 100 liegen.'); const g = art === 'UG' ? k.geschosse.filter(x => x.art === 'UG').pop() : k.geschosse.find(x => x.art === art); if (!g) throw new Error(art === 'UG' ? 'Der Baukörper hat kein Untergeschoss.' : 'Der Baukörper hat kein Erdgeschoss.'); g.keller = +a[feld]; }
    if (a.nutzung_eg === 'wohnen' || a.nutzung_eg === 'gewerbe') k.nutzungEG = a.nutzung_eg;
    kErsetzen(k); APP.aktiv = k.id; ED.geschoss = null; geaendert();
    return {geaendert: k.name, hinweis: note || undefined, ...kiKurz()};
  }
  if (name === 'wohnungen_setzen') {
    const k0 = kiFind(a.baukoerper); if (!k0) throw new Error(`Baukörper «${a.baukoerper}» nicht gefunden.`);
    const k = M.clone(k0); k.wohnen = k.wohnen || {};
    if (Array.isArray(a.mix)) {
      const mix = a.mix.filter(m => m && WO.TYPEN.includes(+m.zimmer) && kiZahl(m.anzahl, 1, 20)).map(m => ({zi: +m.zimmer, n: Math.round(m.anzahl)}));
      if (a.mix.length && !mix.length) throw new Error('mix: zimmer muss 1.5, 2.5, 3.5, 4.5 oder 5.5 sein, anzahl 1 bis 20.');
      if (a.geschoss) { const g = grundriss(k0), f = g.floors.find(x => x.name.toLowerCase() === String(a.geschoss).trim().toLowerCase()); if (!f) throw new Error(`Geschoss «${a.geschoss}» nicht gefunden. Vorhanden: ${g.floors.map(x => x.name).join(', ')}.`); k.wohnen.je = k.wohnen.je || {}; if (mix.length) k.wohnen.je[f.idx] = mix; else delete k.wohnen.je[f.idx]; }
      else if (mix.length) k.wohnen.mix = mix; else delete k.wohnen.mix;
    }
    if (a.treppenhaus) { const t = a.treppenhaus, kern = {...(k.wohnen.kern || {})};
      if (t.typ) { if (t.typ === 'auto') delete kern.typ; else if (KBT[t.typ]) kern.typ = t.typ; else throw new Error('Unbekannter Treppenhaustyp.'); }
      if (t.lage) { if (t.lage === 'auto') delete kern.lage; else if (t.lage === 'fassade' || t.lage === 'mitte') kern.lage = t.lage; }
      if (t.anzahl != null) { if (!kiZahl(t.anzahl, 0, 8)) throw new Error('anzahl Treppenhäuser 0 bis 8.'); if (+t.anzahl) kern.n = Math.round(t.anzahl); else delete kern.n; }
      delete kern.je; k.wohnen.kern = kern; }
    undoPush(); kErsetzen(k); APP.aktiv = k.id; geaendert();
    return {baukoerper: k.name, grundrisse: kiWohnungen(kById(k.id))};
  }
  if (name === 'version_speichern') {
    if (!APP.modell.koerper.length) throw new Error('Kein Baukörper vorhanden, nichts zu speichern.');
    if (!APP.prj) await projektNeu(S.adresse || ('Parzelle ' + (S.parcel.nr || '')));
    await versionSpeichern(String(a.name || '').trim());
    const v = APP.prj.versionen.find(x => x.nr === APP.ver); if (v && a.kommentar) { v.notiz = String(a.kommentar); await Speicher.speichern(APP.prj); }
    return {gespeichert: {nr: APP.ver, name: v ? v.name : a.name}, versionen: APP.prj.versionen.map(x => ({nr: x.nr, name: x.name}))};
  }
  if (name === 'version_laden') { const v = APP.prj && APP.prj.versionen.find(x => x.nr === +a.nr); if (!v) throw new Error(`Version ${a.nr} nicht gefunden.`); versionAnwenden(v); return {geladen: {nr: v.nr, name: v.name}, ...kiKurz()}; }
  throw new Error('Unbekanntes Werkzeug ' + name);
}

/* ---------- Gespräch ---------- */
async function kiClient() {
  const key = kiKey(); if (!key) throw new Error('Kein API-Schlüssel hinterlegt.');
  if (KI.client && KI.key === key) return KI.client;
  const {default: Anthropic} = await import(KI_SDK);
  KI.client = new Anthropic({apiKey: key, dangerouslyAllowBrowser: true}); KI.key = key; KI.Anthropic = Anthropic; return KI.client;
}
const KI_TXT = {stand_lesen: 'liest den Stand', baukoerper_anlegen: 'legt einen Baukörper an', baukoerper_aendern: 'ändert einen Baukörper', wohnungen_setzen: 'stellt die Wohnungen ein', version_speichern: 'speichert eine Version', version_laden: 'lädt eine Version', alles_loeschen: 'entfernt alle Baukörper'};
async function kiSenden(text) {
  if (KI.laeuft || !text.trim()) return;
  KI.laeuft = true; KI.log.push({wer: 'ich', text}); KI.msgs.push({role: 'user', content: text}); kiZeichnen();
  try {
    const client = await kiClient();
    for (let runde = 0; runde < 24; runde++) {
      const res = await client.beta.messages.create({model: KI_MODELL, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', system: KI_SYSTEM, tools: KI_TOOLS, messages: KI.msgs});
      KI.msgs.push({role: 'assistant', content: res.content});
      const txt = res.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim(); if (txt) KI.log.push({wer: 'ki', text: txt});
      if (res.stop_reason === 'refusal') { KI.log.push({wer: 'sys', text: 'Die Anfrage wurde abgelehnt.'}); break; }
      if (res.stop_reason === 'max_tokens') { KI.log.push({wer: 'sys', text: 'Die Antwort wurde wegen der Längengrenze abgebrochen.'}); break; }
      if (res.stop_reason !== 'tool_use') break;
      const out = [];
      for (const b of res.content) { if (b.type !== 'tool_use') continue;
        KI.log.push({wer: 'tool', text: KI_TXT[b.name] || b.name}); kiZeichnen();
        try { out.push({type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await kiWerkzeug(b.name, b.input || {}))}); }
        catch (e) { out.push({type: 'tool_result', tool_use_id: b.id, content: String(e.message || e), is_error: true}); } }
      KI.msgs.push({role: 'user', content: out}); kiZeichnen();
    }
  } catch (e) {
    const A = KI.Anthropic; let m = e.message || String(e);
    if (A && e instanceof A.AuthenticationError) m = 'Der API-Schlüssel wird nicht akzeptiert. Bitte unter «Schlüssel» prüfen.';
    else if (A && e instanceof A.RateLimitError) m = 'Zu viele Anfragen oder Guthaben aufgebraucht. Bitte später nochmals versuchen.';
    else if (A && e instanceof A.APIConnectionError) m = 'Keine Verbindung zur Anthropic-API.';
    KI.log.push({wer: 'sys', text: m});
    /* unbeantwortete Werkzeugaufrufe dürfen nicht im Verlauf bleiben */
    const l = KI.msgs[KI.msgs.length - 1]; if (l && l.role === 'assistant' && Array.isArray(l.content) && l.content.some(b => b.type === 'tool_use')) KI.msgs.pop();
    const u = KI.msgs[KI.msgs.length - 1]; if (u && u.role === 'user' && typeof u.content === 'string') KI.msgs.pop();
  }
  KI.laeuft = false; kiZeichnen();
}
function kiZeichnen() {
  const el = $('#ki'); if (!el || el.hidden) return; const key = kiKey();
  el.innerHTML = `<div class="kik"><b>KI-Dialog</b><span><a data-ki="neu">Neu</a> · <a data-ki="key">Schlüssel</a> · <a data-ki="zu">Schliessen</a></span></div>
    ${!key || KI.zeigKey ? `<div class="kis"><p class="note">Der Dialog läuft über die Anthropic-API mit deinem eigenen Schlüssel. Er bleibt nur in diesem Browser gespeichert, die Kosten laufen nach Verbrauch über dein Anthropic-Konto. Einen Schlüssel erstellst du in der Anthropic Console (platform.claude.com) unter «API Keys».</p><div class="row"><input class="inp" id="ki-key" type="password" placeholder="sk-ant-…" value="${esc(key)}" autocomplete="off"><button class="btn acc" data-ki="keysave">Speichern</button>${key ? '<button class="btn" data-ki="keydel">Entfernen</button>' : ''}</div></div>` : ''}
    <div class="kil">${KI.log.length ? KI.log.map(m => `<div class="km ${m.wer}">${esc(m.text).replace(/\n/g, '<br>')}</div>`).join('') : '<p class="note">Beispiele: «Lege zwei Zeilen mit 12 m Tiefe und vier Geschossen in den Baubereich und speichere das als Variante.» · «Vergleichsprojekt: ein Punkthaus 20 auf 20 m mit fünf Geschossen und Attika.» · «In Haus A je Geschoss zwei 3.5- und eine 4.5-Zimmer-Wohnung, Treppenhaus innenliegend.»</p>'}${KI.laeuft ? '<div class="km tool">arbeitet …</div>' : ''}</div>
    <div class="kie"><textarea id="ki-in" rows="2" placeholder="${S.parcel ? 'Was soll ich tun?' : 'Zuerst eine Parzelle laden'}" ${KI.laeuft || !key ? 'disabled' : ''}></textarea><button class="btn acc" data-ki="send" ${KI.laeuft || !key ? 'disabled' : ''}>Senden</button></div>`;
  const l = el.querySelector('.kil'); l.scrollTop = l.scrollHeight; const i = $('#ki-in'); if (i && !i.disabled) i.focus();
}
(function () {
  const el = document.createElement('div'); el.id = 'ki'; el.hidden = true; document.body.appendChild(el);
  const los = () => { const i = $('#ki-in'); if (!i) return; const t = i.value; i.value = ''; kiSenden(t); };
  el.addEventListener('click', e => { const a = e.target.closest('[data-ki]'); if (!a) return; const w = a.dataset.ki;
    if (w === 'zu') el.hidden = true;
    else if (w === 'neu') { if (KI.laeuft) return; KI.msgs = []; KI.log = []; kiZeichnen(); }
    else if (w === 'key') { KI.zeigKey = !KI.zeigKey; kiZeichnen(); }
    else if (w === 'keysave') { const v = $('#ki-key').value.trim(); try { if (v) localStorage.setItem(KI_LS, v); } catch (x) {} KI.zeigKey = false; kiZeichnen(); }
    else if (w === 'keydel') { try { localStorage.removeItem(KI_LS); } catch (x) {} KI.client = null; kiZeichnen(); }
    else if (w === 'send') los(); });
  el.addEventListener('keydown', e => { if (e.target.id === 'ki-in' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); los(); } });
  const b = $('#ed-ki'); if (b) b.addEventListener('click', () => { el.hidden = !el.hidden; kiZeichnen(); });
})();
