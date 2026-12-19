// Modelltests ohne Abhängigkeiten: node tests/modell.test.js
const M = require('../src/modell/modell.js');
let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FEHLER  ' + name); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
// Rechteck 20 × 12 m in LV95
const fp = [[2683000, 1247000], [2683020, 1247000], [2683020, 1247012], [2683000, 1247012]];
const k = M.neuerKoerper(fp, {nVG: 3, nUG: 1, attika: false});
t('Fussabdruck 240 m²', near(M.flaeche(k.fp), 240));
t('Geschosse: 1 UG + 3 VG', k.geschosse.map(g => g.art).join(',') === 'UG,VG,VG,VG');
t('EG 3.00 m, OG 2.85 m, UG 2.80 m', k.geschosse[1].h === 3 && k.geschosse[2].h === 2.85 && k.geschosse[0].h === 2.8);
t('Name Haus A', k.name === 'Haus A');
const st = M.stapel(k, 500);
t('Stapel Namen', st.map(s => s.name).join(',') === 'UG,EG,1. OG,2. OG');
t('UG von 497.2 bis 500', near(st[0].z0, 497.2) && near(st[0].z1, 500));
t('OK 2. OG 508.70', near(st[3].z1, 508.7));
// SIA 416: GF = Summe der Geschossflächen inkl. UG, GV = Fläche × Geschosshöhe + Dachaufbau
const p = {abzug: 0, dgFactor: 1, ugFactor: 0, dachAufbau: 0.4, dgRegel: 'faktor'};
let K = M.kennzahlenKoerper(k, p, 500);
t('GF 960 m²', near(K.GF, 960));
t('GF oberirdisch 720 m²', near(K.GFo, 720));
t('aGF 720 m² (UG nicht angerechnet)', near(K.aGF, 720));
t('GV = 240 × (2.8 + 3 + 2.85 + 2.85 + 0.4) = 2856 m³', near(K.GV, 2856));
// Attika mit eigenem Umriss 16 × 8 = 128 m²
let k2 = M.geschosseAnpassen(k, {attika: true});
const att = k2.geschosse.findIndex(g => g.art === 'ATT');
k2.geschosse[att].umriss = [[2683002, 1247002], [2683018, 1247002], [2683018, 1247010], [2683002, 1247010]];
K = M.kennzahlenKoerper(k2, p, 500);
t('mit Attika: GF 1088 m²', near(K.GF, 1088));
t('Attika anrechenbar (Faktor 1): aGF 848 m²', near(K.aGF, 848));
K = M.kennzahlenKoerper(k2, {...p, dgRegel: 'ueberschuss'}, 500, 100);
t('PBG § 255: nur Überschuss 28 m² über Schwelle 100 m²: aGF 748 m²', near(K.aGF, 748));
// Rücksprung: 2. OG mit eigenem Umriss 20 × 9 = 180 m² statt 240 m²
let kr = M.clone(k); kr.geschosse[3].umriss = [[2683000, 1247000], [2683020, 1247000], [2683020, 1247009], [2683000, 1247009]];
K = M.kennzahlenKoerper(kr, p, 500);
t('Rücksprung 2. OG: GF 900 m², aGF 660 m²', near(K.GF, 900) && near(K.aGF, 660));
t('Rücksprung: GV = 2856 − 60 × 2.85 − 60 × 0.4 (Dach auf dem obersten Geschoss)', near(K.GV, 2856 - 60 * 2.85 - 60 * 0.4));
t('Rücksprung: Stapel kennt eigenen Umriss', M.stapel(kr, 0).map(s => s.eigen ? 1 : 0).join('') === '0001');
kr = M.geschosseAnpassen(kr, {nVG: 4});
t('Rücksprung bleibt beim Hinzufügen eines Geschosses am 2. OG', !!kr.geschosse[3].umriss && !kr.geschosse[4].umriss);
// Geschosse anpassen: Höhen bleiben, neue Geschosse übernehmen die oberste Höhe
let k3 = {...k, geschosse: k.geschosse.map((g, i) => i === 3 ? {...g, h: 3.1} : g)};
k3 = M.geschosseAnpassen(k3, {nVG: 5});
t('5 VG, neue mit 3.10 m', k3.geschosse.filter(g => g.art === 'VG').map(g => g.h).join(',') === '3,2.85,3.1,3.1,3.1');
k3 = M.geschosseAnpassen(k3, {nVG: 2, nUG: 2});
t('2 VG + 2 UG', k3.geschosse.map(g => g.art).join(',') === 'UG,UG,VG,VG');
t('Stapel mit 2 UG', M.stapel(k3, 0).map(s => s.name).join(',') === '2. UG,UG,EG,1. OG');
// Modell gesamt
const mod = M.neuesModell({zoneSel: '', P: {}}); mod.koerper.push(k, M.neuerKoerper(fp, {nVG: 2, nUG: 0}, [k]));
t('zweiter Körper heisst Haus B', mod.koerper[1].name === 'Haus B');
const KK = M.kennzahlen(mod, p, () => 500);
t('Summe GF 960 + 480', near(KK.GF, 1440));
// Projekt und Versionen
let prj = M.neuesProjekt({name: 'Witikonerstrasse 447, Zürich', key: 'CH123', parzellen: [{nr: 'WI2432', egrid: 'CH123', pt: [2686000, 1246000]}]});
let r = M.versionSpeichern(prj, mod, {name: 'Variante A'}); prj = r.prj;
t('Version 1 gespeichert', r.nr === 1 && prj.versionen.length === 1);
mod.koerper.pop();
r = M.versionSpeichern(prj, mod); prj = r.prj;
t('Version 2 mit Standardname', r.nr === 2 && prj.versionen[1].name === 'Version 2');
t('Version 1 unverändert (2 Körper)', prj.versionen[0].modell.koerper.length === 2);
r = M.versionDuplizieren(prj, 1); prj = r.prj;
t('Duplikat ist Version 3', r.nr === 3 && prj.versionen[2].name === 'Kopie von Variante A');
prj = M.versionLoeschen(prj, 2);
t('Version 2 gelöscht, Nummern bleiben', prj.versionen.map(v => v.nr).join(',') === '1,3');
r = M.versionSpeichern(prj, mod); t('nächste Nummer 4', r.nr === 4);
// Export und Import
const ex = JSON.parse(JSON.stringify(M.projektExport(prj)));
t('Import einer Exportdatei', M.projektPruefen(ex).id === prj.id);
let err = ''; try { M.projektPruefen({format: 'x'}); } catch (e) { err = e.message; }
t('fremde Datei abgelehnt', /kein Projekt/.test(err));
{ const vx = M.versionExport(prj, prj.versionen[0]), vi = M.versionPruefen(JSON.parse(JSON.stringify(vx)));
  t('Version exportieren und einlesen', vi.name === prj.versionen[0].name && vi.modell.koerper.length === prj.versionen[0].modell.koerper.length && vi.key === prj.key);
  let e1 = ''; try { M.versionPruefen(ex); } catch (e) { e1 = e.message; }
  t('Projektdatei ist keine Versionsdatei', /Projekt importieren/.test(e1));
  const kap = JSON.parse(JSON.stringify(vx)); if (kap.version.modell.koerper[0]) kap.version.modell.koerper[0].fp = [[0, 0], [1, 'x']];
  let e2 = ''; try { M.versionPruefen(kap); } catch (e) { e2 = e.message; }
  t('Beschädigte Versionsdatei wird abgelehnt', !kap.version.modell.koerper[0] || /beschädigt/.test(e2)); }

