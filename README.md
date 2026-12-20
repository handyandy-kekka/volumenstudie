# Volumenstudie

Web-App für Machbarkeits- und Volumenstudien auf Parzellen in der Deutschschweiz. Der Nutzer entwirft die Baukörper selbst; die App lädt das Baurecht der Parzelle und prüft laufend dagegen. Auf Wunsch macht die App einen Vorschlag für die Aussenhülle (Knopf «Vorschlag» im Plan), der Entwurf bleibt dabei unberührt.

`index.html` im Browser öffnen (Doppelklick genügt). Internet nötig, keine Installation, kein Server.

Die bisherige App mit Optimierer liegt während des Umbaus unter `alt/index.html` (Beschreibung in `alt/README.md`).

## Stand: Etappe 6 (Zeichnungseditor, Geschosse, Prüfung, Wohnungen, Variantenvergleich, Bericht)

- **Vorschlag für die Aussenhülle (Etappe 1 des Optimierers):** «Vorschlag» im Reiter Plan sucht Baukörper mit der grössten vermietbaren Fläche, die alle Regeln einhalten. Der Arbeitsstand bleibt, bis eine Variante mit «In den Plan laden» übernommen wird (rückgängig mit Ctrl+Z); «Als Version speichern» legt sie in den Vergleich.
  - Vorgehen: Aus dem Baubereich entstehen Zeilen (Tiefe 12 bis 16 m) und Punkthäuser (bis 20 m) in den Richtungen der Parzellenkanten, in einer oder mehreren Reihen mit Gebäudeabstand, ganz oder in zwei bis drei Häuser geteilt. Jede Anordnung läuft durch dieselbe Prüfung wie ein gezeichneter Entwurf. Fehlt ein Abstand (auch wegen Mehrlängenzuschlag oder Mehrhöhe), wird die Fassade parallel zurückgenommen, sonst ein Geschoss weggelassen. Danach werden die Baukörper gekürzt, bis die Ausnützung mit 3 % Reserve eingehalten ist. Nur Anordnungen ohne Verstoss werden bewertet.
  - Form: Baukörper folgen Parzellenkanten und Baulinien, schiefe Winkel sind zulässig. Gebogene Ränder des Baubereichs werden begradigt. Mindestbreite 12 m, kein Fassadenstück unter 3 m.
  - Bewertung: vermietbare Fläche 50 % (Geschossfläche aller Geschosse samt Attika ohne Aussenwand 0.35 m und ohne Treppenhäuser zu 24 m² je Geschoss), Ausrichtung und Belichtung 30 % (Durchwohnen bis 15.5 m Tiefe oder über Eck, Sonne, Aussicht, Lärm), Einfachheit 20 % (Zahl der Baukörper und Ecken, Hüllfläche je vermietbare Fläche).
  - Am Hang wird der Boden des Erdgeschosses höchstens 1 m unter das mittlere Terrain gesetzt, damit die Geschosse unter der zulässigen Höhe Platz haben.
  - Hang nutzen (abschaltbar): Fenster gibt es, wo der Boden eines Geschosses höchstens 1 m (eine Brüstungshöhe) unter dem gewachsenen Terrain liegt. Wohnräume liegen höchstens 8 m hinter einer solchen Fassade; alles dahinter ist Keller und füllt das Geschoss bis zum Umriss der Geschosse darüber. Im Untergeschoss entstehen so talseitig Wohnräume, wo die Zone ein anrechenbares Untergeschoss kennt (PBG § 255: nur der Überschuss zählt). Im Erdgeschoss wird der bergseitige Teil nur dann Keller, wenn die Ausnützung sonst überschritten wäre; er zählt nicht zur Ausnützung und nicht zur vermietbaren Fläche. Beides steht als Kelleranteil im Geschoss und lässt sich von Hand ändern.
  - Angaben: Aussichtsseite, Lärmseite (Vorgabe Strassenseite), höchste Zahl Baukörper, Attika, Hang nutzen, Gewerbe im Erdgeschoss.
  - Gezeigt werden bis drei Varianten, die sich unterscheiden. Die Geschosszahl wird nicht bevorzugt: Bringt ein grösserer Fussabdruck mit weniger Geschossen mehr Attika- und Untergeschossfläche, die nicht zur Ausnützung zählt, gewinnt er.
  - Noch nicht enthalten: Winkel und zusammengebaute, versetzte Gebäudeteile, Rücksprünge einzelner Geschosse, Wohnungsmix, «verbessere meinen Entwurf». Der Abstand zu Gebäuden auf Nachbarparzellen wird wie in der Prüfung nicht berücksichtigt.
