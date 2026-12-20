/* Ablauf der App: Parzelle laden, Projekt öffnen oder anlegen, Baukörper verwalten, Kennzahlen und Kennwerte zeigen.
   Zustand: S (Ort, src/daten/ort.js), P (Zonenvorgaben, src/regeln/zonen.js), APP (Projekt und Modell). */
const M = VS_MODELL;
const APP = {modell: null, br: null, kpi: null, chk: [], aus: {}, prj: null, ver: null, dirty: false, aktiv: null, alle: []};
function dl(href, name) { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
const dateiname = (k, ext) => `volumenstudie-${(APP.prj && APP.prj.name) || (S.parcel && S.parcel.nr) || 'parzelle'}-${k}.${ext}`.replace(/[^\wäöüÄÖÜ.+-]+/g, '_');
const lvToLoc = r => r.map(p => [p[0] - S.parcel.ox, p[1] - S.parcel.oy]);
const locToLv = r => r.map(p => [p[0] + S.parcel.ox, p[1] + S.parcel.oy]);
const datum = iso => iso ? new Date(iso).toLocaleString('de-CH', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';

/* ---------- Parzelle laden ---------- */
async function loadAt(E, N, add = false) {
  const label = S.suchLabel; S.suchLabel = null;
  if (!add && APP.prj && APP.dirty && !confirm('Ungespeicherte Änderungen am Projekt verwerfen?')) return false;
  try {
    status('Parzelle wird gesucht …');
    if (!(await parzelleSuchen(E, N, add))) return false;
    const pc = S.parcel; // wird während des Ladens eine andere Parzelle gewählt, zählt nur noch die neue
    if (S.warnTeile) status('Die Parzellen hängen nicht zusammen: gerechnet wird mit dem grössten zusammenhängenden Teil.', true);
    if (!add || (APP.prj && APP.prj.key !== parzellenKey())) projektSchliessen(true);
    drawParcelOnMap(); renderInfo(); sheet(false);
    status('Zone, Terrain und Umgebung werden geladen …');
    const [oe] = await Promise.all([
      loadOereb(E, N, S.parcel.egrid).catch(e => ({err: e.message, zones: [], over: [], pending: [], other: [], docs: []})),
      loadTerrain().catch(e => { status('Höhenmodell nicht erreichbar: ' + e.message, true); }),
      loadAV().catch(() => {}),
      loadBaulinien().catch(() => { S.bl = []; }),
      loadSchutz().catch(() => {}),
      (label ? Promise.resolve(label) : adresseSuchen()).then(a => { if (S.parcel === pc) S.adresse = a; }).catch(() => {})
    ]);
    if (S.parcel !== pc) return false;
    S.oereb = oe;
    /* Waldabstandslinie aus dem Bundesmodell, wenn der kantonale Dienst keine liefert */
    if (!S.wl.length && S.wal.length) S.wl = S.wal.filter(l => samplePath(l.pts, 0.5).some(q => pip(q, S.parcel.ring)));
    zoneVorgaben();
    autoEdges();
    APP.modell = M.neuesModell(); APP.aktiv = null; APP.dirty = false; undoReset(); ED.vb = null; ED.stat = null;
    renderInfo(); renderParams(); recompute();
    await projekteFuerParzelle();
    status(`Parzelle ${S.parcel.nr || ''} geladen. Umgebung wird geladen …`);
    if (S.view === 'map' && !add) show('plan'); // beim Ergänzen von Parzellen auf der Karte bleiben
    const nr = S.parcel.nr;
    Promise.all([loadContext(), loadB3D().then(r => { if (S.parcel && S.parcel.nr === nr) S.b3d = r; }).catch(e => console.warn('swissBUILDINGS3D', e))])
      .then(() => { if (S.parcel && S.parcel.nr === nr) { build3D(); status(APP.prj ? `Projekt «${APP.prj.name}» geöffnet, Parzelle ${nr}.` : `Parzelle ${nr} geladen.`); } })
      .catch(e => status('Umgebung nicht vollständig: ' + e.message, true));
    return true;
  } catch (e) { console.error(e); status('Fehler beim Laden: ' + e.message, true); return false; }
}
/* Zonenvorgaben: gespeicherte Vorgabe, Regeldaten/Zonenbibliothek oder Richtwerte */
function zoneVorgaben() {
  const oe = S.oereb, k = zoneKey(), L0 = lib();
  S.zoneSel = ''; S.bauweise = 'regel'; const lz = oe && libZone(oe.bfs, oe.zone); S.libInfo = lz;
  if (k && L0[k]) { P = {...DEF, ...L0[k]}; S.preset = 'gespeichert'; }
  else if (lz) { P = {...lz.p}; S.preset = 'bibliothek'; }
  else { P = guessZone(oe && oe.zone, S.parcel.kanton); S.preset = 'richtwert'; }
}

/* ---------- Rechnen und Darstellen ---------- */
function dgSchwelle() { const br = APP.br; return P.dgRegel === 'ueberschuss' && P.ziffer === 'AZ' && br && br.lim0 < Infinity && +P.vg > 0 ? br.lim0 / +P.vg : 0; }
/* Loggien aus dem Grundriss: Fläche innerhalb der Fassade je Geschoss, für die anrechenbare Geschossfläche (k.loggia, abgeleitet) */
function loggienNachziehen() { for (const k of APP.modell.koerper) { const b = (k.wohnen || {}).balkon; let lg = null;
    if (b && Object.keys(b).length && k.fp.length >= 3) { try { for (const f of grundriss(k).floors) { const a = f.fl && f.fl.balkon ? f.fl.balkon.reduce((s, x) => s + x.Ain, 0) : 0; if (a > 0.05) (lg = lg || {})[f.idx] = Math.round(a * 10) / 10; } } catch (e) { console.warn('Loggien', k.name, e); } }
    if (lg) k.loggia = lg; else delete k.loggia; } }
function recompute() {
  APP.br = S.parcel && S.terrain ? baurecht() : null;
  if (APP.modell && S.parcel) loggienNachziehen();
  APP.kpi = APP.modell && S.parcel ? M.kennzahlen(APP.modell, P, egKote, dgSchwelle()) : null;
  pruefeAlles();
  renderKPI(); build3D(); renderKW(); renderChk(); renderKoerper(); renderProjekt(); edRender(); if (S.view === 'secs') renderSchnitte(); if (S.view === 'whg') renderWohnungen(); if (S.view === 'ber') berVorschau(); if (S.view === 'vgl') renderVergleich(); if (S.parcel) drawKoerperOnMap();
}
/* Prüfung aller Baukörper gegen die Zonenvorgaben (src/pruefen/pruefung.js), dazu Baubereich (Baulinie, Wald, Nichtbauzone) und Auskragungen.
   Ergebnis in APP.chk, Flächen ausserhalb des Baubereichs je Baukörper in APP.aus. */
function pruefeAlles() {
  APP.chk = []; APP.aus = {};
  const br = APP.br, K = APP.kpi; if (!br || !K || !APP.modell || !S.terrain) return;
  const G = S.oereb && RULES().gemeinden[+S.oereb.bfs];
  const art = zoneArt;
  const ks = APP.modell.koerper.filter(k => k.fp.length >= 3).map(k => {
    const eg = egKote(k), fp = lvToLoc(k.fp), tz = samplePerim(fp, 1).map(p => H(p[0], p[1]));
    return {id: k.id, name: k.name, fp, st: M.stapel(k, eg).map(g => ({...g, ring: lvToLoc(g.ring)})), eg, tMin: Math.min(...tz), tMax: Math.max(...tz), tMean: tz.reduce((a, b) => a + b, 0) / tz.length, kz: K.je.find(x => x.id === k.id)};
  }).filter(k => k.kz);
  if (!ks.length) return;
  const out = VS_PRUEFUNG.pruefen({ring: S.parcel.ring, edgeType: S.edgeType, P, useBL: br.useBL, aGSF: br.aGSF, lim: br.lim, limH: br.limH, art,
    strasse: br.useBL ? S.bl.map(l => l.pts) : S.parcel.ring.map((a, i) => S.edgeType[i] === 's' ? [a, S.parcel.ring[(i + 1) % S.parcel.ring.length]] : null).filter(Boolean)}, ks);
  for (const k of ks) {
    const aus = clipMany([sarea(k.fp) < 0 ? k.fp.slice().reverse() : k.fp], br.bb, CL.ClipType.ctDifference).filter(q => area(q) > 0.05);
    if (aus.length) { APP.aus[k.id] = aus;
      if (!out.some(x => x.id === k.id && (x.regel === 'grenzabstand' || x.regel === 'strassenabstand'))) out.push({stufe: 'verstoss', regel: 'baubereich', id: k.id, name: k.name,
        text: `${f0(aus.reduce((a, q) => a + area(q), 0))} m² liegen ausserhalb des Baubereichs (${[br.useBL ? 'Baulinie' : '', br.wald ? 'Waldabstand' : '', br.gwr ? 'Gewässerraum' : '', br.nonBZ > 0 ? 'Nichtbauzone' : ''].filter(Boolean).join(', ') || 'Abstände'})`, art: br.useBL ? 'PBG § 96 ff.' : br.wald ? 'PBG § 262' : '', geo: {typ: 'ring', ring: aus[0]}}); }
    const kr = auskragung(kById(k.id)); if (kr) out.push({stufe: 'hinweis', regel: 'auskragung', id: k.id, name: k.name, text: kr + ': Abstände gelten ab dem vorspringenden Teil', art: '', geo: null});
  }
  APP.chk = out;
}
const chkVerstoesse = id => APP.chk.filter(x => x.stufe === 'verstoss' && (id == null || x.id === id || x.id2 === id));
function chkHTML() {
  const has = APP.kpi && APP.kpi.n > 0; if (!S.parcel || !has) return '';
  const v = chkVerstoesse(), hi = APP.chk.filter(x => x.stufe === 'hinweis');
  return `<h2>Prüfung BZO und PBG ${v.length ? `<span class="tag w">${v.length} ${v.length === 1 ? 'Verstoss' : 'Verstösse'}</span>` : '<span class="tag g">eingehalten</span>'}${hi.length ? `<span class="tag">${hi.length} ${hi.length === 1 ? 'Hinweis' : 'Hinweise'}</span>` : ''}</h2>
    ${APP.chk.length ? `<ul class="pl2">${[...v, ...hi].map(x => `<li class="${x.stufe === 'hinweis' ? 'h' : 'v'}" data-k="${esc(x.id || '')}"><b>${esc(x.name)}</b>: ${esc(x.text)}${x.art ? `<span class="note">${esc(x.art)}</span>` : ''}</li>`).join('')}</ul>` : '<div class="note">Abstände, Höhen, Geschosszahl, Gebäudelänge, Attika und Ziffern sind eingehalten.</div>'}`;
}
/* Die Liste der Verstösse erscheint per Klick auf die Kachel «Prüfung», nicht mehr dauernd neben dem Plan */
function renderChk() { $('#ed-chk').innerHTML = ''; const pop = $('#chk-pop'); if (pop && !pop.hidden) pop.innerHTML = chkHTML(); }
document.addEventListener('click', e => { const li = e.target.closest('ul.pl2 li'); if (!li || !li.dataset.k || !kById(li.dataset.k)) return; APP.aktiv = li.dataset.k; ED.vSel = null; ED.stat = null; if (S.view !== 'plan') show('plan'); renderKoerper(); build3DKoerper(); edRender(); });

/* Rückgängig / Wiederholen: Stände von Baukörpern und Kantentypen */
const UNDO = {past: [], future: []};
const undoSnap = () => JSON.stringify({koerper: APP.modell.koerper, edgeType: S.edgeType, aktiv: APP.aktiv});
function undoPush() { UNDO.past.push(undoSnap()); if (UNDO.past.length > 100) UNDO.past.shift(); UNDO.future = []; }
function undoApply(js) { const o = JSON.parse(js); APP.modell.koerper = o.koerper; S.edgeType = o.edgeType; APP.aktiv = o.aktiv && o.koerper.some(k => k.id === o.aktiv) ? o.aktiv : null; ED.vSel = null; WG.zSel = null; WG.drag = null; geaendert(); }
function undo() { if (!UNDO.past.length) return status('Nichts rückgängig zu machen.'); UNDO.future.push(undoSnap()); undoApply(UNDO.past.pop()); }
function redo() { if (!UNDO.future.length) return status('Nichts wiederherzustellen.'); UNDO.past.push(undoSnap()); undoApply(UNDO.future.pop()); }
const undoReset = () => { UNDO.past = []; UNDO.future = []; };
/* Änderung am Modell: neu rechnen und als ungespeichert markieren */
function geaendert() { APP.dirty = true; recompute(); }

function renderKPI() {
  const br = APP.br, K = APP.kpi, has = K && K.n > 0, nV = chkVerstoesse().length;
  const z = ohneZiffer() ? 'none' : P.ziffer, zw = !br || !has ? null : P.ziffer === 'BMZ' ? K.Vo / br.aGSF : K.aGF / br.aGSF;
  const items = [
    ['aGF Entwurf', has ? f0(K.aGF) + ' m²' : '–', has && br && z !== 'BMZ' && K.aGF > br.lim + 0.5],
    [z === 'BMZ' ? 'Bauvolumen zulässig' : 'aGF zulässig', br && br.lim < Infinity ? f0(br.lim) + (z === 'BMZ' ? ' m³' : ' m²') : '–'],
    ['GF SIA 416', has ? f0(K.GF) + ' m²' : '–'],
    ['GV SIA 416', has ? f0(K.GV) + ' m³' : '–'],
    ['Fussabdruck', has ? f0(K.F) + ' m²' : '–', has && br && K.F > br.uezMax + 0.5],
    [z === 'none' ? (P.ziffer === 'BMZ' ? 'BMZ' : 'AZ') + ' (keine Vorgabe)' : z, zw != null ? f2(zw) + (z === 'none' ? '' : ' / ' + f2(+P.zifferVal)) : '–', z !== 'none' && zw != null && zw > +P.zifferVal * (1 - (br.red || 0) / 100) + 1e-6],
    ['Prüfung', !has ? '–' : nV ? `${nV} ${nV === 1 ? 'Verstoss' : 'Verstösse'}` : 'eingehalten', nV > 0]
  ];
  $('#kpi').innerHTML = items.map(([l, v, over]) => `<div${l === 'Prüfung' && has ? ' class="klick" id="kpi-chk" title="Verstösse und Hinweise auflisten"' : ''}><small>${esc(l)}</small><strong class="${over ? 'over' : ''}">${esc(v)}</strong></div>`).join('');
  const pop = $('#chk-pop'); if (pop && !pop.hidden) { if (has) pop.innerHTML = chkHTML(); else pop.hidden = true; }
}
/* Klick auf «Prüfung»: Verstösse und Hinweise als Liste unter der Kennzahlenleiste */
document.addEventListener('click', e => {
  let pop = $('#chk-pop'); const kachel = e.target.closest('#kpi-chk');
  if (kachel) { if (!pop) { pop = document.createElement('div'); pop.id = 'chk-pop'; pop.hidden = true; const k = $('#kpi'); k.parentNode.style.position = k.parentNode.style.position || 'relative'; k.insertAdjacentElement('afterend', pop); }
    pop.hidden = !pop.hidden; if (!pop.hidden) { pop.innerHTML = chkHTML(); pop.style.top = ($('#kpi').offsetTop + $('#kpi').offsetHeight) + 'px'; } return; }
});
document.addEventListener('pointerdown', e => { const pop = $('#chk-pop'); if (pop && !pop.hidden && !e.target.closest('#chk-pop') && !e.target.closest('#kpi-chk')) pop.hidden = true; }, true);
/* Aufgeklappte Blöcke der Seitenleiste über das Neuzeichnen hinweg merken */
const OFFEN = {};
document.querySelector('aside').addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.o) OFFEN[d.dataset.o] = d.open; }, true);
const offen = (k, std) => ((k in OFFEN ? OFFEN[k] : std) ? 'open' : '');

