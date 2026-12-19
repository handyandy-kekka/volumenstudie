/* Regeldaten Stadt Zürich (BFS 261). Reine Daten, keine Logik.
   Quelle: geltende BZO (AS 700.100), Fassung v45 mit allen Änderungen bis 15.04.2026. Zonenwerte aus Art. 13, 18, 19 und 34. */
(window.VS_RULES = window.VS_RULES || {kantone: {}, gemeinden: {}}).gemeinden[261] = {
  name: 'Stadt Zürich', kanton: 'ZH',
  erlass: 'Geltende BZO Stadt Zürich (AS 700.100, Fassung v45, Stand 15.04.2026)',
  url: 'https://www.stadt-zuerich.ch/dam/web/de/politik-verwaltung/politik-recht/amtliche-sammlung/700/100/700.100-bzo-2016-08.2026-v45.pdf',
  begriffe: 'ZH',
  // Werte für alle Zonen dieser Gemeinde, falls die Zone nichts anderes sagt
  allgemein: {
    regime:   {v: 'ZH', titel: 'Baubegriffe nach PBG ZH (noch nicht IVHB)', art: 'BZO 2016', status: 'gesichert'},
    ziffer:   {v: 'AZ', titel: 'Nutzungsziffer: Ausnützungsziffer', art: 'Art. 13 Abs. 1', status: 'gesichert'},
    gaK:      {v: 5, u: 'm', titel: 'Grundgrenzabstand', art: 'Art. 13 Abs. 1', status: 'gesichert'},
    gaG:      {v: 5, u: 'm', titel: 'Kein grosser Grundabstand (gleich wie klein)', art: 'Art. 13 Abs. 1', status: 'gesichert'},
    gaS:      {v: 6, u: 'm', titel: 'Abstand zu Strassen und Plätzen ohne Verkehrsbaulinie (Wege 3.5 m)', art: 'Art. 12 Abs. 1', status: 'gesichert'},
    mlzAb:    {v: 12, u: 'm', titel: 'Mehrlängenzuschlag ab Fassadenlänge', art: 'Art. 14', status: 'gesichert'},
    mlzFaktor:{v: 1/3, u: '', titel: 'Mehrlängenzuschlag: ein Drittel der Mehrlänge', art: 'Art. 14', status: 'gesichert'},
    mhzAb:    {v: 0, u: 'm', titel: 'Kein kommunaler Mehrhöhenzuschlag in der Regelbauweise', art: 'Art. 13', status: 'pruefen', note: 'In der BZO nicht gefunden, bitte bestätigen'},
    egMax:    {v: 1, u: 'm', titel: 'Unterstes Geschoss höchstens 1 m über gewachsenem Boden (W3 bis W6)', art: 'Art. 13 Abs. 3', status: 'gesichert'},
    roof:     {v: 'attika', titel: 'Flachdach mit Attika (Schrägdach ebenso zulässig)', art: 'Art. 7a', status: 'auslegung'},
    attikaProfil: {v: 1, u: 'm', titel: 'Attika im 45°-Profil, angesetzt 1 m über Schnittlinie Fassade und Fussboden (Traufseiten)', art: 'Art. 7a Abs. 1', status: 'gesichert'},
    attikaModus: {v: 'laengs', titel: 'Attika-Rückversatz nur an den fiktiven Traufseiten, Giebelseiten fassadenbündig', art: 'Art. 7a Abs. 1, ABV Figur 6.4', status: 'gesichert'},
    firstFrei: {v: 1.34, titel: 'Firstrichtung bei Flachdächern bis zum Seitenverhältnis 4:3 frei wählbar, sonst nach der Gebäudelängsseite', art: 'Art. 7a', status: 'pruefen', note: 'Aus dem Textauszug der BZO gelesen, nicht am PDF geprüft'},
    attikaHang: {titel: 'In 2- bis 4-geschossigen Wohnzonen hangseitig fassadenbündig zulässig', art: 'Art. 7a Abs. 2', status: 'gesichert'},
    dg:       {v: 1, titel: 'Anrechenbares Dachgeschoss höchstens', art: 'Art. 13 Abs. 1', status: 'gesichert'},
    gruen:    {v: 2/3, titel: 'Begrünung: mindestens zwei Drittel der nicht überbauten Fläche', art: 'Art. 11 Abs. 2', status: 'gesichert'},
    hoeheTerrain: {titel: 'Gebäudehöhe gilt auch ab gestaltetem Terrain', art: 'Art. 10 Abs. 2', status: 'gesichert'}
  },
  zonen: {
    W2bI:   {vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.40, mlzMax: 10, laengeMax: 25, uez: 0.22, _pruefen: ['laengeMax', 'uez']},
    W2bII:  {vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.40, mlzMax: 10, laengeMax: 25, uez: 0.22, _pruefen: ['laengeMax', 'uez']},
    W2bIII: {vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.45, mlzMax: 10, laengeMax: 25, uez: 0.25, _pruefen: ['laengeMax', 'uez']},
    W2:     {vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.60, mlzMax: 10},
    W3:     {vg: 3, dg: 1, ug: 0, maxH: 9.5,  zifferVal: 0.90, mlzMax: 10},
    W4b:    {vg: 4, dg: 1, ug: 0, maxH: 12.5, zifferVal: 1.05, mlzMax: 11},
    W4:     {vg: 4, dg: 1, ug: 0, maxH: 12.5, zifferVal: 1.20, mlzMax: 11},
    W5:     {vg: 5, dg: 1, ug: 0, maxH: 15.5, zifferVal: 1.65, mlzMax: 12},
    W6:     {vg: 6, dg: 1, ug: 0, maxH: 18.5, zifferVal: 2.05, mlzMax: 13},
    // Zentrumszonen (Art. 18), Kernzonen mit Baubereichen (Art. 34), Industrie- und Gewerbezonen (Art. 19).
    // Der Mehrlängenzuschlag von Art. 14 steht bei den Wohnzonen; für diese Zonen ist er hier nicht angesetzt.
    Z5:     {vg: 5, dg: 1, ug: 1, maxH: 19,   zifferVal: 2.00, gaK: 3.5, gaG: 3.5, mlzAb: 0, _art: 'Art. 18', _pruefen: ['mlzAb']},
    Z6:     {vg: 6, dg: 1, ug: 1, maxH: 22,   zifferVal: 2.30, gaK: 3.5, gaG: 3.5, mlzAb: 0, _art: 'Art. 18', _pruefen: ['mlzAb']},
    Z7:     {vg: 7, dg: 1, ug: 1, maxH: 25,   zifferVal: 2.60, gaK: 3.5, gaG: 3.5, mlzAb: 0, _art: 'Art. 18', _pruefen: ['mlzAb']},
    K2:     {vg: 2, dg: 1, ug: 1, maxH: 7.5,  zifferVal: 0.60, gaK: 5,   gaG: 5,   mlzAb: 0, roof: 'sattel', _art: 'Art. 34', _pruefen: ['mlzAb', 'roof']},
    K3:     {vg: 3, dg: 1, ug: 1, maxH: 10.5, zifferVal: 0.90, gaK: 5,   gaG: 5,   mlzAb: 0, roof: 'sattel', _art: 'Art. 34', _pruefen: ['mlzAb', 'roof']},
    K4:     {vg: 4, dg: 1, ug: 1, maxH: 13.5, zifferVal: 1.30, gaK: 3.5, gaG: 3.5, mlzAb: 0, roof: 'sattel', _art: 'Art. 34', _pruefen: ['mlzAb', 'roof']},
    K5:     {vg: 5, dg: 1, ug: 1, maxH: 16.5, zifferVal: 1.70, gaK: 3.5, gaG: 3.5, mlzAb: 0, roof: 'sattel', _art: 'Art. 34', _pruefen: ['mlzAb', 'roof']},
    IGI:    {vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, mlzAb: 0, roof: 'flach', _art: 'Art. 19', _pruefen: ['mlzAb']},
    IGII:   {vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, mlzAb: 0, roof: 'flach', _art: 'Art. 19', _pruefen: ['mlzAb']},
    IGIII:  {vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, mlzAb: 0, roof: 'flach', _art: 'Art. 19', _pruefen: ['mlzAb']}
  },
  zonenArt: {vg: 'Art. 13 Abs. 1', dg: 'Art. 13 Abs. 1', ug: 'Art. 13 Abs. 1, Art. 8 Abs. 7', maxH: 'Art. 13 Abs. 1', zifferVal: 'Art. 13 Abs. 1', mlzMax: 'Art. 14', laengeMax: 'Art. 13 Abs. 1', uez: 'Art. 13 Abs. 1'},
  zonenTitel: {ziffer: 'Nutzungsziffer', gaK: 'Grundgrenzabstand', gaG: 'Grosser Grundabstand (gleich wie klein)', mlzAb: 'Mehrlängenzuschlag (0 = nicht angesetzt)', roof: 'Dachform (Annahme)', vg: 'Vollgeschosse höchstens', dg: 'Anrechenbare Dachgeschosse', ug: 'Anrechenbare Untergeschosse', maxH: 'Gebäudehöhe höchstens', zifferVal: 'Nutzungsziffer höchstens', mlzMax: 'Grenzabstand mit Mehrlängenzuschlag höchstens', laengeMax: 'Gebäudelänge höchstens', uez: 'Überbauungsziffer Hauptgebäude'},
  zonenEinheit: {maxH: 'm', zifferVal: '', mlzMax: 'm', laengeMax: 'm', gaK: 'm', gaG: 'm'},
  // Projektierte Überbauungen der Umgebung: Fussabdruck aus der amtlichen Vermessung (projektierte Gebäude, über EGID), Höhe = baurechtlich zulässige Gebäudehöhe
  projekte: [
    {name: 'Arealüberbauung Harsplen (Witikon, Kat.-Nr. WI4545, Wohnzone W4)', egid: ['302068980', '302068981', '302068982', '302068983', '302068984', '302068985', '302068986', '302068987'], h: 25,
      art: 'Art. 8 (Arealüberbauung: 7 Vollgeschosse, Gebäudehöhe 25 m)', status: 'pruefen', note: 'Höhe ohne Dachgeschoss, gemessen ab dem tiefsten Terrainpunkt am Fussabdruck. Wert aus der BZO-Fassung 2015 übernommen, in der geltenden Fassung zu bestätigen.'}
  ],
  // Punkte, die das Werkzeug nicht rechnet und die immer von Hand zu prüfen sind
  pruefen: [
    {titel: 'BZO-Revision (E-BZO) mit IVHB-Begriffen: öffentliche Auflage 18.03. bis 01.06.2026, negative Vorwirkung. Werte der Revision sind hier noch nicht erfasst.', art: 'STRB 321/2026', url: 'https://oerebdocs.zh.ch/getDoc?docid=89'},
    {titel: 'Arealüberbauung (Bonus, zusätzliche Geschosse) nicht gerechnet', art: 'Art. 8'},
    {titel: 'Gebiete mit erhöhter Ausnützung entlang bezeichneter Strassen nicht gerechnet', art: 'Art. 13 Abs. 2'},
    {titel: 'Wohnanteil gemäss Zonenplan', art: 'Art. 6'},
    {titel: 'Quartiererhaltungszonen (QI bis QIII) sind nicht erfasst: Geschosszahl und Höhe hängen vom Gebiet ab', art: 'Art. 24c ff.'},
    {titel: 'In Industrie- und Gewerbezonen zusätzlich: Ausnützung für Handel und Dienstleistung, Freiflächenziffer', art: 'Art. 19'},
    {titel: 'Ergänzungspläne, Quartiererhaltung, Denkmalschutz, Servitute und Näherbaurechte', art: 'Zonenplan, Grundbuch'},
    {titel: 'Zuordnung von Gebäudelänge und Überbauungsziffer in W2b-Zonen im Originaltext prüfen', art: 'Art. 13 Abs. 1'}
  ]
};
/* BZO-Revision (Entwurf, E-BZO). Begriffe nach IVHB. Erfasst ist bisher nur W4, übernommen aus der Baurechtsstudie
   HLS Architekten zu Witikonerstrasse 447 vom 17.08.2026 («BZO 2026, Stand Auflage August 2026»). Die übrigen Zonen
   rechnen mit den Werten der geltenden BZO, bis sie erfasst sind. Artikelnummern der E-BZO noch nachtragen. */