- **Parzelle:** Adresse suchen oder auf der Karte klicken (Shift + Klick für weitere Parzellen). Geladen werden Parzellengeometrie, Zone und BZO-Dokumente (ÖREB), Terrain, Baulinien, Waldabstandslinie, amtliche Vermessung und swissBUILDINGS3D.
- **Projekte:** Pro Parzelle (bzw. Parzellenauswahl) ein oder mehrere Projekte, benannt nach der Adresse. «Version speichern» legt jedes Mal eine neue Version an; Versionen laden, kopieren und löschen. Gespeichert wird im Browser (IndexedDB); «Export» schreibt das Projekt als `.volumenstudie.json`, «Projekt importieren» liest es wieder ein, auch auf einem anderen Gerät. «Version importieren» fügt eine einzelne Versionsdatei (`volumenstudie-version`, z. B. eine eingelesene Studie) dem offenen Projekt als neue Version an.
- **Baulinien, Wald, Gewässer:** Die Strassenseite einer Baulinie wird von der Linie aus bestimmt (dort liegt die Strasse näher), ebenso die Waldseite einer Waldabstandslinie; gebaut wird auf der anderen Seite. Strassenkanten ohne Baulinie behalten den Strassenabstand, der Gewässerraum wird vom Baubereich abgezogen.
- **Zimmereinteilung:** Zimmer rechtwinklig an der Fassade (höchstens 18 m², wenn möglich ab 12 m²), Korridor von mindestens 1.2 m, der in den Wohnraum übergeht, Nasszellen kompakt (Bad rund 6 m², Dusche/WC rund 3 m²) neben dem Wohnungseingang in der Verlängerung des Treppenhauses, sonst am Korridor; keine Abstellräume. Fehlt die Fassadenlänge für alle Zimmer des Wohnungstyps, steht das als Hinweis bei der Wohnung.
- **Wohnungstrennwände:** Im Reiter «Wohnungen» lässt sich jede Trennwand verschieben (eckiger Griff) und schräg stellen (runder Griff an der Fassade); die Wände bleiben am Treppenhaus angeschlossen, die Änderung gilt für alle Geschosse.
- **Innenwände und Fenster:** Zimmer- und Nasszellenwände lassen sich im gezeigten Geschoss einzeln ziehen (gespeichert in `wohnen.zimmer`, gültig solange die automatische Einteilung dieselbe bleibt). Die Stücke der Längswand beidseits des Treppenhauses sind unabhängig (`xa`, `xb`). Fenster sind ein eigener Schritt («Fenster vorschlagen») und liegen parallel zur jeweiligen Fassadenkante.
- **Räume als Polygone:** Zimmer, Bad und Dusche sind im Reiter «Wohnungen» frei veränderbare Polygone: Fläche ziehen verschiebt den Raum, Wand ziehen verschiebt die Wand (die Wand des Nachbarraums auf derselben Linie geht mit, Alt: nur dieser Raum), Ecke ziehen ändert die Form. Rechtsklick oder Doppelklick auf eine Wand setzt eine Ecke, Rechtsklick auf eine Ecke löscht sie. Gefangen werden Wände und Ecken der Wohnung und der anderen Räume (Alt: ohne Fang). Gespeichert als `wohnen.zimmer[Geschoss][Wohnung].p[Raum]`, zugeschnitten auf die Wohnung.
- **Räume, Türen, Küche, Raumstempel:** Ein angeklickter Raum lässt sich entfernen (Link oder Entf), neue Räume (Zimmer 12 m², Bad 6 m², Dusche 3 m², rechtwinklig) kommen über die Tabelle unter dem Grundriss dazu. Türen lassen sich der Wand entlang oder an eine andere Wand des Raums ziehen. Das Küchenmöbel ist 0.6 m tief mit Teilstrichen alle 0.6 m, verschiebbar, an den Enden verlängerbar und mit Doppelklick um 90° drehbar. Der Raumstempel der Wohnung sucht sich die freieste Stelle im Wohnraum. Gespeichert in `wohnen.zimmer[Geschoss][Wohnung]` als `x` (entfernt), `n` (neu), `t` (Türen), `k` (Küche).
- **Plan (Zeichnungseditor)** links, 3D rechts, beide zeigen dasselbe Modell und ändern sich beim Ziehen sofort.
  - Eingezeichnet: Parzelle mit Kantenlängen, Baubereich nach Grundabständen (grün gestrichelt), Baulinien (rot), Waldabstandslinie, Nachbargebäude und Strassen. Je Parzellenkante steht Typ und Abstand; ein Klick darauf schaltet klein, gross, Strasse, kein Abstand um.
  - Mögliche Vollgeschosse als grüne Abstufung im Baubereich: wie viele Geschosse an jeder Stelle unter der zulässigen Höhe über dem gewachsenen Terrain Platz haben, bezogen auf OK EG und Geschosshöhen des gewählten Baukörpers. Der Zeiger nennt Terrain und zulässige Höhe in m ü. M.
  - Mehrlängenzuschlag: für den gewählten Baukörper als orange Linie je Parzellenkante, gerechnet aus seiner Fassadenlänge.
  - Rechteck: zwei Ecken klicken oder nach der ersten Ecke Masse eintippen («24 12», Enter). Ausrichtung an der nächsten Parzellenkante.
  - Freie Form: Punkte klicken; Winkel rasten parallel und rechtwinklig zu den Parzellenkanten ein; Länge eintippen und Enter setzt den nächsten Punkt; schliessen mit Klick auf den ersten Punkt, Doppelklick oder Enter.
  - Bearbeiten: Baukörper ziehen, Ecken ziehen, Kanten an der Mitte parallel verschieben, Doppelklick auf eine Kante fügt eine Ecke ein, Entf löscht die gewählte Ecke bzw. den Baukörper, Masszahl anklicken und Länge eingeben, drehen in der Seitenleiste.
  - Fang auf Parzelle, Grenzabstand, Baulinie, Waldabstandslinie, andere Baukörper und Nachbargebäude (Alt: ohne Fang, Shift: ohne Winkelraster). Messen mit Fang. Rückgängig/Wiederholen mit Ctrl+Z / Ctrl+Y. Dasselbe gilt im Reiter Wohnungen für alle Änderungen am Grundriss (Tasten und Knöpfe ↶ ↷).
  - Teile eines Baukörpers ausserhalb des Baubereichs sind rot schraffiert.
