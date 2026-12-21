// Tests des Vorschlags für die Aussenhülle ohne Abhängigkeiten: node tests/optimierer.test.js
// Die Prüffälle in tests/daten/ sind aus der App gesicherte Parzellen (Geometrie, Zonenvorgaben, Baubereich, Terrain).
const O = require('../src/optimieren/optimierer.js'), PR = require('../src/pruefen/pruefung.js'), fs = require('fs'), path = require('path');
let ok = 0, bad = 0;
const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FEHLER  ' + name); } };
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const area = r => { let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); };
const kanten = r => r.map((p, i) => Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1]));
const innen = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// --- Geometrie ---
{ const L = [[0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30]];
  const st = O.clipHalf(L, [0, 5], [0, 1]);
  t('Schnitt: L-Form über y = 5 bleibt ein Stück', st.length === 1 && Math.abs(area(st[0]) - 350) < 0.01);
  const U = [[0, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]], zw = O.clipHalf(U, [0, 15], [0, 1]);
  t('Schnitt: U-Form über y = 15 gibt zwei Stücke', zw.length === 2 && zw.every(r => Math.abs(area(r) - 150) < 0.01));
  const v = O.versatz(rect(0, 0, 20, 10), [2, 0, 2, 0]);
  t('Versatz: nur die Längsseiten zurück', v && Math.abs(area(v) - 120) < 0.01);
  t('Versatz: fällt der Ring zusammen, gibt es keinen', O.versatz(rect(0, 0, 20, 3), [2, 2, 2, 2]) === null);
  const kreis = [...Array(60)].map((_, i) => [30 * Math.cos(i / 60 * 2 * Math.PI), 30 * Math.sin(i / 60 * 2 * Math.PI)]), g = O.begradigen(kreis, 1);
  t('Begradigen: weniger Ecken, alle innerhalb des ursprünglichen Rings', g.length < 20 && g.every(p => Math.hypot(p[0], p[1]) <= 30.001));
  t('Begradigen: ein Rechteck bleibt, wie es ist', O.begradigen(rect(0, 0, 20, 10), 1).length === 4); }

// --- Musterparzellen ---
const P0 = {regime: 'ZH', gaK: 5, gaG: 5, gaS: 6, mlzAb: 0, mlzFaktor: 1 / 3, mlzMax: 0, gebAbst: 0, vg: 3, ug: 0, dg: 1, dachAufbau: 0, firstH: 3.3, gesamtH: 0, egMax: 0, ugMax: 1.5,
  laengeMax: 0, roof: 'attika', attikaModus: 'rundum', attikaRueck: 2, attikaMax: 1, ziffer: 'AZ', zifferVal: 0.75, uez: 0, gruenZ: 0, dgAnteil: 0, p270: 'ja'};
