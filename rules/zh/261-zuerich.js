/* Regeldaten Stadt Zürich (BFS 261). Reine Daten, keine Logik.
   Quelle: geltende BZO (AS 700.100), Fassung V45 mit allen Änderungen bis 15.04.2026, gelesen am PDF des ÖREB-Katasters.
   Die BZO-Revision (E-BZO, Auflage 2026) steht am Ende der Datei.
   Aufbau: allgemein = gilt in allen Bauzonen · gruppen = gilt für eine Zonenart (Wohn-, Zentrums-, Industrie-, Oe-, Quartiererhaltungs-, Kernzonen)
   · zonen = Grundmasse je Zone. Schlüssel mit Unterstrich sind Verwaltungsangaben:
   _gruppe (Zonenart), _art (Artikel aller Werte), _artK (Artikel einzelner Werte), _pruefen (nicht gesicherte Werte),
   _regeln (Regeln ohne Rechenwert, nur Anzeige; in areal.regeln gilt nurMit: nur wenn die Zone diesen Wert setzt), _varianten (Zusatz zur Zonenbezeichnung im Zonenplan, z. B. Gebiet a bis d). */
(window.VS_RULES = window.VS_RULES || {kantone: {}, gemeinden: {}}).gemeinden[261] = {
  name: 'Stadt Zürich', kanton: 'ZH',
  erlass: 'Geltende BZO Stadt Zürich (AS 700.100, Fassung V45, Stand 15.04.2026)',
  url: 'https://oerebdocs.zh.ch/getDoc?docid=6',
  begriffe: 'ZH',
  // B. Allgemeine Vorschriften für Bauzonen (Art. 5 bis 12)
  allgemein: {
    regime:   {v: 'ZH', titel: 'Baubegriffe nach PBG ZH (noch nicht IVHB)', art: 'BZO 2016', status: 'gesichert'},
    ziffer:   {v: 'AZ', titel: 'Nutzungsziffer: Ausnützungsziffer', art: 'Art. 13, 18, 24a, 30', status: 'gesichert'},
    gaS:      {v: 6, u: 'm', titel: 'Abstand zu Strassen und Plätzen ohne Verkehrsbaulinie (Wege 3.5 m), auch für unterirdische Gebäude', art: 'Art. 12 Abs. 1', status: 'gesichert'},
    mhzAb:    {v: 0, u: 'm', titel: 'Kein kommunaler Mehrhöhenzuschlag (einzige Ausnahme: Industrie- und Gewerbezonen gegenüber Wohn-, Quartiererhaltungs- und Kernzonen, Art. 19 Abs. 4)', art: 'Art. 13 bis 15', status: 'gesichert'},
    roof:     {v: 'attika', titel: 'Flachdach mit Attika (Schrägdach ebenso zulässig)', art: 'Art. 7a', status: 'auslegung'},
    attikaProfil: {v: 1, u: 'm', titel: 'Attika im 45°-Profil, angesetzt höchstens 1 m über der Schnittlinie von Fassade und Fussboden des Attikageschosses (fiktive Traufseiten)', art: 'Art. 7a Abs. 1', status: 'gesichert'},
    attikaModus: {v: 'laengs', titel: 'Attika-Rückversatz nur an den fiktiven Traufseiten, Giebelseiten fassadenbündig', art: 'Art. 7a Abs. 1, ABV Figur 6.4', status: 'gesichert'},
    attikaBuendig: {v: 0.333, titel: 'Dachaufbauten nach § 292 PBG sind vom Attikaprofil ausgenommen: fassadenbündige Attikateile bis zu einem Drittel der Fassadenlänge sind in allen Zonen zulässig, auch in der W3', art: 'Art. 7a Abs. 1, PBG § 292', status: 'gesichert'},
    attikaHang: {titel: 'In 2- bis 4-geschossigen Wohnzonen hangseitig fassadenbündig zulässig, wenn die Gebäudehöhe samt Attika eingehalten ist und die Attikafläche nicht grösser wird', art: 'Art. 7a Abs. 2', status: 'gesichert'},
    firstFrei: {v: 1.34, titel: 'First bei Flachdächern in Richtung der Gebäudelängsseite; bis zum Seitenverhältnis 4:3 frei wählbar', art: 'Art. 7a Abs. 4', status: 'gesichert'},
    hoeheTerrain: {titel: 'Gebäudehöhe gilt auch ab gestaltetem Terrain; nur geringfügige Abgrabungen und Aufschüttungen (ohne Zugänge und Einfahrten)', art: 'Art. 10', status: 'gesichert'},
    zusammenbau: {titel: 'Zusammenbauen erlaubt; Grenzbau mit schriftlicher Zustimmung der Nachbarschaft', art: 'Art. 7 Abs. 1 und 2', status: 'gesichert'},
    dachgruen: {titel: 'Flachdächer ökologisch wertvoll begrünen, soweit nicht begehbare Terrasse', art: 'Art. 11 Abs. 1', status: 'gesichert'}
  },
  gruppen: {
    // C. Wohnzonen (Art. 13 bis 17)
    wohn: {
      gaK:      {v: 5, u: 'm', titel: 'Grundgrenzabstand', art: 'Art. 13 Abs. 1', status: 'gesichert'},
      gaG:      {v: 5, u: 'm', titel: 'Kein grosser Grundabstand (gleich wie klein)', art: 'Art. 13 Abs. 1', status: 'gesichert'},
      mlzAb:    {v: 12, u: 'm', titel: 'Mehrlängenzuschlag ab Fassadenlänge', art: 'Art. 14 Abs. 1', status: 'gesichert'},
      mlzFaktor:{v: 1/3, u: '', titel: 'Mehrlängenzuschlag: ein Drittel der Mehrlänge', art: 'Art. 14 Abs. 1', status: 'gesichert'},
      mlzNah:   {titel: 'Fassadenlängen von Hauptgebäuden mit weniger als 7 m Gebäudeabstand werden für den Mehrlängenzuschlag zusammengerechnet', art: 'Art. 14 Abs. 3', status: 'pruefen', note: 'Vom Werkzeug nur für zusammengebaute Baukörper gerechnet'},
      gaRed:    {v: 1, u: 'm', titel: 'Grenzabstand verringert sich je weggelassenes Vollgeschoss um 1 m, höchstens bis 3.5 m, wenn auch die entsprechend tiefere Gebäudehöhe eingehalten ist', art: 'Art. 15', status: 'auslegung', note: 'Gebäudehöhe je weggelassenes Geschoss 3 m tiefer gerechnet (W6 18.5, W5 15.5, W4 12.5, W3 9.5, darunter 6.5 m)'},
      gruen:    {v: 2/3, titel: 'Begrünung: mindestens zwei Drittel der nicht mit Gebäuden überstellten Parzellenfläche', art: 'Art. 11 Abs. 2', status: 'gesichert'},
      besondere:{titel: 'Besondere Gebäude bis 5 % Überbauungsziffer: nur kantonale Abstände', art: 'Art. 17', status: 'gesichert'}
    },
    // D. Zentrumszonen (Art. 18 bis 18b). Art. 14 nennt nur Wohnzonen: kein Mehrlängenzuschlag.
    zentrum: {
      mlzAb:    {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag in Zentrumszonen', art: 'Art. 14 Abs. 1, Art. 18', status: 'gesichert'},
      gruen:    {v: 1/3, titel: 'Begrünung: mindestens ein Drittel der nicht mit Gebäuden überstellten Parzellenfläche, wo keine Freiflächenziffer eingetragen ist', art: 'Art. 11 Abs. 2, Art. 18 Abs. 2', status: 'gesichert'},
      ffz:      {titel: 'Freiflächenziffer gemäss Eintrag im Zonenplan (nicht gerechnet)', art: 'Art. 18 Abs. 2', status: 'pruefen'},
      egNutzung:{titel: 'Im Erdgeschoss in der ersten Raumtiefe entlang von Strassen und Plätzen keine Wohnnutzung', art: 'Art. 18a Abs. 2', status: 'gesichert'}
    },
    // E. Industrie- und Gewerbezonen (Art. 19, 19a)
    ig: {
      mlzAb:    {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag in Industrie- und Gewerbezonen', art: 'Art. 14 Abs. 1, Art. 19', status: 'gesichert'},
      mehrhoehe:{titel: 'Gegenüber Grundstücken in Wohn-, Quartiererhaltungs- und Kernzonen erhöht sich der Grundgrenzabstand um die Mehrhöhe über 12 m, höchstens auf 16.5 m (nicht gerechnet: Zone der Nachbarparzelle prüfen)', art: 'Art. 19 Abs. 4', status: 'pruefen'},
      nutzung:  {titel: 'Wohnen nur für standortgebundene Betriebsangehörige; keine Spital-, Hotel- und wohnähnlichen Nutzungen', art: 'Art. 19a Abs. 2', status: 'gesichert'}
    },
    // F. Zonen für öffentliche Bauten Oe2 bis Oe7 (Art. 24a)
    oe: {
      mlzAb:    {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag in Zonen für öffentliche Bauten', art: 'Art. 14 Abs. 1, Art. 24a', status: 'gesichert'},
      nachbar:  {titel: 'Gegenüber Grundstücken in einer anderen Zone gelten deren Grenzabstände, soweit sie grösser sind (nicht gerechnet)', art: 'Art. 24a Abs. 3', status: 'pruefen'}
    },
    // G. Quartiererhaltungszonen (Art. 24b bis 24q). Keine Ausnützungsziffer: das Volumen folgt aus Geschosszahl, Höhe, Bautiefe und Abständen.
    qez: {
      ziffer:   {v: 'none', titel: 'Keine Ausnützungsziffer: Geschosszahl gemäss Planeintrag, Höhe, Bautiefe und Abstände bestimmen das Volumen', art: 'Art. 24b, 24g, 24l, 24o', status: 'gesichert'},
      mlzAb:    {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag in Quartiererhaltungszonen', art: 'Art. 14 Abs. 1', status: 'gesichert'},
      roof:     {v: 'sattel', titel: 'Schrägdach mit Firsthöhe (Annahme; die Dachform folgt dem Gebietscharakter)', art: 'Art. 24d, 24e', status: 'auslegung'},
      egMax:    {v: 1, u: 'm', titel: 'Fussboden Erdgeschoss höchstens 1 m über dem tiefsten Punkt des gewachsenen Bodens an der Strassenfassade und in deren Mitte nicht unter dem Boden', art: 'Art. 24cbis Abs. 1', status: 'gesichert'},
      gruen:    {v: 1/2, titel: 'Begrünung: mindestens die Hälfte der nicht mit Gebäuden überstellten Parzellenfläche', art: 'Art. 11 Abs. 2', status: 'gesichert'},
      bauflucht:{titel: 'Strassenseitig auf die vorherrschende Bauflucht oder eine weiter zurückliegende Baulinie bauen (QI und QIII); Vorsprünge höchstens 1.5 m auf einem Drittel der Fassade', art: 'Art. 24g Abs. 4, Art. 24o Abs. 6', status: 'pruefen'},
      abweichung:{titel: 'Abweichungen von Geschosszahl, Gebäude- und Firsthöhe und hofseitiger Baubegrenzung können zur Wahrung des Gebietscharakters bewilligt oder angeordnet werden', art: 'Art. 24e', status: 'auslegung'}
    },
    // H. Kernzonen (Art. 25 bis 78): Baubereiche K2 bis K5 mit Grundmassen, sonst Profilerhaltung, Profilangleichung oder Baubegrenzungslinie
    kern: {
      roof:     {v: 'sattel', titel: 'Schrägdach (Annahme; die Dachform folgt dem Gebietscharakter)', art: 'Art. 39, 43', status: 'auslegung'},
      egMax:    {v: 1.5, u: 'm', titel: 'Fussboden Erdgeschoss höchstens 1.5 m über dem tiefsten oder 0.5 m über dem höchsten Punkt des gewachsenen Bodens', art: 'Art. 33 Abs. 1', status: 'gesichert'},
      baubereich:{titel: 'Hauptgebäude nur innerhalb der Baubereiche oder Baubegrenzungslinien des Kernzonenplans. Massgebliche Grundfläche für die Ausnützung ist der vom Baubereich erfasste Teil des Grundstücks', art: 'Art. 27 Abs. 1, Art. 30 Abs. 2 lit. a', status: 'pruefen', note: 'Baubereich im Kernzonenplan ablesen und die nicht erfasste Fläche als nicht anrechenbare Grundstücksfläche eintragen'},
      ugKern:   {titel: 'Anrechenbares Untergeschoss bei erreichter Vollgeschosszahl nur ohne wesentliche Abgrabungen', art: 'Art. 35 Abs. 1', status: 'gesichert'},
      zusatz:   {titel: 'Gebietsbezogene Zusatzvorschriften der einzelnen Kernzone (Buchstabe im Kernzonenplan) gehen vor', art: 'Art. 26, Art. 44 ff.', status: 'pruefen'}
    }
  },
  zonen: {
    // Art. 13 Abs. 1. Gebäudelänge nur W2bI (25 m) und W2bII (20 m); Überbauungsziffer nur W2b. laengeMax 0 = keine Längenbeschränkung.
    W2bI:   {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.40, mlzMax: 10, laengeMax: 25, uez: 0.22},
    W2bII:  {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.40, mlzMax: 10, laengeMax: 20, uez: 0.22},
    W2bIII: {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.45, mlzMax: 10, uez: 0.25},
    W2:     {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 9,    zifferVal: 0.60, mlzMax: 10},
    W3:     {_gruppe: 'wohn', vg: 3, dg: 1, ug: 0, maxH: 9.5,  zifferVal: 0.90, mlzMax: 10, egMax: 1},
    W4b:    {_gruppe: 'wohn', vg: 4, dg: 1, ug: 0, maxH: 12.5, zifferVal: 1.05, mlzMax: 11, egMax: 1},
    W4:     {_gruppe: 'wohn', vg: 4, dg: 1, ug: 0, maxH: 12.5, zifferVal: 1.20, mlzMax: 11, egMax: 1},
    W5:     {_gruppe: 'wohn', vg: 5, dg: 1, ug: 0, maxH: 15.5, zifferVal: 1.65, mlzMax: 12, egMax: 1},
    W6:     {_gruppe: 'wohn', vg: 6, dg: 1, ug: 0, maxH: 18.5, zifferVal: 2.05, mlzMax: 13, egMax: 1},
    // Art. 18 Abs. 1
    Z5:     {_gruppe: 'zentrum', vg: 5, dg: 1, ug: 1, maxH: 19, zifferVal: 2.00, gaK: 3.5, gaG: 3.5, _art: 'Art. 18 Abs. 1'},
    Z6:     {_gruppe: 'zentrum', vg: 6, dg: 1, ug: 1, maxH: 22, zifferVal: 2.30, gaK: 3.5, gaG: 3.5, _art: 'Art. 18 Abs. 1'},
    Z7:     {_gruppe: 'zentrum', vg: 7, dg: 1, ug: 1, maxH: 25, zifferVal: 2.60, gaK: 3.5, gaG: 3.5, _art: 'Art. 18 Abs. 1'},
    // Art. 19 Abs. 1: Baumassenziffer 12 m³/m²; die Ausnützungsziffer begrenzt nur Handel und Dienstleistung
    IGI:    {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', _art: 'Art. 19 Abs. 1',
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzung höchstens (nicht gerechnet)', wert: '50 %', art: 'Art. 19 Abs. 1 und 2', status: 'pruefen'}, {titel: 'Freiflächenziffer mindestens (nicht gerechnet)', wert: '10 %', art: 'Art. 19 Abs. 1', status: 'pruefen'}]},
    IGII:   {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', _art: 'Art. 19 Abs. 1',
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzung höchstens (nicht gerechnet)', wert: '100 %', art: 'Art. 19 Abs. 1 und 2', status: 'pruefen'}, {titel: 'Freiflächenziffer mindestens (nicht gerechnet)', wert: '12.5 %', art: 'Art. 19 Abs. 1', status: 'pruefen'}]},
    IGIII:  {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', _art: 'Art. 19 Abs. 1',
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzung höchstens (nicht gerechnet)', wert: '150 %', art: 'Art. 19 Abs. 1 und 2', status: 'pruefen'}, {titel: 'Freiflächenziffer mindestens, zur Hälfte im Umkreis von 300 m verlegbar (nicht gerechnet)', wert: '15 %', art: 'Art. 19 Abs. 1 und 3', status: 'pruefen'}]},
    // Art. 24a Abs. 1. Zusatz F im Zonenplan: Schulareale mit Freiflächenziffer (Abs. 2)
    Oe2:    {_gruppe: 'oe', vg: 2, dg: 1, ug: 2, maxH: 8.5,  zifferVal: 0.65, gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1', _varianten: {F: {_regeln: [{titel: 'Gebiet F (Schule und Quartierfreiraum): Freiflächenziffer mindestens (nicht gerechnet)', wert: '60 %', art: 'Art. 24a Abs. 2', status: 'pruefen'}]}}},
    Oe3:    {_gruppe: 'oe', vg: 3, dg: 1, ug: 2, maxH: 12,   zifferVal: 0.90, gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1', _varianten: {F: {_regeln: [{titel: 'Gebiet F (Schule und Quartierfreiraum): Freiflächenziffer mindestens (nicht gerechnet)', wert: '60 %', art: 'Art. 24a Abs. 2', status: 'pruefen'}]}}},
    Oe4:    {_gruppe: 'oe', vg: 4, dg: 1, ug: 2, maxH: 15.5, zifferVal: 1.30, gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1', _varianten: {F: {_regeln: [{titel: 'Gebiet F (Schule und Quartierfreiraum): Freiflächenziffer mindestens (nicht gerechnet)', wert: '50 %', art: 'Art. 24a Abs. 2', status: 'pruefen'}]}}},
    Oe5:    {_gruppe: 'oe', vg: 5, dg: 1, ug: 2, maxH: 19,   zifferVal: 1.70, gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1', _varianten: {F: {_regeln: [{titel: 'Gebiet F (Schule und Quartierfreiraum): Freiflächenziffer mindestens (nicht gerechnet)', wert: '40 %', art: 'Art. 24a Abs. 2', status: 'pruefen'}]}}},
    Oe6:    {_gruppe: 'oe', vg: 6, dg: 0, ug: 1, maxH: 22, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1'},
    Oe7:    {_gruppe: 'oe', vg: 7, dg: 1, ug: 1, maxH: 25, ziffer: 'none', gaK: 3.5, gaG: 3.5, _art: 'Art. 24a Abs. 1'},
    // Quartiererhaltungszone I, Randgebäude (Art. 24g Abs. 2). Zonenplan: QI/5a = fünf Vollgeschosse, Gebiet a.
    // Gebiet a: Bautiefe höchstens 20 m, hofseitig kantonale Abstände. Gebiete b, c, d: hofseitig bis 12 m ab Bauflucht (Abs. 5).
    'QI/3': {_gruppe: 'qez', vg: 3, dg: 2, ug: 1, maxH: 11.5, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24g Abs. 2', _artK: {tiefeMax: 'Art. 24g Abs. 5 lit. b'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude höchstens, ab Bauflucht oder Baulinie; hofseitig kantonale Abstände', wert: '20 m', art: 'Art. 24g Abs. 5 lit. a', status: 'gesichert'}]}, B: {tiefeMax: 12}, C: {tiefeMax: 12}, D: {tiefeMax: 12}}},
    'QI/4': {_gruppe: 'qez', vg: 4, dg: 2, ug: 1, maxH: 14.7, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24g Abs. 2', _artK: {tiefeMax: 'Art. 24g Abs. 5 lit. b'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude höchstens, ab Bauflucht oder Baulinie; hofseitig kantonale Abstände', wert: '20 m', art: 'Art. 24g Abs. 5 lit. a', status: 'gesichert'}]}, B: {tiefeMax: 12}, C: {tiefeMax: 12}, D: {tiefeMax: 12}}},
    'QI/5': {_gruppe: 'qez', vg: 5, dg: 2, ug: 1, maxH: 18,   firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24g Abs. 2', _artK: {tiefeMax: 'Art. 24g Abs. 5 lit. b'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude höchstens, ab Bauflucht oder Baulinie; hofseitig kantonale Abstände', wert: '20 m', art: 'Art. 24g Abs. 5 lit. a', status: 'gesichert'}]}, B: {tiefeMax: 12}, C: {tiefeMax: 12}, D: {tiefeMax: 12}}},
    'QI/6': {_gruppe: 'qez', vg: 6, dg: 2, ug: 1, maxH: 21.5, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24g Abs. 2', _artK: {tiefeMax: 'Art. 24g Abs. 5 lit. b'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude höchstens, ab Bauflucht oder Baulinie; hofseitig kantonale Abstände', wert: '20 m', art: 'Art. 24g Abs. 5 lit. a', status: 'gesichert'}]}, B: {tiefeMax: 12}, C: {tiefeMax: 12}, D: {tiefeMax: 12}}},
    'QI/7': {_gruppe: 'qez', vg: 7, dg: 2, ug: 1, maxH: 25,   firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24g Abs. 2', _artK: {tiefeMax: 'Art. 24g Abs. 5 lit. b'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude höchstens, ab Bauflucht oder Baulinie; hofseitig kantonale Abstände', wert: '20 m', art: 'Art. 24g Abs. 5 lit. a', status: 'gesichert'}]}, B: {tiefeMax: 12}, C: {tiefeMax: 12}, D: {tiefeMax: 12}}},
    // Quartiererhaltungszone II (Art. 24l): offene Bauweise, Bautiefe höchstens 16 m ab Baulinie oder Strassenabstandslinie
    'QII/3': {_gruppe: 'qez', vg: 3, dg: 1, ug: 1, maxH: 11.5, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24l Abs. 1', _regeln: [{titel: 'Bautiefe Hauptgebäude höchstens, ab Baulinie oder Strassenabstandslinie; geschlossene Bauweise nur seitlich bis 16 m Tiefe', wert: '16 m', art: 'Art. 24l Abs. 2 und 3', status: 'gesichert'}]},
    'QII/4': {_gruppe: 'qez', vg: 4, dg: 1, ug: 1, maxH: 14.7, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24l Abs. 1', _regeln: [{titel: 'Bautiefe Hauptgebäude höchstens, ab Baulinie oder Strassenabstandslinie; geschlossene Bauweise nur seitlich bis 16 m Tiefe', wert: '16 m', art: 'Art. 24l Abs. 2 und 3', status: 'gesichert'}]},
    // Quartiererhaltungszone III, Randgebäude (Art. 24o): Bautiefe Gebiet a 16 m, Gebiet b 12 m
    'QIII/3': {_gruppe: 'qez', vg: 3, dg: 2, ug: 1, maxH: 11.5, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24o Abs. 2', _artK: {tiefeMax: 'Art. 24o Abs. 5'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude entlang von Strassen höchstens', wert: '16 m', art: 'Art. 24o Abs. 5', status: 'gesichert'}]}, B: {tiefeMax: 12}}},
    'QIII/4': {_gruppe: 'qez', vg: 4, dg: 2, ug: 1, maxH: 14.7, firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24o Abs. 2', _artK: {tiefeMax: 'Art. 24o Abs. 5'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude entlang von Strassen höchstens', wert: '16 m', art: 'Art. 24o Abs. 5', status: 'gesichert'}]}, B: {tiefeMax: 12}}},
    'QIII/5': {_gruppe: 'qez', vg: 5, dg: 2, ug: 1, maxH: 18,   firstH: 5, gaK: 3.5, gaG: 3.5, _art: 'Art. 24o Abs. 2', _artK: {tiefeMax: 'Art. 24o Abs. 5'}, _varianten: {A: {_regeln: [{titel: 'Gebiet a: Bautiefe Hauptgebäude entlang von Strassen höchstens', wert: '16 m', art: 'Art. 24o Abs. 5', status: 'gesichert'}]}, B: {tiefeMax: 12}}},
    // Kernzonen: Baubereiche K2 bis K5 (Art. 30 Abs. 2 lit. a). Mehrlängenzuschlag nur K2 und K3: ein Drittel der Fassadenlänge über 12 m.
    K2:     {_gruppe: 'kern', vg: 2, dg: 1, ug: 1, maxH: 7.5,  zifferVal: 0.60, gaK: 5,   gaG: 5,   mlzAb: 12, mlzFaktor: 1/3, mlzMax: 10, _art: 'Art. 30 Abs. 2 lit. a', _regeln: [{titel: 'Begrünung: Anteil der nicht mit Gebäuden überstellten Parzellenfläche mindestens', wert: '2/3', art: 'Art. 43a Abs. 1', status: 'gesichert'}]},
    K3:     {_gruppe: 'kern', vg: 3, dg: 1, ug: 1, maxH: 10.5, zifferVal: 0.90, gaK: 5,   gaG: 5,   mlzAb: 12, mlzFaktor: 1/3, mlzMax: 11, _art: 'Art. 30 Abs. 2 lit. a', _regeln: [{titel: 'Begrünung: Anteil der nicht mit Gebäuden überstellten Parzellenfläche mindestens', wert: '2/3', art: 'Art. 43a Abs. 1', status: 'gesichert'}]},
    K4:     {_gruppe: 'kern', vg: 4, dg: 1, ug: 1, maxH: 13.5, zifferVal: 1.30, gaK: 3.5, gaG: 3.5, _art: 'Art. 30 Abs. 2 lit. a', _regeln: [{titel: 'Begrünung: Anteil der nicht mit Gebäuden überstellten Parzellenfläche mindestens', wert: '1/3', art: 'Art. 43a Abs. 1', status: 'gesichert'}]},
    K5:     {_gruppe: 'kern', vg: 5, dg: 1, ug: 1, maxH: 16.5, zifferVal: 1.70, gaK: 3.5, gaG: 3.5, _art: 'Art. 30 Abs. 2 lit. a', _regeln: [{titel: 'Begrünung: Anteil der nicht mit Gebäuden überstellten Parzellenfläche mindestens', wert: '1/3', art: 'Art. 43a Abs. 1', status: 'gesichert'}]},
    // Kernzone ohne Baubereich K2 bis K5 (Zonenplan: «K»): Profilerhaltung, Profilangleichung, Baubegrenzungslinie oder bestehende Baumasse.
    // Die Werte sind nur ein Ausgangspunkt nach Art. 31 und 32 und immer am Kernzonenplan zu prüfen.
    K:      {_gruppe: 'kern', vg: 5, dg: 1, ug: 1, maxH: 16.5, ziffer: 'none', gaK: 3.5, gaG: 3.5, _art: 'Art. 27 bis 32', _pruefen: ['vg', 'maxH', 'ziffer', 'gaK', 'gaG'],
      _regeln: [{titel: 'Kernzone ohne Baubereich K2 bis K5: massgebend ist der Kernzonenplan. Profilerhaltung übernimmt Kubus und Geschosszahl des Bestands (Art. 28), im Baubereich ohne Bezeichnung gilt die bestehende Baumasse (Art. 30 Abs. 1), an der Baubegrenzungslinie in der Regel 5 Vollgeschosse und 20 m Bautiefe (Art. 31). Gebäudehöhe aus der Geschosszahl: 3 m je Geschoss plus 1.5 m (Art. 32)', art: 'Art. 27 bis 32', status: 'pruefen'}]}
  },
  zonenArt: {vg: 'Art. 13 Abs. 1', dg: 'Art. 13 Abs. 1', ug: 'Art. 13 Abs. 1, Art. 8 Abs. 7', maxH: 'Art. 13 Abs. 1', zifferVal: 'Art. 13 Abs. 1', mlzMax: 'Art. 14 Abs. 1', laengeMax: 'Art. 13 Abs. 1', uez: 'Art. 13 Abs. 1', egMax: 'Art. 13 Abs. 3 lit. a',
    gaK: 'Art. 13 Abs. 1', gaG: 'Art. 13 Abs. 1', mlzAb: 'Art. 14 Abs. 1', gaRed: 'Art. 15'},
  zonenTitel: {ziffer: 'Nutzungsziffer', gaK: 'Grundgrenzabstand', gaG: 'Grosser Grundabstand (gleich wie klein)', mlzAb: 'Mehrlängenzuschlag ab Fassadenlänge', mlzFaktor: 'Mehrlängenzuschlag: Anteil der Mehrlänge', roof: 'Dachform', vg: 'Vollgeschosse höchstens', dg: 'Anrechenbare Dachgeschosse', ug: 'Anrechenbare Untergeschosse', maxH: 'Gebäudehöhe höchstens', firstH: 'Firsthöhe höchstens', zifferVal: 'Nutzungsziffer höchstens', mlzMax: 'Grenzabstand mit Mehrlängenzuschlag höchstens', laengeMax: 'Gebäudelänge inkl. besondere Gebäude höchstens', uez: 'Überbauungsziffer Hauptgebäude', egMax: 'Fussboden des untersten Vollgeschosses höchstens über gewachsenem Boden', tiefeMax: 'Hofseitige Baubegrenzung: Bautiefe ab Bauflucht oder Baulinie höchstens'},
  zonenEinheit: {maxH: 'm', firstH: 'm', zifferVal: '', mlzMax: 'm', mlzAb: 'm', laengeMax: 'm', gaK: 'm', gaG: 'm', egMax: 'm', tiefeMax: 'm'},
  /* Arealüberbauung (Art. 8). Im Werkzeug als Bauweise wählbar. Gerechnet für Wohn- und Zentrumszonen:
     mehr Vollgeschosse und Höhe (Abs. 5) und Ausnützungsbonus (Abs. 6): AZ + AZ ÷ Vollgeschosse der Regelbauweise + 10 Prozentpunkte,
     abzüglich der im Dachgeschoss realisierten Ausnützung. Das Werkzeug rechnet darum das Dachgeschoss voll an. */
  areal: {
    art: 'Art. 8', minFlaeche: 6000, bonus: 0.10, artGeschosse: 'Art. 8 Abs. 5', artZiffer: 'Art. 8 Abs. 6', artK: {ug: 'Art. 8 Abs. 7'},
    zonen: {W2: {vg: 3, maxH: 12.5}, W3: {vg: 4, maxH: 12.5}, W4b: {vg: 5, maxH: 15.5}, W4: {vg: 7, maxH: 25, ug: 1}, W5: {vg: 7, maxH: 25, ug: 1}, W6: {vg: 7, maxH: 25, ug: 1}, Z5: {vg: 7, maxH: 25}, Z6: {vg: 7, maxH: 25}, Z7: {vg: 7, maxH: 25}},
    regeln: [
      {titel: 'Arealüberbauung: Arealfläche mindestens', wert: '6000 m²', art: 'Art. 8 Abs. 2', status: 'gesichert'},
      {titel: 'Arealüberbauung: Ausnützungsbonus = AZ ÷ Vollgeschosse der Regelbauweise + 10 Prozentpunkte, abzüglich der Ausnützung im Dachgeschoss (Dachgeschoss darum voll angerechnet). Die Mehrfläche dient bei vorgeschriebenem Wohnanteil ganz dem Wohnen', art: 'Art. 8 Abs. 6', status: 'auslegung'},
      {titel: 'Arealüberbauung: innerhalb des Areals kantonale Grenz- und Gebäudeabstände, gegenüber Nachbargrundstücken die zonengemässen Abstände', art: 'Art. 8 Abs. 4', status: 'gesichert'},
      {nurMit: 'ug', titel: 'Arealüberbauung in W4, W5, W6: ein anrechenbares Untergeschoss, zu höchstens einem Fünftel der Fläche eines Regelgeschosses genutzt; der Boden darüber darf höher als 1 m liegen', art: 'Art. 8 Abs. 7', status: 'pruefen'}
    ],
    pruefen: [
      {titel: 'Arealüberbauung: besonders gute Gestaltung, Gemeinschaftsräume und gedeckte Veloabstellplätze nachweisen', art: 'Art. 8 Abs. 3, PBG § 71'},
      {titel: 'Arealüberbauung: Minergie-Standard oder Wärmedämmvorschriften um 20 % übertroffen; mit dem Bonus von 10 Prozentpunkten Minergie-P-Eco', art: 'Art. 8 Abs. 8'}
    ]
  },
  // Überlagernde Festlegungen aus dem ÖREB-Kataster: erscheint der Text bei der Parzelle, kommt der Hinweis auf die Prüfliste
  ueberlagerungen: [
    {muster: 'Hochh', titel: 'Hochhausgebiet: Gesamthöhe bis 80 m (Gebiete I und II) oder 40 m (Gebiet III) gemäss Ergänzungsplan, nur mit den Anforderungen von PBG § 284. Nicht gerechnet', art: 'Art. 9'},
    {muster: 'Erdgeschossnutzung', titel: 'Erdgeschossnutzung: an den bezeichneten Strassen und Plätzen in der ersten Raumtiefe nur gewerbliche, in Kern-, Quartiererhaltungs- und Zentrumszonen nur publikumsorientierte Nutzung', art: 'Art. 6a'},
    {muster: 'Gestaltungsplanpflicht', titel: 'Gebiet mit Gestaltungsplanpflicht: Bauen setzt einen Gestaltungsplan voraus', art: 'Art. 4'},
    {muster: 'Gestaltungsplan(?!pflicht)|Sonderbauvorschriften', titel: 'Auf der Parzelle gilt ein Gestaltungsplan oder Sonderbauvorschriften: sie gehen der BZO vor', art: 'PBG §§ 79 ff., 83 ff.'},
    {muster: 'Quartierplan', titel: 'Quartierplan auf der Parzelle beachten', art: 'PBG §§ 123 ff.'},
    {muster: 'Quartiererhaltungszonenplan', titel: 'Quartiererhaltungszonenplan: Geschosszahl und Gebiet (a bis d) am Planeintrag prüfen', art: 'Art. 24b'},
    {muster: 'Kernzonenplan', titel: 'Kernzonenplan: Baubereich, Profilerhaltung, Profilangleichung und Baubegrenzungslinien am Plan prüfen', art: 'Art. 27 bis 31'},
    {muster: 'Freiflächenziffer', titel: 'Freiflächenziffer gemäss Zonenplan; in diesem Gebiet zur Hälfte verlegbar', art: 'Art. 18 Abs. 2'},
    {muster: 'Baumschutz', titel: 'Baumschutzgebiet: Fällen von Bäumen mit mehr als 80 cm Stammumfang ist bewilligungspflichtig', art: 'Art. 11a'},
    {muster: 'Aussichtsschutz', titel: 'Aussichtsschutz gemäss Ergänzungsplan beachten', art: 'Art. 2 Abs. 2 lit. f'},
    {muster: 'Preisgünstiger Wohnraum', titel: 'Ergänzungsplan preisgünstiger Wohnraum (BZO-Revision, öffentliche Auflage 2026): Mindestanteil bei Mehrausnützung prüfen', art: 'E-BZO, PBG § 49b'}
  ],
  // Projektierte Überbauungen der Umgebung: Fussabdruck aus der amtlichen Vermessung (projektierte Gebäude, über EGID), Höhe = baurechtlich zulässige Gebäudehöhe
  projekte: [
    {name: 'Arealüberbauung Harsplen (Witikon, Kat.-Nr. WI4545, Wohnzone W4)', egid: ['302068980', '302068981', '302068982', '302068983', '302068984', '302068985', '302068986', '302068987'], h: 25,
      art: 'Art. 8 Abs. 5 (Arealüberbauung in W4: 7 Vollgeschosse, Gebäudehöhe 25 m)', status: 'gesichert', note: 'Höhe ohne Dachgeschoss, gemessen ab dem tiefsten Terrainpunkt am Fussabdruck. In der geltenden Fassung V45 bestätigt.'}
  ],
  // Punkte, die das Werkzeug nicht rechnet und die immer von Hand zu prüfen sind
  pruefen: [
    {titel: 'BZO-Revision (E-BZO): öffentliche Auflage 18.03. bis 01.06.2026, noch nicht rechtskräftig. Die negative Vorwirkung wird nach Projektvorgabe derzeit nicht beachtet, gerechnet wird die geltende BZO. Im Werkzeug als BZO-Stand wählbar (Wohn-, Zentrums-, Industrie- und Gewerbezonen, Arealüberbauung).', art: 'STRB 321/2026', url: 'https://oerebdocs.zh.ch/getDoc?docid=17698'},
    {titel: 'Gebiete mit erhöhter Ausnützung entlang bezeichneter Strassen nicht gerechnet: im 12 m breiten Streifen ab Baulinie AZ = Vollgeschosse × 100 %, kantonale Abstände (rückwärtig ab 5 m), kein Mehrlängenzuschlag', art: 'Art. 13 Abs. 2, Art. 14 Abs. 2'},
    {titel: 'Wohnanteil gemäss Zonenplan; Herabsetzung für Quartierversorgung und Kinderbetreuung möglich', art: 'Art. 6'},
    {titel: 'Begrünung, Spiel- und Ruheflächen der nicht überbauten Parzellenfläche (Anteil siehe Regeln) nicht gerechnet', art: 'Art. 11 Abs. 2'},
    {titel: 'Ergänzungspläne, Denkmalschutz, Servitute und Näherbaurechte', art: 'Art. 2 Abs. 2, Grundbuch'}
  ]
};
/* BZO-Revision (Entwurf, E-BZO), öffentliche Auflage 18.03. bis 01.06.2026, gelesen am Auflagedokument des ÖREB-Katasters (Beilage 1).
   Erfasst sind Wohnzonen (Art. 62), Zentrumszonen (Art. 67), Industrie- und Gewerbezonen (Art. 70) und die Arealüberbauung (Art. 6 bis 11).
   Zonen für öffentliche Bauten, Quartiererhaltungs- und Kernzonen rechnen mit der geltenden BZO, bis sie erfasst sind.
   allgemein und gruppen überschreiben die gleichnamigen Regeln der geltenden BZO. Die E-BZO verwendet die Begriffe der IVHB
   (traufseitige Fassadenhöhe). Projektvorgabe vom 20.12.2026: solange die Revision nicht rechtskräftig ist, wird mit der bisherigen
   Messweise gerechnet (Gebäudehöhe), und die negative Vorwirkung wird nicht beachtet: Standard bleibt die geltende BZO, die Revision
   ist nur eine wählbare Variante. */
