// Tests der Prüfregeln ohne Abhängigkeiten: node tests/pruefung.test.js
const PR = require('../src/pruefen/pruefung.js');
let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FEHLER  ' + name); } };
const near = (a, b, e = 0.01) => Math.abs(a - b) < e;
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
// Parzelle 40 × 30 m, Kante 1 (unten) Strasse, übrige kleiner Grenzabstand
const P0 = {regime: 'ZH', gaK: 5, gaG: 5, gaS: 6, mlzAb: 0, mlzFaktor: 1 / 3, mlzMax: 0, gebAbst: 0, vg: 3, dg: 1, dachAufbau: 0, firstH: 3.3, gesamtH: 0, egMax: 0, ugMax: 1.5,
  laengeMax: 0, roof: 'attika', attikaModus: 'rundum', attikaRueck: 2, attikaMax: 1, ziffer: 'AZ', zifferVal: 0.75, uez: 0, gruenZ: 0, dgAnteil: 0};
const ctx = (p = {}, c = {}) => ({ring: rect(0, 0, 40, 30), edgeType: ['s', 'k', 'k', 'k'], P: {...P0, ...p}, useBL: false, aGSF: 1200, lim: 900, limH: 11.5, art: k => 'Art. ' + k, ...c});
// Baukörper mit n Vollgeschossen (EG 3.00, OG 2.85), Terrain eben auf 400, EG auf 400.15
function koerper(fp, n = 3, o = {}) {
  const st = []; let z = 400.15;
  for (let i = 0; i < n; i++) { const h = i ? 2.85 : 3; st.push({art: 'VG', name: i ? i + '. OG' : 'EG', ring: fp, z0: z, z1: z + h, h}); z += h; }
  const okVG = z; let aATT = 0;
  if (o.att) { st.push({art: 'ATT', name: 'Attika', ring: o.att, z0: z, z1: z + 2.85, h: 2.85}); z += 2.85; aATT = area(o.att); }
  const F = area(fp);
  return {id: o.id || 'k1', name: o.name || 'Haus A', fp, st, eg: o.eg ?? 400.15, tMin: o.tMin ?? 400, tMax: 400, tMean: o.tMean ?? 400,
    kz: {F, aGF: F * n + aATT, Vo: F * (okVG - 400), nVG: n, nATT: o.att ? 1 : 0, nUG: o.nUG || 0, okVG, okDach: z, aATT}};
}
function area(r) { let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); }
const regeln = l => l.map(x => x.regel).sort().join(',');

// --- Herabsetzung des Grenzabstands je weggelassenes Vollgeschoss (Stadt Zürich, BZO Art. 15) ---
// W4: 4 Vollgeschosse, 12.5 m. Baukörper 30 m lang an der Nordgrenze: 5 m + (30 − 12) / 3 = 11 m (Höchstmass 11 m).
{ const c = (p = {}) => ctx({vg: 4, mlzAb: 12, mlzMax: 11, gaRed: 1, ...p}, {limH: 12.5});
  const nord = (k, cc = c()) => PR.abstandSoll(cc, 2, k.fp, k);
  t('Art. 15: volle Geschosszahl, keine Herabsetzung', near(nord(koerper(rect(5, 7, 30, 12), 4)).d, 11));
  t('Art. 15: ein Vollgeschoss weggelassen, 1 m weniger', (() => { const r = nord(koerper(rect(5, 7, 30, 12), 3)); return near(r.d, 10) && near(r.red, 1) && r.weg === 1 && near(r.mlz, 6); })());
  t('Art. 15: zwei weggelassen, 2 m weniger', near(nord(koerper(rect(5, 7, 30, 12), 2)).d, 9));
  t('Art. 15: nie unter 3.5 m', near(PR.abstandSoll(c(), 1, rect(5, 7, 10, 12), koerper(rect(5, 7, 10, 12), 1)).d, 3.5));
  t('Art. 15: Untergeschoss zählt als Ersatz', near(nord(koerper(rect(5, 7, 30, 12), 3, {nUG: 1})).d, 11));
  t('Art. 15: Gebäudehöhe der tieferen Stufe überschritten, keine Herabsetzung', near(nord(koerper(rect(5, 7, 30, 12), 3, {tMin: 398})).d, 11)); // 8.70 m + 2.15 m = 10.85 m über 9.5 m
  t('Art. 15: ohne Regel (gaRed 0) unverändert', near(nord(koerper(rect(5, 7, 30, 12), 3), c({gaRed: 0})).d, 11));
  const v = PR.grenzabstand(c(), koerper(rect(5, 10, 30, 11), 3)); // 9 m zur Nordgrenze, nötig 10 m
  t('Art. 15: Meldung nennt die Herabsetzung', v.length === 1 && /statt 10\.00 m/.test(v[0].text) && /herabgesetzt: 1 Vollgeschoss weggelassen/.test(v[0].text));
  t('Art. 15: mit herabgesetztem Abstand eingehalten', PR.grenzabstand(c(), koerper(rect(5, 9, 30, 11), 3)).length === 0); }

