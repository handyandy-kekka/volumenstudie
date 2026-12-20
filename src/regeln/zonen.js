/* Zonenvorgaben: Parameter, Richtwerte, eingebaute Zonenbibliothek und Regeldaten (rules/). */
const DEF = {
  regime:'ZH', ziffer:'AZ', zifferVal:0.75, uez:0, aGSFabzug:0,
  vg:3, ug:1, dg:1, roof:'sattel', maxH:10.5, firstH:7, gesamtH:14, pitch:45, kniestock:0.5, attikaRueck:3, attikaMax:0.6, firstFrei:1,
  h:3.0, hUG:2.8, dachAufbau:0.4, hang:0,
  gaK:5, gaG:10, gaS:6,
  egOffset:0.15, egDelta:0, egLage:'strasse', abgr:0, abgrAnr:true, ugMax:1.5, ugHeraus:0,
  dgFactor:1, ugFactor:0, abzug:0,
  form:'auto', tiefeMax:14, tiefeMin:9, laengeMax:40, angle:'', reduce:'fp',
  whgBreite:9, whgGr:95, eff:0.78, egUse:'wohnen', bestand:'aus', baulinie:'ja', ver:3,
  mlzAb:0, mlzFaktor:1/3, mlzMax:0, p270:'ja', mhzAb:0, mhzFaktor:1, mhzMax:0, gaRed:0, gaRedH:3, egMax:0, gabarit:'ja', dgAnteil:0, gruenZ:0, reduktion:0, waldAbstand:30, koerper:0, koerperArt:'getrennt', versatz:0, koerperTeilung:'laengs', gebAbst:0, fpMin:80, ugHeraus:'nein', staffel:'ja', attikaWinkel:0, attikaBuendig:0, attikaLage:'mitte', attikaModus:'rundum', dgRegel:'faktor', aussenwand:0.3, zimmerMin:12, planBasis:'entwurf', produkt:'standard', lage:'stadt', nutzform:'miete', laermSeite:'keine', aussichtSeite:'keine'
};
let P = {...DEF};