window.VS_RULES.gemeinden[261].revision = {
  erlass: 'E-BZO Stadt Zürich, öffentliche Auflage 18.03. bis 01.06.2026 (STRB 321/2026)',
  url: 'https://oerebdocs.zh.ch/getDoc?docid=17698',
  begriffe: 'IVHB', // kantonales Recht in der harmonisierten Fassung
  hinweis: 'Entwurf, nicht rechtskräftig: gerechnet mit der bisherigen Messweise (Gebäudehöhe). Wo die E-BZO nichts regelt, gilt das kantonale Recht (PBG, ABV).',
  allgemein: {
    regime: {titel: 'Messweise: solange die Revision nicht rechtskräftig ist, wird mit der bisherigen Messweise gerechnet (Gebäudehöhe nach PBG vor IVHB). Die traufseitige Fassadenhöhe der E-BZO wird wie die Gebäudehöhe gemessen', art: 'Projektvorgabe 20.12.2026; E-BZO Art. 32, 62', status: 'gesichert'},
    ziffer: {v: 'AZ', titel: 'Nutzungsziffer: Ausnützungsziffer', art: 'E-BZO Art. 62, 67', status: 'gesichert'},
    gaS:    {v: 3.5, u: 'm', titel: 'Abstand zu Strassen, Plätzen und öffentlichen Wegen ohne Verkehrsbaulinie', art: 'E-BZO Art. 40 Abs. 1', status: 'gesichert'},
    mhzAb:  {v: 0, u: 'm', titel: 'Kein kommunaler Mehrhöhenzuschlag (Ausnahme: Industrie- und Gewerbezonen gegenüber Wohn-, Quartiererhaltungs- und Kernzonen)', art: 'E-BZO Art. 62 bis 70', status: 'gesichert'},
    roof:   {v: 'attika', titel: 'Flachdach mit Attika (Schrägdach ebenso zulässig)', art: 'E-BZO Art. 32, 34', status: 'auslegung'},
    attikaProfil: {v: 1, u: 'm', titel: 'Dachprofil unter 45° ab der traufseitigen Fassadenhöhe; Schnittlinie von Fassadenflucht und Dachfläche höchstens 1 m über dem Boden des Dachgeschosses', art: 'E-BZO Art. 32 Abs. 1 und 3', status: 'gesichert'},
    attikaModus: {v: 'laengs', titel: 'Attika-Rückversatz an den fiktiven Traufseiten', art: 'E-BZO Art. 35, PBG § 275 Abs. 4', status: 'auslegung', note: 'Kantonal: Rückversatz um die halbe Attikahöhe. Das Werkzeug rechnet weiter mit dem 45°-Profil ab 1 m'},
    attikaBuendig: {v: 0.333, titel: 'Dachaufbauten höchstens ein Drittel der betreffenden Fassadenlänge', art: 'E-BZO Art. 33', status: 'gesichert'},
    attikaHang: {titel: 'In zwei- bis viergeschossigen Wohnzonen Attika hangseitig fassadenbündig zulässig, wenn die Fassadenhöhe samt Attika eingehalten ist und die Attikafläche nicht grösser wird', art: 'E-BZO Art. 34 Abs. 1', status: 'gesichert'},
    firstFrei: {v: 1.34, titel: 'Hypothetischer First in Richtung der Gebäudelängsseite; bis zum Seitenverhältnis 4:3 frei wählbar', art: 'E-BZO Art. 35', status: 'gesichert'},
    hoeheTerrain: {titel: 'Massgebendes Terrain ist der Boden im Zeitpunkt der Baueingabe; die Fassadenhöhe gilt auch ab gestaltetem Terrain (ohne Zugänge und Einfahrten)', art: 'E-BZO Art. 37, 38', status: 'gesichert'},
    zusammenbau: {titel: 'Zusammenbauen erlaubt; Grenzbau mit schriftlicher Zustimmung der Nachbarschaft', art: 'E-BZO Art. 30, 31', status: 'gesichert'},
    dachgruen: {titel: 'Flachdächer extensiv und ökologisch wertvoll begrünen, auch mit Solaranlagen', art: 'E-BZO Art. 47', status: 'gesichert'},
    egMax:  {v: 1.5, u: 'm', titel: 'Keine kommunale EG-Ansetzung mehr. Richtwert aus dem kantonalen Recht: Fussboden EG höchstens 1.5 m über massgebendem Terrain', art: 'E-BZO (keine Regel), kantonales Recht', status: 'auslegung'},
    baeume: {titel: 'Neu: Baumpflanzpflicht, Wurzelraum, ökologischer Ausgleich und Spielflächen (nicht gerechnet)', art: 'E-BZO Art. 48 bis 57', status: 'pruefen'}
  },
  gruppen: {
    wohn: {
      gaK:   {v: 5, u: 'm', titel: 'Grundabstand', art: 'E-BZO Art. 62', status: 'gesichert'},
      gaG:   {v: 5, u: 'm', titel: 'Kein grosser Grundabstand (gleich wie klein)', art: 'E-BZO Art. 62', status: 'gesichert'},
      mlzAb: {v: 0, u: 'm', titel: 'Mehrlängenzuschlag entfällt: die E-BZO kennt keinen mehr', art: 'E-BZO Art. 62', status: 'gesichert'},
      mlzNah:{titel: 'Vorspringende Gebäudeteile über einem Drittel des Fassadenabschnitts erhöhen den Grenzabstand um ihre Ausladung (nicht gerechnet)', art: 'E-BZO Art. 39', status: 'pruefen'},
      gaRed: {v: 0, u: 'm', titel: 'Herabsetzung des Grenzabstands je weggelassenes Vollgeschoss entfällt', art: 'E-BZO Art. 62', status: 'gesichert'},
      gruen: {titel: 'Grünflächenziffer je Zone statt Begrünungsanteil; für Spiel- und Ruheflächen um bis zu 5 Prozentpunkte reduzierbar', art: 'E-BZO Art. 43, 62', status: 'gesichert'},
      besondere: {titel: 'Klein- und Anbauten bis 5 % Überbauungsziffer: nur kantonale Abstände', art: 'E-BZO Art. 66', status: 'gesichert'}
    },
    zentrum: {
      mlzAb: {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag', art: 'E-BZO Art. 67', status: 'gesichert'},
      gruen: {titel: 'Grünflächenziffer je Zone; höchstens zur Hälfte durch Dach-, Vertikalbegrünung oder zusätzliche Bäume kompensierbar', art: 'E-BZO Art. 44, 67', status: 'gesichert'},
      ffz:   {titel: 'Freiflächenziffer entfällt, es gilt die Grünflächenziffer', art: 'E-BZO Art. 67', status: 'gesichert'},
      egNutzung: {titel: 'Im Erdgeschoss in der ersten Raumtiefe entlang von Strassen und Plätzen keine Wohnnutzung', art: 'E-BZO Art. 68 Abs. 2', status: 'gesichert'}
    },
    ig: {
      mlzAb: {v: 0, u: 'm', titel: 'Kein Mehrlängenzuschlag', art: 'E-BZO Art. 70', status: 'gesichert'},
      mehrhoehe: {titel: 'Gegenüber Grundstücken in Wohn-, Quartiererhaltungs- und Kernzonen erhöht sich der Grundabstand um das Mass der Fassadenhöhe über 12 m, höchstens auf 16.5 m (nicht gerechnet)', art: 'E-BZO Art. 70 Abs. 2 und 3', status: 'pruefen'},
      gruen: {titel: 'Grünflächenziffer; höchstens zu einem Drittel durch zusätzliche Begrünung kompensierbar', art: 'E-BZO Art. 44, 70', status: 'gesichert'}
    }
  },
  zonen: {
    // E-BZO Art. 62 lit. a und b. dgAnteil stammt nicht aus der E-BZO, sondern aus der Baurechtsstudie HLS zu Witikonerstrasse 447 (17.08.2026).
    W2bI:   {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 10,   zifferVal: 0.40, laengeMax: 25, uez: 0.22, gruenZ: 0.60, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W2bII:  {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 10,   zifferVal: 0.40, laengeMax: 20, uez: 0.22, gruenZ: 0.60, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W2bIII: {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 10,   zifferVal: 0.45, uez: 0.25, gruenZ: 0.55, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W2:     {_gruppe: 'wohn', vg: 2, dg: 1, ug: 1, maxH: 10,   zifferVal: 0.60, gruenZ: 0.50, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W3:     {_gruppe: 'wohn', vg: 3, dg: 1, ug: 0, maxH: 10.5, zifferVal: 0.90, gruenZ: 0.50, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W4b:    {_gruppe: 'wohn', vg: 4, dg: 1, ug: 0, maxH: 13.5, zifferVal: 1.05, gruenZ: 0.50, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W4:     {_gruppe: 'wohn', vg: 4, dg: 1, ug: 0, maxH: 13.5, zifferVal: 1.20, gruenZ: 0.45, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W5b:    {_gruppe: 'wohn', vg: 5, dg: 1, ug: 0, maxH: 16.5, zifferVal: 1.35, gruenZ: 0.45, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W5c:    {_gruppe: 'wohn', vg: 5, dg: 1, ug: 0, maxH: 16.5, zifferVal: 1.50, gruenZ: 0.45, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W5:     {_gruppe: 'wohn', vg: 5, dg: 1, ug: 0, maxH: 16.5, zifferVal: 1.65, gruenZ: 0.40, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    W6:     {_gruppe: 'wohn', vg: 6, dg: 1, ug: 0, maxH: 19.5, zifferVal: 2.05, gruenZ: 0.30, dgAnteil: 0.25, _pruefen: ['dgAnteil']},
    // E-BZO Art. 67: kein anrechenbares Untergeschoss mehr
    Z6b:    {_gruppe: 'zentrum', vg: 6, dg: 1, ug: 0, maxH: 23, zifferVal: 2.00, gaK: 3.5, gaG: 3.5, gruenZ: 0.25, _art: 'E-BZO Art. 67'},
    Z6:     {_gruppe: 'zentrum', vg: 6, dg: 1, ug: 0, maxH: 23, zifferVal: 2.30, gaK: 3.5, gaG: 3.5, gruenZ: 0.25, _art: 'E-BZO Art. 67'},
    Z7b:    {_gruppe: 'zentrum', vg: 7, dg: 1, ug: 0, maxH: 25, zifferVal: 2.60, gaK: 3.5, gaG: 3.5, gruenZ: 0.20, _art: 'E-BZO Art. 67'},
    Z7:     {_gruppe: 'zentrum', vg: 7, dg: 1, ug: 0, maxH: 25, zifferVal: 2.90, gaK: 3.5, gaG: 3.5, gruenZ: 0.20, _art: 'E-BZO Art. 67'},
    // E-BZO Art. 70 Abs. 1 (die Tabelle nennt die Fassadenhöhe von 25 m als «min.»; als Höchstmass gelesen wie in der geltenden BZO)
    IGI:    {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', gruenZ: 0.15, _art: 'E-BZO Art. 70 Abs. 1', _pruefen: ['maxH'],
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzungen höchstens (nicht gerechnet)', wert: '50 %', art: 'E-BZO Art. 70 Abs. 1 und 4', status: 'pruefen'}]},
    IGII:   {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', gruenZ: 0.15, _art: 'E-BZO Art. 70 Abs. 1', _pruefen: ['maxH'],
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzungen höchstens (nicht gerechnet)', wert: '100 %', art: 'E-BZO Art. 70 Abs. 1 und 4', status: 'pruefen'}]},
    IGIII:  {_gruppe: 'ig', vg: 7, dg: 0, ug: 1, maxH: 25, ziffer: 'BMZ', zifferVal: 12, gaK: 3.5, gaG: 3.5, roof: 'flach', gruenZ: 0.15, _art: 'E-BZO Art. 70 Abs. 1', _pruefen: ['maxH'],
      _regeln: [{titel: 'Ausnützungsziffer für Handels- und Dienstleistungsnutzungen höchstens (nicht gerechnet)', wert: '150 %', art: 'E-BZO Art. 70 Abs. 1 und 4', status: 'pruefen'}]}
  },
  zonenArt: {vg: 'E-BZO Art. 62', dg: 'E-BZO Art. 62', ug: 'E-BZO Art. 62', maxH: 'E-BZO Art. 62', zifferVal: 'E-BZO Art. 62', laengeMax: 'E-BZO Art. 62', uez: 'E-BZO Art. 62', gruenZ: 'E-BZO Art. 62', gaK: 'E-BZO Art. 62', gaG: 'E-BZO Art. 62',
    dgAnteil: 'Studie HLS 17.08.2026 (nicht in der E-BZO)'},
  zonenTitel: {vg: 'Vollgeschosse höchstens', dg: 'Anrechenbares Dach- oder Attikageschoss', ug: 'Anrechenbare Untergeschosse', maxH: 'Traufseitige Fassadenhöhe höchstens', zifferVal: 'Nutzungsziffer höchstens', dgAnteil: 'Dachgeschoss höchstens (massgebliche GF, Anteil der aGF)', gruenZ: 'Grünflächenziffer mindestens', laengeMax: 'Gebäudelänge inkl. Klein- und Anbauten höchstens', uez: 'Überbauungsziffer Hauptgebäude'},
  zonenEinheit: {maxH: 'm', laengeMax: 'm'},
  /* Arealüberbauung nach E-BZO Art. 6 bis 11: ab 4000 m², Ausnützungsziffer als fester Wert für Voll- und anrechenbare Dachgeschosse zusammen */
  areal: {
    art: 'E-BZO Art. 6', minFlaeche: 4000, artGeschosse: 'E-BZO Art. 7 Abs. 2', artZiffer: 'E-BZO Art. 7 Abs. 1',
    zonen: {W3: {vg: 4, maxH: 13.5, zifferVal: 1.20}, W4b: {vg: 5, maxH: 16.5, zifferVal: 1.30}, W4: {vg: 7, maxH: 25, zifferVal: 1.50}, W5b: {vg: 7, maxH: 25, zifferVal: 1.60}, W5c: {vg: 7, maxH: 25, zifferVal: 1.80}, W5: {vg: 7, maxH: 25, zifferVal: 2.00}, W6: {vg: 7, maxH: 25, zifferVal: 2.40},
      Z6b: {vg: 7, maxH: 25, zifferVal: 2.40}, Z6: {vg: 7, maxH: 25, zifferVal: 2.70}, Z7b: {vg: 7, maxH: 25, zifferVal: 3.00}, Z7: {vg: 7, maxH: 25, zifferVal: 3.30}},
    regeln: [
      {titel: 'Arealüberbauung: Arealfläche mindestens; nicht zulässig in W2b und W2', wert: '4000 m²', art: 'E-BZO Art. 6', status: 'gesichert'},
      {titel: 'Arealüberbauung: innerhalb des Areals kantonale Grenz- und Gebäudeabstände', art: 'E-BZO Art. 9', status: 'gesichert'},
      {titel: 'Arealüberbauung: zusätzliche Ausnützung für preisgünstigen Wohnraum ab 6000 m² Arealfläche, in W3 und W4b bis 15, sonst bis 20 Prozentpunkte (nicht gerechnet)', art: 'E-BZO Art. 8', status: 'pruefen'}
    ],
    pruefen: [
      {titel: 'Arealüberbauung: besonders gute Gestaltung, Gemeinschaftsmehrzweckräume und gedeckte Veloabstellplätze nachweisen', art: 'E-BZO Art. 10, PBG § 71'},
      {titel: 'Arealüberbauung: Minergie-P-Eco oder SIA-Klimapfad für Erstellung und Betrieb', art: 'E-BZO Art. 11'}
    ]
  },
  pruefen: [
    {titel: 'E-BZO ist ein Entwurf (Stand öffentliche Auflage) und nicht rechtskräftig: Werte können sich bis zur Festsetzung ändern, gemessen wird mit der bisherigen Messweise. Gebiete mit erhöhter Ausnützung (Art. 64) und preisgünstiger Wohnraum (Art. 23 bis 27) sind nicht gerechnet.', art: 'STRB 321/2026', url: 'https://oerebdocs.zh.ch/getDoc?docid=17698'},
    {titel: 'Dachgeschoss höchstens 25 % der anrechenbaren Geschossfläche: aus der Baurechtsstudie HLS übernommen, in der E-BZO nicht gefunden. Am kantonalen Recht prüfen.', art: 'Studie HLS 17.08.2026'}
  ]
};