// --- Mehrhöhe: PBG § 270 Abs. 2 und kommunaler Mehrhöhenzuschlag ---
// Parzelle 40 × 30, Strasse unten (y = 0). Baukörper 5 Geschosse: OK 4. OG = 14.55 m, also 2.55 m Mehrhöhe: 5 m + 2.55 m = 7.55 m
{ const c = ctx({}, {strasse: [[[0, 0], [40, 0]]]});
  t('Mehrhöhe: 3 Geschosse unter 12 m, keine Meldung', PR.mehrhoehe(c, koerper(rect(5, 6, 30, 19), 3)).length === 0);
  const l = PR.mehrhoehe(c, koerper(rect(5, 6, 30, 19), 5));
  t('Mehrhöhe rückwärtig: 5.00 m statt 7.55 m, Herkunft Kanton', l.length === 3 && (() => { const n = l.find(x => /Norden/.test(x.text)); return n && n.herkunft === 'Kanton' && near(n.fehlt, 2.55) && /5\.00 m \+ 2\.55 m Mehrhöhe/.test(n.text) && /§ 270 Abs. 2/.test(n.art) && /rückwärtige Grenze/.test(n.text) && /BZO: 5\.0 m/.test(n.text); })());
  t('Mehrhöhe seitlich innerhalb 20 m ab Strasse: nur 3.5 m, keine Meldung', PR.mehrhoehe(c, koerper(rect(5, 6, 30, 13), 5)).length === 0);
  const s = PR.mehrhoehe(c, koerper(rect(5, 6, 10, 18), 5)); // 6 m bis zur Nordgrenze reicht nicht (7.55), seitlich links 5 m mit Teil hinter 20 m
  t('Mehrhöhe seitlich weiter hinten als 20 m: Verstoss im Westen', s.some(x => /Westen/.test(x.text) && /seitliche Grenze/.test(x.text)));
  t('Mehrhöhe abgeschaltet', PR.mehrhoehe(ctx({p270: 'nein'}, {strasse: [[[0, 0], [40, 0]]]}), koerper(rect(5, 6, 30, 19), 5)).length === 0);
  t('Mehrhöhe: Attika zurückversetzt hält ein', PR.mehrhoehe(c, koerper(rect(5, 6, 30, 19), 4, {att: rect(9, 9, 22, 12)})).length === 0);
  const m = PR.mehrhoehe(ctx({p270: 'nein', mhzAb: 10, mhzFaktor: 0.5}, {strasse: [[[0, 0], [40, 0]]]}), koerper(rect(5, 6, 30, 19), 4)); // OK 11.70: 0.85 m Zuschlag
  t('Kommunaler Mehrhöhenzuschlag: 5.00 m statt 5.85 m, Herkunft BZO', m.length === 3 && m.every(x => x.herkunft === 'BZO' && near(x.fehlt, 0.85)));
  { const x = PR.mehrhoehe(ctx({gaK: 7}, {strasse: [[[0, 0], [40, 0]]]}), koerper(rect(8, 6, 24, 17), 5)); t('Grundabstand 7 m: rückwärtig 7 m + 2.55 m', x.some(y => /Norden/.test(y.text) && near(y.fehlt, 2.55) && /7\.00 m \+ 2\.55 m/.test(y.text))); }
  t('Beispiel VB.2019.00309: 14.35 m Höhe ergibt 7.35 m', (() => { const k = koerper(rect(5, 6, 30, 19), 5, {tMin: 400.2}); const x = PR.mehrhoehe(c, k).find(y => /Norden/.test(y.text)); return x && /statt 7\.35 m/.test(x.text); })());
  t('Höchstmass 16.5 m', (() => { const x = PR.mehrhoehe(c, koerper(rect(5, 6, 30, 19), 10)); return x.length && near(x[0].fehlt, 16.5 - 5) && /Höchstmass/.test(x.find(y => /Norden/.test(y.text)).text); })()); }