- **Geschosse:** Ist ein Baukörper gewählt, steht über dem Plan die Geschosswahl (Fussabdruck, UG, EG, OG …, Attika). Alle Geschosse haben zuerst den Fussabdruck. Mit gewähltem Geschoss ziehen Ecken und Kanten dessen eigenen Umriss (Rücksprung); ein Punkt hinter dem Namen zeigt Geschosse mit eigenem Umriss. «Rücksprung entfernen» stellt den Fussabdruck wieder her, «auf Geschosse darüber übertragen» kopiert den Umriss nach oben.
- **Attika:** wird aus dem obersten Vollgeschoss mit dem Rückversatz der Zone erzeugt und folgt dem Fussabdruck, bis es von Hand bearbeitet wird. Danach bleibt es, wie gezeichnet; «Attika neu erzeugen» setzt es zurück. Ragt ein Geschoss über das darunter hinaus, steht das als Hinweis in den Kennwerten.
- **Prüfung:** Jede Änderung wird sofort gegen die Zonenvorgaben geprüft, auch während des Ziehens. Geprüft werden Grenz- und Strassenabstand je Parzellenkante mit Mehrlängenzuschlag, Baulinien und Waldabstand (Baubereich), der Gebäudeabstand zwischen den eigenen Baukörpern, Gebäude- bzw. Fassadenhöhe ab dem tiefsten gewachsenen Terrain, Gesamthöhe, Zahl der Voll- und Attikageschosse, Gebäudelänge, Attika (Rückversatz, bündige Anteile, Flächenanteil) sowie Ausnützung, Baumasse, Überbauung und Grünfläche. Die Liste unter dem 3D und in den Kennwerten nennt je Verstoss Ist und Soll und den Artikel; ein Klick wählt den Baukörper. Im Plan stehen rote Messlinien mit dem Ist-Mass und rote Umrisse, im 3D rote Scheiben an der zu knappen Stelle, dunkelrot sind zu hohe Geschosse und Teile ausserhalb des Baubereichs. Nicht geprüft wird der Abstand zu Gebäuden auf Nachbarparzellen.
- **Mehrhöhe bei Grenzabständen:** Je Geschoss und Parzellenkante gilt das Grössere aus Kanton und BZO, die Meldung nennt die Herkunft. Kanton (PBG § 270 Abs. 2): ab 12 m über Terrain rückwärtig und seitlich weiter hinten als 20 m ab Baulinie (ohne Baulinie ab Strassengrenze) Grenzabstand der BZO plus Mehrhöhe (VB.2019.00309: 5 m + 2.35 m bei 14.35 m Höhe), höchstens 16.5 m; seitlich innerhalb der 20 m keine Mehrhöhe; abschaltbar in den Zonenvorgaben (`p270`). BZO: Grundabstand + Mehrlängenzuschlag + optionaler Mehrhöhenzuschlag (`mhzAb`, `mhzFaktor`, `mhzMax`; Stadt Zürich keiner). PBG § 260 Abs. 3 wird nicht geprüft (nur Sondernutzungsplan und Arealüberbauung). Das grüne Gabarit im 3D bildet die Mehrhöhe noch nicht ab.
- **Versetzte Gebäudeteile:** «Teilen» zerlegt einen Baukörper quer zur Längsachse in zwei Gebäudeteile; der Regler «Höhenlage zum mittleren Terrain» verschiebt jeden Teil stufenlos in der Höhe. Baukörper, die sich berühren, gelten als zusammengebaut: Gebäudelänge, Grenzabstand und Mehrlängenzuschlag werden am gemeinsamen Umriss geprüft, Höhe, Geschosszahl und Untergeschoss je Gebäudeteil (PBG § 275 Abs. 1), die Ausnützung summiert. Bei einem Versatz unter einer Geschosshöhe erscheint ein Hinweis, weil die Zählung je Gebäudeteil dann rechtlich offen ist.
- **Keller je Geschoss:** Unter «Geschosse einzeln: Höhe und Keller» lässt sich je Geschoss und Gebäudeteil ein Kelleranteil in % setzen (100 = ganz Keller, dazwischen z. B. hinterer, eingegrabener Teil). Kellerfläche zählt nicht an die Ausnützung. Leer = Untergeschoss ganz Keller (bzw. fester Anteil `ugFactor`), Vollgeschoss ohne Keller. Ein Untergeschoss zählt als Geschoss, wenn es Wohn- oder Arbeitsräume hat (Kelleranteil unter 100 %) oder zu weit aus dem gewachsenen Boden ragt: altes Recht mehr als die halbe Geschosshöhe (PBG § 276 Abs. 1), neues Recht im Mittel mehr als 2.5 m (§ 275 Abs. 3); eigener Wert über `ugHeraus`. Zählende Untergeschosse über der Zahl der Zone (`ug`) ersetzen ein Vollgeschoss. Ein Keller-UG, das am tiefsten Punkt mehr als `ugMax` (1.5 m, § 293) herausragt, gibt einen Hinweis. Nicht umgesetzt: Schwelle § 255 für das Zonen-UG (es zählt die ganze Wohnfläche), Einstufung eines teils eingegrabenen Erdgeschosses als Untergeschoss.
- **Projektierte Gebäude der Umgebung:** Die projektierten Gebäude der amtlichen Vermessung (`LCSFPROJ`, geodienste.ch) werden mit der übrigen Bebauung geladen und im 3D und im Plan (gestrichelt) dargestellt, nicht bearbeitbar. Ein- und ausblendbar über «Projektierte Gebäude» (Plan und 3D); eingeblendet wird der Bestand, dessen Fussabdruck sie überlagern, als Abbruch ausgeblendet. Höhe: Geschosszahl aus dem GWR, sonst Schätzung. Für bekannte Überbauungen steht in den Regeldaten der Gemeinde eine Liste `projekte` (EGID, Höhe `h`): diese Volumen werden bis zur baurechtlich zulässigen Gebäudehöhe ab dem tiefsten Terrainpunkt gezeichnet. Erfasst: Arealüberbauung Harsplen, Zürich-Witikon (8 Baukörper, 25 m nach BZO Art. 8).
- **Treppenhaus über versetzte Gebäudeteile:** Zusammengebaute Baukörper mit gleicher Geschossfolge bilden im Reiter Wohnungen ein Haus mit gemeinsamem Treppenhaus (abschaltbar unter «Treppenhaus verbindet»). Die Wohnungseingänge des versetzten Teils werden gegen die Podeste geprüft (Geschosspodest, Zwischenpodest, Drittelspodeste); bis 0.35 m Differenz (ein bis zwei Stufen) gilt als erschlossen. Passt der gewählte Treppentyp nicht, wählt die Automatik eine zweiläufige oder dreiläufige Treppe.
- **Hauseingang:** Im wählbaren Zugangsgeschoss verbindet ein Hauseingang (gelb) das Treppenhaus mit der Fassade. Er ist frei formbar wie ein Zimmer, zählt als Verkehrsfläche und wirkt auf die Wohnungen wie eine Trennwand: Umriss, Wohnfläche und Zimmer der betroffenen Wohnungen passen sich an. Zur Fassade und zum Treppenhaus ist er offen gezeichnet. Doppelklick auf den Schieber «Höhenlage zum mittleren Terrain» stellt die automatische Höhenlage wieder her.
  - Balkone und Loggien je Geschoss (`wohnen.balkon`): frei formbare Polygone, einsetzbar als Balkon, Loggia oder Teilloggia (1 m Überstand). Der Teil innerhalb der Fassade ist Loggia, wird aus den Wohnungen geschnitten und zählt nicht zur anrechenbaren Geschossfläche (`k.loggia`, abgeleitet); Seiten auf der Fassadenlinie sind offen. Beim Attika und bei Rücksprüngen zeigt der Grundriss den Umriss des Geschosses darunter gestrichelt. «Grundriss übernehmen» kopiert Mix, Räume, Balkone und Loggien eines Geschosses auf gewählte andere Geschosse.
  - Steuerung nach Auswahl: Ist im Grundriss ein Treppenhaus, Raum, Küchenmöbel, Balkon oder der Hauseingang gewählt, zeigt die rechte Spalte nur dessen Steuerung. Räume haben eine wählbare Nutzung (Zimmer, Bad, Dusche, Küche, Reduit). Kücheneinrichtungen lassen sich hinzufügen, entfernen und frei drehen (rastet auf die Fassadenrichtungen ein). Balkone und Loggien bleiben an der Fassade. Shift beim Ziehen: rechtwinklig oder in der bestehenden Richtung. Doppelklick auf eine Tür spiegelt den Anschlag.
  - Trennwände: Jedes Wandstück vom Treppenhaus zur Fassade trägt eigene Eckpunkte (`wohnen.wand.pt`, Lage längs und quer zur geraden Wand). Rechtsklick auf die Linie setzt eine Ecke, auf die Ecke löscht sie, Rechtsklick auf einen Griff entfernt die Wand. Die Ansatzpunkte an beiden Enden gleiten rund um das Treppenhaus und der Fassade entlang (`wohnen.wand.an`); sind sie frei gesetzt, entstehen die Wohnungen aus den Wänden selbst (Geschoss minus Treppenhaus, von den Wänden zerschnitten). Alle Räume zeigen ihre Fläche in m². Die Mittelwohnung hat links und rechts je eine Wand, die am Treppenhaus ansetzt, als Rückwand bis zu einer Ecke läuft und von dort zur Fassade geht; die Ecke ist von Anfang an gesetzt und wie jede andere verschiebbar.
  - Rechte Spalte: Erklärtexte sind eingeklappt und öffnen sich über das Info-Zeichen neben dem Abschnittstitel (`wgAufraeumen`); Funktionen aus diesen Texten stehen als Knöpfe darunter. Der Wohnungsspiegel ist eingeklappt.