function muster(w, h, p = {}, limH = 11.5, H = () => 400) {
  const P = {...P0, ...p}, aGSF = w * h;
  return {ring: rect(0, 0, w, h), edgeType: ['s', 'k', 'k', 'k'], P, bb: [rect(P.gaK, P.gaS, w - 2 * P.gaK, h - P.gaS - P.gaK)], lim: P.ziffer === 'none' ? Infinity : P.zifferVal * aGSF, limH, aGSF, useBL: false, strasse: [[[0, 0], [w, 0]]], H, dgS: 0};
}
/* Gemeinsame Anforderungen an jede Variante: keine Verstösse, Reserve eingehalten, Breiten und Fassadenstücke nach Vorgabe, im Baubereich */
function pruefe(name, env, r, o = {}) {
  t(name + ': es gibt Varianten', r.varianten.length >= 1 && r.varianten.length <= 3);
  r.varianten.forEach((v, i) => { const n = `${name} [${i + 1} ${v.titel}]`, np = O.nachpruefen(env, v.koerper);
    t(n + ': keine Verstösse', np.verstoesse.length === 0); if (np.verstoesse.length) console.log('   ', np.verstoesse.map(x => x.text).join(' | '));
    if (env.lim < Infinity) t(n + ': Reserve von 3 % eingehalten', np.K.aGF <= env.lim * 0.97 + 0.6);
    t(n + ': kein Fassadenstück unter 3 m (Rückwände einer Staffelung mindestens 1.5 m)', v.koerper.every(k => { const l = kanten(k.fp), stufen = l.filter(x => x < 2.99); return stufen.every(x => x >= 1.5) && stufen.length % 2 === 0 && stufen.length <= k.fp.length - 4; }));
    t(n + ': Baukörper mindestens 12 m lang und im Mittel breit genug', v.koerper.every(k => { const m = PR.minRect(k.fp); return m.L >= 11.9 && area(k.fp) / m.L >= 9; }));
    t(n + ': keine gekurvten Fassaden (höchstens 8 Ecken)', v.koerper.every(k => k.fp.length <= 8));
    t(n + ': im Baubereich', v.koerper.every(k => k.fp.every(p => env.bb.some(b => innen(p, b) || PR.ringSeg(b, p, p).d < 0.05))));
    t(n + ': Punkte zwischen 0 und 100', v.punkte.total > 0 && v.punkte.total <= 100); });
  if (o.aus) t(name + `: beste Variante schöpft mindestens ${o.aus * 100} % aus`, r.varianten.length && r.varianten[0].werte.ausschoepfung >= o.aus);
}
const lauf = {zeit: Infinity};
{ const env = muster(40, 30), r = O.vorschlagen(env, lauf); pruefe('Parzelle 40 × 30', env, r, {aus: 0.95});
  t('Parzelle 40 × 30: ein Baukörper', r.varianten[0].koerper.length === 1); }
{ const env = muster(60, 45), r = O.vorschlagen(env, lauf); pruefe('Parzelle 60 × 45', env, r, {aus: 0.94}); }
{ const env = muster(140, 100, {vg: 4, zifferVal: 1.2, laengeMax: 50}, 14.5), r = O.vorschlagen(env, {...lauf, maxAnordnungen: 150}); pruefe('Parzelle 140 × 100 mit Gebäudelänge 50 m', env, r, {aus: 0.95});
  t('Parzelle 140 × 100: mehrere Baukörper', r.varianten[0].koerper.length > 1);
  const r2 = O.vorschlagen(env, {...lauf, maxAnordnungen: 150, maxKoerper: 3}); t('Höchstzahl Baukörper wird eingehalten', r2.varianten.every(v => v.koerper.length <= 3)); }
{ const env = muster(60, 45, {}, 9.5, (x, y) => 400 + y * 0.12), r = O.vorschlagen(env, lauf); pruefe('Hang 12 %', env, r, {aus: 0.9});
  t('Hang: Boden EG wird abgesenkt statt ein Geschoss zu verlieren', r.varianten.some(v => v.koerper.some(k => k.egModus === 'kote'))); }
{ const env = muster(60, 45, {vg: 5, zifferVal: 2, mlzAb: 12, mlzMax: 11}, 17.5), r = O.vorschlagen(env, lauf); pruefe('Fünf Geschosse mit Mehrhöhe und Mehrlängenzuschlag', env, r); }
{ const env = muster(60, 45, {ziffer: 'none'}), r = O.vorschlagen(env, lauf); pruefe('Ohne Nutzungsziffer', env, r); t('Ohne Nutzungsziffer: keine Ausschöpfung ausgewiesen', r.varianten[0].werte.ausschoepfung === null); }
{ const env = muster(20, 18), r = O.vorschlagen(env, lauf); t('Zu kleiner Baubereich: kein Vorschlag, mit Begründung', r.varianten.length === 0 && r.grund.length > 10); }
{ const env = muster(60, 45, {dg: 0}), r = O.vorschlagen(env, lauf); t('Zone ohne Dachgeschoss: kein Attika', r.varianten.every(v => v.koerper.every(k => !k.geschosse.some(g => g.art === 'ATT')))); }
{ const a = O.vorschlagen(muster(60, 45), {...lauf, aussicht: 0}), b = O.vorschlagen(muster(60, 45), {...lauf, aussicht: 180});
  t('Aussicht nach Süden wird besser bewertet als nach Norden', b.varianten[0].punkte.ausrichtung >= a.varianten[0].punkte.ausrichtung); }

