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
  for (const [z, Z] of Object.entries(G.zonen)) for (const k of Object.keys(Z).filter(k => !k.startsWith('_'))) t(`${bfs}.${z}.${k} hat Artikel`, !!(Z._art || G.zonenArt[k]));
  if (G.revision && G.revision.zonen) for (const [z, Z] of Object.entries(G.revision.zonen)) for (const k of Object.keys(Z).filter(k => !k.startsWith('_'))) t(`${bfs} Revision ${z}.${k} hat Artikel`, !!(G.revision.zonenArt[k] || G.zonenArt[k]));
}
// Stadt Zürich, BZO 2016, Art. 13 Abs. 1: Werte der Tabelle
const Z = R.gemeinden[261];
const tab = {W2bI: [2, 9, .40], W2bII: [2, 9, .40], W2bIII: [2, 9, .45], W2: [2, 9, .60], W3: [3, 9.5, .90], W4b: [4, 12.5, 1.05], W4: [4, 12.5, 1.20], W5: [5, 15.5, 1.65], W6: [6, 18.5, 2.05]};
for (const [z, [vg, h, az]] of Object.entries(tab)) t(`Zürich ${z}: ${vg} VG, ${h} m, AZ ${az}`, Z.zonen[z].vg === vg && Z.zonen[z].maxH === h && Math.abs(Z.zonen[z].zifferVal - az) < 1e-9);
t('Zürich Grundgrenzabstand 5 m (Art. 13)', Z.allgemein.gaK.v === 5);
t('Zürich Strassenabstand 6 m (Art. 12)', Z.allgemein.gaS.v === 6);
// Mehrlängenzuschlag Art. 14: ab 12 m ein Drittel, W4 höchstens 11 m
const mlz = (L, zone) => Math.min(Z.zonen[zone].mlzMax, Z.allgemein.gaK.v + Math.max(0, L - Z.allgemein.mlzAb.v) * Z.allgemein.mlzFaktor.v);
t('MLZ W3, Fassade 12 m: 5 m', Math.abs(mlz(12, 'W3') - 5) < 1e-9);
t('MLZ W3, Fassade 21 m: 8 m', Math.abs(mlz(21, 'W3') - 8) < 1e-9);
t('MLZ W4, Fassade 40 m: höchstens 11 m', Math.abs(mlz(40, 'W4') - 11) < 1e-9);
// Referenzfall WI2432 (Baurechtsstudie HLS, 17.08.2026): 956 m², W4 nach Revision, AZ 120 % ergibt 1'147 m² aGF, DG höchstens 287 m²
const W4r = Z.revision.zonen.W4;
t('WI2432: aGF max. 1147 m²', Math.floor(956 * W4r.zifferVal) === 1147);
t('WI2432: DG max. 287 m² (25 % der aGF)', Math.round(956 * W4r.zifferVal * W4r.dgAnteil) === 287);
t('WI2432: Grünfläche min. 430 m² (45 %)', Math.round(956 * W4r.gruenZ) === 430);
console.log(`${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