- **Treppenhaus an der Nahtstelle:** Bei zusammengebauten Teilen lässt sich «je Gebäudeteil eine Wohnung» wählen: Die Naht ist die Wohnungsgrenze, das Treppenhaus trennt, Trennwände entfallen. Das gewählte Treppenhaus lässt sich an Griffen oder über die Felder Breite und Tiefe vergrössern (nicht unter die Mindestmasse). Rechtsklick auf eine Trennwand entfernt sie. Unter dem Grundriss zeigt «Schnitt durch das Treppenhaus» Geschossplatten, Podeste und Zwischenpodeste mit Koten. Die Treppe bedient auch das Untergeschoss, ein tiefer liegender Teil wird über das Zwischenpodest darunter erschlossen.
- **Linke Spalte in drei Schritten:** 1 Lage (Suche, weitere Parzellen), 2 Projekt (Auswahlliste aller gespeicherten Projekte), 3 Version (Auswahlliste, «Speichern» legt eine neue Version an und beim ersten Mal das Projekt). Umbenennen, Kopieren, Dateien und Löschen liegen unter «Verwalten».
- **Bildschirm und Spalten:** Das Layout passt sich der Fenstergrösse an. Jede Trennlinie zwischen zwei Spalten (linke Spalte, 3D neben dem Plan, Seitenleiste der Wohnungen, Berichtseditor) lässt sich mit der Maus ziehen; die Breiten werden im Browser gemerkt, Doppelklick auf die Trennlinie stellt die Vorgabe wieder her.
- **Attika an fiktiven Traufseiten:** Mit «nur fiktive Traufseiten» (Stadt Zürich Art. 7a, IVHB ABV Figur 6.4) wird das Attika nur an den Traufseiten zurückgesetzt, die Giebelseiten bleiben fassadenbündig. Giebelseiten sind beim Rechteck die kurzen Seiten, beim L die Stirnseiten der Schenkel. Bis zum Seitenverhältnis `firstFrei` (Zürich 4:3) ist die Firstrichtung frei.
- **Untergeschoss und Ausnützung:** Ein Untergeschoss mit Wohn- oder Arbeitsräumen zählt als anrechenbares UG der Zone nur mit dem Überschuss über die Schwelle nach PBG § 255 Abs. 2; ersetzt es ein Vollgeschoss, zählt seine Wohnfläche voll.
- **Hindernisfrei:** Der Reiter Wohnungen weist ab 5 bzw. ab 9 Wohnungen auf die Pflichten nach PBG §§ 239a/239b hin, bei versetzten Gebäudeteilen auf den Lift mit Halt auf jedem Niveau.
- **Wohnungen:** Im Reiter «Wohnungen» wird je Baukörper der Wohnungsmix gesetzt: Anzahl Wohnungen je Geschoss nach Typ (1.5 bis 5.5 Zimmer), für alle Geschosse oder für ein einzelnes Geschoss. Daraus entsteht ein Grundrissvorschlag: Treppenhaus aus der Bibliothek (fünf Typen, Lage an der Fassade oder innen, Anzahl), Wohnungen um das Treppenhaus, grosse Typen bekommen die grossen Flächen, das Treppenhaus rückt längs so, dass der Mix aufgeht. Typ, Lage, Anzahl und Stellung des Treppenhauses lassen sich vorgeben. Wohnungstrennung und Zimmer sind einzeln ein- und ausblendbar. Der Wohnungsspiegel zeigt Anzahl, Anteil und Flächen je Typ über alle Baukörper und die Liste aller Wohnungen; Hinweise nennen Wohnungen, die für ihren Typ zu knapp oder zu gross sind oder die Zimmerzahl nicht erreichen. Geschosse mit anderem Umriss (Rücksprung, Attika) ohne eigenen Mix bekommen so viele Wohnungen, wie Platz haben. Ein Gewerbe-Erdgeschoss bleibt ohne Wohnungen.
- **Vergleich:** Der Reiter «Vergleich» stellt die Versionen eines Projekts als Varianten nebeneinander, dazu den ungespeicherten Arbeitsstand: Plänchen, Prüfung, aGF und Ausschöpfung, Ziffer, GF, GV, Fussabdruck, Geschosse, Höhe, Wohnungen, Mix, Wohnfläche und die Verstösse im Wortlaut. Jede Version wird mit den Zonenvorgaben ausgewertet, die mit ihr gespeichert wurden. Der beste Wert je Zeile ist hervorgehoben; eine Variante lässt sich direkt laden, die Tabelle kopieren.
- **Bericht:** Der Reiter «Bericht» hat links den Editor und rechts die Vorschau. Abschnitte (Titelblatt, Ausgangslage, Situation, Volumen, Kennzahlen, baurechtliche Prüfung, Schnitte, Wohnungen, Variantenvergleich, Hinweise) lassen sich ein- und ausschalten, umbenennen, verschieben und mit eigenem Text versehen; freie Textabschnitte und Bilder aus Dateien kommen dazu. «In Bericht» im Plan und im 3D übernimmt den eingestellten Ausschnitt als Bild. Format A4 quer oder hoch; die Grundrisse erscheinen wahlweise mit Wohnungsaufteilung und Zimmern, nur mit Wohnungsaufteilung oder ohne Aufteilung. «PDF erstellen» öffnet den Druckdialog des Browsers (Ziel «Als PDF speichern») mit kekka-Logo im Seitenkopf und Seitenzahlen. Die Einstellungen des Berichts werden mit dem Projekt gespeichert.
- **Schnitte:** A–A längs und B–B quer durch den gewählten Baukörper mit Terrain, Geschossen und Höhenkoten, Parzellengrenzen und der zulässigen Höhe über dem gewachsenen Terrain; als SVG speicherbar. Die Lage zeigt die Ebene «Schnittlinien» im Plan.
- **Baukörper:** beliebig viele je Parzelle. Je Baukörper Vollgeschosse, Untergeschosse, Attika (aus dem Rückversatz der Zone), Geschosshöhe EG und OG oder je Geschoss, OK Boden EG (automatisch: mittleres Terrain + 0.15 m, oder Kote von Hand), Nutzung EG.
- **Kennzahlen sofort:** aGF Entwurf und zulässig, GF und GV nach SIA 416, Fussabdruck, Nutzungsziffer, Baubereich. Überschreitungen rot. Die Kennwerte zeigen dazu Höhe und Geschosszahl je Baukörper sowie die angewandten Regeln mit Artikel.
- **3D:** Terrain, Umgebung, grünes Gabarit (Baubereich nach Grundabständen bis zur zulässigen Höhe mit 45°-Dachprofil), Baukörper Geschoss für Geschoss.

