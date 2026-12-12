/* Regeldaten Kanton Zürich. Reine Daten: Werte, Einheit, Quelle, Artikel, Status.
   status: gesichert = aus dem Erlass gelesen · auslegung = Auslegung nötig · pruefen = Wert oder Artikel nicht verifiziert */
(window.VS_RULES = window.VS_RULES || {kantone: {}, gemeinden: {}}).kantone.ZH = {
  name: 'Kanton Zürich',
  begriffe: 'PBG ZH vor IVHB: Gebäudehöhe, Firsthöhe, Vollgeschosse, Ausnützungsziffer. Gilt, bis die Gemeinde ihre BZO harmonisiert hat.',
  erlasse: [
    {id: 'PBG', titel: 'Planungs- und Baugesetz (LS 700.1)'},
    {id: 'ABV', titel: 'Allgemeine Bauverordnung (LS 700.2), Stand 1.10.2021; Anhang 2 = Fassung vom 28.2.2017 für nicht harmonisierte Gemeinden', url: 'https://www.lexfind.ch/tolv/207773/de'}
  ],
  regeln: {
    grenzabstand: {titel: 'Grenzabstand = Grundabstand + Mehrhöhen- + Mehrlängenzuschlag', art: 'ABV § 21', status: 'gesichert'},
    ersatzVG: {titel: 'Dach-, Attika- und Untergeschosse, die ein Vollgeschoss ersetzen, zählen als Vollgeschoss', art: 'ABV § 9, PBG § 276 Abs. 2', status: 'gesichert'},
    dachprofil: {titel: 'Dachgeschosse innerhalb eines Dachprofils von 45° ab Gebäudehöhe', v: 45, u: '°', art: 'PBG (Dachgeschosse), Artikel prüfen', status: 'pruefen', key: 'pitch'},
    firsthoehe: {titel: 'Firsthöhe über der zulässigen Gebäudehöhe höchstens', v: 7, u: 'm', art: 'PBG, Artikel prüfen', status: 'pruefen', key: 'firstH'},
    waldAbstand: {titel: 'Waldabstand für Gebäude, wo keine Waldabstandslinie festgesetzt ist', v: 30, u: 'm', art: 'PBG § 262', status: 'auslegung',
      note: 'Gemessen ab der Waldgrenze; hier ab der Waldfläche der amtlichen Vermessung. Eine festgesetzte Waldabstandslinie geht vor.', key: 'waldAbstand'},
    // gilt: 'ZH' = nicht harmonisierte Gemeinden (ABV Anhang 2), 'IVHB' = harmonisierte Gemeinden (ABV ab 1.3.2017 mit IVHB-Begriffen)
    ugAlsVG: {titel: 'Untergeschosse, die mehrheitlich über dem gewachsenen Boden liegen, zählen für die AZ als Vollgeschoss', art: 'ABV Anhang 2 § 9', status: 'gesichert', gilt: 'ZH'},
    grundabstandEcken: {titel: 'Grundabstand rechtwinklig zu den Fassaden und radial über die Ecken; bei zwei Grundabständen wird der kleinere herumgeschlagen', art: 'ABV § 22 / Anhang 2 § 22', status: 'gesichert'},
    mlzMessung: {titel: 'Mehrlängenzuschlag rechtwinklig zur Fassade, über die Ecken ausser Ansatz; bei gegliederten Fassaden je Fassadenteil', art: 'ABV §§ 23, 24', status: 'gesichert', gilt: 'IVHB'},
    gebaeudelaenge: {titel: 'Gebäudelänge = längere Seite des flächenkleinsten umschreibenden Rechtecks', art: 'ABV § 28 / Anhang 2 § 28', status: 'gesichert'},
    verglast: {titel: 'Verglaste Balkone, Veranden, Wintergärten ohne Heizung, dem Energiesparen dienend: nicht anrechenbar bis zu einem Anteil der aGF', v: 10, u: '%', art: 'ABV Anhang 2 § 10 lit. c', status: 'gesichert', gilt: 'ZH', note: 'In harmonisierten Gemeinden 20 % (ABV § 10 lit. c). Im Modell nicht abgebildet.'},
    verglastIVHB: {titel: 'Verglaste Balkone, Veranden, Loggien, Wintergärten ohne Heizung: nicht anrechenbar bis zu einem Anteil der aGF', v: 20, u: '%', art: 'ABV § 10 lit. c', status: 'gesichert', gilt: 'IVHB', note: 'Im Modell nicht abgebildet.'},
    vorspringend: {titel: 'Vorspringende Gebäudeteile: höchstens 2 m über die Fassadenflucht, höchstens die Hälfte des Fassadenabschnitts (ohne Dachvorsprünge)', v: 2, u: 'm', art: 'ABV § 6 c', status: 'gesichert', gilt: 'IVHB'},
    rueckspringend: {titel: 'Unbedeutend rückspringende Gebäudeteile: höchstens 1.5 m zurück und höchstens 1/5 des Fassadenabschnitts; sie zählen für die Fassadenflucht nicht', v: 1.5, u: 'm', art: 'ABV § 6 d', status: 'gesichert', gilt: 'IVHB'},
    attikaIVHB: {titel: 'Attikageschoss: Rückversatz mindestens h/2 gegenüber den Längsfassaden', art: 'ABV Figur 6.4 zu § 275 Abs. 4 PBG', status: 'auslegung', gilt: 'IVHB', note: 'Aus der Skizze gelesen; Wortlaut von § 275 Abs. 4 PBG prüfen.'},
    dgAnrechnung: {titel: 'Anrechnung von Dachgeschossflächen an die Ausnützungsziffer', art: 'PBG § 255', status: 'auslegung',
      note: 'Hier nicht angerechnet (Annahme). Die Studie zu WI2432 mit HNF über aGF spricht dafür. Im Einzelfall prüfen.', key: 'dgFactor', v: 0}
  }
};