// Vorgaben aus Zone und Baurecht, in der Seitenleiste änderbar. Die Baukörper selbst zeichnet der Nutzer.
const FIELDS = [
 ['Zone und Nutzungsziffer', [
  ['regime','Baubegriffe','sel',[['ZH','Kanton ZH (PBG)'],['IVHB','IVHB-Kanton']]],
  ['ziffer','Nutzungsziffer','sel',[['AZ','Ausnützungsziffer AZ'],['GFZ','Geschossflächenziffer GFZ'],['BMZ','Baumassenziffer BMZ'],['none','keine']]],
  ['zifferVal','Wert der Ziffer','num',0.01],
  ['uez','Überbauungsziffer ÜZ (0 = keine)','num',0.01],
  ['aGSFabzug','Nicht anrechenbare Grundstücksfläche m²','num',1],
  ['dgAnteil','Dach-/Attikageschoss max. Anteil der aGF (0 = frei)','num',0.05],
  ['gruenZ','Grünflächenziffer (0 = keine)','num',0.05],
  ['reduktion','Reduktion Ausnützung % (Nutzungstransfer / Reserve)','num',1]
 ]],
 ['Geschosse und Höhen', [
  ['vg','Vollgeschosse max.','num',1],
  ['ug','Anrechenbare Untergeschosse','num',1],
  ['dg','Dach- / Attikageschosse','num',1],
  ['roof','Dachform','sel',[['sattel','Satteldach'],['attika','Flachdach mit Attika'],['flach','Flachdach']]],
  ['maxH','Gebäude- / Fassadenhöhe max. m','num',0.1],
  ['firstH','Firsthöhe über Gebäudehöhe m (ZH)','num',0.1],
  ['gesamtH','Gesamthöhe max. m (IVHB)','num',0.1],
  ['pitch','Dachneigung °','num',1],
  ['kniestock','Kniestock m','num',0.1],
  ['attikaRueck','Rückversatz Attika m','num',0.1],
  ['attikaModus','Attika-Rückversatz','sel',[['rundum','ringsum'],['laengs','nur fiktive Traufseiten'],['laengs-h2','nur fiktive Traufseiten, h/2 (ZH IVHB, ABV Fig. 6.4)']]],
  ['attikaBuendig','Attika fassadenbündig, Anteil je Fassade (Dachaufbauten; 0 = nicht geregelt)','num',0.01],
  ['firstFrei','Firstrichtung frei bis Seitenverhältnis','num',0.01],
  ['attikaMax','Attika max. Anteil der VG-Fläche','num',0.05],
  ['dachAufbau','Dachaufbau m','num',0.05],
  ['hang','Hangzuschlag Höhe ab 10 % Neigung m','num',0.1],
  ['laengeMax','Gebäudelänge max. m (0 = keine)','num',1]
 ]],
 ['Abstände', [
  ['gaK','Grenzabstand klein m','num',0.5],
  ['gaG','Grenzabstand gross m','num',0.5],
  ['gaS','Strassen- / Baulinienabstand m','num',0.5],
  ['mlzAb','Mehrlängenzuschlag ab Fassadenlänge m (0 = keiner)','num',1],
  ['mlzMax','Grenzabstand mit Mehrlängenzuschlag max. m','num',0.5],
  ['gaRed','BZO: Grenzabstand kleiner je weggelassenes Vollgeschoss m (0 = nein)','num',0.5],
  ['p270','Kanton: Mehrhöhe ab 12 m (PBG § 270 Abs. 2)','sel',[['ja','prüfen'],['nein','nicht prüfen']]],
  ['mhzAb','BZO: Mehrhöhenzuschlag ab Höhe m (0 = keiner)','num',0.5],
  ['mhzFaktor','BZO: Mehrhöhenzuschlag, Anteil der Mehrhöhe','num',0.05],
  ['mhzMax','BZO: Grenzabstand mit Mehrhöhenzuschlag max. m (0 = offen)','num',0.5],
  ['waldAbstand','Waldabstand m, ohne Waldabstandslinie (0 = keiner)','num',1],
  ['baulinie','Baulinien','sel',[['ja','berücksichtigen'],['nein','nicht berücksichtigen']]]
 ]],
 ['Anrechenbarkeit', [
  ['dgRegel','Anrechnung DG/Attika','sel',[['ueberschuss','Überschuss über AZ ÷ VG (PBG § 255)'],['faktor','fester Anteil']]],
  ['dgFactor','Anteil DG/Attika anrechenbar','num',0.05],
  ['ugFactor','Anteil UG anrechenbar (ohne Kelleranteil je Geschoss)','num',0.05],
  ['ugHeraus','UG zählt als Geschoss ab Herausragen m (0 = Gesetz: halbe Geschosshöhe bzw. 2.5 m)','num',0.1],
  ['ugMax','Keller-UG höchstens sichtbar m (PBG § 293)','num',0.1],
  ['abzug','Abzug in Vollgeschossen %','num',1]
 ]],
 ['Darstellung', [
  ['gabarit','Gabarit (rechtliche Hülle) im 3D','sel',[['ja','anzeigen'],['nein','ausblenden']]],
  ['bestand','Bestand auf der Parzelle','sel',[['aus','ausblenden (wird ersetzt)'],['ein','im 3D anzeigen']]]
 ]]
];

/* Zonenvorgaben: Bibliothek (lokal gespeichert) + Richtwerte */
const LIBKEY = 'volumenstudie-zonen-v1';
const lib = () => { try { return JSON.parse(localStorage.getItem(LIBKEY)) || {}; } catch { return {}; } };
const zoneKey = () => S.oereb && S.oereb.zone ? `${S.oereb.bfs}|${S.oereb.zone}` : null;
function guessZone(t, canton) {
  const p = {...DEF, regime: canton === 'ZH' ? 'ZH' : 'IVHB'};
  const m = (t || '').match(/\b(W|WG|WA|WM|WS|M|K|Z|ZE|WG|WGB)\s?(\d)(?:\s?\/\s?(\d{2,3}))?\b/i) || (t || '').match(/(\d)\s?-?geschoss/i);
  const vg = m ? +(m[2] || m[1]) : 2;
  p.vg = Math.min(8, Math.max(1, vg));
  const AZ = {1:.25, 2:.45, 3:.75, 4:1.05, 5:1.3, 6:1.6, 7:1.9, 8:2.2}, GK = {1:5,2:5,3:5,4:6,5:7,6:7,7:8,8:8}, GG = {1:7,2:8,3:10,4:12,5:14,6:14,7:14,8:14};
  p.zifferVal = m && m[3] ? +m[3]/100 : AZ[p.vg];
  p.maxH = 1.5 + 3*p.vg; p.gesamtH = p.maxH + 3.5;
  p.gaK = GK[p.vg]; p.gaG = GG[p.vg]; p.dg = p.vg >= 3 ? 2 : 1;
  if (/kern|zentrum|altstadt|dorf/i.test(t)) { p.ziffer = 'none'; p.gaK = 3.5; p.gaG = 3.5; p.vg = Math.max(2, p.vg); p.maxH = 1.5 + 3*p.vg; }
  if (/industrie|gewerbe(?!erleicht)|arbeitsplatz/i.test(t) && !/wohn/i.test(t)) { p.ziffer = 'BMZ'; p.zifferVal = 5; p.roof = 'flach'; p.maxH = 15; p.vg = 4; p.dg = 0; p.gaK = 3.5; p.gaG = 3.5; }
  if (p.regime === 'IVHB') { p.ziffer = p.ziffer === 'AZ' ? 'GFZ' : p.ziffer; if (p.roof === 'sattel') p.roof = 'attika'; p.dg = Math.min(p.dg, 1); }
  return p;
}