## Aufbau

Gewöhnliche Skripte ohne Build-Schritt (keine ES-Module, damit `file://` funktioniert). Rechnen und Prüfen ohne Bildschirm.

| Datei | Inhalt |
|---|---|
| `src/core/geo.js` | Hilfsfunktionen, LV95, Polygone, Clipper |
| `src/daten/ort.js` | Ortszustand `S` und alle Datenabfragen zur Parzelle |
| `src/regeln/zonen.js` | Zonenvorgaben `P`, Zonenbibliothek, Übersetzung der Regeldaten |
| `rules/<kanton>/` | Regeldaten je Kanton und Gemeinde (reine Daten) |
| `src/rechnen/baurecht.js` | anrechenbare Grundstücksfläche, Abstände, Baubereich, zulässige Höhe und Ziffer, Höhenlage EG |
| `src/modell/modell.js` | Projekt, Version, Baukörper, Geschoss, Kennzahlen SIA 416 (auch in Node) |
| `src/pruefen/pruefung.js` | Prüfregeln als reine Funktionen: Liste der Verstösse und Hinweise mit Text, Artikel und Geometrie (auch in Node) |
| `src/optimieren/optimierer.js` | Vorschlag für die Aussenhülle: Anordnungen erzeugen, prüfen, kürzen, bewerten (auch in Node) |
| `src/ui/optimierer.js` | Feld «Vorschlag» im Plan |
| `src/modell/wohnungen.js` | Wohnungsmix, Verteilung auf Treppenhäuser, Zuordnung der Typen, Wohnungsspiegel (auch in Node) |
| `src/grundriss/grundriss.js` | Treppenbibliothek, Wohnungszonen, Raumeinteilung und Grundriss-SVG |
| `src/ui/wohnungen.js` | Reiter «Wohnungen» |
| `src/ui/bericht.js` | Reiter «Bericht»: Editor, Vorschau, Druckausgabe |
| `src/ui/vergleich.js` | Reiter «Vergleich»: Versionen als Varianten auswerten |
| `src/speicher/projekte.js` | IndexedDB, Export und Import |
| `src/ui/karte.js`, `ansicht3d.js`, `app.js` | Karte, 3D, Seitenleiste und Kennwerte |
| `src/ui/editor2d.js` | Zeichnungseditor (SVG): Ebenen, Werkzeuge, Fang, Geschosswahl |
| `src/ui/schnitte.js` | Schnitte A und B aus dem Modell |

