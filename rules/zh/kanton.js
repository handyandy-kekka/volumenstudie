/* Regeldaten Kanton Zürich. Reine Daten: Werte, Einheit, Quelle, Artikel, Status.
   status: gesichert = aus dem Erlass gelesen · auslegung = Auslegung nötig · pruefen = Wert oder Artikel nicht verifiziert */
(window.VS_RULES = window.VS_RULES || {kantone: {}, gemeinden: {}}).kantone.ZH = {
  name: 'Kanton Zürich',
  begriffe: 'PBG ZH vor IVHB: Gebäudehöhe, Firsthöhe, Vollgeschosse, Ausnützungsziffer. Gilt, bis die Gemeinde ihre BZO harmonisiert hat.',
  erlasse: [
    {id: 'PBG', titel: 'Planungs- und Baugesetz (LS 700.1)'},
    {id: 'ABV', titel: 'Allgemeine Bauverordnung (LS 700.2)', url: 'https://www.lexfind.ch/tol/22613/de'}
  ],
  regeln: {
    grenzabstand: {titel: 'Grenzabstand = Grundabstand + Mehrhöhen- + Mehrlängenzuschlag', art: 'ABV § 21', status: 'gesichert'},
    ersatzVG: {titel: 'Dach-, Attika- und Untergeschosse, die ein Vollgeschoss ersetzen, zählen als Vollgeschoss', art: 'ABV § 9, PBG § 276 Abs. 2', status: 'gesichert'},
    dachprofil: {titel: 'Dachgeschosse innerhalb eines Dachprofils von 45° ab Gebäudehöhe', v: 45, u: '°', art: 'PBG (Dachgeschosse), Artikel prüfen', status: 'pruefen', key: 'pitch'},
    firsthoehe: {titel: 'Firsthöhe über der zulässigen Gebäudehöhe höchstens', v: 7, u: 'm', art: 'PBG, Artikel prüfen', status: 'pruefen', key: 'firstH'},
    waldAbstand: {titel: 'Waldabstand für Gebäude, wo keine Waldabstandslinie festgesetzt ist', v: 30, u: 'm', art: 'PBG § 262', status: 'auslegung',
      note: 'Gemessen ab der Waldgrenze; hier ab der Waldfläche der amtlichen Vermessung. Eine festgesetzte Waldabstandslinie geht vor.', key: 'waldAbstand'},
    dgAnrechnung: {titel: 'Anrechnung von Dachgeschossflächen an die Ausnützungsziffer', art: 'PBG § 255', status: 'auslegung',
      note: 'Hier nicht angerechnet (Annahme). Die Studie zu WI2432 mit HNF über aGF spricht dafür. Im Einzelfall prüfen.', key: 'dgFactor', v: 0}
  }
};
