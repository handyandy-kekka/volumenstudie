/* Reiter «Wohnungen»: Wohnungsmix je Geschoss, Grundrissvorschlag mit Treppenhaus aus der Bibliothek, Wohnungsspiegel.
   Der Mix liegt am Baukörper: k.wohnen = {mix: [{zi, n}], je: {Geschossindex: [{zi, n}]}, kern: {typ, lage, n, off}} */
const WG = {geschoss: null, fuer: 'alle', lay: {trenn: true, zi: true, fen: false}, kernSel: null, zSel: null, zInfo: null, drag: null, vb: null, vbFor: null};
const wgKoerper = () => { const k = (APP.aktiv && kById(APP.aktiv)) || (APP.modell && APP.modell.koerper.find(k => k.fp.length >= 3)) || null; return k && k.fp.length >= 3 ? grVerbund(k).lead : k; };
const KERNLAGE = c => c.pos === 'in' ? 'innenliegend' : 'an der ' + c.side + 'fassade' + (c.noise ? ' (Lärmseite)' : '');
function spiegelHTML() {
  const whg = alleWohnungen(), sp = WO.spiegel(whg), aGF = APP.kpi ? APP.kpi.aGF : 0; if (!sp.n) return '<p class="note">Noch keine Wohnungen.</p>';
  return `<table class="vt2"><thead><tr><th>Typ</th><th class="n">Anzahl</th><th class="n">Anteil</th><th class="n">Ø m²</th><th class="n">von–bis m²</th><th class="n">Summe m²</th></tr></thead><tbody>
    ${sp.typen.map(t => `<tr><td>${f1(t.zi)} Zimmer</td><td class="n">${t.n}</td><td class="n">${f0(t.anteil * 100)} %</td><td class="n">${f0(t.mittel)}</td><td class="n">${f0(t.min)}–${f0(t.max)}</td><td class="n">${f0(t.A)}</td></tr>`).join('')}
    <tr class="sum"><td>Total</td><td class="n">${sp.n}</td><td class="n">100 %</td><td class="n">${f0(sp.mittel)}</td><td></td><td class="n">${f0(sp.A)}</td></tr></tbody></table>
    <p class="note">Wohnfläche innerhalb der Wohnungstrennwände${aGF ? `, ${f0(sp.A / aGF * 100)} % der anrechenbaren Geschossfläche` : ''}. ${f1(sp.zimmer)} Zimmer insgesamt.</p>
    <details><summary>Alle Wohnungen</summary><table class="vt2"><thead><tr><th>Haus</th><th>Geschoss</th><th>Whg</th><th class="n">Zi</th><th class="n">m²</th><th>Orientierung</th><th>Hinweise</th></tr></thead><tbody>
    ${whg.map(w => `<tr><td>${esc(w.haus)}</td><td>${esc(w.geschoss)}</td><td>${esc(w.tag)}</td><td class="n">${f1(w.zi)}</td><td class="n">${f1(w.A)}</td><td>${esc(w.ori)}</td><td>${esc(w.flags.join(' · '))}</td></tr>`).join('')}</tbody></table></details>`;
}
function renderWohnungen() {
  const el = $('#whg'); if (!el) return;
  if (!S.parcel) { el.innerHTML = '<p class="note pad">Noch keine Parzelle geladen.</p>'; return; }
  const k = wgKoerper(); if (!k) { el.innerHTML = '<p class="note pad">Noch kein Baukörper. Im Reiter «Plan» ein Rechteck oder eine freie Form zeichnen.</p>'; return; }
  let g; try { g = grundriss(k); } catch (e) { console.error(e); el.innerHTML = `<p class="note pad">Grundriss nicht möglich: ${esc(e.message)}</p>`; return; }
  const mit = g.floors.filter(f => f.fl), f = mit.find(x => x.idx === WG.geschoss) || mit.find(x => x.idx === g.regel) || mit[0]; WG.geschoss = f ? f.idx : null;
  const ks = APP.modell.koerper.filter(x => x.fp.length >= 3), K = g.K, W = k.wohnen || {}, kern = W.kern || {};
  let h = `<div id="wg-tb">${ks.length > 1 ? `<select id="wg-k" class="inp" aria-label="Baukörper">${ks.filter(x => grVerbund(x).lead === x).map(x => `<option value="${esc(x.id)}" ${x.id === k.id ? 'selected' : ''}>${esc(grVerbund(x).teile.map(t => t.name).join(' + '))}</option>`).join('')}</select><span class="sep"></span>` : `<b>${esc(k.name)}</b><span class="sep"></span>`}
    ${g.floors.map(x => `<button class="btn${f && x.idx === f.idx ? ' on' : ''}" data-wg="${x.idx}" ${x.fl ? '' : 'disabled title="Gewerbe im Erdgeschoss"'}>${esc(x.name)}${x.eigen ? ' •' : ''}</button>`).join('')}<span class="sep"></span>
    <label><input type="checkbox" data-wl="trenn" ${WG.lay.trenn ? 'checked' : ''}> Wohnungstrennung</label><label><input type="checkbox" data-wl="zi" ${WG.lay.zi ? 'checked' : ''} ${WG.lay.trenn ? '' : 'disabled'}> Zimmer</label><label title="Fenster erst vorschlagen, wenn Wohnungen und Zimmer stimmen"><input type="checkbox" data-wl="fen" ${WG.lay.fen ? 'checked' : ''} ${WG.lay.trenn && WG.lay.zi ? '' : 'disabled'}> Fenster vorschlagen</label>
    <span class="sep"></span><button class="btn" data-wa="undo" title="Rückgängig (Ctrl+Z)">↶</button><button class="btn" data-wa="redo" title="Wiederherstellen (Ctrl+Y)">↷</button><button class="btn" id="wg-fit" ${f ? '' : 'disabled'} title="Ganzen Grundriss zeigen">Zentrieren</button><button class="btn" id="wg-svgdl" ${f ? '' : 'disabled'}>Grundriss speichern</button></div><div id="wg-wrap"><div id="wg-plan">`;
  if (!f) h += '<p class="note">In diesem Baukörper gibt es kein Wohngeschoss.</p>';
  else {
    const kA = K.cores.reduce((s, c) => s + c.A, 0), nA = area(f.fl.N) - kA, wA = f.fl.units.reduce((s, u) => s + u.A, 0);
    if (WG.kernSel != null && WG.kernSel >= K.cores.length) WG.kernSel = null;
    { let sv = kbSVG('wg-svg', g.F, f.fl, {empty: !WG.lay.trenn, zimmer: WG.lay.zi, fenster: WG.lay.fen, sel: WG.kernSel, wand: true, zwand: true});
      // Verbund: Umrisse der Gebäudeteile (Stufe) gestrichelt über dem Grundriss
      if (g.verbund && g.verbund.dz > 0.05) sv = sv.replace(/<\/svg>\s*$/, g.verbund.umrisse.map(r => `<polygon points="${r.map(p => p[0].toFixed(2) + ',' + (g.F.D - p[1]).toFixed(2)).join(' ')}" fill="none" stroke="#1565c0" stroke-width="0.09" stroke-dasharray="0.5 0.3" pointer-events="none"/>`).join('') + '</svg>');
      // Hauseingang: frei formbare Verkehrsfläche, bearbeitbar wie ein Raum (Wohnung −1)
      for (const z of f.fl.zugang || []) { if (!z.poly) continue; const q = z.poly, n = q.length, D = g.F.D, X = p => p[0].toFixed(2) + ',' + (D - p[1]).toFixed(2), c = centroid(q), fsz = Math.max(g.F.L, D, 18) / 58;
        let zs = `<g class="zr" data-u="-1" data-r="${z.ci}"><polygon class="zpoly" points="${q.map(X).join(' ')}" fill="#b58900" fill-opacity="0" style="cursor:move"><title>Hauseingang ziehen: verschieben · Wand ziehen: Wand verschieben · Ecke ziehen: Form ändern · Rechtsklick auf Wand: neue Ecke, auf Ecke: Ecke löschen</title></polygon>`;
        q.forEach((a, i) => { const b = q[(i + 1) % n]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.15) zs += `<line class="zwand" data-s="${i}" x1="${a[0].toFixed(2)}" y1="${(D - a[1]).toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${(D - b[1]).toFixed(2)}" stroke="#b58900" stroke-opacity="0" stroke-width="0.4" style="cursor:move"/>`; });
        q.forEach((a, i) => { zs += `<circle class="zeck" data-v="${i}" cx="${a[0].toFixed(2)}" cy="${(D - a[1]).toFixed(2)}" r="0.2" fill="#fff" stroke="#b58900" stroke-width="0.07" style="cursor:crosshair"/>`; });
        sv = sv.replace(/<\/svg>\s*$/, zs + '</g></svg>'); }
      h += sv; }
    h += `<p class="note">${esc(f.name)}: ${f.fl.units.length} Wohnungen, ${f0(wA)} m² Wohnfläche. Geschoss innerhalb der Fassade ${f0(area(f.fl.N))} m², davon Treppenhaus ${f0(kA)} m².${f.fl.hints.length ? ' <span class="bad">' + esc([...new Set(f.fl.hints)].join(' ')) + '</span>' : ''}</p>`;
    if (g.schnitt && g.schnitt.length) h += `<details class="gh" data-o="wgschnitt" ${offen('wgschnitt', !!(g.verbund && g.verbund.dz > 0.05))}><summary>Schnitt durch das Treppenhaus</summary><div style="max-width:560px">${g.schnitt.join('')}</div><p class="note">Schwarz: Geschossplatten und Geschosspodeste mit Kote in m ü. M. Blau: Zwischenpodeste. Gestrichelt: Weg vom Wohnungseingang des angebauten Teils zum nächsten Podest, grün bis ${f2(PODEST_TOL)} m Differenz.</p></details>`;
    if (WG.lay.trenn && f.fl.units.length) h += `<table class="vt2"><thead><tr><th>Whg</th><th class="n">Zi</th><th class="n">m²</th><th>Räume (m²)</th><th>Orientierung</th><th>Hinweise</th><th>Raum hinzufügen</th></tr></thead><tbody>${f.fl.units.map((u, ui) => `<tr><td>${esc(u.tag)}</td><td class="n">${f1(u.soll)}</td><td class="n">${f1(u.A)}</td><td>${u.liv != null ? 'Wohnen/Essen/Küche ' + f0(u.liv) + (u.rooms.length ? ' · ' + u.rooms.map(r => WVN[r.t] + ' ' + f0(r.A)).join(' · ') : '') : ''}</td><td>${esc(u.ori)}${u.mitte ? ' · Mittelwohnung' : ''}</td><td>${u.flags.length ? '<span class="bad">' + esc(u.flags.join(' · ')) + '</span>' : ''}</td><td>${WG.lay.zi ? `<a data-wa="z-add" data-u="${ui}" data-t="zi">+ Zimmer</a> · <a data-wa="z-add" data-u="${ui}" data-t="bad">+ Bad</a> · <a data-wa="z-add" data-u="${ui}" data-t="du">+ Dusche</a>` : ''}</td></tr>`).join('')}</tbody></table>
      <p class="note" id="wg-zsel"></p>
      <p class="note">Vorschlag zur Prüfung der Machbarkeit, kein Projekt: Zimmer rechtwinklig an der Fassade und höchstens 18 m², jedes vom Korridor (mind. 1.2 m) oder vom Wohnraum zugänglich, Nasszellen am Korridor, Wohnen, Essen und Küche als offener Raum. ○ markiert den Wohnungseingang.</p>`;
  }
  h += '</div><div id="wg-side">';
  if (f) {
    const nur = WG.fuer === 'nur' && f.idx !== g.regel, liste = nur ? (f.liste || f.fl.units.map(u => u.soll)) : g.liste, rf = liste.reduce((s, z) => s + WO.ziel(z), 0), ref = nur ? f : g.floors.find(x => x.idx === g.regel), nRef = area(ref.fl.N) - K.cores.reduce((s, c) => s + c.A, 0);
    h += `<h2>Wohnungsmix</h2><label class="f"><span>Gilt für</span><select id="wg-fuer"><option value="alle">alle Geschosse (Regelgeschoss)</option>${f.idx !== g.regel ? `<option value="nur" ${nur ? 'selected' : ''}>nur ${esc(f.name)}</option>` : ''}</select></label>
      ${WO.TYPEN.map(zi => `<label class="f"><span>${f1(zi)} Zimmer <span class="note">Richtwert ${WO.ziel(zi)} m²</span></span><input type="number" min="0" max="20" step="1" data-zi="${zi}" value="${liste.filter(x => x === zi).length}"></label>`).join('')}
      <p class="note">${liste.length} Wohnungen je Geschoss, Richtflächen zusammen ${f0(rf)} m²; verfügbar sind ${f0(nRef)} m². ${rf > nRef * 1.08 ? '<span class="bad">Der Mix ist für dieses Geschoss zu gross: die Wohnungen werden kleiner als der Richtwert.</span>' : rf < nRef * 0.8 ? 'Die Wohnungen werden grösser als der Richtwert.' : ''}
      ${!nur && g.auto ? 'Noch kein Mix gesetzt: gezeigt ist ein Vorschlag aus der Geschossfläche.' : ''}${nur && f.eigen ? ' <a data-wa="je-reset">Mix des Regelgeschosses übernehmen</a>' : ''}${!nur && !g.auto ? ' <a data-wa="mix-reset">Vorschlag wiederherstellen</a>' : ''}</p>
      <p class="note">Geschosse mit eigenem Mix tragen einen Punkt. Geschosse mit anderem Umriss (Rücksprung, Attika) ohne eigenen Mix bekommen so viele Wohnungen, wie Platz haben.</p>`;
    { const zl = f.fl.zugang || [], zA = zl.reduce((s, z) => s + z.A, 0), zw = (k.wohnen || {}).zugang || {};
      h += `<h2>Hauseingang</h2><label class="f"><span>Zugangsgeschoss</span><select data-wv="zugang">${mit.map(x => `<option value="${x.idx}" ${g.zugang === x.idx ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="kein" ${g.zugang == null ? 'selected' : ''}>kein Hauseingang</option></select></label>
      <p class="note">${g.zugang == null ? 'Kein Hauseingang gesetzt.' : g.zugang !== f.idx ? `Der Hauseingang liegt im ${esc((mit.find(x => x.idx === g.zugang) || {}).name || '')}.` : zl.length ? `${zl.some(z => z.direkt) && !zA ? 'Das Treppenhaus liegt an der Fassade: Eingang direkt, ohne Flächenverlust.' : `Hauseingang ${f1(zA)} m² (gelb): Verkehrsfläche, zählt nicht zur vermietbaren Wohnfläche.`} Die Fläche ist frei formbar wie ein Zimmer: ziehen, Wände und Ecken verschieben, Rechtsklick für Ecken.${zw.p ? ' <a data-wa="zug-reset">Vorschlag wiederherstellen</a>' : ''}` : ''}</p>`; }
    h += `<h2>Treppenhaus</h2>`;
    { const V = grVerbund(k), nb = APP.modell.koerper.filter(x => x.id !== k.id && x.fp.length >= 3 && VS_PRUEFUNG.ringRing(lvToLoc(k.fp), lvToLoc(x.fp)).d < 0.05);
      if (V.teile.length > 1 || nb.length) h += `<label class="f"><span>Zusammengebaute Teile</span><select data-wv="verbund"><option value="1">gemeinsamer Grundriss und Treppenhaus</option><option value="2" ${V.teile.length > 1 && W.teilung === 'teile' ? 'selected' : ''}>gemeinsames Treppenhaus, je Gebäudeteil eine Wohnung</option><option value="0" ${V.teile.length < 2 ? 'selected' : ''}>je Teil eigenes Treppenhaus</option></select></label>${V.teile.length > 1 && W.teilung === 'teile' ? '<p class="note">Jeder Gebäudeteil ist eine Wohnung je Geschoss. Das Treppenhaus an der Nahtstelle trennt die Wohnungen, Trennwände braucht es keine. Wo neben dem Treppenhaus ein Stück Naht offen bleibt, steht dort eine Wand. Treppenhaus anklicken und an den Griffen ziehen, bis es die Naht schliesst.</p>' : ''}`;
      if (g.verbund) h += `<p class="note">Das Treppenhaus erschliesst ${esc(g.verbund.teile.join(' und '))}. Die blaue gestrichelte Linie zeigt die Gebäudeteile${g.verbund.dz > 0.05 ? ` (Versatz ${f2(g.verbund.dz)} m)` : ''}.</p>` + g.verbund.podeste.map(p => `<p class="note${p.ok ? '' : ' bad'}">Treppenhaus ${p.kern} steht in «${esc(p.heim)}». «${esc(p.teil)}» liegt ${p.versatz >= 0 ? '+' : '−'}${f2(Math.abs(p.versatz))} m dazu: ${p.ok ? `Wohnungseingänge und ${p.zw ? 'Zwischenpodeste' : 'Podeste'} passen, grösste Differenz ${f2(p.diff)} m (bis ${f2(PODEST_TOL)} m, rund zwei Stufen).` : `Podest und Geschossboden liegen ${f2(p.diff)} m auseinander, mehr als ${f2(PODEST_TOL)} m. ${esc(p.rat)}`}</p>`).join(''); }
    { /* Hindernisfreies Bauen (PBG §§ 239a bis 239c, SIA 500): Schwellen nach Wohnungszahl, Stufen zwischen Lift und Wohnungseingang zählen nicht als zugänglich */
      const nW = (g.whg || []).length, stufe = g.verbund ? Math.max(0, ...g.verbund.podeste.map(p => p.diff)) : 0;
      if (nW >= 5) h += `<p class="note">Hindernisfrei: ${nW > 8 ? `${nW} Wohnungen, also müssen alle stufenlos zugänglich sein (PBG § 239a)` : `${nW} Wohnungen, also müssen die Wohnungen mindestens eines Geschosses stufenlos zugänglich sein (PBG § 239b)`}.${g.verbund && g.verbund.dz > 0.05 ? ` Bei versetzten Gebäudeteilen braucht es dafür einen Lift mit Halt auf jedem Niveau (Durchlader)${stufe > 0.02 ? `; die ${f2(stufe)} m Differenz zwischen Podest und Wohnungseingang sind mit Stufen nicht hindernisfrei` : ''}.` : ''} Im Zugangsgeschoss muss der Hauseingang stufenlos an den Lift führen.</p>`; }
    if (K.none) h += '<p class="note bad">Für diesen Baukörper passt kein Treppenhaus aus der Bibliothek (zu schmal oder zu kurz).</p>';
    else h += `<p class="note"><b>${esc(KBT[K.typ].name)}</b>, ${K.nSeg > 1 ? K.nSeg + ' Treppenhäuser, ' : ''}${esc(KERNLAGE(K))}, je ${f0(K.coreA)} m² (${f0(K.share * 100)} % des Geschosses). ${K.cores[0].nR} Steigungen, Lauf und Podest mind. 1.2 m, keine gewendelten Stufen.</p>`;
    h += `<label class="f"><span>Typ</span><select data-kf="typ"><option value="">automatisch</option>${Object.keys(KBT).map(t => `<option value="${t}" ${kern.typ === t ? 'selected' : ''}>${esc(KBT[t].name)}</option>`).join('')}</select></label>
      <label class="f"><span>Lage</span><select data-kf="lage"><option value="">automatisch</option><option value="fassade" ${kern.lage === 'fassade' ? 'selected' : ''}>an einer Fassade</option>${K.seiten ? ['lo', 'hi'].map(s => `<option value="${s}" ${kern.lage === s ? 'selected' : ''}>an der ${esc(K.seiten[s])}fassade</option>`).join('') : ''}<option value="mitte" ${kern.lage === 'mitte' ? 'selected' : ''}>innenliegend</option></select></label>
      <label class="f"><span>Anzahl Treppenhäuser</span><select data-kf="n"><option value="">automatisch</option>${[1, 2, 3, 4].map(n => `<option value="${n}" ${+kern.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="f"><span>Ausrichtung</span><select data-kf="dreh">${[0, 90, 180, 270].map(d => `<option value="${d}" ${(+kern.dreh || 0) === d ? 'selected' : ''}>${d ? 'um ' + d + '° gedreht' : 'Grundstellung'}</option>`).join('')}</select></label>
      <label class="f"><span>Gespiegelt</span><select data-kf="spiegel"><option value="">nein</option><option value="1" ${kern.spiegel ? 'selected' : ''}>ja</option></select></label>
      <div class="row"><span class="note" style="margin:0">Verschieben</span><button class="btn" data-wa="off-" title="längs verschieben">←</button><button class="btn" data-wa="off+" title="längs verschieben">→</button><button class="btn" data-wa="dy+" title="quer um 0.5 m verschieben">↑</button><button class="btn" data-wa="dy-" title="quer um 0.5 m verschieben">↓</button><button class="btn" data-wa="kern-reset">Automatisch</button></div>
      <p class="note">Trennwände zwischen den Wohnungen: am eckigen Griff ziehen verschiebt die Wand, am runden Griff an der Fassade ziehen stellt sie schräg. Rechtsklick auf eine Trennwand entfernt sie, die beiden Wohnungen werden zu einer. Die Wände bleiben am Treppenhaus angeschlossen, die Stücke beidseits des Treppenhauses lassen sich versetzt anordnen. Flächen und Zimmer passen sich an, die Änderung gilt für alle Geschosse. Zimmer, Bad und Dusche sind frei veränderbare Polygone: in der Fläche ziehen verschiebt den Raum, an einer Wand ziehen verschiebt die Wand, an einer Ecke ziehen ändert die Form. Rechtsklick oder Doppelklick auf eine Wand setzt eine Ecke, Rechtsklick auf eine Ecke löscht sie. Die Tür eines Raums lässt sich der Wand entlang oder an eine andere Wand ziehen. Ein angeklickter Raum lässt sich entfernen, neue Räume kommen über die Tabelle unter dem Grundriss dazu. Das Küchenmöbel (0.6 m tief, Teilstriche alle 0.6 m) lässt sich verschieben, an den Enden verlängern und mit Doppelklick um 90° drehen. Wände und Ecken der Wohnung und der anderen Räume werden gefangen (Alt: ohne Fang). Das gilt für das gezeigte Geschoss. Ausschnitt verschieben: im Wohnraum oder mit der mittleren Maustaste ziehen.${((k.wohnen || {}).zimmer || {})[f.idx] ? ' <a data-wa="zw-reset">Räume dieses Geschosses zurücksetzen</a>' : ''}${(k.wohnen || {}).wand ? ' <a data-wa="wand-reset">Trennwände zurücksetzen</a>' : ''}</p>
      <p class="note">Einzelnes Treppenhaus: im Grundriss anklicken und mit der Maus ziehen. Am grünen Punkt frei drehen; parallel zu den Fassaden rastet es ein (Alt: ohne Einrasten). Die Wohnungen passen sich an.</p>
      ${WG.kernSel != null && !K.none ? `<div class="row"><b style="font-size:13px">Treppenhaus ${WG.kernSel + 1}</b><input type="number" class="inp s" data-kw step="1" value="${Math.round(((+((kern.je || {})[WG.kernSel] || {}).dreh || 0) + 360) % 360 * 10) / 10}" title="Winkel in Grad" aria-label="Winkel in Grad">°<button class="btn" data-wa="k-dreh" title="um 90° drehen">↻ 90°</button><button class="btn" data-wa="k-spiegel">Spiegeln</button><button class="btn" data-wa="k-reset">Zurücksetzen</button></div>${(c => c && c.dim ? `<div class="row"><span class="note" style="margin:0">Breite m</span><input type="number" class="inp s" data-kd="x" step="0.05" min="${f2(c.dim.sx - (c.dim.sw ? c.dim.db : c.dim.da))}" value="${f2(c.dim.sx)}" aria-label="Breite des Treppenhauses"><span class="note" style="margin:0">Tiefe m</span><input type="number" class="inp s" data-kd="y" step="0.05" min="${f2(c.dim.sy - (c.dim.sw ? c.dim.da : c.dim.db))}" value="${f2(c.dim.sy)}" aria-label="Tiefe des Treppenhauses"></div><p class="note">Masse aussen, im Plan waagrecht und senkrecht. Kleiner als die Mindestmasse (${f2(c.dim.sx - (c.dim.sw ? c.dim.db : c.dim.da))} × ${f2(c.dim.sy - (c.dim.sw ? c.dim.da : c.dim.db))} m) geht nicht: Lauf, Podest und Lift brauchen den Platz. Im Grundriss an den Griffen des gewählten Treppenhauses ziehen.</p>` : '')(K.cores[WG.kernSel])}` : ''}
      ${K.manFail ? '<p class="note bad">So hat ein Treppenhaus im Geschoss nicht Platz. Es bleibt an der bisherigen Stelle.</p>' : ''}${kern.dy ? `<p class="note">Quer verschoben um ${f1(+kern.dy)} m.</p>` : ''}`;
    if (!K.none && K.alts.length > 1) h += `<p class="note" style="margin-top:10px">Zur Auswahl (Eignung von 100):</p><div class="alts">${K.alts.map(a => `<button class="btn${a.sel ? ' on' : ''}" data-alt="${a.typ}|${a.pos === 'in' ? 'mitte' : 'fassade'}"><b>${a.note}</b> · ${esc(KBT[a.typ].kurz)} · ${esc(KERNLAGE(a))}</button>`).join('')}</div>`;
  }
  h += `<h2>Wohnungsspiegel <span class="note">alle Baukörper</span></h2>${spiegelHTML()}<div class="row"><button class="btn" id="wg-copy">Wohnungsspiegel kopieren</button></div></div></div>`;
  el.innerHTML = h;
  WG.zInfo = f ? f.fl.units.map(u => ({tag: u.tag, rooms: (u.rooms || []).map(r => WVN[r.t] + ' ' + f1(r.A) + ' m²')})) : null;
  if (WG.zInfo && f.fl.zugang) { const r = []; f.fl.zugang.forEach(z => { r[z.ci] = 'Hauseingang ' + f1(z.A) + ' m²'; }); WG.zInfo[-1] = {tag: '', rooms: r}; } zselZeigen();
  // Ausschnitt (Mausrad, Ziehen) bleibt beim Neuzeichnen erhalten, solange Baukörper und Rahmen dieselben sind
  { const sv = $('#wg-svg'); if (sv) { const v0 = sv.getAttribute('viewBox'), key = k.id + '|' + v0; sv.dataset.vb0 = v0; if (WG.vbFor !== key) { WG.vbFor = key; WG.vb = null; } if (WG.vb) sv.setAttribute('viewBox', WG.vb.join(' ')); sv.style.touchAction = 'none'; } }
}
/* Gewählten Raum hervorheben und unter dem Grundriss nennen */
function zselZeigen() { const el = $('#wg-zsel'), z = WG.zSel, inf = z && WG.zInfo && WG.zInfo[z.u], nm = inf && inf.rooms[z.r]; if (z && !nm) WG.zSel = null;
  document.querySelectorAll('#wg-svg g.zr').forEach(g => g.classList.toggle('sel', !!nm && +g.dataset.u === z.u && +g.dataset.r === z.r));
  if (el) el.innerHTML = nm && z.u === -1 ? `Gewählt: ${esc(nm)}. <a data-wa="z-del">Auf den Vorschlag zurücksetzen</a>` : nm ? `Gewählt: Whg ${esc(inf.tag)}, ${esc(nm)}. <a data-wa="z-del">Raum entfernen</a> (oder Taste Entf)` : (WG.lay.zi && WG.lay.trenn ? 'Raum anklicken, um ihn zu wählen und zu entfernen. Neue Räume über «Raum hinzufügen» in der Tabelle.' : ''); }
/* Änderung am Wohnungsmix oder Treppenhaus des gewählten Baukörpers */
function wgAendern(fn) { const k0 = wgKoerper(); if (!k0) return; undoPush(); const k = M.clone(k0); k.wohnen = k.wohnen || {}; fn(k.wohnen, k); kErsetzen(k); geaendert(); }
(function () {
  const el = $('#whg'); if (!el) return;
  el.addEventListener('click', async e => {
    const t = e.target.closest('[data-wg],[data-wa],[data-alt],#wg-svgdl,#wg-copy,#wg-fit'); if (!t) return;
    if (t.id === 'wg-fit') { WG.vb = null; return renderWohnungen(); }
    if (t.dataset.wa === 'undo') return undo();
    if (t.dataset.wa === 'redo') return redo();
    if (t.dataset.wg != null) { WG.geschoss = +t.dataset.wg; WG.fuer = 'alle'; return renderWohnungen(); }
    if (t.dataset.alt) { const [typ, lage] = t.dataset.alt.split('|'); return wgAendern(w => { w.kern = {...(w.kern || {}), typ, lage}; delete w.kern.off; delete w.kern.je; }); }
    if (t.dataset.wa === 'off-' || t.dataset.wa === 'off+') return wgAendern(w => { const o = (w.kern && +w.kern.off) || (grundriss(wgKoerper()).K.off || 0); w.kern = {...(w.kern || {}), off: Math.max(-0.35, Math.min(0.35, Math.round((o + (t.dataset.wa === 'off+' ? 0.05 : -0.05)) * 100) / 100))}; });
    if (t.dataset.wa === 'dy+' || t.dataset.wa === 'dy-') return wgAendern(w => { w.kern = {...(w.kern || {}), dy: Math.max(-6, Math.min(6, (+(w.kern && w.kern.dy) || 0) + (t.dataset.wa === 'dy+' ? 0.5 : -0.5)))}; });
    if (t.dataset.wa && t.dataset.wa.startsWith('k-') && WG.kernSel != null) { const i = WG.kernSel, a = t.dataset.wa; return wgAendern(w => { w.kern = {...(w.kern || {})}; const je = {...(w.kern.je || {})}, j = {...(je[i] || {})}; if (a === 'k-reset') delete je[i]; else { if (a === 'k-dreh') j.dreh = ((+j.dreh || 0) + 90) % 360; else j.spiegel = !j.spiegel; je[i] = j; } w.kern.je = je; }); }
    if (t.dataset.wa === 'kern-reset') return wgAendern(w => { delete w.kern; delete w.wand; });
    if (t.dataset.wa === 'wand-reset') return wgAendern(w => { delete w.wand; });
    if (t.dataset.wa === 'z-del') return WG.zLoeschen && WG.zLoeschen();
    if (t.dataset.wa === 'z-add') return WG.zNeu && WG.zNeu(+t.dataset.u, t.dataset.t);
    if (t.dataset.wa === 'zw-reset') return wgAendern(w => { if (w.zimmer) { delete w.zimmer[WG.geschoss]; if (!Object.keys(w.zimmer).length) delete w.zimmer; } });
    if (t.dataset.wa === 'zug-reset') return wgAendern(w => { if (w.zugang) delete w.zugang.p; });
    if (t.dataset.wa === 'mix-reset') return wgAendern(w => { delete w.mix; });
    if (t.dataset.wa === 'je-reset') return wgAendern(w => { if (w.je) delete w.je[WG.geschoss]; });
    if (t.id === 'wg-svgdl') { const s0 = $('#wg-svg'); if (s0) { const s = s0.cloneNode(true); s.querySelectorAll('g.zr,g.zk,#zprev,#zmark').forEach(x => x.remove()); if (s.dataset.vb0) s.setAttribute('viewBox', s.dataset.vb0); dl(URL.createObjectURL(new Blob([s.outerHTML], {type: 'image/svg+xml'})), dateiname('grundriss', 'svg')); } return; }
    if (t.id === 'wg-copy') { const whg = alleWohnungen(), sp = WO.spiegel(whg), txt = ['Typ\tAnzahl\tAnteil %\tMittel m²\tSumme m²', ...sp.typen.map(x => [f1(x.zi) + ' Zimmer', x.n, Math.round(x.anteil * 100), Math.round(x.mittel), Math.round(x.A)].join('\t')), ['Total', sp.n, 100, Math.round(sp.mittel), Math.round(sp.A)].join('\t'), '', 'Haus\tGeschoss\tWhg\tZimmer\tm²\tOrientierung', ...whg.map(w => [w.haus, w.geschoss, w.tag, f1(w.zi), f1(w.A), w.ori].join('\t'))].join('\n');
      try { await navigator.clipboard.writeText(txt); status('Wohnungsspiegel kopiert.'); } catch { status('Kopieren nicht möglich.', true); } }
  });
  el.addEventListener('change', e => { if (e.target.dataset.wv === 'zugang') { const v = e.target.value; return wgAendern(w => { w.zugang = {idx: v === 'kein' ? 'kein' : +v}; }); } if (e.target.dataset.wv !== 'verbund') return; const v = e.target.value, k0 = wgKoerper(); if (!k0) return; undoPush(); GRC.clear();
    // einschalten gilt für alle angebauten Teile, ausschalten für den gezeigten
    k0.wohnen = {...(k0.wohnen || {})}; if (v === '2') k0.wohnen.teilung = 'teile'; else delete k0.wohnen.teilung;
    const nb = v === '0' ? [k0] : APP.modell.koerper.filter(x => x.fp.length >= 3 && (x.id === k0.id || VS_PRUEFUNG.ringRing(lvToLoc(k0.fp), lvToLoc(x.fp)).d < 0.05));
    for (const x of nb) { const k = M.clone(x); k.wohnen = k.wohnen || {}; if (v === '0') k.wohnen.verbund = false; else delete k.wohnen.verbund; kErsetzen(k); }
    geaendert(); });
  /* Treppenhaus im Grundriss anwählen und ziehen */
  const svgPt = (svg, e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  /* Winkel einrasten: parallel oder rechtwinklig zu einer Fassade des gezeigten Geschosses */
  const fassadenWinkel = () => { const k = wgKoerper(); if (!k) return [0]; const g = grundriss(k), f = g.floors.find(x => x.idx === WG.geschoss && x.fl); if (!f) return [0]; const R = f.fl.R, out = [0]; R.forEach((a, i) => { const b = R[(i + 1) % R.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.5) return; const w = ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 90 + 90) % 90; if (!out.some(v => Math.abs(v - w) < 0.5 || Math.abs(v - w) > 89.5)) out.push(w); }); return out; };
  const rasten = (w, frei) => { if (frei) return w; const m = ((w % 90) + 90) % 90; let best = null; for (const c of WG.rast || [0]) for (const d of [c - m, c - m + 90, c - m - 90]) if (Math.abs(d) <= 5 && (best == null || Math.abs(d) < Math.abs(best))) best = d; return best == null ? w : w + best; };
  /* Zimmer und Nasszellen als Polygone: Daten des Raums und Fangziele (Wände und Ecken der Wohnung und der anderen Räume), alles in Grundrisskoordinaten */
  const zrDaten = (ui, ri) => { const k = wgKoerper(); if (!k) return null; const g = grundriss(k), f = g.floors.find(x => x.idx === WG.geschoss && x.fl), u = f && f.fl.units[ui], rm = u && u.rooms && u.rooms[ri];
    if (ui === -1) { // Hauseingang: Fang auf Fassade innen, Treppenhaus und Wohnungen
      const zl = (f && f.fl.zugang) || [], z = zl.find(x => x.ci === ri && x.poly); if (!z) return null; const pts = [], lines = [], add = r => r.forEach((p, i) => { pts.push(p); lines.push([p, r[(i + 1) % r.length]]); });
      add(f.fl.N); f.fl.cores.forEach(c => kbGeo(c).forEach(q => add(kbR(q)))); f.fl.units.forEach(o => (o.polys || [o.poly]).forEach(add));
      const rooms = [], keys = []; zl.forEach(x => { rooms[x.ci] = x.poly ? x.poly.map(p => p.slice()) : []; keys[x.ci] = String(x.ci); });
      return {ui, ri, D: g.F.D, ring: z.poly.map(p => p.slice()), rooms, keys, sig: 'zugang', Z: {pts, lines}}; }
    if (!rm) return null;
    const pts = [], lines = [], add = r => r.forEach((p, i) => { pts.push(p); lines.push([p, r[(i + 1) % r.length]]); }), P0 = inset(u.poly, PW.unit / 2); if (P0) add(P0); u.rooms.forEach((o, oi) => { if (oi !== ri) add(o.poly); });
    if (u.kit) add(kbR(u.kit));
    return {ui, ri, D: g.F.D, ring: rm.poly.map(p => p.slice()), rooms: u.rooms.map(o => o.poly.map(p => p.slice())), keys: u.rooms.map((o, i) => o.key || String(i)), sig: wvSig(u), Z: {pts, lines}}; };
  // Daten der Wohnung für Küche und neue Räume
  const zuDaten = ui => { const k = wgKoerper(); if (!k) return null; const g = grundriss(k), f = g.floors.find(x => x.idx === WG.geschoss && x.fl), u = f && f.fl.units[ui]; if (!u || !u.rooms) return null;
    const pts = [], lines = [], add = r => r.forEach((p, i) => { pts.push(p); lines.push([p, r[(i + 1) % r.length]]); }), P0 = inset(u.poly, PW.unit / 2); if (P0) add(P0); u.rooms.forEach(o => add(o.poly));
    return {ui, u, P0, D: g.F.D, sig: wvSig(u), keys: u.rooms.map((o, i) => o.key || String(i)), Z: {pts, lines}}; };
  // Übersteuerung einer Wohnung im gezeigten Geschoss ändern
  const zrOv = (ui, sig, fn) => { const fi = WG.geschoss; if (ui === -1) return wgAendern(w => { const z = {...(w.zugang || {})}, e = {p: {...(z.p || {})}}; fn(e); w.zugang = {...z, idx: fi, p: e.p}; }); wgAendern(w => { const z = {...(w.zimmer || {})}, zf = {...(z[fi] || {})}, alt = zf[ui], e = alt && alt.sig === sig ? JSON.parse(JSON.stringify(alt)) : {sig}; fn(e); zf[ui] = e; z[fi] = zf; w.zimmer = z; }); };
  WG.zLoeschen = () => { const s = WG.zSel; if (!s) return; if (s.u === -1) { WG.zSel = null; return wgAendern(w => { if (w.zugang && w.zugang.p) { delete w.zugang.p[s.r]; if (!Object.keys(w.zugang.p).length) delete w.zugang.p; } }); } const z = zrDaten(s.u, s.r); WG.zSel = null; if (!z) return zselZeigen(); const key = z.keys[s.r];
    zrOv(s.u, z.sig, e => { if (key[0] === 'n') { e.n = (e.n || []).slice(); e.n.splice(+key.slice(1), 1); } else { e.x = {...(e.x || {}), [key]: 1}; if (e.p) delete e.p[key]; if (e.d) delete e.d[key]; if (e.t) delete e.t[key]; } }); };
  // neuer Raum: rechtwinklig, Zimmer 12 m², Bad 6 m², Dusche 3 m²; dort, wo er ganz in der Wohnung liegt und möglichst nichts überdeckt
  WG.zNeu = (ui, t) => { const z = zuDaten(ui); if (!z || !z.P0) return status('In dieser Wohnung ist keine Raumeinteilung möglich.', true); const [a, b] = t === 'zi' ? [3.2, 3.95] : t === 'bad' ? [2.1, 3] : [1.5, 2.1] /* netto 12, 6 und 3 m² */, B = bbox(z.P0), u = z.u, ref = u.lab || centroid(z.P0); let best = null;
    for (const [w, h] of [[a, b], [b, a]]) for (let x = B[0]; x + w <= B[2] + 0.01; x += 0.25) for (let y = B[1]; y + h <= B[3] + 0.01; y += 0.25) { const r = [x, y, x + w, y + h], R = kbR(r);
      if (![...R, [x + w / 2, y + h / 2], [x + w / 2, y], [x + w / 2, y + h], [x, y + h / 2], [x + w, y + h / 2]].every(p => pip(p, z.P0))) continue; const c = clipPoly(R, z.P0); if (c.reduce((s, q) => s + area(q), 0) < w * h - 0.1) continue;
      let ov = 0; for (const o of u.rooms) for (const q of clipPoly(R, o.poly)) ov += area(q); if (u.kit) for (const q of clipPoly(R, kbR(u.kit))) ov += area(q); if (u.door && u.door[0] > x - 0.6 && u.door[0] < x + w + 0.6 && u.door[1] > y - 0.6 && u.door[1] < y + h + 0.6) ov += 3;
      const d = Math.hypot(x + w / 2 - ref[0], y + h / 2 - ref[1]), sc = Math.round(ov * 10) * 100 + d; if (!best || sc < best.sc) best = {sc, R}; }
    if (!best) return status('Für einen neuen Raum dieser Grösse ist in der Wohnung kein Platz.', true);
    const ring = best.R.map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]); zrOv(ui, z.sig, e => { e.n = [...(e.n || []), {t, p: ring}]; }); };
  document.addEventListener('keydown', e => { if ((e.key !== 'Delete' && e.key !== 'Backspace') || !WG.zSel || !el.offsetParent || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || ''))) return; e.preventDefault(); WG.zLoeschen(); });
  const zrFang = (p, Z, r, e) => { if (e && e.altKey) return null; let best = null; for (const c of Z.pts) { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < r && (!best || d < best.d)) best = {d, p: c, ecke: 1}; } if (best) return best;
    for (const [a, b] of Z.lines) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (l2 < 0.01) continue; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)), q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < r * 0.75 && (!best || d < best.d)) best = {d, p: q}; } return best; };
  const zrVorschau = (svg, ring, D, mk) => { const NS = 'http://www.w3.org/2000/svg'; let pv = svg.querySelector('#zprev'), zm = svg.querySelector('#zmark');
    if (!pv) { pv = document.createElementNS(NS, 'polygon'); pv.id = 'zprev'; for (const [k, v] of [['fill', '#00ce00'], ['fill-opacity', '0.2'], ['stroke', '#00ce00'], ['stroke-width', '0.08'], ['pointer-events', 'none']]) pv.setAttribute(k, v); svg.appendChild(pv);
      zm = document.createElementNS(NS, 'circle'); zm.id = 'zmark'; for (const [k, v] of [['r', '0.28'], ['fill', 'none'], ['stroke', '#dd0000'], ['stroke-width', '0.07'], ['pointer-events', 'none']]) zm.setAttribute(k, v); svg.appendChild(zm); }
    pv.setAttribute('points', ring.map(v => v[0].toFixed(2) + ',' + (D - v[1]).toFixed(2)).join(' ')); zm.setAttribute('visibility', mk ? 'visible' : 'hidden'); if (mk) { zm.setAttribute('cx', mk[0].toFixed(2)); zm.setAttribute('cy', (D - mk[1]).toFixed(2)); } };
  const schnitt = (p, d1, q, d2) => { const c = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(c) < 0.2 * Math.hypot(d1[0], d1[1]) * Math.hypot(d2[0], d2[1])) return null; const t = ((q[0] - p[0]) * d2[1] - (q[1] - p[1]) * d2[0]) / c; return [p[0] + d1[0] * t, p[1] + d1[1] * t]; };
  // Wand i um v verschieben: die Ecken gleiten den Nachbarwänden entlang, damit diese ihre Richtung behalten
  const kanteSchieben = (R, i, v) => { const n = R.length, j = (i + 1) % n, a = R[i], b = R[j], pa = R[(i - 1 + n) % n], nb = R[(j + 1) % n], a1 = [a[0] + v[0], a[1] + v[1]], e = [b[0] - a[0], b[1] - a[1]], out = R.map(x => x.slice());
    out[i] = (n > 3 && schnitt(a1, e, pa, [a[0] - pa[0], a[1] - pa[1]])) || a1; out[j] = (n > 3 && schnitt(a1, e, nb, [b[0] - nb[0], b[1] - nb[1]])) || [b[0] + v[0], b[1] + v[1]]; return out; };
  const zrSpeichern = (ui, ch, sig, keys) => { const ok = {}; for (const ri in ch) { const r = ch[ri].map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.03; }); if (r.length >= 3 && area(r) >= 1) ok[ri] = r; }
    if (!Object.keys(ok).length) { status('So wird der Raum zu klein.', true); return renderWohnungen(); }
    zrOv(ui, sig, e => { for (const ri in ok) { const key = keys[ri]; if (key == null) continue; if (key[0] === 'n') { const i = +key.slice(1); e.n = (e.n || []).slice(); if (e.n[i]) e.n[i] = {...e.n[i], p: ok[ri]}; } else e.p = {...(e.p || {}), [key]: ok[ri]}; } }); };
  // Rechtsklick oder Doppelklick auf eine Wand setzt eine Ecke, Rechtsklick auf eine Ecke löscht sie (wie im Reiter «Plan»)
  const zrEcke = e0 => { const tg = (e0.type === 'dblclick' && document.elementFromPoint(e0.clientX, e0.clientY)) || e0.target, e = {type: e0.type, target: tg, clientX: e0.clientX, clientY: e0.clientY, preventDefault: () => e0.preventDefault()}; /* nach setPointerCapture zeigt target auf die Zeichnung */ const zk = e.target.closest && e.target.closest('g.zk'); if (zk && e.type === 'dblclick') { const z = zuDaten(+zk.dataset.u); if (!z || !z.u.kit) return; const k = z.u.kit, cx = (k[0] + k[2]) / 2, cy = (k[1] + k[3]) / 2, w = k[3] - k[1], h = k[2] - k[0]; return zrOv(z.ui, z.sig, o => { o.k = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2].map(v => Math.round(v * 100) / 100); }); }
    const zr = e.target.closest && e.target.closest('g.zr'), sv = $('#wg-svg'); if (!zr || !sv) return; const ek = e.target.closest('circle.zeck'), kn = e.target.closest('line.zwand'); if (!ek && !kn) { if (e.type === 'contextmenu') e.preventDefault(); return; } if (ek && e.type !== 'contextmenu') return;
    e.preventDefault(); const z = zrDaten(+zr.dataset.u, +zr.dataset.r); if (!z) return; const R = z.ring;
    if (ek) { if (R.length <= 3) return status('Ein Raum braucht mindestens drei Ecken.', true); R.splice(+ek.dataset.v, 1); }
    else { const i = +kn.dataset.s, a = R[i], b = R[(i + 1) % R.length], p = svgPt(sv, e), q = [p.x, z.D - p.y], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0.1, Math.min(0.9, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / Math.max(0.01, dx * dx + dy * dy))); R.splice(i + 1, 0, [a[0] + dx * t, a[1] + dy * t]); }
    zrSpeichern(z.ui, {[z.ri]: R}, z.sig, z.keys); };
  // Rechtsklick auf eine Trennwand: Wand entfernen, die beiden Wohnungen werden zu einer
  el.addEventListener('contextmenu', e => { const wn = e.target.closest && e.target.closest('g.wand'); if (!wn) return; e.preventDefault(); const t = ({lk: 'l', rk: 'r', xl: 'xa', xh: 'xb', ylk: 'yl', yrk: 'yr', sk: 's'})[wn.dataset.wt] || wn.dataset.wt, i = +wn.dataset.wi; if (t === 's') return status('Die Grenze zwischen zwei Treppenhäusern lässt sich nicht entfernen.');
    wgAendern(w => { const wd = {...(w.wand || {})}; wd.weg = {...(wd.weg || {}), [t + ':' + i]: 1}; w.wand = wd; }); });
  el.addEventListener('contextmenu', zrEcke); el.addEventListener('dblclick', zrEcke);
  el.addEventListener('pointerdown', e => { const hd = e.target.closest && e.target.closest('circle.kdreh'), sv0 = $('#wg-svg'), wn = e.target.closest && e.target.closest('g.wand'), zr = e.target.closest && e.target.closest('g.zr');
    const zk = e.target.closest && e.target.closest('g.zk');
    if (zk && !wn && sv0 && !e.button) { e.preventDefault(); const z = zuDaten(+zk.dataset.u); if (!z || !z.u.kit) return; const p = svgPt(sv0, e), en = e.target.closest('rect.zkend');
      WG.drag = {zk: en ? 'e' : 'm', e: en ? +en.dataset.e : 0, u: z.ui, D: z.D, Z: z.Z, k0: z.u.kit.slice(), sig: z.sig, q0: [p.x, z.D - p.y], k: null}; try { sv0.setPointerCapture(e.pointerId); } catch (x) {} return; }
    if (zr && !wn && sv0 && !e.button) { e.preventDefault(); const z = zrDaten(+zr.dataset.u, +zr.dataset.r); if (!z) return; const p = svgPt(sv0, e), ek = e.target.closest('circle.zeck'), kn = e.target.closest('line.zwand'), tu = e.target.closest('circle.ztuer');
      WG.drag = {zp: tu ? 't' : ek ? 'v' : kn ? 'e' : 'm', i: ek ? +ek.dataset.v : kn ? +kn.dataset.s : 0, u: z.ui, r: z.ri, D: z.D, Z: z.Z, ring0: z.ring, rooms: z.rooms, keys: z.keys, sig: z.sig, q0: [p.x, z.D - p.y], ring: null}; if (WG.drag.i >= z.ring.length) { WG.drag = null; return; } try { sv0.setPointerCapture(e.pointerId); } catch (x) {} return; }
    if (wn && sv0 && !e.button) { e.preventDefault(); WG.drag = {wand: true, t: wn.dataset.wt, i: +wn.dataset.wi, q: wn.dataset.ax === 'y', g: wn, p0: svgPt(sv0, e), d: 0, ln: wn.dataset.ln ? [...sv0.querySelectorAll(`[data-lid="${wn.dataset.ln}"]`)].map(l => [l, +l.getAttribute('x2'), +l.getAttribute('y2')]) : null}; try { sv0.setPointerCapture(e.pointerId); } catch (x) {} return; }
    const kg = e.target.closest && e.target.closest('rect.kgr');
    if (kg && sv0 && !e.button) { e.preventDefault(); WG.drag = {kgr: true, i: +kg.dataset.kern, sd: kg.dataset.side, g: kg, p0: svgPt(sv0, e), d: 0}; try { sv0.setPointerCapture(e.pointerId); } catch (x) {} return; }
    if (hd && sv0 && !e.button) { e.preventDefault(); const i = +hd.dataset.kern, c = [+hd.dataset.cx, +hd.dataset.cy], p = svgPt(sv0, e), kern = (wgKoerper().wohnen || {}).kern || {}; WG.rast = fassadenWinkel();
      WG.drag = {rot: true, i, g: hd.closest('g.kern'), c, a0: Math.atan2(p.y - c[1], p.x - c[0]), basis: (+kern.dreh || 0) + (+((kern.je || {})[i] || {}).dreh || 0), glob: +kern.dreh || 0, w: null}; try { sv0.setPointerCapture(e.pointerId); } catch (x) {} return; }
    const gk = e.target.closest && e.target.closest('g.kern'), svg = sv0; if (!gk || !svg || e.button) { const im = svg && e.target.closest && e.target.closest('#wg-svg'); if (im && e.button !== 2) { e.preventDefault(); const v = svg.viewBox.baseVal; WG.drag = {pan: true, x: e.clientX, y: e.clientY, vb: [v.x, v.y, v.width, v.height], sc: svg.getScreenCTM().a, weg: 0}; try { svg.setPointerCapture(e.pointerId); } catch (x) {} } return; }
    e.preventDefault(); WG.drag = {i: +gk.dataset.kern, g: gk, p0: svgPt(svg, e), dx: 0, dy: 0, id: e.pointerId}; try { svg.setPointerCapture(e.pointerId); } catch (x) {} });
  el.addEventListener('pointermove', e => { const d = WG.drag, svg = $('#wg-svg'); if (!d || !svg) return;
    if (d.pan) { const dx = e.clientX - d.x, dy = e.clientY - d.y; d.weg = Math.max(d.weg, Math.hypot(dx, dy)); if (d.weg < 4) return; WG.vb = [d.vb[0] - dx / d.sc, d.vb[1] - dy / d.sc, d.vb[2], d.vb[3]]; svg.setAttribute('viewBox', WG.vb.join(' ')); return; }
    const p = svgPt(svg, e);
    if (d.zk) { const q = [p.x, d.D - p.y], r = Math.max(0.12, Math.min(0.6, 11 / svg.getScreenCTM().a)), k0 = d.k0, lang = k0[2] - k0[0] >= k0[3] - k0[1]; let k = k0.slice(), mk = null;
      if (d.zk === 'm') { let dx = q[0] - d.q0[0], dy = q[1] - d.q0[1], best = null; for (const v of kbR(k0)) { const sn = zrFang([v[0] + dx, v[1] + dy], d.Z, r, e); if (sn && (!best || (sn.ecke || 0) > (best.ecke || 0) || ((sn.ecke || 0) === (best.ecke || 0) && sn.d < best.d))) best = {...sn, v}; }
        if (best) { dx = best.p[0] - best.v[0]; dy = best.p[1] - best.v[1]; mk = best.p; } k = [k0[0] + dx, k0[1] + dy, k0[2] + dx, k0[3] + dy]; }
      else { const ax = lang ? 0 : 1, i = d.e ? ax + 2 : ax; let v = q[ax];
        if (!e.altKey) { let bs = null; for (const c of d.Z.pts) { if (c[1 - ax] < k0[1 - ax] - 0.5 || c[1 - ax] > k0[3 - ax] + 0.5) continue; const dd = Math.abs(c[ax] - v); if (dd < r * 0.8 && (!bs || dd < bs.dd)) bs = {dd, v: c[ax]}; } if (bs) v = bs.v; }
        k[i] = d.e ? Math.max(k0[ax] + 1.2, Math.min(k0[ax] + 7.2, v)) : Math.min(k0[ax + 2] - 1.2, Math.max(k0[ax + 2] - 7.2, v)); }
      d.k = k; zrVorschau(svg, kbR(k), d.D, mk); return; }
    if (d.zp) { const q = [p.x, d.D - p.y], r = Math.max(0.12, Math.min(0.6, 11 / svg.getScreenCTM().a)), R0 = d.ring0; let ring = R0.map(v => v.slice()), mk = null;
      if (d.zp === 't') { let best = null; R0.forEach((a, i) => { const b = R0[(i + 1) % R0.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.95) return; const ex = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Math.max(0.45, Math.min(L - 0.45, (q[0] - a[0]) * ex[0] + (q[1] - a[1]) * ex[1])), pt = [a[0] + ex[0] * t, a[1] + ex[1] * t], dd = Math.hypot(pt[0] - q[0], pt[1] - q[1]); if (!best || dd < best.dd) best = {dd, pt}; });
        d.tp = best ? best.pt : null; zrVorschau(svg, R0, d.D, d.tp); return; }
      if (d.zp === 'v') { const sn = zrFang(q, d.Z, r, e); ring[d.i] = sn ? sn.p.slice() : q; mk = sn && sn.p; }
      else if (d.zp === 'm') { let dx = q[0] - d.q0[0], dy = q[1] - d.q0[1], best = null; for (const v of R0) { const sn = zrFang([v[0] + dx, v[1] + dy], d.Z, r, e); if (sn && (!best || (sn.ecke || 0) > (best.ecke || 0) || ((sn.ecke || 0) === (best.ecke || 0) && sn.d < best.d))) best = {...sn, v}; }
        if (best) { dx = best.p[0] - best.v[0]; dy = best.p[1] - best.v[1]; mk = best.p; } ring = R0.map(v => [v[0] + dx, v[1] + dy]); }
      else { const a = R0[d.i], b = R0[(d.i + 1) % R0.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-ex[1], ex[0]]; let off = (q[0] - d.q0[0]) * n[0] + (q[1] - d.q0[1]) * n[1];
        if (!e.altKey) { let bs = null; const al = c => (c[0] - a[0]) * ex[0] + (c[1] - a[1]) * ex[1], pr = c => { const s = (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1], dd = Math.abs(s - off); if (dd < r * 0.8 && (!bs || dd < bs.dd)) bs = {dd, s}; };
          for (const c of d.Z.pts) { const t = al(c); if (t > -0.3 && t < L + 0.3) pr(c); }
          for (const [c, f] of d.Z.lines) { const dx = f[0] - c[0], dy = f[1] - c[1], l = Math.hypot(dx, dy); if (l < 0.3 || Math.abs(dx * ex[1] - dy * ex[0]) / l > 0.03) continue; const t0 = al(c), t1 = al(f); if (Math.max(t0, t1) > 0.2 && Math.min(t0, t1) < L - 0.2) pr(c); }
          if (bs) off = bs.s; }
        d.v = [n[0] * off, n[1] * off]; ring = kanteSchieben(R0, d.i, d.v); }
      d.ring = ring; d.alt = e.altKey; zrVorschau(svg, ring, d.D, mk); return; }
    if (d.kgr) { const q = d.sd === 't' || d.sd === 'b'; d.d = q ? p.y - d.p0.y : p.x - d.p0.x; d.g.setAttribute('transform', q ? `translate(0 ${d.d.toFixed(2)})` : `translate(${d.d.toFixed(2)} 0)`); return; }
    if (d.wand) { const q = d.q; d.d = q ? p.y - d.p0.y : p.x - d.p0.x; d.g.setAttribute('transform', q ? `translate(0 ${d.d.toFixed(2)})` : `translate(${d.d.toFixed(2)} 0)`); for (const [l, x2, y2] of d.ln || []) l.setAttribute(q ? 'y2' : 'x2', ((q ? y2 : x2) + d.d).toFixed(2)); return; }
    if (d.rot) { const dm = -(Math.atan2(p.y - d.c[1], p.x - d.c[0]) - d.a0) * 180 / Math.PI; d.w = rasten(d.basis + dm, e.altKey); d.g.setAttribute('transform', `rotate(${(-(d.w - d.basis)).toFixed(2)} ${d.c[0]} ${d.c[1]})`); d.g.setAttribute('opacity', '0.75'); return; } d.dx = p.x - d.p0.x; d.dy = p.y - d.p0.y; d.g.setAttribute('transform', `translate(${d.dx.toFixed(2)} ${d.dy.toFixed(2)})`); d.g.setAttribute('opacity', '0.75'); });
  /* Treppenhaus breiter oder tiefer: ax 'x' | 'y' im Plan, delta in m, seite +1/−1 = die gezogene Seite (die Gegenseite bleibt stehen), 0 = beidseits */
  const kernMass = (i, c, ax, delta, seite) => { const lang = (ax === 'x') !== c.dim.sw ? 'da' : 'db', alt = c.dim[lang], neu = Math.max(0, Math.min(8, Math.round((alt + delta) * 20) / 20)), eff = neu - alt; if (Math.abs(eff) < 0.01) return renderWohnungen();
    const K = grundriss(wgKoerper()).K, ist = K.cores[i].cx - K.segs[i].cx;
    wgAendern(w => { w.kern = {...(w.kern || {})}; const je = {...(w.kern.je || {})}, j = {...(je[i] || {})}; j[lang] = neu;
      if (seite && ax === 'x') j.dx = Math.round((ist + seite * eff / 2) * 20) / 20; if (seite && ax === 'y' && c.pos === 'in') j.dy = Math.round(((+j.dy || 0) + seite * eff / 2) * 20) / 20; je[i] = j; w.kern.je = je; }); };
  const ende = e => { const d = WG.drag; if (!d) return; WG.drag = null;
    if (d.pan) { if (d.weg < 4 && WG.zSel) { WG.zSel = null; zselZeigen(); } if (d.weg < 4 && WG.kernSel != null) { WG.kernSel = null; renderWohnungen(); } return; }
    if (d.zk) { const sv = $('#wg-svg'); if (sv) sv.querySelectorAll('#zprev,#zmark').forEach(x => x.remove()); if (!d.k || !d.k.some((v, i) => Math.abs(v - d.k0[i]) > 0.04)) return;
      const k = d.k.map(v => Math.round(v * 100) / 100), ax = k[2] - k[0] >= k[3] - k[1] ? 1 : 0; k[ax + 2] = Math.round((k[ax] + 0.6) * 100) / 100; return zrOv(d.u, d.sig, o => { o.k = k; }); }
    if (d.zp) { const sv = $('#wg-svg'); if (sv) sv.querySelectorAll('#zprev,#zmark').forEach(x => x.remove()); const R0 = d.ring0;
      if (d.zp === 't') { if (!d.tp) return; const key = d.keys[d.r], pt = d.tp.map(v => Math.round(v * 100) / 100); return zrOv(d.u, d.sig, o => { if (key[0] === 'n') { const i = +key.slice(1); o.n = (o.n || []).slice(); if (o.n[i]) o.n[i] = {...o.n[i], d: pt}; } else o.t = {...(o.t || {}), [key]: pt}; }); }
      if (!d.ring || d.ring.length !== R0.length || !d.ring.some((v, i) => Math.hypot(v[0] - R0[i][0], v[1] - R0[i][1]) > 0.04)) { WG.zSel = {u: d.u, r: d.r}; return zselZeigen(); }
      WG.zSel = null;
      const ch = {[d.r]: d.ring};
      // dieselbe Wand gehört oft zu zwei Räumen: Wände der Nachbarräume auf derselben Linie gehen mit (Alt: nur dieser Raum)
      if (d.zp === 'e' && !d.alt && d.v) { const a = R0[d.i], b = R0[(d.i + 1) % R0.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-ex[1], ex[0]], al = c => (c[0] - a[0]) * ex[0] + (c[1] - a[1]) * ex[1], qu = c => Math.abs((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1]);
        d.rooms.forEach((q, oi) => { if (oi === d.r) return; for (let j = 0; j < q.length; j++) { const c = q[j], f = q[(j + 1) % q.length]; if (qu(c) > 0.2 || qu(f) > 0.2) continue; const t0 = al(c), t1 = al(f); if (Math.min(Math.max(t0, t1), L) - Math.max(Math.min(t0, t1), 0) < 0.2) continue; ch[oi] = kanteSchieben(q, j, d.v); break; } }); }
      return zrSpeichern(d.u, ch, d.sig, d.keys); }
    if (d.kgr) { WG.kernSel = d.i; if (Math.abs(d.d) < 0.08) return renderWohnungen(); const c = grundriss(wgKoerper()).K.cores[d.i]; if (!c || !c.dim) return renderWohnungen();
      const aus = d.sd === 'r' ? d.d : d.sd === 'l' ? -d.d : d.sd === 't' ? -d.d : d.d; // nach aussen positiv; y läuft in der Zeichnung nach unten
      return kernMass(d.i, c, d.sd === 'l' || d.sd === 'r' ? 'x' : 'y', aus, d.sd === 'r' || d.sd === 't' ? 1 : -1); }
    if (d.wand) { if (Math.abs(d.d) < 0.1) return renderWohnungen(); const dv = d.q ? -d.d : d.d; // y läuft in der Zeichnung nach unten
      return wgAendern(w => { const wd = {...(w.wand || {})}; wd[d.t] = {...(wd[d.t] || {}), [d.i]: Math.round(((+(wd[d.t] || {})[d.i] || 0) + dv) * 20) / 20}; w.wand = wd; }); }
    WG.kernSel = d.i;
    if (d.rot) { if (d.w == null) return; const neu = Math.round((((d.w - d.glob) % 360) + 360) % 360 * 10) / 10; return wgAendern(w => { w.kern = {...(w.kern || {})}; const je = {...(w.kern.je || {})}; je[d.i] = {...(je[d.i] || {}), dreh: neu}; w.kern.je = je; }); }
    if (Math.hypot(d.dx, d.dy) < 0.2) return renderWohnungen();
    const K = grundriss(wgKoerper()).K, ist = K.cores[d.i].cx - K.segs[d.i].cx;
    wgAendern(w => { w.kern = {...(w.kern || {})}; const je = {...(w.kern.je || {})}, j = {...(je[d.i] || {})}; j.dx = Math.round((ist + d.dx) * 20) / 20; j.dy = Math.max(-K.Dd, Math.min(K.Dd, Math.round(((+j.dy || 0) - d.dy) * 20) / 20)); je[d.i] = j; w.kern.je = je; }); };
  el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
  // Mausrad: um den Mauszeiger vergrössern und verkleinern, wie im Reiter «Plan»
  el.addEventListener('wheel', e => { const svg = e.target.closest && e.target.closest('#wg-svg'); if (!svg) return; e.preventDefault(); const p = svgPt(svg, e), v = svg.viewBox.baseVal, v0 = (svg.dataset.vb0 || '').split(' ').map(Number), fz = Math.exp(e.deltaY * 0.0015), f = Math.max(0.04 * (v0[2] || v.width) / v.width, Math.min(3 * (v0[2] || v.width) / v.width, fz));
    WG.vb = [p.x - (p.x - v.x) * f, p.y - (p.y - v.y) * f, v.width * f, v.height * f]; svg.setAttribute('viewBox', WG.vb.join(' ')); }, {passive: false});
  el.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'wg-k') { APP.aktiv = t.value; WG.geschoss = null; WG.fuer = 'alle'; renderKoerper(); build3DKoerper(); return renderWohnungen(); }
    if (t.id === 'wg-fuer') { WG.fuer = t.value; return renderWohnungen(); }
    if (t.dataset.wl) { WG.lay[t.dataset.wl] = t.checked; return renderWohnungen(); }
    if (t.dataset.zi) { const mix = [...el.querySelectorAll('[data-zi]')].map(i => ({zi: +i.dataset.zi, n: Math.max(0, Math.round(+i.value || 0))})).filter(m => m.n);
      if (!mix.length) return status('Mindestens eine Wohnung angeben.', true);
      const nur = WG.fuer === 'nur', idx = WG.geschoss; return wgAendern(w => { if (nur) { w.je = w.je || {}; w.je[idx] = mix; } else w.mix = mix; }); }
    if (t.dataset.kw != null && WG.kernSel != null) { const i = WG.kernSel, v = (((+t.value || 0) % 360) + 360) % 360; return wgAendern(w => { w.kern = {...(w.kern || {})}; const je = {...(w.kern.je || {})}; je[i] = {...(je[i] || {}), dreh: v}; w.kern.je = je; }); }
    if (t.dataset.kd && WG.kernSel != null) { const i = WG.kernSel, c = grundriss(wgKoerper()).K.cores[i]; if (!c || !c.dim || !isFinite(+t.value)) return; return kernMass(i, c, t.dataset.kd, +t.value - (t.dataset.kd === 'x' ? c.dim.sx : c.dim.sy), 0); }
    if (t.dataset.kf) return wgAendern(w => { w.kern = {...(w.kern || {})}; const f = t.dataset.kf; if (t.value === '' || t.value === '0') delete w.kern[f]; else w.kern[f] = f === 'n' || f === 'dreh' ? +t.value : f === 'spiegel' ? true : t.value; if (f === 'typ' || f === 'lage' || f === 'n') { delete w.kern.off; delete w.kern.dy; delete w.kern.je; delete w.wand; } });
  });
})();