/* Eingebaute Zonenbibliothek (Werte aus den geltenden Bau- und Zonenordnungen, Stand Dezember 2026) */
const ZH0 = {regime:'ZH', dgRegel:'ueberschuss', ziffer:'AZ', ug:1, roof:'sattel', firstH:7, pitch:45, kniestock:0.5};
const IV0 = {regime:'IVHB', ziffer:'AZ', ug:1, roof:'attika', attikaRueck:2, attikaMax:0.6};
const ZLIB = {
 261: {src:'Geltende BZO Stadt Zürich (AS 700.100, Fassung v45), Art. 13, 18, 19, 34', base:{...ZH0, roof:'attika', attikaRueck:2, attikaMax:0.8, gaK:5, gaG:5, dg:1},
  hint:'Ein Grundgrenzabstand von 5 m, kein grosser Abstand; Mehrlängenzuschlag ab 12 m Fassade (Art. 14) nicht abgebildet. Attika im 45°-Profil ab 1 m über OK Boden (Art. 7a).',
  z:{'W2BI':{vg:2,zifferVal:.40,maxH:9,uez:.22,laengeMax:25},'W2BII':{vg:2,zifferVal:.40,maxH:9,uez:.22,laengeMax:20},'W2BIII':{vg:2,zifferVal:.45,maxH:9,uez:.25,laengeMax:0},
     'W2':{vg:2,zifferVal:.60,maxH:9},'W3':{vg:3,zifferVal:.90,maxH:9.5,ug:0},'W4B':{vg:4,zifferVal:1.05,maxH:12.5,ug:0},'W4':{vg:4,zifferVal:1.20,maxH:12.5,ug:0},
     'W5':{vg:5,zifferVal:1.65,maxH:15.5,ug:0},'W6':{vg:6,zifferVal:2.05,maxH:18.5,ug:0},
     'Z5':{vg:5,zifferVal:2.0,maxH:19,gaK:3.5,gaG:3.5},'Z6':{vg:6,zifferVal:2.3,maxH:22,gaK:3.5,gaG:3.5},'Z7':{vg:7,zifferVal:2.6,maxH:25,gaK:3.5,gaG:3.5},
     'IGI':{vg:7,dg:0,ziffer:'BMZ',zifferVal:12,maxH:25,roof:'flach',gaK:3.5,gaG:3.5},'IGII':{vg:7,dg:0,ziffer:'BMZ',zifferVal:12,maxH:25,roof:'flach',gaK:3.5,gaG:3.5},'IGIII':{vg:7,dg:0,ziffer:'BMZ',zifferVal:12,maxH:25,roof:'flach',gaK:3.5,gaG:3.5},
     'K2':{vg:2,zifferVal:.60,maxH:7.5,roof:'sattel'},'K3':{vg:3,zifferVal:.90,maxH:10.5,roof:'sattel'},'K4':{vg:4,zifferVal:1.30,maxH:13.5,gaK:3.5,gaG:3.5,roof:'sattel'},'K5':{vg:5,zifferVal:1.70,maxH:16.5,gaK:3.5,gaG:3.5,roof:'sattel'}}},
 160: {src:'BZO Zumikon 2019, Art. 6, 12, 15, 17, 20 (Gemeinde harmonisiert: Baubegriffe nach IVHB/PBG geltende Fassung)', base:{...ZH0, regime:'IVHB', dg:2, laengeMax:35},
  hint:'Grosser Abstand gilt für die längere, gegen Süden gerichtete Seite (in W2/25 für die zwei südlichsten Seiten). Abgrabungen höchstens 1 m (Art. 30). Revision mit Vorwirkung beachten.',
  z:{'W2/25':{vg:2,zifferVal:.25,maxH:6.5,firstH:4.5,gaK:5,gaG:10},'W2/35':{vg:2,zifferVal:.35,maxH:7,firstH:5,gaK:5,gaG:9},'W2/40':{vg:2,zifferVal:.40,maxH:7.5,firstH:6,gaK:5,gaG:9},'W2/60':{vg:2,zifferVal:.60,maxH:8.1,firstH:6,gaK:5,gaG:9},
     'Q35A':{vg:2,zifferVal:.35,maxH:7,firstH:5,gaK:5,gaG:9},'Q35B':{vg:2,zifferVal:.35,maxH:7,firstH:5,gaK:5,gaG:5},'Q40':{vg:2,zifferVal:.40,maxH:7.5,firstH:6,gaK:5,gaG:9},'Q60':{vg:2,zifferVal:.60,maxH:8.1,firstH:6,gaK:5,gaG:9},
     'Z':{vg:3,dg:1,zifferVal:.75,maxH:11.5,firstH:3,gaK:5,gaG:5,laengeMax:40},'K':{vg:2,dg:1,ziffer:'none',maxH:7.5,gaK:5,gaG:5,laengeMax:30,tiefeMax:16},
     'G':{vg:3,dg:0,ziffer:'BMZ',zifferVal:3.5,roof:'flach',maxH:9,gaK:5,gaG:5}}},
 293: {src:'BZO Wädenswil (Stand 24.07.2020), Art. 3, 7, 10, 16', base:{...ZH0, dg:2},
  hint:'In W2/40 und W3/55 dürfen anrechenbare DG und UG zusammen höchstens die halbe Vollgeschossfläche erreichen. WG-Zonen: Gewerbezuschlag 15 % nicht eingerechnet.',
  z:{'W2/30':{vg:2,zifferVal:.30,maxH:7.5,firstH:5.5,gaK:4,gaG:8,laengeMax:30,ug:0},'W2/40':{vg:2,zifferVal:.40,maxH:7.5,firstH:5.5,gaK:4,gaG:8,laengeMax:30},
     'W3/55':{vg:3,zifferVal:.55,maxH:10.5,firstH:6.5,gaK:5,gaG:10,laengeMax:40},'W4/70':{vg:4,zifferVal:.70,maxH:13.5,firstH:6.5,gaK:6,gaG:12,laengeMax:50},
     'WG3/55':{vg:3,zifferVal:.55,maxH:10.5,firstH:6.5,gaK:5,gaG:10,laengeMax:40},'WG4/70':{vg:4,zifferVal:.70,maxH:13.5,firstH:6.5,gaK:6,gaG:12,laengeMax:50},'WG5/85':{vg:5,zifferVal:.85,maxH:16.5,firstH:6.5,gaK:7,gaG:14,laengeMax:60},
     'KA':{vg:4,ziffer:'none',maxH:13.5,gaK:6,gaG:6},'KB':{vg:3,zifferVal:.90,maxH:10.5,gaK:5,gaG:5},'KC':{vg:2,zifferVal:.50,maxH:7.5,gaK:5,gaG:5},
     'IA':{vg:6,dg:0,ziffer:'BMZ',zifferVal:6,uez:.6,roof:'flach',maxH:22,gaK:11,gaG:11},'IB':{vg:5,dg:0,ziffer:'BMZ',zifferVal:6,uez:.6,roof:'flach',maxH:18,gaK:9,gaG:9},'IC':{vg:4,dg:0,ziffer:'BMZ',zifferVal:5,uez:.6,roof:'flach',maxH:13.5,gaK:6.75,gaG:6.75},
     'GA':{vg:4,dg:0,ziffer:'BMZ',zifferVal:4,uez:.5,roof:'flach',maxH:15,gaK:6,gaG:6},'GB':{vg:3,dg:0,ziffer:'BMZ',zifferVal:2.5,uez:.4,roof:'flach',maxH:12,gaK:6,gaG:6}}},
 51: {src:'BZO Bachenbülach (Stand 26.07.2017), Art. 10, 29, 30, 33', base:{...ZH0, laengeMax:25, gaK:4, gaG:8},
  hint:'Satteldach 40–45° vorgeschrieben (Art. 15). Mehrlängenzuschlag ab 20 m Fassade, ein Fünftel, max. 4 m (Art. 43), nicht abgebildet. Bei mittlerer Neigung ab 15 % kann der grosse Abstand reduziert werden.',
  z:{'W2/25':{vg:2,dg:1,zifferVal:.25,maxH:6.5,firstH:4},'W2/30':{vg:2,dg:1,zifferVal:.30,maxH:7.5,firstH:4.5},'W2/35':{vg:2,dg:2,zifferVal:.35,maxH:7.5,firstH:5.5},'W2/40':{vg:2,dg:2,zifferVal:.40,maxH:7.5,firstH:5.5},
     'WG2/45':{vg:2,dg:2,zifferVal:.45,maxH:7.5,firstH:5.5,laengeMax:30},'K':{vg:2,dg:2,zifferVal:.50,maxH:7.5,gaK:4,gaG:5,laengeMax:30},
     'I1':{vg:6,dg:0,ziffer:'BMZ',zifferVal:6,roof:'flach',maxH:21.5,gaK:5,gaG:5},'I2':{vg:4,dg:0,ziffer:'BMZ',zifferVal:5,roof:'flach',maxH:13.5,gaK:5,gaG:5},'G':{vg:3,dg:0,ziffer:'BMZ',zifferVal:4,roof:'flach',maxH:10.5,gaK:5,gaG:5}}},
 4001: {src:'BNO Aarau, Anhang 1 und § 48', base:{...IV0, hang:1},
  hint:'Fassadenhöhe traufseitig, Gesamthöhe Flachdach. Hangbauten: talseitig +1 m (§ 48). Gartenstadt: ÜZ und Grünflächenziffer in Revision (ÜZ 0.30 bis 0.35).',
  z:{'WO2':{vg:2,zifferVal:.50,maxH:8.5,gesamtH:11,gaK:4,gaG:4,laengeMax:22},'WO3':{vg:3,zifferVal:.75,maxH:12,gesamtH:14,gaK:5,gaG:8},
     'GS2':{vg:2,zifferVal:.50,maxH:8.5,gesamtH:11,gaK:4,gaG:4,laengeMax:22,uez:.35},'GS3':{vg:3,zifferVal:.60,maxH:12,gesamtH:14,gaK:5,gaG:8,laengeMax:22,uez:.35},
     'AW3':{vg:3,zifferVal:.75,maxH:12,gesamtH:14,gaK:4,gaG:4},'AW4':{vg:4,zifferVal:1.0,maxH:15,gesamtH:17,gaK:4,gaG:8},'AW5':{vg:5,zifferVal:1.25,maxH:17,gesamtH:21,gaK:4,gaG:8},
     'ZE3':{vg:3,zifferVal:.75,maxH:12,gesamtH:14,gaK:4,gaG:4},'ZE4':{vg:4,zifferVal:1.0,maxH:15,gesamtH:17,gaK:4,gaG:4},'ZE5':{vg:5,ziffer:'none',maxH:17,gesamtH:21,gaK:4,gaG:4},'ZE6':{vg:6,ziffer:'none',maxH:20,gesamtH:24,gaK:4,gaG:4},
     'AR':{vg:6,dg:0,ziffer:'BMZ',zifferVal:8,roof:'flach',maxH:22,gesamtH:22,gaK:3,gaG:3}}},
 1061: {src:'BZR Stadt Luzern 2013 (Ausgabe 2024), Art. 26, 29; PBG LU', base:{...IV0, ziffer:'none', attikaMax:0.2},
  hint:'Die Überbauungsziffer hängt von der Ordnungsnummer im Zonenplan ab (BZR Anhang 1) und muss eingetragen werden. Grenzabstand nach PBG LU: halbe Fassadenhöhe, mindestens 4 m (Richtwert). Attika höchstens 1/5 der Vollgeschossfläche, ab 5 Geschossen 1/2, Rückversatz 2 m.',
  fn: t => { const m = t.match(/bis\s*(\d+(?:[.,]\d+)?)\s*m/i); if (!m) return null; const H = parseFloat(m[1].replace(',', '.')), vg = Math.max(1, Math.floor((H - 0.4) / 3)), ga = Math.max(4, Math.round(H / 2 * 2) / 2);
    return {vg, maxH: H, gesamtH: H, dg: 1, gaK: ga, gaG: ga, attikaMax: vg >= 5 ? 0.5 : 0.2}; }}
};
const zcode = t => { const m = (t || '').match(/[\(\[]([^\)\]]+)[\)\]]\s*$/) || (t || '').match(/[\(\[]([^\)\]]+)[\)\]]/); return m ? m[1].toUpperCase().replace(/%/g, '').replace(/\s+/g, '').replace(/^W0/, 'WO') : null; };
/* Regeldaten (rules/*.js) in Parameter, Regelliste und Prüfliste übersetzen */
const RULES = () => window.VS_RULES || {kantone: {}, gemeinden: {}};
/* Zonenschlüssel zur Bezeichnung im Zonenplan: genau, sonst mit Zusatzbuchstabe (QI/5a = Zone QI/5, Gebiet a; Oe3F = Oe3 mit Zusatz F) */
function ruleKey(zonen, c) {
  c = (c || '').toUpperCase(); if (!c) return null;
  const ks = Object.keys(zonen), key = ks.find(k => k.toUpperCase() === c); if (key) return {key, variante: ''};
  const m = c.match(/^(.*\d)([A-Z])$/), kb = m && ks.find(k => k.toUpperCase() === m[1]);
  return kb ? {key: kb, variante: m[2]} : null;
}
function ruleZone(bfs, t) {
  const G = RULES().gemeinden[+bfs]; if (!G || !t) return null;
  const rev = S.bzoStand === 'revision', RV = G.revision;
  const c = zcode(t) || ((t.match(/\b(W\d\w*|Z\d\w?|K\d|IG ?I{1,3}|Oe\d\w?|Q[I]{1,3}\/\d\w?)\b/i) || [])[1] || '').toUpperCase().replace(/\s+/g, '');
  // BZO-Revision: ist die Zone dort erfasst, gelten deren Zonenwerte; allgemeine Regeln und Zonenart der Revision überschreiben die geltenden
  const rkR = rev && RV && RV.zonen ? ruleKey(RV.zonen, c) : null, revZ = !!rkR, rk = rkR || ruleKey(G.zonen, c); if (!rk) return null;
  const key = rk.key, ZN = revZ ? RV.zonen : G.zonen, z0 = ZN[key], va = (z0._varianten || {})[rk.variante] || {};
  const z = {...z0, ...va, _regeln: [...(z0._regeln || []), ...(va._regeln || [])]};
  const zArt = revZ ? {...G.zonenArt, ...RV.zonenArt} : G.zonenArt, zTitel = revZ ? {...G.zonenTitel, ...RV.zonenTitel} : G.zonenTitel, zEinh = revZ ? {...G.zonenEinheit, ...RV.zonenEinheit} : (G.zonenEinheit || {});
  const K = RULES().kantone[G.kanton] || {regeln: {}}, p = {...DEF, ug: 0, laengeMax: 0}, rules = [], check = [], art = {};
  const fmt = (v, u) => typeof v === 'number' && u === '%' ? Math.round(v * 100) + ' %' : typeof v === 'number' ? (Math.abs(v - Math.round(v)) < 1e-9 ? String(v) : v < 1 ? f2(v) : f1(v)) + (u ? ' ' + u : '') : v == null ? '' : String(v);
  // Eine Regel mit Rechenwert ersetzt die gleichnamige einer allgemeineren Ebene (Zone vor Zonenart vor Gemeinde)
  const setze = (k, r) => { if (k) { const i = rules.findIndex(x => x.key === k); if (i >= 0) rules.splice(i, 1); if (r.art) art[k] = r.art; } rules.push({...r, key: k}); };
  const ebene = (name, obj) => { for (const [k, r] of Object.entries(obj || {})) { const wert = r.v != null && k in DEF; if (wert) p[k] = r.v; setze(wert ? k : null, {ebene: name, titel: r.titel, wert: fmt(r.v, r.u), art: r.art, status: r.status, note: r.note}); } };
  // Subsidiarität: zuerst das kantonale Recht in der Fassung, die zu den Begriffen des Erlasses gehört; die BZO ersetzt nur, was sie selbst regelt
  const reg = (revZ && RV.begriffe) || (G.allgemein.regime && G.allgemein.regime.v) || 'ZH';
  for (const r of Object.values(K.regeln)) { if (r.gilt && r.gilt !== reg) continue; if (r.key && r.v != null) p[r.key] = r.v; rules.push({ebene: 'Kanton', titel: r.titel, wert: fmt(r.v, r.u), art: r.art, status: r.status, note: r.note}); }
  ebene(G.name, G.allgemein);
  ebene(G.name, (G.gruppen || {})[z._gruppe]);
  if (revZ) { ebene(G.name + ' (Revision)', RV.allgemein); ebene(G.name + ' (Revision)', (RV.gruppen || {})[z._gruppe]); }
  const code = key + (rk.variante && (z0._varianten || {})[rk.variante] ? rk.variante.toLowerCase() : ''), zStatus = k => (z._pruefen || []).includes(k) ? 'pruefen' : ((revZ && RV.zonenStatus) || 'gesichert');
  for (const [k, v] of Object.entries(z)) { if (k.startsWith('_')) continue; p[k] = v;
    setze(k, {ebene: 'Zone ' + code, titel: zTitel[k] || k, wert: fmt(v, (k === 'zifferVal' && z.ziffer === 'BMZ') ? 'm³/m²' : ['zifferVal', 'dgAnteil', 'gruenZ', 'uez'].includes(k) ? '%' : zEinh[k]), art: (z._artK && z._artK[k]) || z._art || zArt[k] || '', status: zStatus(k)}); }
  for (const r of z._regeln || []) setze(null, {ebene: 'Zone ' + code, ...r});
  // Arealüberbauung als Bauweise: mehr Geschosse und Höhe, Ausnützungsbonus, Dachgeschoss voll angerechnet
  const A = revZ ? RV.areal : G.areal, az = A && S.bauweise === 'areal' ? A.zonen[key] : null; let areal = false;
  if (az) { areal = true; const vg0 = p.vg, az0 = p.zifferVal;
    for (const [k, v] of Object.entries(az)) { if (k === 'zifferVal') continue; p[k] = v; setze(k, {ebene: 'Arealüberbauung', titel: zTitel[k] || k, wert: fmt(v, zEinh[k]), art: (A.artK && A.artK[k]) || A.artGeschosse || A.art, status: 'gesichert'}); }
    if (p.ziffer === 'AZ' && az.zifferVal > 0) { p.zifferVal = az.zifferVal; p.dgRegel = 'faktor'; p.dgFactor = 1; p.dgAnteil = 0;
      setze('zifferVal', {ebene: 'Arealüberbauung', titel: 'Ausnützungsziffer für Voll- und anrechenbare Dachgeschosse zusammen (Dachgeschoss voll angerechnet)', wert: fmt(p.zifferVal, '%'), art: A.artZiffer || A.art, status: 'gesichert'}); }
    else if (p.ziffer === 'AZ' && vg0 > 0) { p.zifferVal = Math.round((az0 + az0 / vg0 + (A.bonus || 0)) * 1e4) / 1e4; p.dgRegel = 'faktor'; p.dgFactor = 1;
      setze('zifferVal', {ebene: 'Arealüberbauung', titel: `Ausnützungsziffer mit Bonus: ${fmt(az0, '%')} + ${fmt(az0, '%')} ÷ ${vg0} + ${fmt(A.bonus || 0, '%')}, Dachgeschoss voll angerechnet`, wert: fmt(p.zifferVal, '%'), art: A.artZiffer || A.art, status: 'auslegung'}); }
    p.gebAbst = 7; setze('gebAbst', {ebene: 'Arealüberbauung', titel: 'Gebäudeabstand innerhalb des Areals nach kantonalem Recht (zweimal 3.5 m, dazu die Mehrhöhe ab 12 m)', wert: '7 m', art: 'PBG § 270', status: 'auslegung'});
    for (const {nurMit, ...r} of A.regeln || []) if (!nurMit || nurMit in az) setze(null, {ebene: 'Arealüberbauung', ...r}); }
  if (p.roof === 'attika') { p.attikaProfil = G.allgemein.attikaProfil ? G.allgemein.attikaProfil.v : 1; p.attikaRueck = Math.max(0, p.h + p.dachAufbau - p.attikaProfil); p.attikaMax = 1; }
  p.mlzMax = p.mlzMax || 0; p.ver = DEF.ver;
  for (const r of rules) if (r.status !== 'gesichert') check.push({titel: r.titel + (r.wert && /\d/.test(r.wert) ? ': ' + r.wert : '') + (r.note ? ' – ' + r.note : ''), art: r.art, status: r.status});
  if (rev && !revZ) check.unshift({titel: 'BZO-Revision gewählt, für diese Zone sind deren Werte aber noch nicht erfasst: gerechnet wird mit der geltenden BZO.', art: (RV && RV.erlass) || 'E-BZO', status: 'pruefen'});
  if (S.bauweise === 'areal' && G.areal && !areal) check.unshift({titel: 'Arealüberbauung gewählt: in dieser Zone nicht zulässig oder nicht erfasst. Gerechnet wird die Regelbauweise.', art: (A || G.areal).art, status: 'pruefen'});
  if (areal) { const fl = S.parcel && (S.parcel.area || (S.oereb && S.oereb.landArea)); 
    if (fl > 0 && fl < A.minFlaeche) check.unshift({titel: `Arealüberbauung: die Parzelle hat ${Math.round(fl)} m², nötig sind mindestens ${A.minFlaeche} m² Arealfläche (mehrere Parzellen zusammen möglich).`, art: A.art, status: 'pruefen'});
    for (const q of A.pruefen || []) check.push({...q, status: 'pruefen'}); }
  // Überlagernde Festlegungen des ÖREB-Katasters auf dieser Parzelle. Änderungen mit Vorwirkung zählen nur beim BZO-Stand «Revision»
  const ueb = S.oereb && +S.oereb.bfs === +bfs ? [...(S.oereb.over || []), ...(rev ? S.oereb.pending || [] : [])].map(x => x.txt || '') : [];
  for (const u of G.ueberlagerungen || []) { const re = new RegExp(u.muster, 'i'); if (ueb.some(x => re.test(x))) check.push({titel: u.titel, art: u.art, status: 'pruefen'}); }
  for (const q of [...(revZ ? RV.pruefen || [] : []), ...(G.pruefen || [])]) check.push({...q, status: 'pruefen'});
  return {p, src: revZ ? RV.erlass : G.erlass, url: revZ ? RV.url : G.url, code, hint: revZ && RV.hinweis ? RV.hinweis : K.begriffe, rules, check, art, areal};
}
/* Artikel zu einem Parameter der gewählten Zone, für die Meldungen der Prüfung */
function zoneArt(key) {
  const L = S.libInfo, G = S.oereb && RULES().gemeinden[+S.oereb.bfs];
  const a = (L && L.art && L.art[key]) || (G ? (G.zonenArt && G.zonenArt[key]) || (G.allgemein && G.allgemein[key] && G.allgemein[key].art) || '' : '');
  return /^Art\./.test(a) ? 'BZO ' + a : a;
}
function libZone(bfs, t) {
  const rz = ruleZone(bfs, t); if (rz) return rz;
  const L = ZLIB[+bfs]; if (!L || !t) return null;
  const c = zcode(t); let z = c && L.z ? L.z[c] : null;
  if (!z && c && L.z) z = L.z[c.replace(/^([A-Z]+)(\d)\/(\d+)$/, '$1$2/$3')] || null;
  if (!z && L.fn) z = L.fn(t);
  if (!z) return null;
  const p = {...DEF, ...L.base, ...z};
  // Harmonisierte Gemeinde ohne eigene Gesamthöhe: Dachprofil über der Fassadenhöhe (PBG § 280 Abs. 1: giebelseitig 45°, max. 7 m bzw. BZO-Mass)
  if (p.regime === 'IVHB' && !('gesamtH' in z) && !('gesamtH' in L.base)) p.gesamtH = p.maxH + (p.roof === 'sattel' ? +p.firstH : p.roof === 'attika' ? p.h + p.dachAufbau : 0);
  return {p, src: L.src, hint: L.hint, code: c};
}
