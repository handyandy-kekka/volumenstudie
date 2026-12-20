/* Reiter «Bericht»: Berichtseditor (Abschnitte ein und aus, Reihenfolge, Titel, Texte, Bilder aus Plan und 3D) und Ausgabe
   als PDF über den Druckdialog des Browsers (A4, kekka-Logo im Seitenkopf). Die Einstellungen liegen am Projekt (prj.bericht). */
const BER = {frei: null, timer: 0};
const BER_HINWEIS = 'Diese Volumenstudie ist eine Machbarkeitsabklärung auf der Grundlage öffentlich zugänglicher Geodaten und der hinterlegten Zonenvorgaben. Sie ersetzt weder die Prüfung der kommunalen Bau- und Zonenordnung noch ein Vorprojekt. Massgebend sind die rechtskräftigen Erlasse und die Auskunft der Baubehörde.';
const BER_PRUEF = 'Baurechtliche Prüfung und Kommentare zu den Varianten';
const berStandard = () => ({v: 3, titel: 'Volumenstudie', verfasser: '', auftraggeber: '', parzellen: '', abschnitte: [
  {id: 'titel', typ: 'titel', an: true, titel: 'Titelblatt', text: ''},
  {id: 'zus', typ: 'zusammen', an: true, titel: 'Zusammenfassung', text: ''},
  {id: 'ausgang', typ: 'ausgang', an: true, titel: 'Ausgangslage', text: '', neu: true},
  {id: 'plan', typ: 'plan', an: true, titel: 'Situation', text: ''},
  {id: 'd3', typ: 'd3', an: false, titel: 'Volumen', text: ''},
  {id: 'kenn', typ: 'kennzahlen', an: true, titel: 'Kennzahlen im Detail', text: '', neu: true},
  {id: 'schnitte', typ: 'schnitte', an: true, titel: 'Schnitte', text: '', neu: true},
  {id: 'whg', typ: 'wohnungen', an: true, titel: 'Wohnungen', text: '', neu: true},
  {id: 'vgl', typ: 'vergleich', an: true, titel: 'Variantenvergleich', text: '', neu: true},
  {id: 'hinweis', typ: 'text', an: true, titel: 'Hinweise', text: BER_HINWEIS},
  {id: 'grund', typ: 'grundrisse', an: true, anhang: true, titel: 'Grundrisse', text: ''},
  {id: 'pruef', typ: 'pruefung', an: true, anhang: true, titel: BER_PRUEF, text: ''}]});
const BER_ART = {titel: 'Titel, Adresse, Datum und Bild', zusammen: '3D-Bild und Kennwerte auf einer Seite', ausgang: 'Parzelle, Zone und Vorgaben', plan: 'Plan mit Parzelle, Abständen und Baukörpern', d3: '3D-Ansicht', kennzahlen: 'Tabelle der Kennwerte', pruefung: 'Ergebnis der Prüfung und Kommentar je Variante, auf eigener Seite', schnitte: 'Schnitte A und B, auf einer Seite', wohnungen: 'Wohnungsspiegel', grundrisse: 'Grundrisse aller Geschosse im Massstab, höchstens 1:200 verkleinert', vergleich: 'Tabelle mit bis zu vier Varianten, auf einer Seite', text: 'Freier Text', bild: 'Bild'};
/* ältere Berichte erhalten die Zusammenfassungsseite; das einzelne 3D-Bild wird dafür ausgeblendet */
function berNachfuehren(c) { if (c.v >= 3) return c; const alt = c.v || 1; c.v = 3; if (alt < 2) if (!c.abschnitte.some(a => a.typ === 'zusammen')) { const i = c.abschnitte.findIndex(a => a.typ === 'titel'); c.abschnitte.splice(i + 1, 0, {id: 'zus', typ: 'zusammen', an: true, titel: 'Zusammenfassung', text: ''}); const d = c.abschnitte.find(a => a.id === 'd3'); if (d) d.an = false; const n = c.abschnitte[i + 2]; if (n) n.neu = true; }
  if (!c.abschnitte.some(a => a.typ === 'grundrisse')) c.abschnitte.push({id: 'grund', typ: 'grundrisse', an: true, anhang: true, titel: 'Grundrisse', text: ''});
  const pr = c.abschnitte.find(a => a.id === 'pruef'); if (pr) { pr.anhang = true; if (pr.titel === 'Baurechtliche Prüfung') pr.titel = BER_PRUEF; }
  const vg = c.abschnitte.find(a => a.id === 'vgl'); if (vg) vg.an = true;
  return c; }
function berCfg() { if (APP.prj) { if (!APP.prj.bericht) APP.prj.bericht = berStandard(); return berNachfuehren(APP.prj.bericht); } if (!BER.frei) BER.frei = berStandard(); return BER.frei; }
function berSichern() { clearTimeout(BER.timer); BER.timer = setTimeout(() => { if (APP.prj) Speicher.speichern(APP.prj).catch(e => status('Bericht nicht gespeichert: ' + e.message, true)); }, 600); }
const BER_F = {quer: {size: 'A4 landscape', px: 297, asp: 281 / 160}, 169: {size: '338.67mm 190.5mm', px: 338.67, asp: 322.67 / 140}, hoch: {size: 'A4 portrait', px: 210, asp: 194 / 246}};
const berFormat = () => BER_F[berCfg().format] ? berCfg().format : 'quer';
const berId = () => 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
const berText = t => String(t || '').trim() ? String(t).trim().split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : '';
const berName = () => (APP.prj && APP.prj.name) || S.adresse || (S.parcel ? 'Parzelle ' + (S.parcel.nr || '') : 'Volumenstudie');

