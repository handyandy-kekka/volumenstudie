/* Reiter «Vergleich»: die Versionen eines Projekts als Varianten nebeneinander. Jede Version wird mit ihren eigenen
   Zonenvorgaben und Kantentypen neu ausgewertet (Flächen, Ziffer, Höhe, Wohnungen, Prüfung), der Arbeitsstand bleibt unberührt. */
const VGL = {aus: new Set(), cache: new Map()};
/* Ein Modell auswerten, ohne den Arbeitsstand zu verändern */
function varianteAuswerten(modell) {
  const save = {m: APP.modell, P, e: S.edgeType, br: APP.br, kpi: APP.kpi, chk: APP.chk, aus: APP.aus};
  try {
    APP.modell = M.clone(modell); const b = modell.baurecht;
    if (b) { P = {...DEF, ...b.P}; if (b.edgeType && b.edgeType.length === S.edgeType.length) S.edgeType = b.edgeType.slice(); }
    APP.br = baurecht(); APP.kpi = M.kennzahlen(APP.modell, P, egKote, dgSchwelle()); pruefeAlles();
    const br = APP.br, K = APP.kpi, T = terrainTeilungAlle(), sp = VS_WOHNUNGEN.spiegel(alleWohnungen()), dach = +P.dachAufbau || 0;
    const hoehen = K.je.map(x => x.nVG ? x.okVG + dach - terrainAmFussabdruck(kById(x.id)).min : 0);
    return {n: K.n, aGF: K.aGF, GF: K.GF, T, GV: K.GV, Vo: K.Vo, F: K.F, lim: br.lim, limH: br.limH, aGSF: br.aGSF, ziffer: ohneZiffer() ? 'none' : P.ziffer, zifferVal: +P.zifferVal, vg: +P.vg,
      zw: ohneZiffer() || !K.n ? null : (P.ziffer === 'BMZ' ? K.Vo : K.aGF) / br.aGSF, nVG: Math.max(0, ...K.je.map(x => x.nVG)), att: K.je.some(x => x.nATT), hMax: Math.max(0, ...hoehen),
      whg: sp.n, wfl: sp.A, mix: sp.typen.map(t => `${t.n} × ${f1(t.zi)}`).join(', '), mittel: sp.mittel,
      verstoesse: APP.chk.filter(x => x.stufe === 'verstoss').map(x => `${x.name}: ${x.text}`), hinweise: APP.chk.filter(x => x.stufe === 'hinweis').length,
      fps: APP.modell.koerper.filter(k => k.fp.length >= 3).map(k => lvToLoc(k.fp)), bb: br.bb};
  } finally { APP.modell = save.m; P = save.P; S.edgeType = save.e; APP.br = save.br; APP.kpi = save.kpi; APP.chk = save.chk; APP.aus = save.aus; }
}
function vglPlan(a) {
  const r = S.parcel.ring, [x0, y0, x1, y1] = bbox(r), m = 2, pts = q => q.map(p => `${(p[0] - x0 + m).toFixed(2)},${(y1 - p[1] + m).toFixed(2)}`).join(' ');
  return `<svg viewBox="0 0 ${(x1 - x0 + 2 * m).toFixed(1)} ${(y1 - y0 + 2 * m).toFixed(1)}" xmlns="http://www.w3.org/2000/svg" class="vglp">${a.bb.map(q => `<polygon points="${pts(q)}" fill="none" stroke="#00ce00" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`).join('')}<polygon points="${pts(r)}" fill="none" stroke="#000" stroke-width="1.5" vector-effect="non-scaling-stroke"/>${a.fps.map(q => `<polygon points="${pts(q)}" fill="#e0483b" fill-opacity=".75" stroke="#8c1d14" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
}
function vglSpalten() {
  const prj = APP.prj, cols = [];
  if (APP.modell && (APP.dirty || !prj || APP.ver == null) && APP.modell.koerper.length) cols.push({id: 'jetzt', titel: 'Arbeitsstand', sub: prj && APP.dirty ? 'ungespeichert' : '', modell: {...APP.modell, baurecht: baurechtSnapshot()}});
  for (const v of prj ? prj.versionen.slice().reverse() : []) cols.push({id: 'v' + v.nr, nr: v.nr, titel: `Version ${v.nr}`, sub: v.name, notiz: v.notiz, datum: v.datum, modell: v.modell, on: v.nr === APP.ver && !APP.dirty});
  return cols;
}
/* Die angewählten Varianten (höchstens vier) mit ihrer Auswertung */
function vglAuswerten(alle) {
  const cols = (alle || vglSpalten()).filter(c => !VGL.aus.has(c.id)).slice(0, 4);
  for (const c of cols) { const key = JSON.stringify([c.modell, S.parcel.nr]); let hit = VGL.cache.get(c.id); if (!hit || hit.key !== key) { try { hit = {key, a: varianteAuswerten(c.modell)}; } catch (e) { console.error(e); hit = {key, a: null}; } VGL.cache.set(c.id, hit); } c.a = hit.a; }
  return cols;
}
function renderVergleich() {
  const el = $('#vgl'); if (!el) return;
  if (!S.parcel || !APP.br) { el.innerHTML = '<p class="note">Noch keine Parzelle geladen.</p>'; return; }
  const alle = vglSpalten();
  if (!alle.length) { el.innerHTML = '<p class="note">Noch nichts zu vergleichen. Im Reiter «Plan» einen Baukörper zeichnen, ein Projekt anlegen und Varianten mit «Version speichern» festhalten.</p>'; return; }
  const cols = vglAuswerten(alle);
  const ok = cols.filter(c => c.a), ZH = P.regime === 'ZH', best = (f, max = true) => { const v = ok.filter(c => c.a.n).map(c => f(c.a)).filter(x => x != null && isFinite(x)); return v.length > 1 ? (max ? Math.max(...v) : Math.min(...v)) : null; };
  const row = (titel, f, o = {}) => { const b = o.best ? best(o.wert, o.best === 'max') : null; return `<tr><th>${esc(titel)}</th>${cols.map(c => { if (!c.a) return '<td class="note">nicht auswertbar</td>'; const [txt, bad] = [].concat(f(c.a)); return `<td class="${bad ? 'bad' : ''}${b != null && c.a.n && Math.abs(o.wert(c.a) - b) < 1e-6 ? ' best' : ''}">${txt}</td>`; }).join('')}</tr>`; };
  const zf = a => a.ziffer === 'none' ? 'keine Ziffer' : a.zw == null ? '–' : `${f2(a.zw)} von ${f2(a.zifferVal)}`;
  el.innerHTML = `<div class="row" style="margin-bottom:10px">${alle.map(c => `<label class="vglc"><input type="checkbox" data-vc="${esc(c.id)}" ${VGL.aus.has(c.id) ? '' : 'checked'}> ${esc(c.titel)}${c.sub ? ' <span class="note">' + esc(c.sub) + '</span>' : ''}</label>`).join('')}<button class="btn" id="vgl-copy">Tabelle kopieren</button></div>
    <div class="vglw"><table class="vgl"><thead><tr><th></th>${cols.map(c => `<th class="${c.on ? 'on' : ''}"><b>${esc(c.titel)}</b>${c.sub ? `<div>${esc(c.sub)}</div>` : ''}${c.datum ? `<div class="note">${datum(c.datum)}</div>` : ''}${c.a ? vglPlan(c.a) : ''}${c.nr != null ? `<a data-vl="${c.nr}">${c.on ? 'geladen' : 'laden'}</a>` : '<span class="note">in Bearbeitung</span>'}</th>`).join('')}</tr></thead><tbody>
    ${row('Prüfung BZO und PBG', a => !a.n ? '–' : a.verstoesse.length ? [`${a.verstoesse.length} ${a.verstoesse.length === 1 ? 'Verstoss' : 'Verstösse'}`, true] : '<span class="ok">eingehalten</span>', {best: 'min', wert: a => a.verstoesse.length})}
    ${row('Anrechenbare Geschossfläche aGF', a => [f0(a.aGF) + ' m²', a.ziffer !== 'BMZ' && a.aGF > a.lim + 0.5], {best: 'max', wert: a => a.aGF})}
    ${row('Zulässig', a => a.lim < Infinity ? f0(a.lim) + (a.ziffer === 'BMZ' ? ' m³' : ' m²') : '–')}
    ${row('Ausschöpfung', a => a.lim < Infinity && a.n ? [f0((a.ziffer === 'BMZ' ? a.Vo : a.aGF) / a.lim * 100) + ' %', (a.ziffer === 'BMZ' ? a.Vo : a.aGF) > a.lim + 0.5] : '–')}
    ${row('Nutzungsziffer', a => [zf(a), a.zw != null && a.lim < Infinity && (a.ziffer === 'BMZ' ? a.Vo : a.aGF) > a.lim + 0.5])}
    ${row('Geschossfläche GF oberirdisch', a => a.T ? f0(a.T.GFo) + ' m²' : '–')}
    ${row('Geschossfläche GF unterirdisch', a => a.T ? f0(a.T.GFu) + ' m²' : '–')}
    ${row('Geschossfläche GF gesamt SIA 416', a => f0(a.GF) + ' m²')}
    ${row('Gebäudevolumen GV oberirdisch', a => a.T ? f0(a.T.Vo) + ' m³' : '–')}
    ${row('Gebäudevolumen GV unterirdisch', a => a.T ? f0(a.T.Vu) + ' m³' : '–')}
    ${row('Gebäudevolumen GV gesamt SIA 416', a => f0(a.GV) + ' m³')}
    ${row('Fussabdruck', a => f0(a.F) + ' m²')}
    ${row('Baukörper', a => String(a.n))}
    ${row('Vollgeschosse', a => [`${a.nVG}${a.att ? ' + Attika' : ''}`, a.nVG > a.vg])}
    ${row(ZH ? 'Gebäudehöhe' : 'Fassadenhöhe', a => a.n ? [`${f2(a.hMax)} m von ${f2(a.limH)} m`, a.hMax > a.limH + 0.005] : '–')}
    ${row('Wohnungen', a => a.whg ? String(a.whg) : '–', {best: 'max', wert: a => a.whg})}
    ${row('Wohnungsmix (Zimmer)', a => esc(a.mix) || '–')}
    ${row('Wohnfläche', a => a.whg ? `${f0(a.wfl)} m², im Mittel ${f0(a.mittel)} m²` : '–', {best: 'max', wert: a => a.wfl})}
    ${row('Wohnfläche zu aGF', a => a.whg && a.aGF ? f0(a.wfl / a.aGF * 100) + ' %' : '–')}
    ${row('Verstösse im Einzelnen', a => a.verstoesse.length ? `<ul>${a.verstoesse.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '–')}
    </tbody></table></div>
    <p class="note" style="max-width:820px">Jede Version wird mit den Zonenvorgaben ausgewertet, die mit ihr gespeichert wurden. Fett grün ist der beste Wert der Zeile. Verglichen werden höchstens vier Varianten; mit den Häkchen wählst du aus.</p>`;
}
(function () {
  const el = $('#vgl'); if (!el) return;
  el.addEventListener('change', e => { const id = e.target.dataset.vc; if (!id) return; if (e.target.checked) VGL.aus.delete(id); else VGL.aus.add(id); renderVergleich(); });
  el.addEventListener('click', async e => {
    const t = e.target;
    if (t.dataset.vl) { const v = APP.prj && APP.prj.versionen.find(x => x.nr === +t.dataset.vl); if (!v || (APP.dirty && !confirm('Ungespeicherte Änderungen verwerfen?'))) return; versionAnwenden(v); return; }
    if (t.id === 'vgl-copy') { const txt = [...el.querySelectorAll('table.vgl tr')].map(tr => [...tr.children].map(c => { const k = c.cloneNode(true); k.querySelectorAll('svg,a').forEach(x => x.remove()); return k.textContent.replace(/\s+/g, ' ').trim(); }).join('\t')).join('\n');
      try { await navigator.clipboard.writeText(txt); status('Vergleich kopiert.'); } catch { status('Kopieren nicht möglich.', true); } }
  });
})();