// --- Zusammengebaute Gebäudeteile, in der Höhe versetzt ---
{ const A = koerper(rect(5, 8, 12, 12), 3, {id: 'a', name: 'Teil 1'}), B = koerper(rect(17, 8, 12, 12), 3, {id: 'b', name: 'Teil 2', eg: 401.65});
  const h = PR.gebaeudeabstand(ctx(), [A, B]);
  t('Teile berühren sich: Hinweis zusammengebaut mit Höhenversatz 1.50 m, unter einem Geschoss offen', h.length === 1 && h[0].stufe === 'hinweis' && /zusammengebaut/.test(h[0].text) && /Höhenversatz 1\.50 m/.test(h[0].text) && /rechtlich offen/.test(h[0].text));
  const B3 = koerper(rect(17, 8, 12, 12), 3, {id: 'b', name: 'Teil 2', eg: 403.15});
  t('Versatz ein ganzes Geschoss: kein Vorbehalt', !/rechtlich offen/.test(PR.gebaeudeabstand(ctx(), [A, B3])[0].text));
  const l = PR.pruefen(ctx({laengeMax: 20}), [A, B]).filter(x => x.regel === 'laenge');
  t('Gebäudelänge über beide Teile: 24 m statt 20 m, einmal gemeldet', l.length === 1 && /24\.00 m statt/.test(l[0].text) && /gemeinsam/.test(l[0].text));
  t('Einzeln stehende Körper: Länge je Körper', PR.pruefen(ctx({laengeMax: 20}), [koerper(rect(5, 8, 10, 12), 3, {id: 'a'}), koerper(rect(25, 8, 10, 12), 3, {id: 'b'})]).filter(x => x.regel === 'laenge').length === 0);
  const m = PR.pruefen(ctx({mlzAb: 12, gaK: 4}), [koerper(rect(4, 8, 12, 17), 3, {id: 'a'}), koerper(rect(16, 8, 12, 17), 3, {id: 'b'})]).filter(x => x.regel === 'grenzabstand' && /Norden/.test(x.text));
  t('Mehrlängenzuschlag aus der gemeinsamen Fassade von 24 m', m.length === 2 && m.every(x => /für 24\.0 m Fassade/.test(x.text))); }

// --- Geometrie ---
t('Abstand Rechteck zu Strecke', near(PR.ringSeg(rect(5, 6, 10, 10), [0, 0], [40, 0]).d, 6));
t('Abstand zweier Rechtecke', near(PR.ringRing(rect(0, 0, 10, 10), rect(17, 0, 10, 10)).d, 7));
t('Überlappende Rechtecke: Abstand 0', PR.ringRing(rect(0, 0, 10, 10), rect(5, 5, 10, 10)).d === 0);
t('Rechteck im Rechteck: Abstand 0', PR.ringRing(rect(0, 0, 20, 20), rect(5, 5, 2, 2)).d === 0);
{ const r = PR.minRect([[0, 0], [20, 20], [14, 26], [-6, 6]]); t('Gedrehtes Rechteck: Länge 28.28, Breite 8.49', near(r.L, 28.28) && near(r.B, 8.49)); }