### Datenmodell

```
Projekt   {id, name, key, parzellen: [{nr, egrid, pt}], versionen: [Version]}
Version   {nr, name, notiz, datum, modell, kpi}
Modell    {v, baurecht: {zoneSel, bzoStand, P}, koerper: [Baukörper]}
Baukörper {id, name, fp: [[E, N], …], egModus, egKote, nutzungEG, geschosse: [Geschoss], wohnen}
wohnen    {mix: [{zi, n}], je: {Geschossindex: [{zi, n}]}, kern: {typ, lage, n, off}}   (alles freiwillig)
Geschoss  {art: UG | VG | ATT, h, umriss: null (= Fussabdruck) | [[E, N], …]}
```

Koordinaten der Baukörper in LV95. Ein Geschoss ohne eigenen Umriss erbt den Fussabdruck; Rücksprünge und das Attika sind eigene Umrisse.

## Tests

```
node tests/regeln.test.js
node tests/modell.test.js
node tests/pruefung.test.js
node tests/wohnungen.test.js
node tests/optimierer.test.js
```

`optimierer.test.js` prüft den Vorschlag an Musterparzellen und an drei gesicherten Parzellen in `tests/daten/` (Witikonerstrasse 447, Lettenstrasse 5 Zumikon, Trichtenhausenstrasse 124 mit 11 513 m²): keine Verstösse, Reserve eingehalten, Breiten und Fassadenstücke nach Vorgabe. `pruefung.test.js` prüft jede Prüfregel an einer Musterparzelle (Abstände mit Mehrlängenzuschlag, Höhen, Geschosse, Länge, Attika, Ziffern). `regeln.test.js` prüft die Regeldaten (Artikel, Status) und den Referenzfall WI2432. `modell.test.js` prüft Geschossstapel, GF/aGF/GV nach SIA 416 und PBG § 255, Geschosse anpassen sowie Versionen, Export und Import.

