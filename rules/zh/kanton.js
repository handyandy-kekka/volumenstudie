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
    mehrhoehe270: {titel: 'Kantonaler Mindestabstand 3.5 m. Ab 12 m über Terrain vergrössert sich der Grenzabstand weiter hinten als 20 m ab der Verkehrsbaulinie und rückwärtig um die Mehrhöhe, höchstens auf 16.5 m. Die Mehrhöhe kommt zum Grenzabstand der BZO dazu (VB.2019.00309). Seitlich innerhalb der 20 m keine Mehrhöhe', v: 3.5, u: 'm', art: 'PBG § 270 Abs. 1 und 2', status: 'auslegung', note: 'Rechenweise Grundgrenzabstand + Mehrhöhe nach VB.2019.00309; der Entscheid wurde vom Bundesgericht aufgehoben, Grund offen'},
    mehrhoehe260: {titel: 'Zuschlag bei Überschreitung der zulässigen Höhe: nur mit Sondernutzungsplan oder Arealüberbauung, nicht in der Regelbauweise (wird nicht geprüft)', art: 'PBG § 260 Abs. 3', status: 'auslegung'},
    ersatzVG: {titel: 'Dach-, Attika- und Untergeschosse, die ein Vollgeschoss ersetzen, zählen als Vollgeschoss', art: 'ABV § 9, PBG § 276 Abs. 2', status: 'gesichert'},
    // gilt: 'ZH' = nicht harmonisierte Gemeinden (PBG-Übergangsrecht, ABV Anhang 2), 'IVHB' = harmonisierte Gemeinden
    dachprofil: {titel: 'First eines Schrägdachs innerhalb von Ebenen unter 45° ab der Schnittlinie Dachfläche/Fassade', v: 45, u: '°', art: 'PBG § 281 Abs. 1 lit. a (Übergangsrecht)', status: 'gesichert', key: 'pitch', gilt: 'ZH'},
    firsthoehe: {titel: 'Firsthöhe: obere Ebene höchstens 7 m über der Verbindung der Schnittlinien, sofern die BZO nichts anderes bestimmt', v: 7, u: 'm', art: 'PBG § 281 Abs. 1 lit. b (Übergangsrecht)', status: 'gesichert', key: 'firstH', gilt: 'ZH'},
    giebelIVHB: {titel: 'Giebelseitig erhöht sich die Fassadenhöhe um die Höhe aus 45° Dachneigung, höchstens um 7 m, sofern die BZO nichts anderes bestimmt', v: 7, u: 'm', art: 'PBG § 280 Abs. 1', status: 'gesichert', gilt: 'IVHB'},
    hoeheMessung: {titel: 'Gebäudehöhe von der Schnittlinie Fassade/Dachfläche auf den darunterliegenden gewachsenen Boden; Mehrhöhen aus einzelnen Rücksprüngen bis 1.5 m zählen nicht', art: 'PBG § 280 Abs. 1 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    hoeheVG: {titel: 'Ohne Regel in der BZO: Gebäudehöhe aus der Vollgeschosszahl mit 3.3 m je Geschoss (Zentrums-/Industriezone 4 m) plus 1.5 m für das Erdgeschoss', v: 3.3, u: 'm', art: 'PBG § 279 Abs. 1 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    hoeheMax: {titel: 'Höchstzulässige Gebäude- bzw. Fassadenhöhe ohne Hochhausregeln', v: 25, u: 'm', art: 'PBG § 278 Abs. 3 (Übergangsrecht) / § 279 Abs. 1', status: 'gesichert'},
    kniestock: {titel: 'Dachgeschoss: Kniestock höchstens 0.9 m, gemessen 0.4 m hinter der Fassade', v: 0.9, u: 'm', art: 'PBG § 275 Abs. 2 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    kniestockIVHB: {titel: 'Dachgeschoss: Kniestock höchstens 1.5 m', v: 1.5, u: 'm', art: 'PBG § 275 Abs. 2', status: 'gesichert', gilt: 'IVHB'},
    dachaufbauten: {titel: 'Dachaufbauten, die bei Flachdächern die Ebenen eines entsprechenden Schrägdachs durchstossen: zusammen höchstens 1/3 der Fassadenlänge', v: 1/3, u: '', art: 'PBG § 292 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH', note: 'Gilt, wo nichts anderes bestimmt ist. Fassadenbündige Attikateile fallen darunter.'},
    dachaufbautenIVHB: {titel: 'Dachaufbauten, die bei Flachdächern die vorgeschriebene Rückversetzung unterschreiten: zusammen höchstens die Hälfte der Fassadenlänge', v: 0.5, u: '', art: 'PBG § 292', status: 'gesichert', gilt: 'IVHB', note: 'Gilt, wo kein geringeres oder grösseres Mass bestimmt ist.'},
    waldAbstand: {titel: 'Waldabstand: die Waldabstandslinie im Zonenplan ist massgebend (Regel 30 m); ausserhalb der Bauzone 30 m ab der Waldgrenze', v: 30, u: 'm', art: 'PBG § 262 Abs. 1, § 66', status: 'gesichert',
      note: 'Wo keine Linie geladen ist, rechnet das Werkzeug 30 m ab der Waldfläche der amtlichen Vermessung (Näherung der forstrechtlichen Waldgrenze). Offene, nicht abgestützte Balkone dürfen 2 m hineinragen (§ 262 Abs. 2).', key: 'waldAbstand'},
    waldGrundflaeche: {titel: 'Massgebliche Grundfläche ohne Wald, offene Gewässer und Waldabstandsflächen, die mehr als 15 m hinter der Waldabstandslinie liegen', v: 15, u: 'm', art: 'PBG § 259 Abs. 2 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    naeherbaurecht: {titel: 'Näherbaurecht durch nachbarliche Vereinbarung, wenn wohnhygienische und feuerpolizeiliche Verhältnisse einwandfrei bleiben', art: 'PBG § 270 Abs. 3', status: 'gesichert'},
    vorspruenge: {titel: 'Einzelne Vorsprünge höchstens 2 m in den Abstandsbereich; Erker, Balkone u. dgl. höchstens auf 1/3 der Fassadenlänge', v: 2, u: 'm', art: 'PBG § 260 Abs. 3 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    gegliedert: {titel: 'Bei seitlich gegliederten Gebäuden Abstände je Teil getrennt messen; Teile über der Regelhöhe um die Mehrhöhe vergrössern', art: 'PBG § 260 Abs. 2 (Übergangsrecht)', status: 'gesichert', gilt: 'ZH'},
    ugAlsVG: {titel: 'Untergeschosse, die mehrheitlich über dem gewachsenen Boden liegen, zählen für die AZ als Vollgeschoss', art: 'PBG § 276 Abs. 1 (Übergangsrecht), ABV Anhang 2 § 9', status: 'gesichert', gilt: 'ZH'},
    grundabstandEcken: {titel: 'Grundabstand rechtwinklig zu den Fassaden und radial über die Ecken; bei zwei Grundabständen wird der kleinere herumgeschlagen', art: 'ABV § 22 / Anhang 2 § 22', status: 'gesichert'},
    mlzMessung: {titel: 'Mehrlängenzuschlag rechtwinklig zur Fassade, über die Ecken ausser Ansatz; bei gegliederten Fassaden je Fassadenteil, zurückliegende Teile durch die vorspringenden hindurch gemessen', art: 'ABV §§ 23, 24', status: 'gesichert'},
    gebaeudelaenge: {titel: 'Gebäudelänge = längere Seite des flächenkleinsten umschreibenden Rechtecks', art: 'ABV § 28 / Anhang 2 § 28', status: 'gesichert'},
    verglast: {titel: 'Verglaste Balkone, Veranden, Wintergärten ohne Heizung, dem Energiesparen dienend: nicht anrechenbar bis zu einem Anteil der aGF', v: 10, u: '%', art: 'ABV Anhang 2 § 10 lit. c', status: 'gesichert', gilt: 'ZH', note: 'In harmonisierten Gemeinden 20 % (ABV § 10 lit. c). Im Modell nicht abgebildet.'},
    verglastIVHB: {titel: 'Verglaste Balkone, Veranden, Loggien, Wintergärten ohne Heizung: nicht anrechenbar bis zu einem Anteil der aGF', v: 20, u: '%', art: 'ABV § 10 lit. c', status: 'gesichert', gilt: 'IVHB', note: 'Im Modell nicht abgebildet.'},
    vorspringend: {titel: 'Vorspringende Gebäudeteile: höchstens 2 m über die Fassadenflucht, höchstens die Hälfte des Fassadenabschnitts (ohne Dachvorsprünge)', v: 2, u: 'm', art: 'ABV § 6 c', status: 'gesichert', gilt: 'IVHB'},
    rueckspringend: {titel: 'Unbedeutend rückspringende Gebäudeteile: höchstens 1.5 m zurück und höchstens 1/5 des Fassadenabschnitts; sie zählen für die Fassadenflucht nicht', v: 1.5, u: 'm', art: 'ABV § 6 d', status: 'gesichert', gilt: 'IVHB'},
    attikaIVHB: {titel: 'Attikageschoss: auf den fiktiven Traufseiten um die halbe eigene Höhe zurückversetzt; auf fassadenbündigen Seiten erhöht sich die Fassadenhöhe um 3.3 m', art: 'PBG § 275 Abs. 4, § 280 Abs. 2', status: 'gesichert', gilt: 'IVHB', note: 'Entspricht dem Modus «Längsseiten, h/2». Die BZO kann anderes bestimmen.'},
    ugIVHB: {titel: 'Untergeschoss: Oberkante des Bodens darüber im Mittel höchstens 2.5 m über der Fassadenlinie, nirgends mehr als 3 m', v: 2.5, u: 'm', art: 'PBG § 275 Abs. 3', status: 'gesichert', gilt: 'IVHB'},
    ugFreilegung: {titel: 'Nicht anrechenbare Untergeschosse höchstens 1.5 m über dem gestalteten Boden sichtbar (ohne Zugänge und Einfahrten)', v: 1.5, u: 'm', art: 'PBG § 293 Abs. 1', status: 'gesichert', gilt: 'IVHB', key: 'ugMax'},
    dgAnrechnung: {titel: 'Dach-, Attika- und Untergeschosse an die AZ anrechenbar, soweit sie je Geschoss die zulässige Ausnützung geteilt durch die zulässige Vollgeschosszahl überschreiten', art: 'PBG § 255 Abs. 3 / Übergangsrecht § 255 Abs. 2', status: 'gesichert',
      note: 'Das Werkzeug wendet die Schwelle auf Dach- und Attikageschoss an. Untergeschosse ohne Wohn- und Arbeitsräume bleiben unangerechnet.', key: 'dgRegel', v: 'ueberschuss'}
  }
};
