// Tests zu Wohnungsmix und Wohnungsspiegel: node tests/wohnungen.test.js
const W = require('../src/modell/wohnungen.js');
let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FEHLER  ' + name); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const mix = [{zi: 2.5, n: 1}, {zi: 3.5, n: 2}, {zi: 4.5, n: 1}];
t('Mix als Liste, grösste zuerst', W.mixListe(mix).join(',') === '4.5,3.5,3.5,2.5');
t('Unbekannte Typen und negative Zahlen fallen weg', W.mixListe([{zi: 3, n: 2}, {zi: 2.5, n: -1}, {zi: 3.5, n: 1.4}]).join(',') === '3.5');
t('Liste zurück in Mix', JSON.stringify(W.mixAusListe([3.5, 2.5, 3.5])) === JSON.stringify([{zi: 2.5, n: 1}, {zi: 3.5, n: 2}]));
t('Mix in Worten', W.mixText([4.5, 3.5, 3.5]) === '2 × 3.5, 1 × 4.5' && W.mixText([]) === 'keine Wohnungen');
t('Typ aus Fläche', W.typNachFlaeche(40) === 1.5 && W.typNachFlaeche(60) === 2.5 && W.typNachFlaeche(82) === 3.5 && W.typNachFlaeche(100) === 4.5 && W.typNachFlaeche(140) === 5.5);
t('Vorschlag: 300 m² ergeben 3 Wohnungen à 3.5 Zimmer', W.autoListe(300, 90).join(',') === '3.5,3.5,3.5');
t('Vorschlag: kleines Geschoss eine Wohnung', W.autoListe(70, 90).length === 1);
{ const g = W.verteilen([5.5, 4.5, 3.5, 3.5, 2.5, 2.5], 2);
  t('Verteilen auf zwei Treppenhäuser: je drei', g.length === 2 && g[0].length === 3 && g[1].length === 3);
  t('Zickzack: beide Häuser gemischt', g[0].join(',') === '5.5,3.5,2.5' && g[1].join(',') === '4.5,3.5,2.5');
  const a = W.anteile(g); t('Anteile nach Richtflächen', near(a[0] + a[1], 1) && a[0] > a[1] && near(a[0], 269 / 515)); }
t('Ein Treppenhaus: alle zusammen', W.verteilen([3.5, 2.5], 1)[0].length === 2);
t('Leere Gruppe möglich', W.verteilen([3.5], 2)[1].length === 0);
t('Mindestens ein Treppenhaus je 5 Wohnungen', W.kerneMin(5) === 1 && W.kerneMin(6) === 2 && W.kerneMin(11) === 3 && W.kerneMin(0) === 1);
t('Zuordnen: grösste Fläche bekommt den grössten Typ', W.zuordnen([60, 105, 80], [2.5, 3.5, 4.5]).join(',') === '2.5,4.5,3.5');
t('Zuordnen: überzählige Fläche bleibt ohne Typ', W.zuordnen([60, 105, 80], [3.5, 3.5])[0] === null);
t('Mixgüte 1 bei passenden Verhältnissen', near(W.mixGuete([62, 82, 102], [2.5, 3.5, 4.5]), 1) && near(W.mixGuete([124, 164, 204], [2.5, 3.5, 4.5]), 1));
t('Mixgüte sinkt bei gleich grossen Wohnungen für ungleiche Typen', W.mixGuete([82, 82, 82], [1.5, 3.5, 5.5]) < 0.5);
t('Grösse: knapp, passend, gross', /knapp/.test(W.groesse(60, 3.5)) && W.groesse(85, 3.5) === '' && /gross/.test(W.groesse(120, 3.5)));
{ const s = W.spiegel([{zi: 2.5, A: 60}, {zi: 3.5, A: 80}, {zi: 3.5, A: 84}, {zi: 4.5, A: 104}]);
  t('Spiegel: 4 Wohnungen, 328 m²', s.n === 4 && near(s.A, 328) && near(s.mittel, 82));
  t('Spiegel: 3.5 Zimmer 50 %, Mittel 82 m²', s.typen.find(x => x.zi === 3.5).n === 2 && near(s.typen.find(x => x.zi === 3.5).anteil, 0.5) && near(s.typen.find(x => x.zi === 3.5).mittel, 82));
  t('Spiegel: nur vorhandene Typen', s.typen.length === 3 && near(s.zimmer, 14)); }
t('Leerer Spiegel', W.spiegel([]).n === 0 && W.spiegel([]).mittel === 0);
console.log(`${ok} bestanden, ${bad} fehlgeschlagen`);
process.exit(bad ? 1 : 0);
