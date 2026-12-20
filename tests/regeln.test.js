// Regeltests ohne Abhängigkeiten: node tests/regeln.test.js
// Prüft die Regeldaten (Quelle, Artikel, Status je Regel) und rechnet bekannte Fälle nach.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = {window: {}}; vm.createContext(ctx);
const dir = path.join(__dirname, '..', 'rules');
for (const k of fs.readdirSync(dir)) for (const f of fs.readdirSync(path.join(dir, k)).sort()) vm.runInContext(fs.readFileSync(path.join(dir, k, f), 'utf8'), ctx);
const R = ctx.window.VS_RULES; let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FEHLER  ' + name); } };
const ST = ['gesichert', 'auslegung', 'pruefen'];
for (const [kt, K] of Object.entries(R.kantone)) for (const [k, r] of Object.entries(K.regeln)) { t(`${kt}.${k} hat Artikel`, !!r.art); t(`${kt}.${k} hat gültigen Status`, ST.includes(r.status)); }
for (const [bfs, G] of Object.entries(R.gemeinden)) {
  t(`${bfs} hat Erlass und Quelle`, !!G.erlass && !!G.url);
  t(`${bfs} Kanton bekannt`, !!R.kantone[G.kanton]);
  for (const [k, r] of Object.entries(G.allgemein)) { t(`${bfs}.${k} hat Artikel`, !!r.art); t(`${bfs}.${k} hat Status`, ST.includes(r.status)); }
  for (const [g, Gr] of Object.entries(G.gruppen || {})) for (const [k, r] of Object.entries(Gr)) { t(`${bfs}.${g}.${k} hat Artikel und Titel`, !!r.art && !!r.titel); t(`${bfs}.${g}.${k} hat Status`, ST.includes(r.status)); }
  for (const [z, Z] of Object.entries(G.zonen)) {
    for (const k of Object.keys(Z).filter(k => !k.startsWith('_'))) { t(`${bfs}.${z}.${k} hat Artikel`, !!((Z._artK && Z._artK[k]) || Z._art || G.zonenArt[k])); t(`${bfs}.${z}.${k} hat Titel`, !!G.zonenTitel[k]); }
    if (G.gruppen) t(`${bfs}.${z} gehört zu einer Zonenart`, !!G.gruppen[Z._gruppe]);
    for (const r of [...(Z._regeln || []), ...Object.values(Z._varianten || {}).flatMap(v => v._regeln || [])]) t(`${bfs}.${z} Zusatzregel hat Artikel und Status`, !!r.art && !!r.titel && ST.includes(r.status));
    for (const k of Z._pruefen || []) t(`${bfs}.${z}: zu prüfender Wert ${k} existiert`, k in Z);
  }
  if (G.areal) { for (const z of Object.keys(G.areal.zonen)) t(`${bfs} Arealüberbauung: Zone ${z} bekannt`, !!G.zonen[z]); for (const r of G.areal.regeln) t(`${bfs} Arealregel hat Artikel und Status`, !!r.art && ST.includes(r.status)); }
  for (const u of G.ueberlagerungen || []) t(`${bfs} Überlagerung ${u.muster} hat Artikel und gültiges Muster`, !!u.art && !!u.titel && !!new RegExp(u.muster, 'i'));
  const RV = G.revision; if (RV) {
    for (const [k, r] of Object.entries(RV.allgemein || {})) t(`${bfs} Revision ${k} hat Artikel und Status`, !!r.art && !!r.titel && ST.includes(r.status));
    for (const [g, Gr] of Object.entries(RV.gruppen || {})) { t(`${bfs} Revision: Zonenart ${g} bekannt`, !!G.gruppen[g]); for (const [k, r] of Object.entries(Gr)) t(`${bfs} Revision ${g}.${k} hat Artikel und Status`, !!r.art && !!r.titel && ST.includes(r.status)); }
    for (const [z, Z] of Object.entries(RV.zonen || {})) { t(`${bfs} Revision ${z} gehört zu einer Zonenart`, !!G.gruppen[Z._gruppe]);
      for (const k of Object.keys(Z).filter(k => !k.startsWith('_'))) t(`${bfs} Revision ${z}.${k} hat Artikel und Titel`, !!((Z._artK && Z._artK[k]) || Z._art || RV.zonenArt[k] || G.zonenArt[k]) && !!(RV.zonenTitel[k] || G.zonenTitel[k])); }
    if (RV.areal) for (const z of Object.keys(RV.areal.zonen)) t(`${bfs} Revision Arealüberbauung: Zone ${z} bekannt`, !!RV.zonen[z]);
  }
}
// Stadt Zürich, BZO 2016, Art. 13 Abs. 1: Werte der Tabelle
const Z = R.gemeinden[261];
const tab = {W2bI: [2, 9, .40], W2bII: [2, 9, .40], W2bIII: [2, 9, .45], W2: [2, 9, .60], W3: [3, 9.5, .90], W4b: [4, 12.5, 1.05], W4: [4, 12.5, 1.20], W5: [5, 15.5, 1.65], W6: [6, 18.5, 2.05]};
for (const [z, [vg, h, az]] of Object.entries(tab)) t(`Zürich ${z}: ${vg} VG, ${h} m, AZ ${az}`, Z.zonen[z].vg === vg && Z.zonen[z].maxH === h && Math.abs(Z.zonen[z].zifferVal - az) < 1e-9);
t('Zürich Grundgrenzabstand 5 m in Wohnzonen (Art. 13)', Z.gruppen.wohn.gaK.v === 5);
t('Zürich Strassenabstand 6 m (Art. 12)', Z.allgemein.gaS.v === 6);
// Art. 13 Abs. 1: Gebäudelänge nur W2bI (25 m) und W2bII (20 m), Überbauungsziffer nur W2b
t('Zürich W2b: Gebäudelänge 25 / 20 / keine', Z.zonen.W2bI.laengeMax === 25 && Z.zonen.W2bII.laengeMax === 20 && !('laengeMax' in Z.zonen.W2bIII));
t('Zürich W2b: Überbauungsziffer 22 / 22 / 25 %', Z.zonen.W2bI.uez === .22 && Z.zonen.W2bII.uez === .22 && Z.zonen.W2bIII.uez === .25 && !('uez' in Z.zonen.W2));
t('Zürich: EG höchstens 1 m über Boden nur W3 bis W6 (Art. 13 Abs. 3)', ['W3', 'W4b', 'W4', 'W5', 'W6'].every(z => Z.zonen[z].egMax === 1) && ['W2', 'W2bI', 'Z5'].every(z => !('egMax' in Z.zonen[z])));
// Art. 18, 19, 24a, 24g, 24l, 24o, 30: übrige Bauzonen
const tab2 = {Z5: [5, 19, 2.0], Z6: [6, 22, 2.3], Z7: [7, 25, 2.6], Oe2: [2, 8.5, .65], Oe3: [3, 12, .90], Oe4: [4, 15.5, 1.30], Oe5: [5, 19, 1.70], K2: [2, 7.5, .60], K3: [3, 10.5, .90], K4: [4, 13.5, 1.30], K5: [5, 16.5, 1.70]};
for (const [z, [vg, h, az]] of Object.entries(tab2)) t(`Zürich ${z}: ${vg} VG, ${h} m, AZ ${az}`, Z.zonen[z].vg === vg && Z.zonen[z].maxH === h && Math.abs(Z.zonen[z].zifferVal - az) < 1e-9 && Z.zonen[z].gaK === (['K2', 'K3'].includes(z) ? 5 : 3.5));
t('Zürich IG I bis III: Baumassenziffer 12, 25 m, kein Dachgeschoss', ['IGI', 'IGII', 'IGIII'].every(z => Z.zonen[z].ziffer === 'BMZ' && Z.zonen[z].zifferVal === 12 && Z.zonen[z].maxH === 25 && Z.zonen[z].dg === 0));
t('Zürich Oe6 mit Baumassenziffer 12, Oe7 ohne Ziffer', Z.zonen.Oe6.ziffer === 'BMZ' && Z.zonen.Oe6.zifferVal === 12 && Z.zonen.Oe7.ziffer === 'none');
const q = {'QI/3': 11.5, 'QI/4': 14.7, 'QI/5': 18, 'QI/6': 21.5, 'QI/7': 25, 'QII/3': 11.5, 'QII/4': 14.7, 'QIII/3': 11.5, 'QIII/4': 14.7, 'QIII/5': 18};
for (const [z, h] of Object.entries(q)) t(`Zürich ${z}: Gebäudehöhe ${h} m, Firsthöhe 5 m, Grenzabstand 3.5 m`, Z.zonen[z].maxH === h && Z.zonen[z].firstH === 5 && Z.zonen[z].gaK === 3.5 && Z.zonen[z].vg === +z.slice(-1) && Z.zonen[z].dg === (z.startsWith('QII/') ? 1 : 2));
t('Zürich Kernzone: Mehrlängenzuschlag nur K2 (10 m) und K3 (11 m)', Z.zonen.K2.mlzMax === 10 && Z.zonen.K3.mlzMax === 11 && Z.zonen.K2.mlzAb === 12 && !('mlzAb' in Z.zonen.K4) && !('mlzAb' in Z.zonen.K5));
// Arealüberbauung Art. 8 Abs. 5 und 6
t('Zürich Arealüberbauung: Geschosse und Höhen', Z.areal.minFlaeche === 6000 && Z.areal.zonen.W2.vg === 3 && Z.areal.zonen.W3.vg === 4 && Z.areal.zonen.W3.maxH === 12.5 && Z.areal.zonen.W4b.vg === 5 && Z.areal.zonen.W4b.maxH === 15.5 && Z.areal.zonen.W4.vg === 7 && Z.areal.zonen.W4.maxH === 25 && !Z.areal.zonen.W2bI);
// Mehrlängenzuschlag Art. 14: ab 12 m ein Drittel, W4 höchstens 11 m
const mlz = (L, zone) => Math.min(Z.zonen[zone].mlzMax, Z.gruppen.wohn.gaK.v + Math.max(0, L - Z.gruppen.wohn.mlzAb.v) * Z.gruppen.wohn.mlzFaktor.v);
t('MLZ W3, Fassade 12 m: 5 m', Math.abs(mlz(12, 'W3') - 5) < 1e-9);
t('MLZ W3, Fassade 21 m: 8 m', Math.abs(mlz(21, 'W3') - 8) < 1e-9);
t('MLZ W4, Fassade 40 m: höchstens 11 m', Math.abs(mlz(40, 'W4') - 11) < 1e-9);
// Referenzfall WI2432 (Baurechtsstudie HLS, 17.08.2026): 956 m², W4 nach Revision, AZ 120 % ergibt 1'147 m² aGF, DG höchstens 287 m²
const W4r = Z.revision.zonen.W4;
t('WI2432: aGF max. 1147 m²', Math.floor(956 * W4r.zifferVal) === 1147);
t('WI2432: DG max. 287 m² (25 % der aGF)', Math.round(956 * W4r.zifferVal * W4r.dgAnteil) === 287);
t('WI2432: Grünfläche min. 430 m² (45 %)', Math.round(956 * W4r.gruenZ) === 430);