t('Lage der Kanten in Worten', [0, 1, 2, 3].map(i => PR.seite(rect(0, 0, 40, 30), i)).join(',') === 'Süden,Osten,Norden,Westen');

// --- Grenz- und Strassenabstand ---
/* Mehrlängenzuschlag je Fassadenteil (ABV § 24, Figur 7.6): Nordgrenze y = 30, Grundabstand 5 m, Zuschlag 1/3 über 12 m */
{ const c = ctx({mlzAb: 12, mlzFaktor: 1 / 3, mlzMax: 10, gaK: 5}), g = fp => PR.grenzabstand(c, koerper(fp, 3)), stufe = (lv, yr) => [[10, 12], [30, 12], [30, yr], [10 + lv, yr], [10 + lv, 25], [10, 25]];
  t('Figur 7.6: gerade Fassade 20 m auf 5 m ist ein Verstoss', g(rect(10, 12, 20, 13)).some(x => x.regel === 'grenzabstand'));
  t('Figur 7.6: Vorsprung 12 m auf 5 m, Rest 2.7 m zurück: eingehalten', g(stufe(12, 22.3)).length === 0);
  { const v = g(stufe(12, 23)); t('Figur 7.6: zurückliegender Teil wird über die ganze Länge gemessen (7.67 m nötig)', v.length === 1 && /7\.67 m/.test(v[0].text) && /20\.0 m Fassadenteil/.test(v[0].text) && Math.abs(v[0].fehlt - 0.67) < 0.03); }
  { const v = g(stufe(15, 22.3)); t('Figur 7.6: Vorsprung 15 m braucht den eigenen Zuschlag (6 m)', v.length === 1 && /6\.00 m/.test(v[0].text)); }
  t('Rücksprung von 1 m zählt nicht als Staffelung', g(stufe(12, 24)).some(x => /20\.0 m Fassadenteil/.test(x.text)));
  const zwei = b => [[6, 12], [34, 12], [34, 25], [34 - 8, 25], [34 - 8, 22], [6 + 8, 22], [6 + 8, 25], [6, 25]].map(p => [p[0] * b + 20 * (1 - b), p[1]]);
  t('Figur 7.6 unten: Einschnitt von 12 m (über 2 G): Vorsprünge je für sich, aber der Einschnitt zählt ganz (28 m)', g(zwei(1)).every(x => /28\.0 m Fassadenteil/.test(x.text)) && g(zwei(1)).length === 1);
  t('Schräg zur Grenze gestelltes Rechteck: Zuschlag rechtwinklig zur Fassade mit der ganzen Fassadenlänge', (() => { const w = 8 * Math.PI / 180, R = rect(-10, -6, 20, 12).map(p => [20 + p[0] * Math.cos(w) - p[1] * Math.sin(w), 16 + p[0] * Math.sin(w) + p[1] * Math.cos(w)]); return g(R).some(x => /20\.0 m Fassadenteil/.test(x.text)); })()); }
