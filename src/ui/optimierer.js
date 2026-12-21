/* Feld «Vorschlag»: automatischer Vorschlag für die Aussenhülle (src/optimieren/optimierer.js). Der Arbeitsstand bleibt unberührt,
   bis eine Variante ausdrücklich in den Plan geladen wird; Varianten lassen sich als Versionen in den Vergleich legen. */
const OPT = {laeuft: false, res: null, aussicht: '', laerm: 'auto', max: '', attika: true, drittel: true, ug: true, gewerbe: false, gespeichert: {}};
const OPT_RI = [['0', 'Norden'], ['45', 'Nordosten'], ['90', 'Osten'], ['135', 'Südosten'], ['180', 'Süden'], ['225', 'Südwesten'], ['270', 'Westen'], ['315', 'Nordwesten']];
function optUmgebung() {
  const br = APP.br, G = S.oereb && RULES().gemeinden[+S.oereb.bfs];
  const art = key => { const a = G ? (G.zonenArt && G.zonenArt[key]) || (G.allgemein && G.allgemein[key] && G.allgemein[key].art) || '' : ''; return /^Art\./.test(a) ? 'BZO ' + a : a; };
  return {ring: S.parcel.ring, edgeType: S.edgeType, P, bb: br.bb, lim: br.lim, limH: br.limH, aGSF: br.aGSF, useBL: br.useBL, art, H, dgS: dgSchwelle(),
    strasse: br.useBL ? S.bl.map(l => l.pts) : S.parcel.ring.map((a, i) => S.edgeType[i] === 's' ? [a, S.parcel.ring[(i + 1) % S.parcel.ring.length]] : null).filter(Boolean)};
}
/* Variante als Modell in LV95, mit den Zonenvorgaben des Arbeitsstands */
function optModell(v) {
  const m = M.neuesModell(baurechtSnapshot());
  m.koerper = v.koerper.map(k => ({...M.clone(k), fp: locToLv(k.fp), geschosse: k.geschosse.map(g => ({...g, umriss: g.umriss ? locToLv(g.umriss) : null}))}));
  return m;
}
function optRechnen() {
  if (OPT.laeuft) return; if (!S.parcel || !APP.br || !S.terrain) { status('Zuerst eine Parzelle laden.', true); return; }
  OPT.laeuft = true; OPT.res = null; OPT.gespeichert = {}; optZeichnen();
  setTimeout(() => {
    try {
      const r = VS_OPTIMIERER.vorschlagen(optUmgebung(), {aussicht: OPT.aussicht === '' ? null : +OPT.aussicht, laerm: OPT.laerm === 'auto' ? 'auto' : OPT.laerm === '' ? null : +OPT.laerm, maxKoerper: Math.max(0, Math.round(+OPT.max || 0)), attika: OPT.attika, drittel: OPT.drittel, hang: OPT.ug, gewerbeEG: OPT.gewerbe, zeit: 6000});
      /* Jede Variante läuft nochmals durch die Prüfung der App (samt Baubereich); gezeigt wird nur, was dort ohne Verstoss bleibt */
      for (const v of r.varianten) { v.modell = optModell(v); v.aus = varianteAuswerten(v.modell); }
      const n0 = r.varianten.length; r.varianten = r.varianten.filter(v => !v.aus.verstoesse.length);
      if (!r.varianten.length && n0) r.grund = 'Die gerechneten Varianten bestehen die Prüfung des Baubereichs nicht (Baulinie, Wald oder Gewässerraum).';
      OPT.res = r;
    } catch (e) { console.error(e); OPT.res = {varianten: [], grund: 'Der Vorschlag konnte nicht gerechnet werden: ' + e.message}; }
    OPT.laeuft = false; optZeichnen();
  }, 30);
}
function optLaden(i) {
  const v = OPT.res && OPT.res.varianten[i]; if (!v) return;
  undoPush(); APP.modell.koerper = M.clone(v.modell.koerper); APP.aktiv = APP.modell.koerper[0] ? APP.modell.koerper[0].id : null; ED.geschoss = null; geaendert();
  status(`«${v.titel}» in den Plan geladen. Rückgängig mit Ctrl+Z.`);
}
async function optSpeichern(i) {
  const v = OPT.res && OPT.res.varianten[i]; if (!v || OPT.gespeichert[i]) return;
  if (!APP.prj) await projektNeu(projektName());
  const r = M.versionSpeichern(APP.prj, v.modell, {name: 'Vorschlag: ' + v.titel, notiz: v.text, kpi: {aGF: v.aus.aGF, GF: v.aus.GF, GV: v.aus.GV, F: v.aus.F, n: v.aus.n}});
  await Speicher.speichern(r.prj); APP.prj = r.prj; OPT.gespeichert[i] = r.nr;
  await projekteFuerParzelle(); if (S.view === 'vgl') renderVergleich(); optZeichnen();
}
function optZeichnen() {
  const el = $('#opt'); if (!el || el.hidden) return;
  const sel = (id, wert, erste) => `<select class="inp" id="${id}">${erste.concat(OPT_RI).map(([w, t]) => `<option value="${w}" ${String(wert) === w ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const r = OPT.res, hatAtt = +P.dg > 0, hatBue = hatAtt && +P.attikaBuendig > 0;
  const karte = (v, i) => { const a = v.aus, w = v.werte;
    return `<div class="ov"><div class="okt"><b>${esc(v.titel)}</b><span>${v.punkte.total} Punkte</span></div>${vglPlan(a)}
      <table class="okz"><tr><td>Vermietbare Fläche</td><td>${f0(w.vermietbar)} m²</td></tr>${w.ugWohnen > 1 ? `<tr><td>davon Wohnräume im UG</td><td>${f0(w.ugWohnen)} m²</td></tr>` : ''}${w.egKeller > 1 ? `<tr><td>Keller im EG bergseitig</td><td>${f0(w.egKeller)} m²</td></tr>` : ''}<tr><td>aGF</td><td>${f0(a.aGF)} m²${a.lim < Infinity ? ` (${f0(a.aGF / a.lim * 100)} % von ${f0(a.lim)} m²)` : ''}</td></tr><tr><td>Baukörper, Treppenhäuser</td><td>${w.koerper}, ${w.treppenhaeuser}</td></tr><tr><td>Fläche · Ausrichtung · Einfachheit</td><td>${v.punkte.flaeche} · ${v.punkte.ausrichtung} · ${v.punkte.einfachheit}</td></tr></table>
      <p class="note">${esc(v.text)}</p>
      <div class="row"><button class="btn acc" data-opt="laden" data-i="${i}">In den Plan laden</button><button class="btn" data-opt="sichern" data-i="${i}" ${OPT.gespeichert[i] ? 'disabled' : ''}>${OPT.gespeichert[i] ? 'Version ' + OPT.gespeichert[i] + ' gespeichert' : 'Als Version speichern'}</button></div></div>`; };
  el.innerHTML = `<div class="kik"><b>Vorschlag für die Aussenhülle</b><span><a data-opt="zu">Schliessen</a></span></div>
    <div class="kis"><p class="note">Sucht Baukörper mit der grössten vermietbaren Fläche, die alle Regeln einhalten (Reserve 3 % auf der Ausnützung). Gewichtet: Fläche 50 %, Ausrichtung und Belichtung 30 %, Einfachheit 20 %. Dein Entwurf bleibt, bis du eine Variante lädst.</p>
      <div class="og"><label>Aussicht nach</label>${sel('opt-aussicht', OPT.aussicht, [['', 'keine Angabe']])}<label>Lärm von</label>${sel('opt-laerm', OPT.laerm, [['auto', 'Strassenseite'], ['', 'kein Lärm']])}
      <label>Höchstens Baukörper</label><input class="inp" id="opt-max" type="number" min="1" max="40" placeholder="frei" value="${esc(String(OPT.max))}"></div>
      <div class="row"><label><input type="checkbox" id="opt-att" ${OPT.attika && hatAtt ? 'checked' : ''} ${hatAtt ? '' : 'disabled'}> Attika</label><label title="${hatBue ? 'Dachaufbauten nach den Zonenvorgaben (BZO): Je zurückgesetzte Fassade reicht die Attika auf dem zulässigen Anteil der Länge bis an die Fassade. Das bündige Stück liegt in der Gebäudeecke. Das gibt mehr Fläche im Attikageschoss.' : 'Die Zonenvorgaben regeln keine fassadenbündigen Attikateile. Unter Zonenvorgaben «Attika fassadenbündig, Anteil je Fassade» setzen, wenn die BZO sie zulässt.'}"><input type="checkbox" id="opt-dri" ${OPT.drittel && hatBue ? 'checked' : ''} ${hatBue ? '' : 'disabled'}> ${hatBue && Math.abs(+P.attikaBuendig - 1 / 3) > 0.01 ? f0(+P.attikaBuendig * 100) + ' % bündig' : 'ein Drittel bündig'}</label><label title="Am Hang: Der bergseitige Teil des Erdgeschosses kann Keller sein (zählt nicht zur Ausnützung), so weit das mehr vermietbare Fläche gibt; talseitig Wohnräume im Untergeschoss, wo die Zone ein anrechenbares Untergeschoss kennt."><input type="checkbox" id="opt-ug" ${OPT.ug ? 'checked' : ''}> Hang nutzen</label><label><input type="checkbox" id="opt-gew" ${OPT.gewerbe ? 'checked' : ''}> Gewerbe im Erdgeschoss</label><button class="btn acc" data-opt="los" ${OPT.laeuft || !S.parcel ? 'disabled' : ''}>${OPT.laeuft ? 'rechnet …' : r ? 'Neu rechnen' : 'Vorschlag rechnen'}</button></div></div>
    <div class="kil">${OPT.laeuft ? '<p class="note">Anordnungen werden erzeugt, geprüft und bewertet. Das dauert einige Sekunden.</p>' : !r ? (S.parcel ? '' : '<p class="note">Zuerst eine Parzelle laden.</p>') : r.varianten.length ? r.varianten.map(karte).join('') + `<p class="note">${r.geprueft} Anordnungen geprüft, ${r.gueltig} Varianten ohne Verstoss. Die vermietbare Fläche ist aus der Hülle geschätzt: Geschossfläche ohne Aussenwand und Treppenhäuser.</p>` : `<p class="note">${esc(r.grund || 'Kein Vorschlag gefunden.')}</p>`}</div>
    ${r && r.varianten.length > 1 ? `<div class="kie"><button class="btn" data-opt="alle" ${r.varianten.every((_, i) => OPT.gespeichert[i]) ? 'disabled' : ''}>Alle als Versionen in den Vergleich</button></div>` : ''}`;
}
(function () {
  const el = document.createElement('div'); el.id = 'opt'; el.hidden = true; document.body.appendChild(el);
  const lesen = () => { const g = id => $('#' + id); if (g('opt-aussicht')) { OPT.aussicht = g('opt-aussicht').value; OPT.laerm = g('opt-laerm').value; OPT.max = g('opt-max').value; OPT.attika = g('opt-att').checked; OPT.drittel = g('opt-dri').checked; OPT.ug = g('opt-ug').checked; OPT.gewerbe = g('opt-gew').checked; } };
  el.addEventListener('change', lesen);
  el.addEventListener('click', async e => { const a = e.target.closest('[data-opt]'); if (!a) return; const w = a.dataset.opt, i = +a.dataset.i;
    if (w === 'zu') el.hidden = true;
    else if (w === 'los') { lesen(); optRechnen(); }
    else if (w === 'laden') optLaden(i);
    else if (w === 'sichern') await optSpeichern(i);
    else if (w === 'alle') for (let k = 0; k < OPT.res.varianten.length; k++) await optSpeichern(k); });
  const b = $('#ed-opt'); if (b) b.addEventListener('click', () => { el.hidden = !el.hidden; const ki = $('#ki'); if (!el.hidden && ki) ki.hidden = true; optZeichnen(); });
})();