## Etappen

0. Gerüst und Projekte (erledigt)
1. Zeichnungseditor (erledigt)
2. Geschosse: Rücksprünge, Attika, Schnitte (erledigt)
3. Prüfung: alle BZO/PBG-Regeln mit Markierung in Plan und 3D (erledigt)
4. Wohnungen: Wohnungsmix je Geschoss, Treppenbibliothek, Wohnungsspiegel (erledigt)
5. Variantenvergleich (erledigt)
6. PDF-Bericht mit Editor und Logo (dieser Stand)

Vorübergehend nicht verfügbar: Messen im 3D.

## KI-Dialog

Im Reiter «Plan» öffnet «KI-Dialog» ein Gesprächsfeld. Der Dialog läuft über die Anthropic-API (Modell `claude-opus-5-5`, SDK `@anthropic-ai/sdk` direkt im Browser) mit dem eigenen API-Schlüssel der Nutzerin oder des Nutzers. Der Schlüssel liegt nur im `localStorage` des Browsers und wird nirgends sonst gespeichert. Der Assistent arbeitet über Werkzeuge (`src/ui/ki.js`): Stand lesen, Baukörper anlegen und ändern, Wohnungsmix und Treppenhäuser setzen, Versionen speichern und laden. Jede Änderung läuft über dieselben Funktionen wie die Bedienung von Hand und lässt sich rückgängig machen.