t('Abstände eingehalten: keine Meldung', PR.grenzabstand(ctx(), koerper(rect(5, 6, 30, 19))).length === 0);
{ const l = PR.grenzabstand(ctx(), koerper(rect(3, 6, 20, 12)));
  t('Grenzabstand 3 m statt 5 m: ein Verstoss', l.length === 1 && l[0].regel === 'grenzabstand' && l[0].stufe === 'verstoss' && near(l[0].fehlt, 2));
  t('Messlinie 3 m lang', l.length === 1 && near(Math.hypot(l[0].geo.a[0] - l[0].geo.b[0], l[0].geo.a[1] - l[0].geo.b[1]), 3));
  t('Text nennt Ist und Soll', /zur Grenze im Westen: 3\.00 m statt 5\.00 m/.test(l[0].text) && l[0].art === 'Art. gaK'); }
{ const l = PR.grenzabstand(ctx(), koerper(rect(10, 4, 20, 12))); t('Strassenabstand 4 m statt 6 m', l.length === 1 && l[0].regel === 'strassenabstand' && /4\.00 m statt 6\.00 m/.test(l[0].text)); }
t('Mit Baulinie kein Strassenabstand aus der Kante', PR.grenzabstand(ctx({}, {useBL: true}), koerper(rect(10, 4, 20, 12))).length === 0);
t('Kante ohne Abstand (Typ 0)', PR.grenzabstand(ctx({}, {edgeType: ['s', 'k', 'k', '0']}), koerper(rect(0, 6, 20, 12))).length === 0);
{ const l = PR.grenzabstand(ctx({gaG: 8}, {edgeType: ['s', 'k', 'g', 'k']}), koerper(rect(10, 10, 20, 14))); t('Grosser Grenzabstand 6 m statt 8 m', l.length === 1 && /Grosser Grenzabstand/.test(l[0].text) && near(l[0].fehlt, 2)); }
{ const l = PR.grenzabstand(ctx(), koerper(rect(-2, 8, 12, 10))); t('Über die Grenze hinaus: Verstoss', l.length >= 1 && l.every(x => x.stufe === 'verstoss')); }
// Mehrlängenzuschlag wie Stadt Zürich: ab 12 m Fassade ein Drittel der Mehrlänge, höchstens bis mlzMax
{ const c = ctx({mlzAb: 12, mlzMax: 11});
  t('MLZ: 24 m Fassade ergibt 5 + 4 = 9 m', near(PR.abstandSoll(c, 2, rect(8, 6, 24, 10)).d, 9));
  t('MLZ: gedeckelt bei 11 m', near(PR.abstandSoll(c, 2, rect(2, 6, 36, 10)).d, 11));
  t('MLZ: bis 12 m kein Zuschlag', near(PR.abstandSoll(c, 2, rect(8, 6, 12, 10)).d, 5));
  t('MLZ: kurze Seite zur Seitengrenze ohne Zuschlag', near(PR.abstandSoll(c, 1, rect(8, 6, 24, 10)).d, 5));
  t('MLZ gilt nicht an der Strasse', near(PR.abstandSoll(c, 0, rect(8, 6, 24, 10)).d, 6));
  const l = PR.grenzabstand(c, koerper(rect(8, 6, 24, 17))); // hinten 7 m, verlangt 9 m
  t('MLZ: 7 m statt 9 m ist ein Verstoss', l.length === 1 && /Mehrlängenzuschlag 4\.00 m/.test(l[0].text) && l[0].art === 'Art. mlzAb');
  t('MLZ: 7 m ohne Zuschlag in Ordnung', PR.grenzabstand(ctx(), koerper(rect(8, 6, 24, 17))).length === 0); }

// --- Gebäudeabstand ---
{ const a = koerper(rect(5, 6, 12, 12), 3, {id: 'a'}), b = koerper(rect(23, 6, 12, 12), 3, {id: 'b', name: 'Haus B'});
  const l = PR.gebaeudeabstand(ctx(), [a, b]); t('Gebäudeabstand 6 m statt 10 m (Summe der Grenzabstände)', l.length === 1 && l[0].stufe === 'verstoss' && /6\.00 m statt 10\.00 m/.test(l[0].text));
  t('Gebäudeabstand aus Vorgabe 6 m eingehalten', PR.gebaeudeabstand(ctx({gebAbst: 6}), [a, b]).length === 0);
  const c = koerper(rect(17, 6, 10, 12), 3, {id: 'c'}); const l2 = PR.gebaeudeabstand(ctx(), [a, c]);
  t('Zusammengebaut: Hinweis statt Verstoss', l2.length === 1 && l2[0].stufe === 'hinweis'); }