/* ---------- Bilder ---------- */
function ber3D() { if (!R3 || !S.parcel) return null; try { R3.renderer.render(R3.scene, R3.camera); return R3.renderer.domElement.toDataURL('image/jpeg', 0.9); } catch (e) { return null; } }
/* Plan für den Bericht: Parzelle, Baubereich, Baulinien, Umgebung, Baukörper und Abstandsverstösse; Norden oben */
function berPlan(asp) {
  const r = S.parcel.ring, br = APP.br, ks = APP.modell ? APP.modell.koerper.filter(k => k.fp.length >= 3) : [];
  let [x0, y0, x1, y1] = bbox(r); for (const k of ks) { const b = bbox(lvToLoc(k.fp)); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  if (asp) { const rand = Math.max(22, Math.max(x1 - x0, y1 - y0) * 0.45); let w = x1 - x0 + 2 * rand, hh = y1 - y0 + 2 * rand; if (w / hh < asp) w = hh * asp; else hh = w / asp; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; x0 = cx - w / 2; x1 = cx + w / 2; y0 = cy - hh / 2; y1 = cy + hh / 2; }
  const m = asp ? 0 : Math.max(8, (x1 - x0) * 0.12), W = x1 - x0 + 2 * m, Hh = y1 - y0 + 2 * m, F = asp ? W / 115 : Math.max(W, Hh) / 62, id = berId();
  const pt = p => `${(p[0] - x0 + m).toFixed(2)},${(y1 - p[1] + m).toFixed(2)}`, pts = q => q.map(pt).join(' ');
  const T = (p, t, o = {}) => `<text x="${(p[0] - x0 + m).toFixed(2)}" y="${(y1 - p[1] + m).toFixed(2)}" font-size="${(F * (o.k || 1)).toFixed(2)}" text-anchor="${o.a || 'middle'}" dominant-baseline="middle" fill="${o.fill || '#000'}" paint-order="stroke" stroke="#fff" stroke-width="${(F * 0.28).toFixed(2)}" ${o.w ? 'font-weight="600"' : ''}>${esc(t)}</text>`;
  let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${Hh.toFixed(2)}" font-family="Inter, Arial, sans-serif" class="ber-plan" preserveAspectRatio="xMidYMid slice"><defs><clipPath id="c${id}"><rect width="${W.toFixed(2)}" height="${Hh.toFixed(2)}"/></clipPath></defs><g clip-path="url(#c${id})"><rect width="${W.toFixed(2)}" height="${Hh.toFixed(2)}" fill="#fff"/>`;
  for (const s of S.streets || []) h += `<polygon points="${pts(s)}" fill="#eeeeee"/>`;
  for (const n of S.neigh || []) if (n.ring.length >= 3 && !n.own && nbSichtbar(n)) h += `<polygon points="${pts(n.ring)}" fill="#dcdcdc" stroke="#9a9a9a" stroke-width="${F * 0.06}"/>`;
  if (br) for (const q of br.bb) h += `<polygon points="${pts(q)}" fill="#00ce00" fill-opacity="0.06" stroke="#00a000" stroke-width="${F * 0.1}" stroke-dasharray="${F * 0.6} ${F * 0.4}"/>`;
  h += `<polygon points="${pts(r)}" fill="none" stroke="#000" stroke-width="${F * 0.16}"/>`;
  if (P.baulinie === 'ja') for (const l of S.bl || []) h += `<polyline points="${pts(l.pts)}" fill="none" stroke="#d4002a" stroke-width="${F * 0.14}"/>`;
  /* Gewässerraum, statische Waldgrenze und Waldabstandslinie mit Beschriftung */
  { const box = [x0 - m + F * 6, y0 - m + F * 2, x1 + m - F * 6, y1 + m - F * 2], ziel = centroid(r), wal = (S.wal && S.wal.length ? S.wal : S.wl) || [];
    for (const g of S.gwr || []) h += `<polygon points="${pts(g.ring)}" fill="#2a7fd4" fill-opacity="0.13" stroke="#1565c0" stroke-width="${F * 0.1}" stroke-dasharray="${F * 0.5} ${F * 0.3}"/>`;
    for (const l of S.wg || []) h += `<polyline points="${pts(l.pts)}" fill="none" stroke="#1b5e20" stroke-width="${F * 0.2}"/>`;
    for (const l of wal) h += `<polyline points="${pts(l.pts)}" fill="none" stroke="#2e7d32" stroke-width="${F * 0.14}" stroke-dasharray="${F * 0.8} ${F * 0.4}"/>`;
    for (const [ls, t, c] of [[(S.gwr || []).map(g => [...g.ring, g.ring[0]]), 'Gewässerraum', '#1565c0'], [(S.wg || []).map(l => l.pts), 'Statische Waldgrenze', '#1b5e20'], [wal.map(l => l.pts), 'Waldabstandslinie', '#2e7d32']]) { const q = naechsterPunkt(ls, ziel, box); if (q) h += T([q[0], q[1] + F * 0.9], t, {k: 0.85, fill: c, w: true}); } }
  r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < F * 7) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = sarea(r) > 0 ? 1 : -1; h += T([(a[0] + b[0]) / 2 + u[1] * o * F * 1.1, (a[1] + b[1]) / 2 - u[0] * o * F * 1.1], `${f1(L)} m`, {k: 0.8, fill: '#555'}); });
  for (const k of ks) { const q = lvToLoc(k.fp), c = centroid(q), nVG = k.geschosse.filter(g => g.art === 'VG').length, att = k.geschosse.find(g => g.art === 'ATT');
    h += `<polygon points="${pts(q)}" fill="#e0483b" fill-opacity="0.7" stroke="#8c1d14" stroke-width="${F * 0.12}"/>`;
    if (att && att.umriss) h += `<polygon points="${pts(lvToLoc(att.umriss))}" fill="none" stroke="#8c1d14" stroke-width="${F * 0.08}" stroke-dasharray="${F * 0.4} ${F * 0.3}"/>`;
    h += T(c, k.name, {w: true}) + T([c[0], c[1] - F * 1.3], `${nVG} VG${att ? ' + Attika' : ''} · ${f0(area(q))} m²`, {k: 0.8, fill: '#333'}); }
  for (const x of APP.chk || []) if (x.stufe === 'verstoss' && x.geo && x.geo.typ === 'seg') { const {a, b} = x.geo, L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L < 0.03) continue; h += `<polyline points="${pts([a, b])}" fill="none" stroke="#d40000" stroke-width="${F * 0.22}"/>` + T([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f2(L) + ' m', {k: 0.85, fill: '#d40000'}); }
  const nx = W - F * 2.4, ny = F * 3.2, sb = [1, 2, 5, 10, 20, 50].find(v => v >= W / 7) || 50;
  h += `<g transform="translate(${nx.toFixed(2)} ${ny.toFixed(2)})"><circle r="${F * 1.3}" fill="#fff" stroke="#000" stroke-width="${F * 0.07}"/><path d="M0 ${-F * 1.3} L${F * 0.5} ${F * 0.6} L0 ${F * 0.3} L${-F * 0.5} ${F * 0.6} Z"/><text y="${-F * 1.7}" font-size="${F}" text-anchor="middle" font-weight="600">N</text></g>`;
  h += `<g transform="translate(${(F * 1.5).toFixed(2)} ${(Hh - F * 2).toFixed(2)})"><rect width="${sb}" height="${F * 0.35}" fill="#000"/><text x="${sb + F * 0.5}" y="${F * 0.35}" font-size="${F * 0.85}">${sb} m</text></g>`;
  return h + '</g></svg>';
}
function berPlanAufnehmen() {
  const s = $('#ed'); if (!s || !S.parcel) return status('Noch keine Parzelle geladen.', true);
  const c = s.cloneNode(true); c.removeAttribute('id'); c.removeAttribute('style'); c.setAttribute('class', 'ber-plan'); c.querySelectorAll('.hv,.hm,.kl').forEach(x => x.remove());
  const vb = (s.getAttribute('viewBox') || '').split(' ').map(Number); if (vb.length === 4) c.insertAdjacentHTML('afterbegin', `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#fafafa"/>`);
  berCfg().abschnitte.push({id: berId(), typ: 'bild', an: true, titel: 'Plan', text: '', svg: c.outerHTML}); berSichern(); status('Planausschnitt in den Bericht übernommen (Reiter «Bericht»).');
  if (S.view === 'ber') renderBericht();
}
function ber3DAufnehmen() {
  const d = ber3D(); if (!d) return status('3D-Ansicht nicht verfügbar.', true);
  berCfg().abschnitte.push({id: berId(), typ: 'bild', an: true, titel: '3D-Ansicht', text: '', src: d}); berSichern(); status('3D-Ansicht in den Bericht übernommen (Reiter «Bericht»).');
  if (S.view === 'ber') renderBericht();
}