window.VS_RULES.gemeinden[261].revision = {
  erlass: 'E-BZO Stadt Zürich, Auflage 2026 (Werte W4 gemäss Baurechtsstudie HLS, 17.08.2026)',
  url: 'https://oerebdocs.zh.ch/getDoc?docid=89',
  allgemein: {
    mlzAb: {v: 0, titel: 'Mehrlängenzuschlag entfällt', art: 'E-BZO (Medienberichte; Studie HLS ohne Zuschlag)', status: 'auslegung'},
    egMax: {v: 1.5, u: 'm', titel: 'EG-Ansetzung nur noch kantonal: Fussboden EG höchstens 1.5 m über massgebendem Terrain', art: 'E-BZO, kantonales Recht', status: 'auslegung'}
  },
  zonen: {
    W4: {vg: 4, dg: 1, ug: 0, maxH: 13.5, zifferVal: 1.20, dgAnteil: 0.25, gruenZ: 0.45, _pruefen: []}
  },
  zonenArt: {vg: 'E-BZO (Studie HLS)', dg: 'E-BZO (Studie HLS)', ug: 'E-BZO (Studie HLS)', maxH: 'E-BZO (Studie HLS)', zifferVal: 'E-BZO (Studie HLS)', dgAnteil: 'E-BZO (Studie HLS)', gruenZ: 'E-BZO (Studie HLS)'},
  zonenTitel: {vg: 'Vollgeschosse höchstens', dg: 'Dachgeschoss (nicht an AZ angerechnet)', ug: 'Anrechenbare Untergeschosse', maxH: 'Gebäudehöhe höchstens', zifferVal: 'Ausnützungsziffer höchstens', dgAnteil: 'Dachgeschoss höchstens (massgebliche GF, Anteil der aGF)', gruenZ: 'Grünflächenziffer mindestens'},
  zonenEinheit: {maxH: 'm'},
  zonenStatus: 'auslegung',
  pruefen: [{titel: 'Revisionswerte aus einer Baurechtsstudie übernommen, nicht direkt aus der E-BZO. Artikel nachtragen.', art: 'Studie HLS 17.08.2026'}]
};