// --- Höhen und Geschosse ---
t('3 VG: Gebäudehöhe 8.85 m eingehalten', PR.hoehen(ctx(), koerper(rect(5, 6, 20, 12), 3)).length === 0);
{ const l = PR.hoehen(ctx(), koerper(rect(5, 6, 20, 12), 4)); t('4 VG: 11.70 m statt 11.50 m', l.length === 1 && l[0].regel === 'hoehe' && /11\.70 m statt höchstens 11\.50 m/.test(l[0].text)); }
{ const l = PR.hoehen(ctx(), koerper(rect(5, 6, 20, 12), 3, {tMin: 397})); t('Hang: gemessen ab tiefstem Terrain', l.length === 1 && /11\.85 m/.test(l[0].text)); }
t('Dachaufbau zählt zur Höhe', PR.hoehen(ctx({dachAufbau: 0.5}, {limH: 9.2}), koerper(rect(5, 6, 20, 12), 3)).length === 1);
{ const l = PR.hoehen(ctx({}, {limH: 9}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)})); t('Attika im Dachprofil (11.70 ≤ 12.30)', l.length === 0);
  const l2 = PR.hoehen(ctx({firstH: 2}, {limH: 9}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)})); t('Attika über dem Dachprofil', l2.length === 1 && l2[0].regel === 'gesamthoehe');
  const l3 = PR.hoehen(ctx({regime: 'IVHB', gesamtH: 11}, {limH: 9}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)})); t('IVHB: Gesamthöhe 11.70 m statt 11 m', l3.length === 1 && /Gesamthöhe 11\.70 m/.test(l3[0].text)); }
t('Vollgeschosse eingehalten', PR.geschosse(ctx(), koerper(rect(5, 6, 20, 12), 3)).length === 0);
{ const l = PR.geschosse(ctx(), koerper(rect(5, 6, 20, 12), 4)); t('4 statt 3 Vollgeschosse', l.length === 1 && l[0].regel === 'vollgeschosse'); }
t('Attika, wo keines zulässig ist', regeln(PR.geschosse(ctx({dg: 0}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)}))) === 'dachgeschosse');
const mitUG = (o = {}) => { const k = koerper(rect(5, 6, 20, 12), o.n || 3, {nUG: 1, ...o}); k.st.unshift({art: 'UG', name: 'UG', ring: k.fp, z0: k.eg - 3, z1: k.eg, h: 3, keller: o.keller ?? null}); return k; };
{ const l = PR.geschosse(ctx(), mitUG({eg: 402, tMean: 400, tMin: 400})); t('UG ragt 2 m heraus (mehr als halbe Höhe): zählt, ersetzt VG, Verstoss', l.some(x => x.stufe === 'verstoss' && x.regel === 'vollgeschosse') && l.some(x => x.regel === 'ug' && /ragt im Mittel 2.00 m/.test(x.text))); }
{ const l = PR.geschosse(ctx(), mitUG({eg: 401.4, tMean: 400, tMin: 400})); t('UG ragt 1.4 m heraus, ganz Keller: zählt nicht, kein Hinweis', l.length === 0); }
{ const l = PR.geschosse(ctx(), mitUG({eg: 401.4, tMean: 400, tMin: 399.5})); t('Keller-UG am tiefsten Punkt 1.9 m sichtbar: Hinweis § 293', l.length === 1 && l[0].stufe === 'hinweis' && /§ 293/.test(l[0].art)); }
{ const l = PR.geschosse(ctx(), mitUG({keller: 50})); t('UG mit Wohnanteil zählt auch eingegraben: ersetzt VG', l.some(x => x.regel === 'vollgeschosse' && /ersetzt/.test(x.text))); }
{ const l = PR.geschosse(ctx({ug: 1}), mitUG({keller: 50})); t('Zone mit 1 anrechenbarem UG: nur Hinweis', l.length === 1 && l[0].stufe === 'hinweis' && /erlaubt 1 anrechenbares/.test(l[0].text)); }
{ const l = PR.geschosse(ctx(), mitUG({keller: 50, n: 2})); t('2 VG + UG mit Wohnen in 3-geschossiger Zone: zulässig', !l.some(x => x.stufe === 'verstoss')); }
{ const l = PR.geschosse(ctx({ugHeraus: 2.5}), mitUG({eg: 402, tMean: 400, tMin: 400})); t('Eigene Schwelle 2.5 m: UG zählt nicht', !l.some(x => x.stufe === 'verstoss')); }
{ const l = PR.geschosse(ctx({regime: 'IVHB'}), mitUG({eg: 402, tMean: 400, tMin: 400})); t('Neues Recht: 2 m Herausragen zählt nicht als Geschoss', !l.some(x => x.stufe === 'verstoss')); }