{ const env = muster(60, 45, {ug: 1, zifferVal: 0.4}, 9.5, (x, y) => 400 + y * 0.2), r = O.vorschlagen(env, lauf); pruefe('Steiler Hang 20 %', env, r);
  t('Steiler Hang: wo Keller im Erdgeschoss liegt, ist die Ausnützung ausgeschöpft', r.varianten.every(v => !(v.werte.egKeller > 1) || v.werte.ausschoepfung > 0.955));
  const ohne = O.vorschlagen(env, {...lauf, hang: false}); const gr = x => Math.max(...x.varianten.map(v => v.werte.vermietbar)); t('Steiler Hang: die Hangnutzung kostet nie vermietbare Fläche', gr(r) >= gr(ohne) - 1);
  t('Steiler Hang: talseitig Wohnräume im Untergeschoss', r.varianten.some(v => v.werte.ugWohnen > 40));
  const flach = O.vorschlagen(muster(60, 45, {ug: 1}), lauf); t('Ebene Parzelle: weder Keller im EG noch Wohnen im UG', flach.varianten.every(v => v.werte.egKeller === 0 && v.werte.ugWohnen === 0)); }
/* Attika: ein Drittel jeder zurückgesetzten Fassade reicht als Dachaufbaute bis an die Fassade (PBG § 292) */
{ const fp = rect(0, 0, 30, 14), P = {...P0, attikaModus: 'laengs', attikaRueck: 2.4, attikaBuendig: 0.333}, a = O.attikaRing(fp, P, 2.85, 0, true), b = O.attikaRing(fp, P, 2.85, 0, false), F = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const hat = (r, x, y) => r.some(p => Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - y) < 0.01), m = O.attikaRing(fp, P, 2.85, 0, true, 'mitte'), kp = (f, r, p) => ({id: 1, name: 'A', st: [{art: 'VG', ring: f, h: 3}, {art: 'ATT', ring: r, h: 2.85}]});
  t('Attika mit bündigem Drittel: je Längsseite ein Stück in der Ecke, übers Kreuz', a.length === 8 && b.length === 4 && hat(a, 30, 0) && hat(a, 0, 14) && !hat(a, 0, 0) && !hat(a, 30, 14));
  t('Attika mit bündigem Drittel: Lage Mitte gibt zwei Vorsprünge mit gleicher Fläche', m.length === 12 && Math.abs(F(m) - F(a)) < 0.01);
  { const Pr = {...P, attikaModus: 'rundum'}, r = O.attikaRing(fp, Pr, 2.85, 0, true), r0 = O.attikaRing(fp, Pr, 2.85, 0, false);
    t('Attika ringsum zurückgesetzt: zwei Ecken übers Kreuz, je Fassade ein Drittel', r.length === 12 && hat(r, 30, 0) && hat(r, 0, 14) && Math.abs(F(r) - F(r0) - (2 * 44 * 0.32 * 2.42 - 2 * 2.42 * 2.42)) < 0.5);
    t('Attika in der Ecke: besteht die Prüfung', PR.attika({P: Pr, art: () => ''}, kp(fp, r)).length === 0 && PR.attika({P, art: () => ''}, kp(fp, a)).length === 0); }
  { const L = [[0, 0], [30, 0], [30, 12], [12, 12], [12, 30], [0, 30]], r = O.attikaRing(L, P, 2.85, 0, true);
    t('Attika in der Ecke, L-Form: Stücke an den Giebelseiten, Prüfung bestanden', hat(r, 30, 0) && hat(r, 30, 12) && hat(r, 12, 30) && hat(r, 0, 30) && PR.attika({P, art: () => ''}, kp(L, r)).length === 0); }
  t('Attika mit bündigem Drittel: rund 2 × 9.6 × 2.4 m² mehr Fläche', Math.abs(F(a) - F(b) - 2 * 30 * 0.32 * 2.42) < 0.5);
  t('Attika ohne Regel in den Zonenvorgaben: kein bündiges Stück', O.attikaRing(fp, {...P, attikaBuendig: 0}, 2.85, 0, true).length === 4);
  t('Attika mit bündigem Drittel: weiter zurückgesetzt ohne Vorsprung', O.attikaRing(fp, P, 2.85, 0.5, true).length === 4);
  const env = muster(60, 45, {attikaModus: 'laengs', attikaRueck: 2.4, attikaBuendig: 0.333}), mit = O.vorschlagen(env, lauf), ohne = O.vorschlagen(env, {...lauf, drittel: false}), gr = x => Math.max(...x.varianten.map(v => v.werte.vermietbar));
  pruefe('Attika mit bündigem Drittel', env, mit, {aus: 0.9}); t('Attika mit bündigem Drittel: nutzt der Vorschlag', mit.varianten.some(v => v.koerper.some(k => k.geschosse.some(g => g.art === 'ATT' && g.umriss.length > k.fp.length)))); }