/* ---------- Seitenleiste: Parzelle und Zone ---------- */
/* Gewachsenes Terrain innerhalb der Parzelle: tiefster, höchster und mittlerer Punkt */
function terrainParzelle() {
  if (!S.parcel || !S.terrain) return null;
  const r = S.parcel.ring, [x0, y0, x1, y1] = bbox(r), st = Math.max(1, Math.sqrt((x1 - x0) * (y1 - y0)) / 40), z = samplePerim(r, 1).map(p => H(p[0], p[1]));
  for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) if (pip([x, y], r)) z.push(H(x, y));
  return z.length ? {min: Math.min(...z), max: Math.max(...z), mittel: z.reduce((a, b) => a + b, 0) / z.length} : null;
}
function renderInfo() {
  const p = S.parcel, o = S.oereb; if (!p) { $('#pinfo').innerHTML = ''; return; }
  let h = `<details data-o="info" ${offen('info', false)}><summary>Zone (ÖREB-Kataster) und Quellen <span class="note">${p.n > 1 ? p.n + ' Parzellen' : 'Parzelle'} ${esc(p.nr || '')}</span></summary><div class="card"><dl>
    ${S.adresse ? `<dt>Adresse</dt><dd>${esc(S.adresse)}</dd>` : ''}<dt>Gemeinde</dt><dd>${esc(o?.gemeinde || '…')} ${o?.bfs ? '(' + esc(o.bfs) + ')' : ''}</dd>
    <dt>Kanton</dt><dd>${esc(p.kanton)}</dd><dt>E-GRID</dt><dd>${esc(p.egrid)}</dd>
    ${(() => { const t = terrainParzelle(); return t ? `<dt>Terrain</dt><dd>${f2(t.min)} bis ${f2(t.max)} m ü. M., im Mittel ${f2(t.mittel)}</dd>` : ''; })()}<dt>Fläche</dt><dd>${f0(p.n > 1 ? p.area : (o?.landArea || p.area))} m²${p.n > 1 ? ' (vereinigt)' : o?.landArea ? '' : ' (aus Geometrie)'}</dd></dl>`;
  if (o) {
    h += `<h2>Zone (ÖREB-Kataster)</h2>`;
    if (o.zones.length) h += o.zones.map(z => `<span class="tag g">${esc(z.txt)}${z.area ? ' · ' + f0(z.area) + ' m²' : ''}</span>`).join('');
    else h += `<div class="note">${o.err ? 'ÖREB-Auszug nicht abrufbar (' + esc(o.err) + ').' : 'Keine Grundnutzung gefunden.'} ${o.bzHarm ? 'Bauzone harmonisiert: ' + esc(o.bzHarm) + '.' : ''}</div>`;
    if (o.over.length) h += '<div>' + o.over.map(z => `<span class="tag">${esc(z.txt)}</span>`).join('') + '</div>';
    if (o.pending.length) h += '<div>' + o.pending.map(z => `<span class="tag w">Vorwirkung: ${esc(z.txt)}</span>`).join('') + '</div>';
    if (o.other.length) h += '<div>' + o.other.map(z => `<span class="tag">${esc(z.theme ? z.theme + ': ' : '')}${esc(z.txt)}</span>`).join('') + '</div>';
    if (o.docs.length || o.pdf) h += `<div class="docs">${o.docs.map(d => `<a href="${esc(d.u)}" target="_blank" rel="noopener">${esc(d.t || d.u)}</a>`).join('')}${o.pdf ? `<a href="${esc(o.pdf)}" target="_blank" rel="noopener">ÖREB-Auszug (PDF)</a>` : ''}</div>`;
  }
  $('#pinfo').innerHTML = h + '</div></details>';
}
function renderParams() {
  if (!S.parcel) { $('#params').innerHTML = ''; return; }
  const ZH = P.regime === 'ZH';
  const label = (k, l) => k === 'maxH' ? (ZH ? 'Gebäudehöhe max. m' : 'Fassadenhöhe max. m') : k === 'dg' ? (P.roof === 'sattel' ? 'Dachgeschosse' : 'Attikageschoss (0/1)') : k === 'zifferVal' ? (P.ziffer === 'BMZ' ? 'BMZ m³/m²' : P.ziffer === 'none' ? 'Wert (ohne Wirkung)' : P.ziffer) : l;
  const hide = k => (k === 'firstH' && P.roof !== 'sattel') || (k === 'gesamtH' && ZH) || (['pitch', 'kniestock'].includes(k) && P.roof !== 'sattel') || (['attikaRueck', 'attikaMax', 'attikaModus', 'attikaBuendig'].includes(k) && P.roof !== 'attika');
  const note = S.preset === 'gespeichert' ? '<span class="tag w" title="Von Ihnen gespeicherte Werte ersetzen die BZO-Werte. «Zurücksetzen» stellt die Werte der geltenden BZO wieder her.">eigene Vorgabe statt BZO</span>' : S.preset === 'bibliothek' ? '<span class="tag g">aus Zonenbibliothek</span>' : '<span class="tag w">Richtwerte: mit BZO prüfen</span>';
  let h = `<details data-o="zone" ${offen('zone', false)}><summary>Zonenvorgaben ${note}</summary>`;
  const G = S.oereb && RULES().gemeinden[+S.oereb.bfs];
  if (G) h += `<label class="f"><span>BZO-Stand</span><select id="bzostand"><option value="geltend" ${S.bzoStand !== 'revision' ? 'selected' : ''}>geltende BZO</option><option value="revision" ${S.bzoStand === 'revision' ? 'selected' : ''}>BZO-Revision (Entwurf)</option></select></label>${G.areal ? `<label class="f"><span title="Arealüberbauung: mehr Vollgeschosse und Höhe sowie Ausnützungsbonus, ab ${G.areal.minFlaeche} m² Arealfläche (BZO ${esc(G.areal.art)})">Bauweise</span><select id="bauweise"><option value="regel" ${S.bauweise !== 'areal' ? 'selected' : ''}>Regelbauweise</option><option value="areal" ${S.bauweise === 'areal' ? 'selected' : ''}>Arealüberbauung (${esc(G.areal.art)})</option></select></label>` : ''}
    <label class="f"><span>Zone</span><select id="zsel"><option value="">gemäss ÖREB${S.libInfo && S.libInfo.code && !S.zoneSel ? ' (' + esc(S.libInfo.code) + ')' : ''}</option>${Object.entries(S.bzoStand === 'revision' && G.revision ? {...G.zonen, ...G.revision.zonen} : G.zonen).flatMap(([z, Z]) => [z, ...Object.keys(Z._varianten || {}).map(v => z + v.toLowerCase())]).map(z => `<option value="${esc(z)}" ${S.zoneSel === z ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select></label>`;
  if (S.libInfo && S.preset !== 'richtwert') h += `<p class="note">${esc(S.libInfo.src)}${S.libInfo.code ? ' · Zone ' + esc(S.libInfo.code) : ''}. ${esc(S.libInfo.hint || '')}</p>`;
  for (const [g, fs] of FIELDS) {
    h += `<h2>${esc(g)}</h2>`;
    for (const [k, l, t, o] of fs) {
      if (hide(k)) continue;
      const lab = esc(label(k, l));
      if (t === 'sel') h += `<label class="f"><span>${lab}</span><select id="p-${k}">${o.map(([v, n]) => `<option value="${v}" ${P[k] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
      else h += `<label class="f"><span>${lab}</span><input type="number" inputmode="decimal" step="${o}" id="p-${k}" value="${esc(P[k])}"></label>`;
    }
  }
  h += `<div class="row"><button class="btn acc" id="b-save" ${zoneKey() ? '' : 'disabled'}>Als Vorgabe für diese Zone speichern</button><button class="btn" id="b-reset">Zurücksetzen</button></div>
    <p class="note">Gespeicherte Vorgaben gelten für Gemeinde und Zonenbezeichnung und bleiben in diesem Browser. Die Vorgaben werden mit jeder Version gespeichert.</p></details>`;
  $('#params').innerHTML = h;
}
$('#params').addEventListener('change', e => {
  if (e.target.id === 'zsel' || e.target.id === 'bzostand' || e.target.id === 'bauweise') {
    if (e.target.id === 'zsel') { S.zoneSel = e.target.value; S.zoneAuto = false; } else if (e.target.id === 'bauweise') S.bauweise = e.target.value; else S.bzoStand = e.target.value;
    if (e.target.id === 'bzostand') {
      if (S.bzoStand === 'revision' && !S.zoneSel) { const pz = (S.oereb.pending || []).map(z => zcode(z.txt)).find(Boolean); if (pz) { S.zoneSel = pz; S.zoneAuto = true; } }
      if (S.bzoStand !== 'revision' && S.zoneAuto) { S.zoneSel = ''; S.zoneAuto = false; }
    }
    const lz = libZone(S.oereb.bfs, S.zoneSel ? `(${S.zoneSel})` : S.oereb.zone); S.libInfo = lz;
    if (lz) { P = {...lz.p}; S.preset = 'bibliothek'; }
    renderParams(); $('#params details').open = true; geaendert(); return;
  }
  const k = e.target.id?.slice(2); if (!(k in DEF)) return;
  const t = e.target;
  P[k] = t.tagName === 'SELECT' ? t.value : (t.value === '' ? 0 : +t.value);
  if (['regime', 'roof', 'ziffer'].includes(k)) { renderParams(); $('#params details').open = true; }
  geaendert();
});
$('#params').addEventListener('click', e => {
  if (e.target.id === 'b-save') { const L0 = lib(); L0[zoneKey()] = P; try { localStorage.setItem(LIBKEY, JSON.stringify(L0)); S.preset = 'gespeichert'; renderParams(); $('#params details').open = true; status('Vorgabe gespeichert: ' + S.oereb.zone); } catch { status('Speichern in diesem Browser nicht möglich.', true); } }
  if (e.target.id === 'b-reset') { const L0 = lib(), zk = zoneKey(); if (zk && L0[zk]) { delete L0[zk]; try { localStorage.setItem(LIBKEY, JSON.stringify(L0)); } catch {} } zoneVorgaben(); status('Vorgaben der Zone wiederhergestellt' + (S.libInfo && S.libInfo.src ? ': ' + S.libInfo.src : '') + '.'); renderParams(); $('#params details').open = true; geaendert(); }
});

/* ---------- Seitenleiste: Projekt und Versionen ---------- */
async function projekteFuerParzelle() {
  try { APP.hier = S.parcel ? await Speicher.fuerKey(parzellenKey()) : []; APP.alle = await Speicher.alle(); } catch (e) { APP.hier = []; status('Projektspeicher nicht verfügbar: ' + e.message, true); }
  renderProjekt();
}
async function alleProjekte() { try { APP.alle = await Speicher.alle(); } catch { APP.alle = []; } renderProjekt(); }
const kpiKurz = K => K && K.n ? `${f0(K.aGF)} m² aGF · ${K.n} Baukörper` : 'ohne Baukörper';
function renderProjekt() {
  const el = $('#projekt'), P0 = APP.prj, alle = APP.alle || [], hier = APP.hier || [];
  const opt = p => `<option value="${esc(p.id)}"${P0 && P0.id === p.id ? ' selected' : ''}>${esc(p.name)} (${p.versionen.length} ${p.versionen.length === 1 ? 'Version' : 'Versionen'})</option>`;
  const hierIds = new Set(hier.map(p => p.id)), andere = alle.filter(p => !hierIds.has(p.id) && !(P0 && P0.id === p.id)), hierL = hier.filter(p => !(P0 && P0.id === p.id));
  if (!S.parcel && !alle.length && !P0) { el.innerHTML = `<h2>2 · Projekt</h2><div class="note">Noch kein Projekt gespeichert. Zuerst eine Parzelle wählen.</div><label class="btn lnk">Projekt aus Datei öffnen<input type="file" id="pj-import" accept=".json,application/json" hidden></label>`; return; }
  let h = `<h2>2 · Projekt</h2><select id="pj-sel" class="inp" aria-label="Projekt">
    ${P0 ? opt(P0) : `<option value="" selected>${S.parcel ? 'Neues Projekt (noch nicht gespeichert)' : 'Projekt öffnen …'}</option>`}
    ${hierL.length ? `<optgroup label="Auf dieser Parzelle">${hierL.map(opt).join('')}</optgroup>` : ''}
    ${andere.length ? `<optgroup label="${S.parcel ? 'Andere Projekte' : 'Gespeicherte Projekte'}">${andere.slice(0, 60).map(opt).join('')}</optgroup>` : ''}
    ${P0 && S.parcel ? '<option value="__neu">＋ Neues Projekt auf dieser Parzelle</option>' : ''}
  </select>`;
  if (S.parcel) {
    const vs = P0 ? P0.versionen.slice().reverse() : [], offenS = APP.dirty || APP.ver == null;
    h += `<h2>3 · Version</h2>`;
    if (vs.length) h += `<select id="pv-sel" class="inp" aria-label="Version">${offenS ? `<option value="" selected>Aktueller Stand, ungespeichert</option>` : ''}${vs.map(x => `<option value="${x.nr}"${!offenS && x.nr === APP.ver ? ' selected' : ''}>${x.nr} · ${esc(x.name)} · ${esc(kpiKurz(x.kpi))}</option>`).join('')}</select>`;
    h += `<div class="row"><input id="pj-vname" class="inp" placeholder="Name der Version (z. B. zwei Zeilen)"><button class="btn acc" id="pj-save" title="${P0 ? 'Aktuellen Stand als neue Version speichern' : 'Legt das Projekt an und speichert den aktuellen Stand als Version 1'}">Speichern</button></div>
      <div class="note">${APP.dirty ? '<span class="bad">Ungespeicherte Änderungen.</span> ' : ''}${P0 ? 'Speichern legt jedes Mal eine neue Version an. Eine Version aus der Liste wählen lädt sie.' : 'Speichern legt das Projekt an.'}</div>`;
  }
  const v = P0 && APP.ver != null ? P0.versionen.find(x => x.nr === APP.ver) : null;
  h += `<details class="gh" data-o="prj" ${offen('prj', false)}><summary>Verwalten: umbenennen, kopieren, Datei, löschen</summary>`;
  if (P0) h += `<div class="f"><span>Projektname</span><input id="pj-name" value="${esc(P0.name)}" aria-label="Projektname"></div>
    <div class="row">${v ? `<button class="btn" data-v="dup" data-nr="${v.nr}">Version ${v.nr} kopieren</button><button class="btn" data-v="del" data-nr="${v.nr}">Version ${v.nr} löschen</button>` : ''}</div>
    <div class="row"><button class="btn" id="pj-export" title="Projekt mit allen Versionen als Datei sichern">Projekt als Datei</button><label class="btn" style="display:inline-flex;align-items:center" title="Versionsdatei (.json) als neue Version in dieses Projekt einlesen">Version aus Datei<input type="file" id="pv-import" accept=".json,application/json" hidden></label></div>
    <div class="row"><button class="btn" id="pj-close">Projekt schliessen</button><button class="btn" id="pj-del">Projekt löschen</button></div>`;
  h += `<div class="row"><label class="btn" style="display:inline-flex;align-items:center" title="Projektdatei (.json) einlesen">Projekt aus Datei öffnen<input type="file" id="pj-import" accept=".json,application/json" hidden></label></div></details>`;
  el.innerHTML = h;
}
function baurechtSnapshot() { return {zoneSel: S.zoneSel, bzoStand: S.bzoStand, bauweise: S.bauweise, preset: S.preset, P: {...P}, edgeType: S.edgeType.slice()}; }
function kpiSnapshot() { const K = APP.kpi; return K ? {aGF: K.aGF, GF: K.GF, GV: K.GV, F: K.F, n: K.n} : null; }
async function projektNeu(name) {
  const prj = M.neuesProjekt({name, key: parzellenKey(), parzellen: S.sel.map(q => ({nr: q.nr, egrid: q.egrid, pt: q.pt})), gemeinde: S.oereb && S.oereb.gemeinde, bfs: S.oereb && S.oereb.bfs});
  await Speicher.speichern(prj); APP.prj = prj; APP.ver = null; APP.dirty = APP.modell.koerper.length > 0;
  status(`Projekt «${name}» angelegt.`); await projekteFuerParzelle();
}
const projektName = () => { const n = S.adresse || ('Parzelle ' + (S.parcel.nr || '') + (S.oereb && S.oereb.gemeinde ? ', ' + S.oereb.gemeinde : '')), z = (APP.hier || []).filter(p => p.name === n || p.name.startsWith(n + ' (')).length; return z ? `${n} (${z + 1})` : n; };
async function versionSpeichern(name, notiz = '') {
  if (!APP.prj) await projektNeu(projektName());
  APP.modell.baurecht = baurechtSnapshot();
  const r = M.versionSpeichern(APP.prj, APP.modell, {name, notiz, kpi: kpiSnapshot()});
  await Speicher.speichern(r.prj); APP.prj = r.prj; APP.ver = r.nr; APP.dirty = false;
  status(`Version ${r.nr} gespeichert.`); await projekteFuerParzelle(); if (S.view === 'vgl') renderVergleich();
}
function versionAnwenden(v) {
  APP.modell = M.clone(v.modell); APP.ver = v.nr; APP.aktiv = null; APP.dirty = false; undoReset();
  const b = APP.modell.baurecht;
  if (b) { S.zoneSel = b.zoneSel || ''; S.bzoStand = b.bzoStand || 'geltend'; S.bauweise = b.bauweise || 'regel'; S.preset = b.preset || S.preset; P = {...DEF, ...b.P}; if (b.edgeType && b.edgeType.length === S.edgeType.length) S.edgeType = b.edgeType.slice(); S.libInfo = S.oereb && libZone(S.oereb.bfs, S.zoneSel ? `(${S.zoneSel})` : S.oereb.zone); }
  ED.vb = null; renderParams(); recompute(); status(`Version ${v.nr} «${v.name}» geladen.`);
}
/* Versionsdatei als neue Version ans offene Projekt anfügen. Fehlen die Zonenvorgaben in der Datei, gelten die aktuellen weiter. */
async function versionImportieren(file) {
  const v = await Speicher.versionLesen(file);
  if (v.key && v.key !== APP.prj.key && !confirm('Die Version wurde für eine andere Parzelle erstellt. Trotzdem in dieses Projekt einlesen?')) return;
  if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
  APP.modell = M.clone(v.modell); APP.aktiv = null; undoReset();
  const b = APP.modell.baurecht;
  if (b && b.P) { S.zoneSel = b.zoneSel || ''; S.bzoStand = b.bzoStand || 'geltend'; S.bauweise = b.bauweise || 'regel'; S.preset = b.preset || S.preset; P = {...DEF, ...b.P}; if (b.edgeType && b.edgeType.length === S.edgeType.length) S.edgeType = b.edgeType.slice(); }
  ED.vb = null; renderParams(); recompute();
  await versionSpeichern(v.name, v.notiz);
  status(`«${v.name}» als Version ${APP.ver} eingelesen und gespeichert.`);
}
async function projektOeffnen(id) {
  const prj = await Speicher.laden(id); if (!prj) return status('Projekt nicht gefunden.', true);
  if (!S.parcel || parzellenKey() !== prj.key) {
    const [a, ...rest] = prj.parzellen;
    if (!(await loadAt(a.pt[0], a.pt[1]))) return;
    for (const q of rest) await loadAt(q.pt[0], q.pt[1], true);
    if (parzellenKey() !== prj.key) status('Die Parzellen des Projekts haben sich verändert (Mutation?). Das Projekt wird trotzdem geöffnet.', true);
  }
  APP.prj = prj; APP.ver = null;
  const last = prj.versionen[prj.versionen.length - 1];
  if (last) versionAnwenden(last); else { APP.modell = M.neuesModell(); recompute(); }
  status(`Projekt «${prj.name}» geöffnet.`);
}
function projektSchliessen(still) {
  APP.prj = null; APP.ver = null; APP.dirty = false;
  if (!still) { APP.modell = M.neuesModell(); APP.aktiv = null; zoneVorgaben(); renderParams(); recompute(); projekteFuerParzelle(); }
}
$('#projekt').addEventListener('click', async e => {
  const t = e.target, open = t.dataset.open;
  try {
    if (open) { if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return; await projektOeffnen(open); return; }
    if (t.id === 'pj-save') return versionSpeichern($('#pj-vname').value.trim());
    if (t.id === 'pj-export') return Speicher.exportieren(APP.prj);
    if (t.id === 'pj-close') { if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return; return projektSchliessen(); }
    if (t.id === 'pj-del') { if (!confirm(`Projekt «${APP.prj.name}» mit allen ${APP.prj.versionen.length} Versionen löschen?`)) return; await Speicher.loeschen(APP.prj.id); status('Projekt gelöscht.'); return projektSchliessen(); }
    const nr = +t.dataset.nr;
    if (t.dataset.v === 'laden') { if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return; return versionAnwenden(APP.prj.versionen.find(x => x.nr === nr)); }
    if (t.dataset.v === 'dup') { const r = M.versionDuplizieren(APP.prj, nr); await Speicher.speichern(r.prj); APP.prj = r.prj; status(`Version ${nr} als Version ${r.nr} kopiert.`); return renderProjekt(); }
    if (t.dataset.v === 'del') { if (!confirm(`Version ${nr} löschen?`)) return; APP.prj = M.versionLoeschen(APP.prj, nr); if (APP.ver === nr) APP.ver = null; await Speicher.speichern(APP.prj); status(`Version ${nr} gelöscht.`); return renderProjekt(); }
  } catch (err) { console.error(err); status('Fehler: ' + err.message, true); }
});
$('#projekt').addEventListener('change', async e => {
  if (e.target.id === 'pj-sel') {
    const id = e.target.value;
    if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return renderProjekt();
    try { if (id === '__neu') projektSchliessen(); else if (id) await projektOeffnen(id); } catch (err) { console.error(err); status('Fehler: ' + err.message, true); }
    return;
  }
  if (e.target.id === 'pv-sel') {
    const nr = +e.target.value; if (!e.target.value) return;
    if (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return renderProjekt();
    return versionAnwenden(APP.prj.versionen.find(x => x.nr === nr));
  }
  if (e.target.id === 'pj-name' && APP.prj) { APP.prj = {...APP.prj, name: e.target.value.trim() || APP.prj.name}; await Speicher.speichern(APP.prj); status('Projekt umbenannt.'); await projekteFuerParzelle(); }
  if (e.target.id === 'pv-import' && e.target.files[0] && APP.prj) {
    try { await versionImportieren(e.target.files[0]); } catch (err) { console.error(err); status('Import nicht möglich: ' + err.message, true); }
    return;
  }
  if (e.target.id === 'pj-import' && e.target.files[0]) {
    try {
      const prj = await Speicher.importieren(e.target.files[0]), alt = await Speicher.laden(prj.id);
      if (alt && !confirm(`Projekt «${alt.name}» ist schon gespeichert. Mit der Datei überschreiben?`)) return;
      await Speicher.speichern(prj); status(`Projekt «${prj.name}» importiert.`); await projektOeffnen(prj.id);
    } catch (err) { status('Import nicht möglich: ' + err.message, true); }
  }
});

/* ---------- Seitenleiste: Baukörper ---------- */
const kById = id => APP.modell.koerper.find(k => k.id === id);
function kErsetzen(k) { APP.modell.koerper = APP.modell.koerper.map(x => x.id === k.id ? k : x); }
function renderKoerper() {
  const el = $('#koerper'); if (!S.parcel || !APP.modell) { el.innerHTML = ''; return; }
  const K = APP.kpi, ks = APP.modell.koerper;
  let h = `<h2>Baukörper</h2>`;
  for (const k of ks) {
    const kk = K && K.je.find(x => x.id === k.id), nVG = k.geschosse.filter(g => g.art === 'VG').length, nUG = k.geschosse.filter(g => g.art === 'UG').length, att = k.geschosse.some(g => g.art === 'ATT');
    const vgs = k.geschosse.filter(g => g.art === 'VG'), st = M.stapel(k, egKote(k));
    h += `<details class="kb" data-k="${esc(k.id)}" ${APP.aktiv === k.id ? 'open' : ''}><summary>${esc(k.name)}${chkVerstoesse(k.id).length ? ` <span class="tag w">${chkVerstoesse(k.id).length}</span>` : ''}<span class="note">${kk ? `${f0(kk.F)} m² · ${nVG} VG${att ? ' + Attika' : ''} · ${f0(kk.aGF)} m² aGF` : ''}</span></summary>
      <label class="f"><span>Name</span><input data-f="name" value="${esc(k.name)}"></label>
      <label class="f"><span>Vollgeschosse</span><input type="number" min="1" max="30" step="1" data-f="nVG" value="${nVG}"></label>
      <label class="f"><span>Untergeschosse</span><input type="number" min="0" max="6" step="1" data-f="nUG" value="${nUG}"></label>
      <label class="f"><span>Attikageschoss</span><select data-f="attika"><option value="0">nein</option><option value="1" ${att ? 'selected' : ''}>ja, aus Rückversatz ${f1(+P.attikaRueck || 2)} m</option></select></label>
      <label class="f"><span>Geschosshöhe EG m</span><input type="number" step="0.05" min="2.2" data-f="hEG" value="${vgs[0] ? vgs[0].h : 3}"></label>
      <label class="f"><span>Geschosshöhe OG m (alle)</span><input type="number" step="0.05" min="2.2" data-f="hOG" value="${vgs[1] ? vgs[1].h : 2.85}"></label>
      ${(() => { const tm = terrainMittel(k), t = terrainAmFussabdruck(k), eg = egKote(k), kOk = k.egModus === 'kote' && egZahl(k.egKote) && tm != null && Math.abs(+k.egKote - tm) <= EG_KOTE_MAX;
        return `<label class="f"><span>OK Boden EG m ü. M.</span><input type="number" step="0.05" data-f="egKote" placeholder="automatisch ${tm != null ? f2(tm + EG_OFFSET) : ''}" title="Absolute Kote in Metern über Meer. Leer lassen für den automatischen Wert." value="${kOk ? esc(k.egKote) : ''}"></label>
      ${tm != null ? `<p class="note">OK Boden EG liegt auf <b>${f2(eg)} m ü. M.</b>, das sind ${eg - tm >= 0 ? '+' : '−'}${f2(Math.abs(eg - tm))} m zum mittleren Terrain (${f2(tm)}). Terrain an der Fassade ${f2(t.min)} bis ${f2(t.max)} m ü. M.</p>` : ''}`; })()}
      ${(() => { const tm = terrainMittel(k); if (tm == null) return ''; const rel = Math.max(-6, Math.min(6, egKote(k) - tm)), loc = lvToLoc(k.fp), nb = ks.filter(o => o.id !== k.id && o.fp.length >= 3 && VS_PRUEFUNG.ringRing(loc, lvToLoc(o.fp)).d < 0.05);
        return `<label class="f"><span>Höhenlage zum mittleren Terrain <b>${rel >= 0 ? '+' : '−'}${f2(Math.abs(rel))} m</b></span><input type="range" min="-6" max="6" step="0.05" data-f="egRel" value="${rel.toFixed(2)}" title="Gebäudeteil stufenlos in der Höhe verschieben. Doppelklick stellt die automatische Höhenlage wieder her."></label>
      ${nb.length ? `<p class="note">Zusammengebaut mit ${nb.map(o => `${esc(o.name)} (Versatz ${egKote(k) - egKote(o) >= 0 ? '+' : '−'}${f2(Math.abs(egKote(k) - egKote(o)))} m)`).join(', ')}. Höhe, Geschosszahl und Untergeschoss werden je Gebäudeteil geprüft, Länge und Abstände gemeinsam.</p>` : ''}`; })()}
      <label class="f"><span>Nutzung EG</span><select data-f="nutzungEG"><option value="wohnen">Wohnen</option><option value="gewerbe" ${k.nutzungEG === 'gewerbe' ? 'selected' : ''}>Gewerbe (blau)</option></select></label>
      <details class="gh" ${st.some(g => g.keller != null) ? 'open' : ''}><summary>Geschosse einzeln: Höhe und Keller</summary>${(() => { const t = terrainAmFussabdruck(k), imBoden = g => t.max - t.min > 0.01 ? Math.max(0, Math.min(1, (t.max - g.z0) / (t.max - t.min))) : (t.max > g.z0 ? 1 : 0);
        return st.slice().reverse().map(g => `<label class="f"><span>${esc(g.name)} <span class="note">${f2(g.z0)}–${f2(g.z1)}</span></span><input type="number" step="0.05" min="2.2" data-gh="${g.idx}" value="${g.h}"></label>${g.art === 'ATT' ? '' : `<label class="f"><span class="note">davon Keller % <span title="Anteil der Geschossfläche, deren Boden unter dem gewachsenen Terrain liegt">(${f0(imBoden(g) * 100)} % im Boden)</span></span><input type="number" step="5" min="0" max="100" data-gk="${g.idx}" placeholder="${g.art === 'UG' ? '100' : '0'}" value="${g.keller != null ? g.keller : ''}" title="Kelleranteil dieses Geschosses. 100 = ganz Keller, 0 = ganz Wohnen, dazwischen z. B. hinterer Teil Keller. Kellerfläche zählt nicht an die Ausnützung. Leer = Untergeschoss ganz Keller, Vollgeschoss ohne Keller."></label>`}`).join('') + '<p class="note">Ein Untergeschoss mit Wohnanteil zählt als anrechenbares Untergeschoss; an die Ausnützung geht nur der Teil ohne Keller.</p>'; })()}</details>
      <div class="row"><button class="btn" data-a="rl" title="1° nach links drehen">↺</button><input type="number" class="inp s" data-f="dreh" step="1" placeholder="Drehen °" aria-label="Drehen um Grad"><button class="btn" data-a="rr" title="1° nach rechts drehen">↻</button><button class="btn" data-a="teilen" title="Quer zur Längsachse in zwei Gebäudeteile teilen, die sich in der Höhe gegeneinander versetzen lassen">Teilen</button><button class="btn" data-a="dup">Kopieren</button><button class="btn" data-a="del">Löschen</button></div></details>`;
  }
  if (!ks.length) h += '<div class="note">Noch kein Baukörper. Im Reiter «Plan» zeichnen (Rechteck oder freie Form) oder dort «Ganzer Baubereich» wählen.</div>';
  el.innerHTML = h;
}
/* Achse der längsten Parzellenkante (für neue Rechtecke) */
function hauptachse() { const r = S.parcel.ring; let best = 0, ang = 0; r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }); return ang; }
/* Attika aus dem Umriss des obersten Vollgeschosses, ringsum um den Rückversatz der Zone zurückgesetzt */
/* Attika-Vorschlag: ringsum zurückgesetzt oder, wenn die Zone es so regelt, nur an den fiktiven Traufseiten (Giebelseiten fassadenbündig, ABV Figur 6.4). */
function attikaUmriss(k) {
  const vg = k.geschosse.filter(g => g.art === 'VG').pop(), ring0 = lvToLoc((vg && vg.umriss) || k.fp), ring = sarea(ring0) < 0 ? ring0.slice().reverse() : ring0;
  const top = k.geschosse.filter(g => g.art === 'ATT').pop(), hA = top ? top.h : 3, rk = P.attikaModus === 'laengs-h2' ? (hA + (+P.dachAufbau || 0)) / 2 : +P.attikaRueck || 2;
  let q = inset(ring, rk);
  if (P.attikaModus === 'laengs' || P.attikaModus === 'laengs-h2') {
    const gb = VS_PRUEFUNG.giebel(ring, +P.firstFrei || 1)[0], n = ring.length, zus = [];
    ring.forEach((a, i) => { if (!gb[i]) return; const b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2 * rk + 0.5) return;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nn = [-u[1], u[0]], p0 = [a[0] + u[0] * rk, a[1] + u[1] * rk], p1 = [b[0] - u[0] * rk, b[1] - u[1] * rk], t = rk + 0.2;
      zus.push([p0, p1, [p1[0] + nn[0] * t, p1[1] + nn[1] * t], [p0[0] + nn[0] * t, p0[1] + nn[1] * t]]); });
    if (zus.length) { const un = clipMany([q || zus[0], ...zus], [ring], CL.ClipType.ctIntersection).sort((x, y) => area(y) - area(x))[0]; if (un) q = un; }
  }
  return q && area(q) > 10 ? locToLv(q) : null;
}
function koerperNeu(fpLoc) {
  const nVG = Math.max(1, Math.min(+P.vg || 3, APP.br ? APP.br.nGab || 1 : 3)), att = P.roof === 'attika' && +P.dg > 0;
  let k = M.neuerKoerper(locToLv(fpLoc), {nVG, nUG: 1, attika: att}, APP.modell.koerper);
  if (att) { const q = attikaUmriss(k); k.geschosse = k.geschosse.map(g => g.art === 'ATT' ? {...g, umriss: q} : g); if (!q) k = M.geschosseAnpassen(k, {attika: false}); }
  undoPush(); APP.modell.koerper.push(k); APP.aktiv = k.id; geaendert();
}
function baubereichUebernehmen() { const big = APP.br && APP.br.bb.length ? APP.br.bb.slice().sort((a, b) => area(b) - area(a))[0] : null; if (!big) return status('Kein Baubereich vorhanden.', true); koerperNeu(big); }
/* Doppelklick auf den Schieber der Höhenlage: zurück zur automatischen Höhenlage */
$('#koerper').addEventListener('dblclick', e => {
  const t = e.target; if (t.dataset.f !== 'egRel') return; const box = t.closest('.kb'), k = box && kById(box.dataset.k); if (!k) return;
  undoPush(); k.egModus = 'auto'; k.egKote = null; status('Höhenlage wieder automatisch.'); geaendert();
});
$('#koerper').addEventListener('click', e => {
  const t = e.target;
  const box = t.closest('.kb'); if (!box || !t.dataset.a) return;
  const k = kById(box.dataset.k);
  if (t.dataset.a === 'rl' || t.dataset.a === 'rr') { undoPush(); koerperDrehen(k, t.dataset.a === 'rl' ? 1 : -1); return geaendert(); }
  if (t.dataset.a === 'del') { if (!confirm(`${k.name} löschen?`)) return; undoPush(); APP.modell.koerper = APP.modell.koerper.filter(x => x.id !== k.id); APP.aktiv = null; geaendert(); }
  if (t.dataset.a === 'teilen') { // quer zur Längsachse durch den Schwerpunkt in zwei Gebäudeteile, jeder mit eigener Höhenlage
    const loc0 = lvToLoc(k.fp), loc = sarea(loc0) < 0 ? loc0.slice().reverse() : loc0, u = VS_PRUEFUNG.minRect(loc).u, v = [-u[1], u[0]], c = centroid(loc), W = 500;
    const halb = s => [[c[0] - v[0] * W, c[1] - v[1] * W], [c[0] + v[0] * W, c[1] + v[1] * W], [c[0] + v[0] * W + u[0] * W * s, c[1] + v[1] * W + u[1] * W * s], [c[0] - v[0] * W + u[0] * W * s, c[1] - v[1] * W + u[1] * W * s]];
    const teile = [1, -1].map(s => { const h = halb(s); return clipMany([loc], [sarea(h) < 0 ? h.reverse() : h], CL.ClipType.ctIntersection).filter(q => area(q) > 1); });
    if (teile.some(q => q.length !== 1 || area(q[0]) < 20)) return status('Dieser Baukörper lässt sich so nicht in zwei Teile teilen (zu klein oder zu verwinkelt).', true);
    undoPush(); const neu = teile.map((q, i) => { let n = {...M.clone(k), id: i ? M.neuerKoerper(k.fp).id : k.id, name: `${k.name} Teil ${i + 1}`, fp: locToLv(q[0])}; delete n.wohnen;
      n.geschosse = n.geschosse.map(g => ({...g, umriss: null})); if (n.geschosse.some(g => g.art === 'ATT')) { const a = attikaUmriss(n); if (a) n.geschosse = n.geschosse.map(g => g.art === 'ATT' ? {...g, umriss: a, auto: true} : g); else n = M.geschosseAnpassen(n, {attika: false}); } return n; });
    APP.modell.koerper = APP.modell.koerper.flatMap(x => x.id === k.id ? neu : [x]); APP.aktiv = neu[0].id; ED.geschoss = null; status('In zwei Gebäudeteile geteilt. Die Höhenlage lässt sich je Teil mit dem Regler verschieben.'); return geaendert(); }
  if (t.dataset.a === 'dup') { undoPush(); const c = {...M.clone(k), id: M.neuerKoerper(k.fp).id, name: k.name + ' Kopie'}; koerperAbbilden(c, p => [p[0] + 3, p[1] - 3]); APP.modell.koerper.push(c); APP.aktiv = c.id; geaendert(); }
});
$('#koerper').addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('kb') && d.open) { if (APP.aktiv !== d.dataset.k) { APP.aktiv = d.dataset.k; ED.vSel = null; build3DKoerper(); edRender(); } } }, true);
$('#koerper').addEventListener('change', e => {
  const t = e.target, box = t.closest('.kb'); if (!box) return;
  undoPush(); let k = M.clone(kById(box.dataset.k)); const f = t.dataset.f, v = t.value;
  if (['nVG', 'nUG', 'attika'].includes(f)) ED.geschoss = null;
  if (t.dataset.gh != null) { const g = k.geschosse[+t.dataset.gh]; if (g && +v >= 2) g.h = +v; }
  else if (t.dataset.gk != null) { const g = k.geschosse[+t.dataset.gk]; if (g) { if (v === '' || !isFinite(+v)) delete g.keller; else g.keller = Math.max(0, Math.min(100, +v)); } }
  else if (f === 'name') k.name = v.trim() || k.name;
  else if (f === 'nVG' || f === 'nUG') k = M.geschosseAnpassen(k, {[f]: Math.max(f === 'nVG' ? 1 : 0, Math.round(+v || 0))});
  else if (f === 'attika') { k = M.geschosseAnpassen(k, {attika: v === '1'}); if (v === '1') { const q = attikaUmriss(k); if (!q) { status('Für ein Attika mit diesem Rückversatz ist der Fussabdruck zu klein.', true); k = M.geschosseAnpassen(k, {attika: false}); } else k.geschosse = k.geschosse.map(g => g.art === 'ATT' ? {...g, umriss: q} : g); } }
  else if (f === 'hEG') { const i = k.geschosse.findIndex(g => g.art === 'VG'); if (i >= 0 && +v >= 2) k.geschosse[i].h = +v; }
  else if (f === 'hOG') { let n = 0; k.geschosse.forEach(g => { if (g.art === 'VG' && n++ > 0 && +v >= 2) g.h = +v; }); }
  else if (f === 'egKote') { const tm = terrainMittel(k); if (v === '') { k.egModus = 'auto'; k.egKote = null; } else if (tm != null && Math.abs(+v - tm) > EG_KOTE_MAX) { UNDO.past.pop(); status(`${v} m ü. M. passt nicht zum Terrain hier (rund ${f0(tm)} m ü. M.). Bitte die absolute Kote eingeben, zum Beispiel ${f2(tm - 0.5)} für 0.50 m unter dem mittleren Terrain.`, true); return renderKoerper(); } else { k.egModus = 'kote'; k.egKote = +v; } }
  else if (f === 'egRel') { const tm = terrainMittel(k); if (tm != null && isFinite(+v)) { k.egModus = 'kote'; k.egKote = Math.round((tm + +v) * 100) / 100; } }
  else if (f === 'nutzungEG') k.nutzungEG = v;
  else if (f === 'dreh') { if (+v) koerperDrehen(k, +v); }
  kErsetzen(k); APP.aktiv = k.id; geaendert();
});

/* Geschosse, die über das Geschoss darunter hinausragen (Hinweis, kein Verstoss) */
function auskragung(k) {
  const st = M.stapel(k, 0).filter(g => g.art !== 'UG'), out = [];
  for (let i = 1; i < st.length; i++) { const a = lvToLoc(st[i].ring), b = lvToLoc(st[i - 1].ring), ccw = r => sarea(r) < 0 ? r.slice().reverse() : r;
    if (clipMany([ccw(a)], [ccw(b)], CL.ClipType.ctDifference).reduce((s2, q) => s2 + area(q), 0) > 0.5) out.push(st[i].name); }
  return out.length ? `${out.join(', ')} kragt über das Geschoss darunter aus` : '';
}

/* ---------- Kennwerte ---------- */
function renderKW() {
  const br = APP.br, K = APP.kpi, el = $('#kw');
  if (!br) { el.innerHTML = '<p class="note">Noch keine Parzelle geladen.</p>'; return; }
  const ZH = P.regime === 'ZH', ok = c => c ? '<span class="ok">eingehalten</span>' : '<span class="bad">überschritten</span>';
  const rows = [
    ['Grundstück'],
    ['Grundstücksfläche', f0(br.A), 'm²', S.oereb && S.oereb.landArea ? `Grundbuch ${f0(S.oereb.landArea)} m²` : 'aus Geometrie'],
    ['Anrechenbare Grundstücksfläche', f0(br.aGSF), 'm²', [br.nonBZ > 0 ? `ohne ${f0(br.nonBZ)} m² ausserhalb der Bauzone (${esc(br.nbz.map(z => z.txt.replace(/\s*\(\s*\)/, '')).join(', '))})` : '', br.wald259 > 0 ? `ohne ${f0(br.wald259)} m² Wald/Waldabstandsfläche (PBG § 259 Abs. 2)` : ''].filter(Boolean).join('; ')],
    ...(br.wald ? [['Waldabstand', br.wald.typ === 'linie' ? 'Linie' : f1(br.wald.d), br.wald.typ === 'linie' ? '' : 'm', `${f0(br.wald.verlust || 0)} m² Baubereich entfallen`]] : []),
    ...(br.gwr ? [['Gewässerraum', 'Fläche', '', `${f0(br.gwr.verlust)} m² Baubereich entfallen`]] : []),
    ['Baubereich nach Grundabständen', f0(br.bbA), 'm²', `Abstände ${[...new Set(br.dist.map(Number))].sort((a, b) => a - b).map(f1).join(' / ')} m${br.useBL ? ', Baulinie' : ''}; ohne Mehrlängenzuschlag`],
    ['Zulässig'],
    [ohneZiffer() ? 'Nutzungsziffer' : P.ziffer + ' zulässig', br.lim < Infinity ? f0(br.lim) : '–', ohneZiffer() ? '' : P.ziffer === 'BMZ' ? 'm³' : 'm² aGF', ohneZiffer() ? 'keine Ziffer in dieser Zone: das Volumen ergibt sich aus Abständen, Höhe und Geschosszahl' : `${f2(+P.zifferVal)} × ${f0(br.aGSF)} m²${br.red ? ` − ${f0(br.red)} % Reduktion` : ''}`],
    ['Überbauung', br.uezMax < Infinity ? f0(br.uezMax) : '–', 'm²', +P.uez > 0 ? `ÜZ ${f2(+P.uez)}` : 'keine Vorgabe'],
    [ZH ? 'Gebäudehöhe' : 'Fassadenhöhe', f2(br.limH), 'm', br.slope >= 10 && +P.hang ? `inkl. Hangzuschlag ${f1(+P.hang)} m` : ''],
    ['Vollgeschosse', String(P.vg), '', `unter der Höhe haben ${br.nGab} Geschosse à ${f2(GAB_H)} m Platz`]
  ];
  if (K && K.n) {
    rows.push(['Entwurf']);
    for (const x of K.je) {
      const k = kById(x.id), t = terrainAmFussabdruck(k), hoehe = x.okVG + (+P.dachAufbau || 0) - t.min;
      rows.push([x.name, f0(x.F), 'm² Fussabdruck', `${x.nVG} VG${x.nATT ? ' + Attika' : ''}${x.nUG ? ' + ' + x.nUG + ' UG' : ''}${x.aKeller > 0.5 ? ' · Keller ' + f0(x.aKeller) + ' m²' : ''} · OK EG ${f2(egKote(k))} m ü. M. · ${ZH ? 'Gebäudehöhe' : 'Fassadenhöhe'} ${f2(hoehe)} m ${ok(hoehe <= br.limH + 1e-6)}${x.nVG > +P.vg ? ' · <span class="bad">mehr Vollgeschosse als zulässig</span>' : ''}`]);
    }
    const T = terrainTeilungAlle(), tn = S.terrain ? 'nach Terrainlinie, SIA 416' : 'ohne Terrainmodell: nach Geschossart';
    rows.push([ZH ? 'Anrechenbare Geschossfläche aGF' : 'Geschossfläche für die Ziffer', f0(K.aGF), 'm²', !ohneZiffer() && P.ziffer !== 'BMZ' ? ok(K.aGF <= br.lim + 0.5) : ''],
      ['Geschossfläche GF oberirdisch', f0(T.GFo), 'm²', 'über dem gewachsenen Terrain, ' + tn],
      ['Geschossfläche GF unterirdisch', f0(T.GFu), 'm²', 'unter dem gewachsenen Terrain, ' + tn],
      ['Geschossfläche GF gesamt', f0(K.GF), 'm²', 'SIA 416'],
      ['Gebäudevolumen GV oberirdisch', f0(T.Vo), 'm³', 'über dem gewachsenen Terrain inkl. Dachaufbau, ' + tn],
      ['Gebäudevolumen GV unterirdisch', f0(T.Vu), 'm³', 'unter dem gewachsenen Terrain, ' + tn],
      ['Gebäudevolumen GV gesamt', f0(K.GV), 'm³', `SIA 416${P.ziffer === 'BMZ' && !ohneZiffer() ? ` · für die BMZ zählen ${f0(K.Vo)} m³ (Vollgeschosse und Attika) ` + ok(K.Vo <= br.lim + 0.5) : ''}`],
      ['Fussabdruck', f0(K.F), 'm²', +P.uez > 0 ? 'ÜZ ' + ok(K.F <= br.uezMax + 0.5) : ''],
      ...(() => { const sp = VS_WOHNUNGEN.spiegel(alleWohnungen()); return sp.n ? [['Wohnungen', String(sp.n), '', `${esc(sp.typen.map(t => `${t.n} × ${f1(t.zi)} Zi`).join(', '))} · Wohnfläche ${f0(sp.A)} m², im Mittel ${f0(sp.mittel)} m² (Reiter «Wohnungen»)`]] : []; })(),
      ...(br.gruenMin ? [['Freifläche', f0(br.aGSF - K.F), 'm²', `Grünflächenziffer verlangt ${f0(br.gruenMin)} m² (ohne Wege und Plätze geschätzt)`]] : []));
  }
  const L = S.libInfo, stT = {gesichert: '<span class="ok">gesichert</span>', auslegung: '<span class="bad">Auslegung</span>', pruefen: '<span class="bad">prüfen</span>'};
  const regH = L && L.rules ? `<h3>Angewandte Regeln · <a href="${esc(L.url || '#')}" target="_blank" rel="noopener">${esc(L.src)}</a></h3>
   <table><thead><tr><th>Ebene</th><th>Regel</th><th style="text-align:right">Wert</th><th>Artikel</th><th>Status</th></tr></thead><tbody>
   ${L.rules.map(x => `<tr><td>${esc(x.ebene)}</td><td>${esc(x.titel)}${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}</td><td class="n">${esc(x.wert)}</td><td>${esc(x.art || '')}</td><td>${stT[x.status] || ''}</td></tr>`).join('')}</tbody></table>
   <h3>Manuell zu prüfen</h3><ul class="chk">${L.check.map(x => `<li>${esc(x.titel)} <span class="note">(${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.art)}</a>` : esc(x.art || '')})</span></li>`).join('')}</ul>`
   : `<p class="note" style="margin-top:20px">Für diese Gemeinde liegen noch keine Regeldaten vor: Werte aus der Zonenbibliothek oder Richtwerte, alle Punkte manuell prüfen.</p>`;
  el.innerHTML = `<div class="row"><button class="btn" id="b-copy">Tabelle kopieren</button></div>
   <table><thead><tr><th>Kennwert</th><th style="text-align:right">Wert</th><th>Einheit</th><th>Bemerkung</th></tr></thead><tbody>
   ${rows.map(x => x.length === 1 ? `<tr class="sec"><td colspan="4">${esc(x[0])}</td></tr>` : `<tr><td>${esc(x[0])}</td><td class="n">${esc(x[1])}</td><td>${esc(x[2])}</td><td>${x[3]}</td></tr>`).join('')}
   </tbody></table>${regH}
   <div class="kwchk" style="max-width:900px;margin-top:22px">${chkHTML()}</div>
   <p class="note" style="max-width:820px;margin-top:18px">Geprüft werden Grenz- und Strassenabstand je Parzellenkante mit Mehrlängenzuschlag, Baulinien und Waldabstand, der Gebäudeabstand zwischen den eigenen Baukörpern, Höhe, Geschosszahl, Gebäudelänge, Attika und die Ziffern. Nicht geprüft wird der Abstand zu Gebäuden auf Nachbarparzellen. Massgebend bleibt die kommunale Bau- und Zonenordnung.</p>`;
  $('#b-copy').onclick = async () => {
    const t = rows.filter(x => x.length > 1).map(x => [x[0], x[1], x[2], String(x[3]).replace(/<[^>]+>/g, '')].join('\t')).join('\n');
    try { await navigator.clipboard.writeText(`${(APP.prj && APP.prj.name) || 'Parzelle ' + S.parcel.nr}\n` + t); status('Kennwerte kopiert.'); } catch { status('Kopieren nicht möglich.', true); }
  };
}

/* ---------- Ansichten ---------- */
function show(v) {
  S.view = v;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  if (v === 'map') map.invalidateSize();
  if (v === '3d' || v === 'plan') { const host = v === 'plan' ? $('#ed-3d') : $('#v-3d'), el = $('#v3d'); if (el.parentNode !== host) host.insertBefore(el, host.firstChild); init3D(); resize3D(); }
  if (v === 'plan') { if (!edParzelleSichtbar()) ED.vb = null; edRender(); }
  if (v === 'secs') renderSchnitte();
  if (v === 'whg') renderWohnungen();
  if (v === 'vgl') renderVergleich();
  if (v === 'ber') renderBericht();
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { show(b.dataset.v); sheet(false); } });
const isMob = () => matchMedia('(max-width:900px)').matches;
function sheet(open) { if (!isMob()) open = false; document.body.classList.toggle('sheet', open); $('#mtog').textContent = open ? (S.parcel ? 'Ergebnis zeigen' : 'Schliessen') : (S.parcel ? 'Eingaben' : 'Parzelle suchen'); }
$('#mtog').addEventListener('click', () => sheet(!document.body.classList.contains('sheet')));
addEventListener('resize', () => { if (!isMob()) sheet(false); });
addEventListener('beforeunload', e => { if (APP.prj && APP.dirty) { e.preventDefault(); e.returnValue = ''; } });

edInit(); sheet(isMob()); renderKPI(); alleProjekte();
window.__VS = {S, APP, ED, undo, redo, get P() { return P; }, loadAt, recompute, projektOeffnen, versionSpeichern, projektNeu, M, Speicher, map};