// --- Gebäudelänge ---
t('Gebäudelänge 30 m bei max. 25 m', PR.gebaeudelaenge(ctx({laengeMax: 25}), koerper(rect(5, 6, 30, 12))).length === 1);
t('Gebäudelänge 25 m bei max. 25 m', PR.gebaeudelaenge(ctx({laengeMax: 25}), koerper(rect(5, 6, 25, 12))).length === 0);
t('Keine Längenvorgabe', PR.gebaeudelaenge(ctx(), koerper(rect(0, 6, 40, 12))).length === 0);

// --- Attika ---
t('Attika ringsum 2 m zurück: in Ordnung', PR.attika(ctx(), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)})).length === 0);
{ const l = PR.attika(ctx(), koerper(rect(5, 6, 20, 12), 3, {att: rect(6, 7, 18, 10)})); t('Attika nur 1 m zurück', l.length === 1 && l[0].stufe === 'verstoss' && /1\.00 m statt 2\.00 m/.test(l[0].text)); }
t('Nur Längsseiten: Stirnseiten bündig ohne Verstoss', PR.attika(ctx({attikaModus: 'laengs'}), koerper(rect(5, 6, 20, 12), 3, {att: rect(5, 8, 20, 8)})).every(x => x.stufe === 'hinweis'));
{ const l = PR.attika(ctx({attikaRueck: 0}), koerper(rect(5, 6, 20, 12), 3, {att: rect(5, 6, 20, 12)})); t('Attika überall fassadenbündig: Hinweis PBG § 292', l.length === 1 && l[0].stufe === 'hinweis' && l[0].art === 'PBG § 292'); }
t('Attika grösser als Flächenanteil', PR.attika(ctx({attikaMax: 0.5}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 8, 16, 8)})).some(x => /128 m² statt höchstens 120 m²/.test(x.text)));

// --- Ziffern ---
t('Ausnützung eingehalten (720 ≤ 900)', PR.ziffern(ctx(), [koerper(rect(5, 6, 20, 12), 3)]).length === 0);
{ const l = PR.ziffern(ctx(), [koerper(rect(5, 6, 30, 12), 3)]); t('Ausnützung 1080 m² statt 900 m²', l.length === 1 && /1080 m² statt höchstens 900 m²/.test(l[0].text) && /AZ 0\.90 statt 0\.75/.test(l[0].text)); }
t('Ausnützung über zwei Baukörper summiert', PR.ziffern(ctx(), [koerper(rect(5, 6, 14, 12), 3, {id: 'a'}), koerper(rect(22, 6, 14, 12), 3, {id: 'b'})]).length === 1);
t('Baumasse überschritten', regeln(PR.ziffern(ctx({ziffer: 'BMZ', zifferVal: 1.5}, {lim: 1800}), [koerper(rect(5, 6, 20, 12), 3)])) === 'ziffer');
t('Überbauungsziffer 0.25 statt 0.20', regeln(PR.ziffern(ctx({uez: 0.2}), [koerper(rect(5, 6, 25, 12), 2)])) === 'uez');
t('Grünflächenziffer nicht erreichbar', regeln(PR.ziffern(ctx({gruenZ: 0.8}), [koerper(rect(5, 6, 25, 12), 2)])) === 'gruen');
t('Attika über dem Anteil an der aGF', regeln(PR.ziffern(ctx({dgAnteil: 0.1}), [koerper(rect(5, 6, 20, 12), 2, {att: rect(7, 8, 16, 8)})])) === 'dgAnteil');
t('Ohne Baukörper keine Meldung', PR.pruefen(ctx(), []).length === 0);