{ const kk = M.neuerKoerper(fp, {nVG: 2, nUG: 1, attika: false});
  const a0 = M.kennzahlenKoerper(kk, {}, 400);
  t('Ohne Kelleranteil: UG ganz Keller, aGF 480', near(a0.aGF, 480) && near(a0.aKeller, 240));
  kk.geschosse[0].keller = 60; kk.geschosse[1].keller = 25;
  const a1 = M.kennzahlenKoerper(kk, {}, 400);
  t('UG 60 % Keller, EG 25 % Keller: aGF 96 + 180 + 240', near(a1.aGF, 516) && near(a1.aKeller, 204));
  t('Stapel trägt den Kelleranteil', M.stapel(kk, 400)[0].keller === 60 && M.stapel(kk, 400)[2].keller === null);
  t('Anrechenbares UG der Zone: nur der Überschuss über die Schwelle § 255 zählt', near(M.kennzahlenKoerper(kk, {ug: 1, dgRegel: 'ueberschuss'}, 400, 60).aGF, 36 + 180 + 240));
  t('UG ersetzt ein Vollgeschoss (Zone ohne UG): Wohnfläche zählt voll', near(M.kennzahlenKoerper(kk, {ug: 0, dgRegel: 'ueberschuss'}, 400, 60).aGF, 516));
  kk.geschosse[0].keller = 100; t('UG 100 % Keller übersteuert festen UG-Anteil', near(M.kennzahlenKoerper(kk, {ugFactor: 0.5}, 400).aGF, 420)); }

console.log(`${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