// --- Prüffälle aus der App ---
function fall(datei) {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten', datei), 'utf8')), T = d.terrain; if (d.lim == null) d.lim = Infinity;
  d.H = (x, y) => { let fx = (x - T.X0) / T.dx, fy = (y - T.Y0) / T.dy; fx = Math.max(0, Math.min(T.nx - 1.001, fx)); fy = Math.max(0, Math.min(T.ny - 1.001, fy)); const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, Z = (a, b) => T.z[b * T.nx + a]; return Z(i, j) * (1 - u) * (1 - v) + Z(i + 1, j) * u * (1 - v) + Z(i, j + 1) * (1 - u) * v + Z(i + 1, j + 1) * u * v; };
  return d;
}
{ const env = fall('witikonerstrasse-447.json'), r = O.vorschlagen(env, lauf); pruefe('Witikonerstrasse 447 (W3, 956 m²)', env, r, {aus: 0.93});
  { const F = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2), v = r.varianten[0];
    t('Witikonerstrasse 447: Feinschliff findet den grösseren Fussabdruck mit Keller im Erdgeschoss', F(v.koerper[0].fp) > 283 && v.werte.egKeller > 10);
    const st = r.varianten.find(x => x.koerper.some(k => k.fp.length >= 8)); t('Witikonerstrasse 447: eine Variante mit gestaffelter Fassade (ABV § 24) und mehr vermietbarer Fläche', !!st && st.werte.vermietbar > v.werte.vermietbar + 2 && /gestaffelt/.test(st.text));
    t('Witikonerstrasse 447: ohne Staffelung keine gestaffelte Variante', O.vorschlagen(env, {...lauf, staffeln: false}).varianten.every(x => x.koerper.every(k => k.fp.length < 8))); }
  t('Witikonerstrasse 447: drei Vollgeschosse und Attika', r.varianten[0].koerper.every(k => k.geschosse.filter(g => g.art === 'VG').length === 3 && k.geschosse.some(g => g.art === 'ATT'))); }
{ const env = fall('lettenstrasse-5.json'), r = O.vorschlagen(env, lauf); pruefe('Lettenstrasse 5 Zumikon (W2/25)', env, r, {aus: 0.93});
  t('Lettenstrasse 5: Attika und Wohnräume im Untergeschoss werden genutzt', r.varianten[0].koerper.some(k => k.geschosse.some(g => g.art === 'ATT')) && r.varianten[0].werte.ugWohnen > 40);
  t('Lettenstrasse 5: Keller im Erdgeschoss ergibt sich aus der Maximierung, die Ausnützung ist ausgeschöpft', r.varianten[0].werte.egKeller > 10 && r.varianten[0].werte.ausschoepfung > 0.955);
  const ohne = O.vorschlagen(env, {...lauf, hang: false}); t('Lettenstrasse 5: ohne Wohnen im UG weniger vermietbare Fläche', ohne.varianten[0].werte.vermietbar < r.varianten[0].werte.vermietbar && ohne.varianten[0].werte.ugWohnen === 0); }
{ const env = fall('trichtenhausenstrasse-124.json'), r = O.vorschlagen(env, {...lauf, maxAnordnungen: 50}); pruefe('Trichtenhausenstrasse 124 (W3, 11 513 m², gebogene Grenzen)', env, r, {aus: 0.9});
  t('Trichtenhausenstrasse 124: mehrere Baukörper', r.varianten[0].koerper.length >= 4); }

console.log(`${ok} bestanden, ${bad} fehlgeschlagen`);
process.exit(bad ? 1 : 0);