// --- Übersetzung der Regeldaten in Zonenvorgaben (src/regeln/zonen.js) ---
const zc = {window: ctx.window, S: {bzoStand: 'geltend', bauweise: 'regel', oereb: null, parcel: null}, localStorage: {getItem: () => null}, f1: v => v.toFixed(1), f2: v => v.toFixed(2)}; vm.createContext(zc);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'regeln', 'zonen.js'), 'utf8'), zc);
const rz = (txt, s = {}) => { Object.assign(zc.S, {bzoStand: 'geltend', bauweise: 'regel', oereb: null, parcel: null}, s); return vm.runInContext(`libZone(261, ${JSON.stringify(txt)})`, zc); };
const oe = z => `siehe gültige Bau- und Zonenordnung der Stadt Zürich (${z})`;
{ const r = rz(oe('W3')).p;
  t('W3: fassadenbündige Attikateile auf einem Drittel der Fassade aus der BZO (Art. 7a Abs. 1 mit PBG § 292)', Math.abs(r.attikaBuendig - 1 / 3) < 0.01 && rz(oe('W3')).rules.some(x => /Art\. 7a Abs\. 1/.test(x.art) && /Drittel/.test(x.titel)));
  t('W3: Wohnzonenwerte', r.vg === 3 && r.maxH === 9.5 && r.zifferVal === .9 && r.gaK === 5 && r.gaG === 5 && r.mlzAb === 12 && r.mlzMax === 10 && r.egMax === 1 && r.gaRed === 1 && r.ug === 0 && r.roof === 'attika' && r.dgRegel === 'ueberschuss');
  t('W3: keine Gebäudelängenbeschränkung, keine Überbauungsziffer', r.laengeMax === 0 && r.uez === 0); }
{ const r = rz(oe('W2')).p; t('W2: keine EG-Ansetzung von 1 m, ein anrechenbares Untergeschoss', r.egMax === 0 && r.ug === 1 && r.maxH === 9); }
{ const r = rz(oe('W2bII')); t('W2bII: Gebäudelänge 20 m, ÜZ 22 %, nichts mehr zu prüfen an diesen Werten', r.p.laengeMax === 20 && r.p.uez === .22 && !r.rules.some(x => x.ebene === 'Zone W2bII' && x.status !== 'gesichert')); }
{ const r = rz(oe('Z6')); t('Z6: 3.5 m Grenzabstand, kein Mehrlängenzuschlag, ein Grundabstand in der Regelliste', r.p.gaK === 3.5 && r.p.mlzAb === 0 && r.p.zifferVal === 2.3 && r.p.egMax === 0 && r.rules.filter(x => x.key === 'gaK').length === 1 && r.art.gaK === 'Art. 18 Abs. 1'); }
{ const r = rz(oe('IG I')); t('IG I: Baumassenziffer, Flachdach, Hinweis Handel 50 %', r && r.code === 'IGI' && r.p.ziffer === 'BMZ' && r.p.zifferVal === 12 && r.p.roof === 'flach' && r.p.dg === 0 && r.rules.some(x => x.wert === '50 %')); }
{ const r = rz(oe('QI/5a')); t('QI/5a: 5 VG, 18 m, keine Ziffer, Gebiet a mit 20 m Bautiefe als Regel', r && r.code === 'QI/5a' && r.p.vg === 5 && r.p.maxH === 18 && r.p.ziffer === 'none' && r.p.firstH === 5 && r.p.dg === 2 && r.p.roof === 'sattel' && r.p.gaK === 3.5 && r.rules.some(x => x.wert === '20 m'));
  const b = rz(oe('QI/4b')); t('QI/4b: hofseitige Baubegrenzung 12 m', b && b.code === 'QI/4b' && b.p.tiefeMax === 12 && b.p.maxH === 14.7 && b.art.tiefeMax === 'Art. 24g Abs. 5 lit. b'); }
{ const r = rz(oe('Oe3F')); t('Oe3F: Oe3 mit Freiflächenziffer 60 % als Hinweis', r && r.code === 'Oe3f' && r.p.vg === 3 && r.p.maxH === 12 && r.p.ug === 2 && r.rules.some(x => x.wert === '60 %')); }
{ const r = rz(oe('K')); t('Kernzone ohne Baubereich: Werte als zu prüfen markiert', r && r.p.ziffer === 'none' && r.check.some(x => /Kernzonenplan/.test(x.titel)) && r.rules.find(x => x.key === 'vg').status === 'pruefen');
  const k3 = rz('(K3)').p; t('K3: Mehrlängenzuschlag bis 11 m, EG bis 1.5 m, Satteldach', k3.mlzAb === 12 && k3.mlzMax === 11 && k3.egMax === 1.5 && k3.roof === 'sattel' && k3.gaK === 5); }
{ const r = rz(oe('W4'), {bzoStand: 'revision'}); t('Revision W4: 13.5 m, kein Mehrlängenzuschlag, Grenzabstand bleibt 5 m, keine Herabsetzung, Strassenabstand 3.5 m', r.p.maxH === 13.5 && r.p.mlzAb === 0 && r.p.gaK === 5 && r.p.gaG === 5 && r.p.egMax === 1.5 && r.p.gaRed === 0 && r.p.dgAnteil === .25 && r.p.gruenZ === .45 && r.p.gaS === 3.5 && r.p.mlzMax === 0 && /E-BZO/.test(r.src) && r.art.maxH === 'E-BZO Art. 62');
  t('Subsidiarität: Revision zeigt kantonales Recht der harmonisierten Fassung, geltende BZO das Übergangsrecht', r.rules.some(x => x.ebene === 'Kanton' && x.art === 'PBG § 275 Abs. 4, § 280 Abs. 2') && !r.rules.some(x => /Übergangsrecht\)$/.test(x.art) && x.ebene === 'Kanton' && /§ 281/.test(x.art)) && rz(oe('W4')).rules.some(x => x.ebene === 'Kanton' && /§ 281 Abs. 1 lit. b/.test(x.art)));
  t('Subsidiarität: wo die BZO schweigt, bleibt der kantonale Wert (Firsthöhe 7 m, Waldabstand 30 m); wo sie regelt, ersetzt sie ihn (QI Firsthöhe 5 m)', rz(oe('W4')).p.firstH === 7 && rz(oe('W4')).p.waldAbstand === 30 && rz(oe('QI/5a')).p.firstH === 5 && rz(oe('W4')).p.dgRegel === 'ueberschuss');
  t('Revision W4: jede Rechenregel nur einmal in der Liste', ['gaK', 'gaS', 'mlzAb', 'maxH', 'egMax'].every(k => r.rules.filter(x => x.key === k).length === 1));
  const tabR = {W2bI: [2, 10, .40, .60], W2: [2, 10, .60, .50], W3: [3, 10.5, .90, .50], W4b: [4, 13.5, 1.05, .50], W5b: [5, 16.5, 1.35, .45], W5c: [5, 16.5, 1.50, .45], W5: [5, 16.5, 1.65, .40], W6: [6, 19.5, 2.05, .30], Z6b: [6, 23, 2.0, .25], Z6: [6, 23, 2.3, .25], Z7b: [7, 25, 2.6, .20], Z7: [7, 25, 2.9, .20]};
  for (const [z, [vg, h, az, gz]] of Object.entries(tabR)) { const x = rz(oe(z), {bzoStand: 'revision'}); t(`Revision ${z}: ${vg} VG, ${h} m, AZ ${az}, Grünflächenziffer ${gz}`, x && x.code === z && x.p.vg === vg && x.p.maxH === h && Math.abs(x.p.zifferVal - az) < 1e-9 && x.p.gruenZ === gz && x.p.mlzAb === 0); }
  t('Revision Z6: kein anrechenbares Untergeschoss, 3.5 m Grenzabstand', (() => { const x = rz(oe('Z6'), {bzoStand: 'revision'}).p; return x.ug === 0 && x.gaK === 3.5; })());
  t('Geltende BZO kennt W5b nicht', rz(oe('W5b')) === null || rz(oe('W5b')).code !== 'W5b');
  const g = rz(oe('QI/5a'), {bzoStand: 'revision'}); t('Revision Quartiererhaltungszone nicht erfasst: geltende Werte mit Hinweis', g.p.maxH === 18 && g.p.gaS === 6 && /noch nicht erfasst/.test(g.check[0].titel));
  const a = rz(oe('W4'), {bzoStand: 'revision', bauweise: 'areal', parcel: {area: 5000}}); t('Revision Arealüberbauung W4: 7 VG, 25 m, AZ 150 % mit Dachgeschoss, ab 4000 m²', a.areal && a.p.vg === 7 && a.p.maxH === 25 && a.p.zifferVal === 1.5 && a.p.dgRegel === 'faktor' && a.p.dgAnteil === 0 && !a.check.some(x => /mindestens 4000/.test(x.titel)));
  t('Revision Arealüberbauung W2: nicht zulässig', !rz(oe('W2'), {bzoStand: 'revision', bauweise: 'areal'}).areal); }