// --- Alles zusammen ---
{ const l = PR.pruefen(ctx({laengeMax: 25}), [koerper(rect(3, 6, 30, 12), 4)]);
  t('Gesamtprüfung findet Grenzabstand, Höhe, Vollgeschosse, Länge und Ziffer', regeln(l) === 'grenzabstand,hoehe,laenge,vollgeschosse,ziffer'); }
t('Sauberer Entwurf: keine Meldung', PR.pruefen(ctx({laengeMax: 25}, {lim: 1100}), [koerper(rect(8, 7, 24, 12), 3, {att: rect(10, 9, 20, 8)})]).length === 0);

/* Fiktive Giebelseiten (ABV Figur 6.4) */
{ const g = PR.giebel(rect(0, 0, 20, 12)); t('Rechteck: kurze Seiten sind Giebelseiten', g.length === 1 && g[0].join() === 'false,true,false,true'); }
{ const g = PR.giebel(rect(0, 0, 12, 12)); t('Quadrat: Firstrichtung frei, zwei Lesarten', g.length === 2); }
t('Rechteck 15 x 12 bei 4:3 frei: zwei Lesarten', PR.giebel(rect(0, 0, 15, 12), 1.34).length === 2 && PR.giebel(rect(0, 0, 20, 12), 1.34).length === 1);
{ const L = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 18], [0, 18]], g = PR.giebel(L)[0]; t('L-Form: nur die Stirnseiten der beiden Schenkel sind Giebelseiten', g.join() === 'false,true,false,false,true,false'); }
t('Zürich 4:3: Attika an den kurzen oder langen Seiten bündig, beides zulässig', PR.attika(ctx({attikaModus: 'laengs', firstFrei: 1.34}), koerper(rect(5, 6, 15, 12), 3, {att: rect(7, 6, 11, 12)})).every(x => x.stufe === 'hinweis') && PR.attika(ctx({attikaModus: 'laengs', firstFrei: 1.34}), koerper(rect(5, 6, 15, 12), 3, {att: rect(5, 8, 15, 8)})).every(x => x.stufe === 'hinweis'));
{ const c = ctx({attikaModus: 'laengs', firstFrei: 1.34}), fp = rect(5, 6, 30, 12), mitte = w => [[5, 8.4], [20 - w / 2, 8.4], [20 - w / 2, 6], [20 + w / 2, 6], [20 + w / 2, 8.4], [35, 8.4], [35, 15.6], [5, 15.6]];
  t('Attika auf einem Drittel der Längsseite bündig: zulässig', PR.attika(c, koerper(fp, 3, {att: mitte(9.6)})).length === 0);
  t('Attika auf der halben Längsseite bündig: Verstoss', PR.attika(c, koerper(fp, 3, {att: mitte(15)})).some(x => x.stufe === 'verstoss')); }
t('Gestrecktes Rechteck: an der Längsseite bündig bleibt ein Verstoss', PR.attika(ctx({attikaModus: 'laengs', firstFrei: 1.34}), koerper(rect(5, 6, 20, 12), 3, {att: rect(7, 6, 16, 12)})).some(x => x.stufe === 'verstoss'));

console.log(`${ok} bestanden, ${bad} fehlgeschlagen`);
process.exit(bad ? 1 : 0);