/* ---------- Inhalt der Abschnitte ---------- */
function berInhalt(a) {
  const br = APP.br, K = APP.kpi, o = S.oereb || {}, p = S.parcel, ZH = P.regime === 'ZH';
  const tab = rows => `<table class="bt"><tbody>${rows.filter(Boolean).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
  if (a.typ === 'zusammen') { const d = ber3D(), t = $('#kw table'); let tb = '<p class="note">Noch keine Kennwerte.</p>';
    if (t) { const c = t.cloneNode(true); c.className = 'bk bz'; c.querySelectorAll('tr').forEach(r => { const z = r.children[3]; if (!z) return; if (z.tagName === 'TH') { z.textContent = ''; return; } const haus = /Fussabdruck/.test(r.children[2].textContent); z.innerHTML = [...z.querySelectorAll('.ok,.bad')].map((x, i) => { if (haus && !i) x.textContent = 'Höhe ' + x.textContent; return x.outerHTML; }).join('<br>'); }); tb = c.outerHTML; }
    return `<div class="ber-z"><figure>${d ? `<img src="${d}" alt="3D-Ansicht">` : '<p class="note">3D-Ansicht noch nicht geöffnet.</p>'}</figure><div>${tb}</div></div>`; }
  if (a.typ === 'ausgang') return tab([
    S.adresse && ['Adresse', esc(S.adresse)], [p.n > 1 ? 'Parzellen' : 'Parzelle', esc(p.nr || '')], ['Gemeinde', esc(o.gemeinde || '')], ['E-GRID', esc(p.egrid || '')],
    br && ['Grundstücksfläche', f0(br.A) + ' m²'], br && Math.abs(br.aGSF - br.A) > 0.5 && ['Anrechenbare Grundstücksfläche', f0(br.aGSF) + ' m²'],
    ['Zone', esc((o.zones || []).map(z => z.txt).join(', ') || 'nicht ermittelt')], S.libInfo && S.preset !== 'richtwert' ? ['Grundlage', esc(S.libInfo.src)] : ['Grundlage', 'Richtwerte, mit der Bau- und Zonenordnung zu prüfen'],
    ohneZiffer() ? ['Nutzungsziffer', 'keine'] : [P.ziffer === 'AZ' ? 'Ausnützungsziffer' : P.ziffer === 'BMZ' ? 'Baumassenziffer' : P.ziffer, f2(+P.zifferVal) + (br && br.lim < Infinity ? `, zulässig ${f0(br.lim)} ${P.ziffer === 'BMZ' ? 'm³' : 'm²'}` : '')],
    ['Vollgeschosse', esc(P.vg) + (+P.dg ? ` + ${P.dg} Dach- bzw. Attikageschoss` : '')], br && [ZH ? 'Gebäudehöhe' : 'Fassadenhöhe', f2(br.limH) + ' m'],
    ['Grenzabstand', `${f1(+P.gaK)} m${+P.gaG !== +P.gaK ? `, gross ${f1(+P.gaG)} m` : ''}${+P.mlzAb > 0 ? `; Mehrlängenzuschlag ab ${f0(+P.mlzAb)} m Fassadenlänge${+P.mlzMax ? `, höchstens ${f1(+P.mlzMax)} m` : ''}` : ''}${+P.mhzAb > 0 ? `; Mehrhöhenzuschlag ab ${f1(+P.mhzAb)} m Höhe` : ''}${P.p270 !== 'nein' ? '; ab 12 m Höhe rückwärtig und seitlich weiter hinten als 20 m zusätzlich die Mehrhöhe (PBG § 270 Abs. 2)' : ''}`],
    br && !br.useBL ? ['Strassenabstand', f1(+P.gaS) + ' m'] : ['Strasse', 'Baulinie'], +P.laengeMax > 0 && ['Gebäudelänge', 'höchstens ' + f0(+P.laengeMax) + ' m']]);
  if (a.typ === 'plan') return `<figure>${berPlan(BER_F[berFormat()].asp)}<figcaption>Schwarz Parzelle, grün gestrichelt Baubereich nach Grundabständen, rot Baukörper${(S.wg || []).length ? ', dunkelgrün statische Waldgrenze' : ''}${(S.wal || []).length || (S.wl || []).length ? ', grün lang gestrichelt Waldabstandslinie' : ''}${(S.gwr || []).length ? ', blau Gewässerraum' : ''}${(APP.chk || []).some(x => x.stufe === 'verstoss' && x.geo && x.geo.typ === 'seg') ? ', rote Linien zu knappe Abstände' : ''}. Norden oben.</figcaption></figure>`;
  if (a.typ === 'd3') { const d = ber3D(); return d ? `<figure><img src="${d}" alt="3D-Ansicht"><figcaption>Ansicht wie zuletzt im Reiter «3D-Volumen» eingestellt.</figcaption></figure>` : '<p class="note">3D-Ansicht noch nicht geöffnet.</p>'; }
  if (a.typ === 'kennzahlen') { const t = $('#kw table'); if (!t) return '<p class="note">Noch keine Kennwerte.</p>'; const c = t.cloneNode(true); c.className = 'bk'; c.querySelectorAll('a').forEach(x => x.replaceWith(...x.childNodes)); return c.outerHTML; }
  if (a.typ === 'pruefung') { if (!K || !K.n) return '<p class="note">Noch kein Baukörper.</p>';
    const liste = (v, hi) => `<p><b>${v.length ? `${v.length} ${v.length === 1 ? 'Verstoss' : 'Verstösse'}` : 'Alle geprüften Vorgaben sind eingehalten.'}</b>${hi ? ` ${hi} ${hi === 1 ? 'Hinweis' : 'Hinweise'}.` : ''}</p>${v.length ? `<ul class="bl">${v.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}`;
    const cols = APP.prj && APP.prj.versionen.length ? vglAuswerten().filter(c => c.a) : [];
    const jetzt = () => liste((APP.chk || []).filter(x => x.stufe === 'verstoss').map(x => `<b>${esc(x.name)}</b>: ${esc(x.text)}`), (APP.chk || []).filter(x => x.stufe === 'hinweis').length);
    const teil = cols.length ? cols.map(c => `<div class="ber-v"><h3>${esc(c.titel)}${c.sub ? ': ' + esc(c.sub) : ''}</h3>${berText(c.notiz)}${liste(c.a.verstoesse.map(esc), c.a.hinweise)}</div>`).join('') : jetzt();
    return `${teil}<p class="note">Geprüft: Grenz- und Strassenabstand mit Mehrlängenzuschlag, Baulinien und Waldabstand, Gebäudeabstand zwischen den eigenen Baukörpern, Höhe, Geschosszahl, Gebäudelänge, Attika und Ziffern. Nicht geprüft: Abstand zu Gebäuden auf Nachbarparzellen.</p>`; }
  if (a.typ === 'schnitte') { const ax = S.terrain ? schnittAchsen() : null; if (!ax) return ''; return [['Schnitt A–A, längs', ax.u], ['Schnitt B–B, quer', ax.v]].map(([t, u]) => `<figure>${schnittSVG(ax.o, u, t)}<figcaption>${esc(t)}${ax.k ? ' durch ' + esc(ax.k.name) : ''}. Grün: zulässige Höhe über dem gewachsenen Terrain.</figcaption></figure>`).join(''); }
  if (a.typ === 'wohnungen') { const whg = alleWohnungen(), sp = WO.spiegel(whg); if (!sp.n) return '<p class="note">Noch keine Wohnungen.</p>';
    let h = `<table class="bk"><thead><tr><th>Typ</th><th class="n">Anzahl</th><th class="n">Anteil</th><th class="n">Ø m²</th><th class="n">von–bis m²</th><th class="n">Summe m²</th></tr></thead><tbody>${sp.typen.map(t => `<tr><td>${f1(t.zi)} Zimmer</td><td class="n">${t.n}</td><td class="n">${f0(t.anteil * 100)} %</td><td class="n">${f0(t.mittel)}</td><td class="n">${f0(t.min)}–${f0(t.max)}</td><td class="n">${f0(t.A)}</td></tr>`).join('')}<tr class="sec"><td>Total</td><td class="n">${sp.n}</td><td class="n">100 %</td><td class="n">${f0(sp.mittel)}</td><td></td><td class="n">${f0(sp.A)}</td></tr></tbody></table><p class="note">Wohnfläche innerhalb der Wohnungstrennwände. Grundrisse im Anhang.</p>`;
    return h; }
  if (a.typ === 'grundrisse') { let h = ''; const gr = berCfg().grundriss || 'zimmer', fm = berFormat(), AW = BER_F[fm].px - 28, AH = {quer: 170, 169: 150, hoch: 256}[fm] - 8, GAP = 6, CAP = 9;
    for (const k of APP.modell.koerper) { if (k.fp.length < 3) continue; let g; try { g = grundriss(k); } catch (e) { continue; } const fs = g.floors.filter(x => x.fl || x.ugfl); if (!g.floors.some(x => x.fl)) continue;
      const svgs = fs.map(f => kbSVG('ber-g-' + k.id + '-' + f.idx, g.F, f.fl || f.ugfl, {empty: gr === 'ohne', zimmer: gr === 'zimmer', fenster: WG.lay.fen})), vb = (svgs[0].match(/viewBox="([^"]+)"/) || [0, '0 0 30 20'])[1].split(' ').map(Number);
      /* grösster Massstab, bei dem alle Geschosse auf eine Seite passen; sonst 1:200 über mehrere Seiten; nur ein einzelner zu grosser Grundriss wird stärker verkleinert */
      const passt = M => { const w = vb[2] * 1000 / M, hh = vb[3] * 1000 / M + CAP; return Math.floor((AW + GAP) / (w + GAP)) * Math.floor((AH - 8 + GAP) / (hh + GAP)); };
      let M = [100, 150, 200].find(m => passt(m) >= fs.length) || 200, frei = false; if (passt(M) < 1) { M = Math.ceil(Math.max(vb[2] * 1000 / AW, vb[3] * 1000 / (AH - 8 - CAP)) / 10) * 10; frei = true; }
      const w = (vb[2] * 1000 / M).toFixed(1), hh = (vb[3] * 1000 / M).toFixed(1);
      h += `<div class="ber-gk"><h3>${esc(k.name)} · Massstab 1:${M}${frei ? ' (auf Seitengrösse verkleinert)' : ''}</h3><div class="ber-g">${fs.map((f, n) => `<figure style="width:${w}mm">${svgs[n].replace(/style="[^"]*"/, `style="width:${w}mm;height:${hh}mm;max-height:none;background:#fff"`)}<figcaption>${esc(f.name)}${!f.fl ? `: Keller ${f0(f.ugfl.Akeller)} m²${f.ugfl.Awohn > 0.5 ? `, Wohn- oder Arbeitsräume ${f0(f.ugfl.Awohn)} m²` : ''}` : gr === 'ohne' ? '' : `: ${f.fl.units.length} Wohnungen${f.fl.units.length ? ` (${esc(WO.mixText(f.fl.units.map(u => u.soll)))} Zimmer)` : ''}`}</figcaption></figure>`).join('')}</div></div>`; }
    return h ? h + '<p class="note">Vorschlag zur Prüfung der Machbarkeit. Kellerflächen sind grau-beige dargestellt.</p>' : '<p class="note">Noch keine Grundrisse.</p>'; }
  if (a.typ === 'vergleich') { if (!APP.prj || !APP.prj.versionen.length) return '<p class="note">Noch keine gespeicherten Versionen.</p>'; renderVergleich(); const t = $('#vgl table.vgl'); if (!t) return ''; const c = t.cloneNode(true); c.className = 'bk bv'; c.querySelectorAll('a,.note').forEach(x => x.remove());
    const l = c.querySelector('tbody tr:last-child'); if (l) l.remove();
    c.querySelectorAll('tr').forEach(r => { while (r.children.length < 5) r.appendChild(document.createElement(r.parentNode.tagName === 'THEAD' ? 'th' : 'td')); });
    c.insertAdjacentHTML('afterbegin', '<colgroup><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:20%"></colgroup>');
    return c.outerHTML + '<p class="note">Fett ist der beste Wert der Zeile. Prüfung und Kommentare zu den Varianten im Anhang.</p>'; }
  if (a.typ === 'bild') return `<figure>${a.svg || `<img src="${a.src}" alt="">`}</figure>`;
  return '';
}
function berichtHTML() {
  const cfg = berCfg(), name = berName(), o = S.oereb || {}, heute = new Date().toLocaleDateString('de-CH', {day: 'numeric', month: 'long', year: 'numeric'}), v = APP.prj && APP.ver != null ? APP.prj.versionen.find(x => x.nr === APP.ver) : null;
  const parz = String(cfg.parzellen || '').trim() || (S.sel && S.sel.length ? S.sel.map(q => q.nr).filter(Boolean).join(', ') : S.parcel.nr || '');
  const SOLO = {zusammen: 1, plan: 1, schnitte: 1, vergleich: 1, pruefung: 1};
  const fuss = `<div class="ber-fuss"><span>${heute}</span><img src="assets/kekka-logo.png" alt="kekka"></div>`;
  const inhalt = a => { try { return berInhalt(a); } catch (e) { console.error(e); return `<p class="note">Abschnitt nicht darstellbar: ${esc(e.message)}</p>`; } };
  const seiten = []; let offen = null;
  const neu = (a, titel) => { offen = {titel, body: '', solo: !!SOLO[a.typ]}; seiten.push(offen); };
  const teil = (a, anhang) => { const frisch = !offen || offen.solo || SOLO[a.typ] || a.neu || anhang; if (frisch) neu(a, (anhang ? 'Anhang: ' : '') + a.titel);
    offen.body += `<section class="ber-s t-${a.typ}">${frisch ? '' : `<h3>${esc(a.titel)}</h3>`}${berText(a.text)}${inhalt(a)}</section>`; };
  let html = '';
  const tit = cfg.abschnitte.find(a => a.typ === 'titel' && a.an);
  if (tit) { const d = cfg.titelbild || ber3D(), auf = String(cfg.auftraggeber || '').trim();
    html += `<div class="seite voll">${d ? `<img class="ber-tb" src="${d}" alt="">` : '<div class="ber-tb"></div>'}<div class="ber-tk"><div><h1>${esc(name)}</h1></div><div class="u">${esc(cfg.titel || 'Volumenstudie')}<span>${esc([/[,+]/.test(parz) ? 'Parzellen' : 'Parzelle', parz].join(' ') + (o.gemeinde ? ', ' + o.gemeinde : ''))}</span></div>${auf ? `<div class="a">für ${esc(auf)}</div>` : ''}${String(tit.text || '').trim() ? `<div>${esc(tit.text).replace(/\n/g, '<br>')}</div>` : ''}</div>
      <div class="ber-tm">${[cfg.verfasser, heute, v ? `Version ${v.nr}: ${v.name}` : ''].filter(Boolean).map(esc).join('<br>')}</div><div class="ber-tl"><img src="assets/kekka-logo.png" alt="kekka"></div></div>`; }
  for (const a of cfg.abschnitte) if (a.an && !a.anhang && a.typ !== 'titel') teil(a, false);
  const blatt = p => `<div class="seite"><table class="ber"><thead><tr><td><div class="ber-kopf">${esc(p.titel)}</div></td></tr></thead><tbody><tr><td>${p.body}</td></tr></tbody><tfoot><tr><td></td></tr></tfoot></table>${fuss}</div>`;
  html += seiten.map(blatt).join('');
  const anh = cfg.abschnitte.filter(a => a.an && a.anhang && a.typ !== 'titel');
  if (anh.length) { seiten.length = 0; offen = null; anh.forEach(a => teil(a, true)); html += `<div class="seite voll teiler"><h1>Anhang</h1></div>` + seiten.map(blatt).join(''); }
  return html + `<div class="ber-fix"><span>${heute}</span><img src="assets/kekka-logo.png" alt="kekka"></div>`;
}

/* ---------- Editor und Vorschau ---------- */
function renderBericht() {
  const el = $('#ber'); if (!el) return;
  if (!S.parcel) { el.innerHTML = '<p class="note pad">Noch keine Parzelle geladen.</p>'; return; }
  const cfg = berCfg();
  el.innerHTML = `<div id="ber-ed"><div class="row"><button class="btn acc" id="ber-pdf">PDF erstellen</button></div><p class="note">Öffnet den Druckdialog des Browsers. Dort als Ziel «Als PDF speichern» wählen, Format A4.${APP.prj ? '' : ' Ohne Projekt bleiben die Einstellungen nur bis zum Neuladen.'}</p>
    <label class="f"><span>Überschrift</span><input data-bg="titel" value="${esc(cfg.titel || '')}"></label><label class="f"><span>Format</span><select data-bg="format"><option value="quer">A4 quer</option><option value="169" ${cfg.format === '169' ? 'selected' : ''}>Präsentation 16:9</option><option value="hoch" ${cfg.format === 'hoch' ? 'selected' : ''}>A4 hoch</option></select></label>
    <label class="f"><span>Grundrisse</span><select data-bg="grundriss"><option value="zimmer">mit Wohnungsaufteilung und Zimmern</option><option value="whg" ${cfg.grundriss === 'whg' ? 'selected' : ''}>mit Wohnungsaufteilung</option><option value="ohne" ${cfg.grundriss === 'ohne' ? 'selected' : ''}>ohne Aufteilung</option></select></label>
    <label class="f"><span>Verfasser</span><input data-bg="verfasser" value="${esc(cfg.verfasser || '')}" placeholder="z. B. kekka, Name"></label>
    <label class="f"><span>Auftraggeber</span><input data-bg="auftraggeber" value="${esc(cfg.auftraggeber || '')}" placeholder="erscheint auf dem Titelblatt"></label>
    <label class="f"><span>Parzellen</span><input data-bg="parzellen" value="${esc(cfg.parzellen || '')}" placeholder="${esc(S.sel && S.sel.length ? S.sel.map(q => q.nr).filter(Boolean).join(', ') : S.parcel.nr || '')}"></label>
    <div class="row" style="align-items:center"><span class="note">Titelbild: ${cfg.titelbild ? 'eigenes Bild' : '3D-Ansicht'}</span><label class="btn">Bild wählen<input type="file" id="ber-tbild" accept="image/*" hidden></label>${cfg.titelbild ? '<button class="btn" id="ber-tbild-3d">3D-Ansicht verwenden</button>' : ''}</div>
    ${APP.prj && APP.prj.versionen.length ? `<h2>Kommentare zu den Varianten</h2>${APP.prj.versionen.slice().reverse().map(x => `<label class="f bkom"><span>Version ${x.nr}: ${esc(x.name)}</span><textarea data-vn="${x.nr}" rows="2" placeholder="Kommentar, erscheint im Anhang">${esc(x.notiz || '')}</textarea></label>`).join('')}` : ''}
    <h2>Abschnitte</h2>${cfg.abschnitte.map((a, i) => `<div class="bs${a.an ? '' : ' aus'}" data-id="${esc(a.id)}"><div class="bsk"><input type="checkbox" data-bf="an" ${a.an ? 'checked' : ''} title="Im Bericht zeigen"><input class="inp" data-bf="titel" value="${esc(a.titel)}" aria-label="Titel des Abschnitts"><button class="btn" data-ba="up" ${i ? '' : 'disabled'} title="nach oben">↑</button><button class="btn" data-ba="down" ${i < cfg.abschnitte.length - 1 ? '' : 'disabled'} title="nach unten">↓</button>${a.typ === 'text' || a.typ === 'bild' ? '<button class="btn" data-ba="del" title="Abschnitt löschen">✕</button>' : ''}</div>
      <div class="note">${esc(BER_ART[a.typ] || '')}${a.typ === 'titel' ? '' : ` · <label><input type="checkbox" data-bf="neu" ${a.neu ? 'checked' : ''}> eigene Seite</label> · <label><input type="checkbox" data-bf="anhang" ${a.anhang ? 'checked' : ''}> im Anhang</label>`}</div>
      <textarea data-bf="text" rows="${a.typ === 'text' ? 5 : 2}" placeholder="${a.typ === 'text' ? 'Text' : 'Text zu diesem Abschnitt (freiwillig)'}">${esc(a.text || '')}</textarea></div>`).join('')}
    <div class="row"><button class="btn" id="ber-text">+ Textabschnitt</button><label class="btn">+ Bild aus Datei<input type="file" id="ber-file" accept="image/*" hidden></label></div>
    <p class="note">Bilder aus der App: im Reiter «Plan» oder «3D-Volumen» den Ausschnitt einstellen und «In Bericht» drücken.</p>
    <div class="row"><button class="btn" id="ber-reset">Standard wiederherstellen</button></div></div><div id="ber-prev"><div class="blatt f-${berFormat()}">${berichtHTML()}</div></div>`;
  berZoom();
}
/* Vorschau massstäblich auf die verfügbare Breite verkleinern */
function berZoom() { const p = $('#ber-prev'), b = p && p.querySelector('.blatt'); if (!b) return; const w = BER_F[berFormat()].px * 96 / 25.4; b.style.zoom = Math.min(1, Math.max(0.3, (p.clientWidth - 44) / w)).toFixed(3); }
function berVorschau() { const b = $('#ber-prev .blatt'); if (b) { b.className = 'blatt f-' + berFormat(); b.innerHTML = berichtHTML(); berZoom(); } }
function berichtDrucken() {
  let root = $('#print-root'); if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  let st = $('#print-style'); if (!st) { st = document.createElement('style'); st.id = 'print-style'; document.head.appendChild(st); }
  const f = berFormat(); root.className = 'f-' + f;
  st.textContent = `@page{size:${BER_F[f].size};margin:7mm 0 0 0;@top-right{content:counter(page);font:8pt Inter,Arial,sans-serif;color:#666;padding-right:8mm;vertical-align:bottom}}@page voll{margin:0;@top-right{content:none}}`;
  root.innerHTML = berichtHTML(); document.body.classList.add('printing');
  const titel = document.title; document.title = dateiname('bericht', 'pdf').replace(/\.pdf$/, '');
  const fertig = () => { document.body.classList.remove('printing'); document.title = titel; removeEventListener('afterprint', fertig); };
  addEventListener('afterprint', fertig);
  const imgs = [...root.querySelectorAll('img')]; Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 50));
}
(function () {
  const el = $('#ber'); if (!el) return;
  const find = t => { const b = t.closest('.bs'); return b ? berCfg().abschnitte.find(a => a.id === b.dataset.id) : null; };
  let tm = 0; const spaeter = () => { clearTimeout(tm); tm = setTimeout(berVorschau, 350); };
  el.addEventListener('input', e => { const t = e.target, cfg = berCfg();
    if (t.dataset.vn) { const x = APP.prj && APP.prj.versionen.find(y => y.nr === +t.dataset.vn); if (x) { x.notiz = t.value; berSichern(); spaeter(); } return; }
    if (t.dataset.bg) { cfg[t.dataset.bg] = t.value; berSichern(); return t.tagName === 'SELECT' ? berVorschau() : spaeter(); }
    const a = find(t); if (!a || !t.dataset.bf || t.type === 'checkbox') return; a[t.dataset.bf] = t.value; berSichern(); spaeter(); });
  el.addEventListener('change', e => { const t = e.target;
    if (t.id === 'ber-tbild' && t.files[0]) { const f = t.files[0]; if (f.size > 6e6) return status('Bild zu gross (höchstens 6 MB).', true); const rd = new FileReader(); rd.onload = () => { berCfg().titelbild = rd.result; berSichern(); renderBericht(); }; rd.readAsDataURL(f); return; }
    if (t.id === 'ber-file' && t.files[0]) { const f = t.files[0]; if (f.size > 6e6) return status('Bild zu gross (höchstens 6 MB).', true); const rd = new FileReader(); rd.onload = () => { berCfg().abschnitte.push({id: berId(), typ: 'bild', an: true, titel: f.name.replace(/\.[^.]+$/, ''), text: '', src: rd.result}); berSichern(); renderBericht(); }; rd.readAsDataURL(f); return; }
    const a = find(t); if (!a || t.type !== 'checkbox') return; a[t.dataset.bf] = t.checked; berSichern(); if (t.dataset.bf === 'an') t.closest('.bs').classList.toggle('aus', !t.checked); berVorschau(); });
  el.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const cfg = berCfg();
    if (t.id === 'ber-pdf') return berichtDrucken();
    if (t.id === 'ber-tbild-3d') { delete cfg.titelbild; berSichern(); return renderBericht(); }
    if (t.id === 'ber-text') { cfg.abschnitte.push({id: berId(), typ: 'text', an: true, titel: 'Neuer Abschnitt', text: ''}); berSichern(); return renderBericht(); }
    if (t.id === 'ber-reset') { if (!confirm('Abschnitte, Texte und aufgenommene Bilder des Berichts zurücksetzen?')) return; if (APP.prj) APP.prj.bericht = berStandard(); else BER.frei = berStandard(); berSichern(); return renderBericht(); }
    const a = find(t); if (!a || !t.dataset.ba) return; const i = cfg.abschnitte.indexOf(a);
    if (t.dataset.ba === 'del') { if (!confirm(`Abschnitt «${a.titel}» löschen?`)) return; cfg.abschnitte.splice(i, 1); }
    else { const j = i + (t.dataset.ba === 'up' ? -1 : 1); if (j < 0 || j >= cfg.abschnitte.length) return; cfg.abschnitte.splice(i, 1); cfg.abschnitte.splice(j, 0, a); }
    berSichern(); renderBericht(); });
  const b3 = $('#b-ber3d'), bp = $('#ed-ber'); if (b3) b3.addEventListener('click', ber3DAufnehmen); if (bp) bp.addEventListener('click', berPlanAufnehmen);
})();