// Arealüberbauung: W4 mit 7 VG, 25 m, AZ 120 % + 30 % + 10 % = 160 %, Dachgeschoss voll angerechnet
{ const r = rz(oe('W4'), {bauweise: 'areal', parcel: {area: 11513}}); t('Arealüberbauung W4: 7 VG, 25 m, AZ 160 %, UG zulässig', r.areal && r.p.vg === 7 && r.p.maxH === 25 && Math.abs(r.p.zifferVal - 1.6) < 1e-9 && r.p.dgRegel === 'faktor' && r.p.dgFactor === 1 && r.p.ug === 1 && r.p.gaK === 5 && r.p.mlzAb === 12 && r.p.gebAbst === 7 && !r.check.some(x => /mindestens 6000/.test(x.titel)));
  const w3 = rz(oe('W3'), {bauweise: 'areal', parcel: {area: 956}}); t('Arealüberbauung W3: 4 VG, 12.5 m, AZ 130 %, Hinweis auf zu kleine Parzelle', w3.p.vg === 4 && w3.p.maxH === 12.5 && Math.abs(w3.p.zifferVal - 1.3) < 1e-9 && /956 m²/.test(w3.check[0].titel));
  const b = rz(oe('W2bI'), {bauweise: 'areal'}); t('Arealüberbauung in W2b nicht zulässig: Regelbauweise mit Hinweis', !b.areal && b.p.vg === 2 && /nicht zulässig/.test(b.check[0].titel)); }
// Überlagerungen aus dem ÖREB-Kataster
{ const r = rz(oe('Z6'), {oereb: {bfs: 261, over: [{txt: 'Hochhäuser'}, {txt: 'Gestaltungsplanpflicht'}, {txt: 'Erdgeschossnutzung'}], pending: []}});
  t('Überlagerungen: Hochhausgebiet, Gestaltungsplanpflicht, Erdgeschossnutzung auf der Prüfliste', ['Art. 9', 'Art. 4', 'Art. 6a'].every(a => r.check.some(x => x.art === a)) && !r.check.some(x => /geht|gehen der BZO vor/.test(x.titel)));
  const pe = {oereb: {bfs: 261, over: [], pending: [{txt: 'Hochhäuser'}]}};
  t('Vorwirkung nicht beachtet: aufgelegte Überlagerung erscheint nur beim BZO-Stand Revision', !rz(oe('Z6'), pe).check.some(x => x.art === 'Art. 9') && rz(oe('Z6'), {...pe, bzoStand: 'revision'}).check.some(x => x.art === 'Art. 9'));
  t('Ohne Überlagerung kein Hinweis', !rz(oe('Z6')).check.some(x => x.art === 'Art. 9')); }
console.log(`${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
