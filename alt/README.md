# Volumenstudie – Prototyp

Lokale Web-App (eine Datei `index.html`), im Browser öffnen (Doppelklick). Internet nötig; keine Installation, kein Server.

## Ablauf
1. Adresse/Parzelle suchen oder auf der Karte klicken.
2. Die App lädt Parzellengeometrie (Amtliche Vermessung via geo.admin), Zone und BZO-Dokumente (ÖREB-Kataster des Kantons), Terrain (swissALTI3D, Profil-Dienst), Nachbargebäude und Strassen (AV via geodienste.ch, Geschosszahl aus GWR).
3. Zonenvorgaben prüfen/anpassen. "Als Vorgabe für diese Zone speichern" merkt sie pro Gemeinde + Zonenbezeichnung im Browser.
4. Situation: Parzellenseiten anklicken (klein → gross → Strasse → kein Abstand).

## Rechenmodell (vereinfacht)
- Baubereich = Parzelle minus Abstandspuffer je Seite (Clipper).
- Baukörper (Standard «Baubereich folgen, max. Geschossfläche»): Der Fussabdruck folgt dem Baubereich, also der Parzellengeometrie abzüglich Grenzabstände. Gerechnet werden alle Varianten (Baubereich und grösstes Rechteck, jede mögliche Geschosszahl); gewählt wird die mit der grössten Geschossfläche SIA 416, welche die Nutzungsziffer einhält. Bei überschrittener Ziffer wird der Fussabdruck parallel zum Rand verkleinert. Alternativ fest «Baubereich voll ausschöpfen» oder «Rechteck, optimiert».
- Steildach bei frei geformtem Fussabdruck: als Walmdach entlang der Traufe dargestellt.
- Höhe: gemessen ab tiefstem Terrainpunkt an der Fassade (abzüglich Abgrabung, falls angerechnet); EG = mittleres Terrain + Versatz.
- Vollgeschosse = min(zulässig, Platz unter Gebäude-/Fassadenhöhe). Dach: Satteldach mit Kniestock und Firsthöhe (ZH) bzw. Attika mit Rückversatz und Gesamthöhe (IVHB).
- aGF = VG-Fläche × (1 − Abzug) + DG/Attika-Fläche ≥ 1.5 m × Faktor + UG × Faktor. AZ/GFZ/BMZ und ÜZ begrenzen; bei Überschreitung wird der Fussabdruck (oder zuerst die Geschosszahl) reduziert.
- GF und GV nach SIA 416 (Aussenmass, inkl. UG).

## Grenzen
Richtwerte für Zonen sind keine BZO-Werte. Nicht abgebildet: Mehrlängenzuschlag, Gebäudeabstände, Baulinien als Geometrie, Wald-/Gewässerabstände, Sonderbauvorschriften, Gestaltungspläne.

## Zonenbibliothek (eingebaut, Stand Dezember 2026)
Zuordnung über BFS-Nummer und Zonenkürzel aus dem ÖREB-Kataster. Eigene gespeicherte Vorgaben haben Vorrang.
- Stadt Zürich (261): BZO 2016, W2bI–W6, Z5–Z7, IG I–III, K2–K5
- Zumikon (160): BZO 2019, W2/25–W2/60, Q35a–Q60, Z, K, G
- Wädenswil (293): BZO Stand 2020, W2/30–W4/70, WG3–WG5, KA–KC, IA–IC, GA, GB
- Bachenbülach (51): BZO Stand 2017, W2/25–W2/40, WG2/45, K, I1, I2, G
- Aarau (4001): BNO Anhang 1, WO2, WO3, GS2, GS3, AW3–AW5, ZE3–ZE6, AR
- Luzern (1061): Höhe aus Zonenname ("Wohnzone bis 14m"), Grenzabstand halbe Fassadenhöhe (min. 4 m), ÜZ je Ordnungsnummer manuell

## 3D-Umgebung
Das 3D-Modell zeigt die Umgebung im Umkreis von rund 220 m um die Parzelle: Terrain (swisstopo-Höhenprofil), Bodenbedeckung aus der amtlichen Vermessung (Wald, Gewässer, Strassen, Grünflächen), schematische Bäume sowie bestehende Gebäude als graue Volumen. Die Bestandesgebäude kommen mit ihren Dachformen aus swissBUILDINGS3D (3D Tiles von swisstopo, 3d.geo.admin.ch). Ist dieser Dienst nicht erreichbar, werden die Gebäude aus der amtlichen Vermessung mit flachem Dach extrudiert (Höhe aus GWR-Geschosszahl, sonst geschätzt). Alles, was auf der eigenen Parzelle steht, wird exakt an der Parzellengrenze aus dem Gebäudemodell geschnitten, auch Teile von Nachbarbauten, die über die Grenze ragen. Mit «Bestand auf der Parzelle: im 3D anzeigen» erscheint genau dieser weggeschnittene Teil halbtransparent. Sehr neue Bauten fehlen im Modell, bis swisstopo es nachführt. Der Neubau erscheint rot mit Geschosslinien; mit «Nutzung Erdgeschoss: Gewerbe» wird das EG blau. Das Laden der Umgebung dauert einige Sekunden länger.

## Grundrisse
Schematische Grundrisse je Geschoss (UG, EG Gewerbe falls gewählt, Regelgeschoss, Dach-/Attikageschoss) auf dem echten Fussabdruck:
- Aussen- und Innenwände, Kerne mit Treppe und Lift, bei Bautiefen über 15.5 m Mittelgang, sonst Spänner mit Kern an der Nordseite.
- Wohnungen mit Wohnseite nach Süden, Zimmern (mindestens 12 m², rot = darunter), Küche, Entrée und Nasszellen: bis 2.5 Zi eine, ab 3.5 Zi zwei (Bad gross, DU/WC klein).
- Vor dem Kern: 2 m Loggia, dahinter ein Zimmer der Nachbarwohnung.
- Einzelzimmernachweis je Wohnung (Nettoflächen ohne Wände) und Wohnungsmix über das ganze Gebäude.
- Die Wohnungsgrösse steuert der Parameter «Wohnungsgrösse Ø m² HNF».

## Mehrere Parzellen
Checkbox «Weitere Parzellen hinzufügen» oder Shift + Klick in der Karte. Ein weiterer Klick auf eine gewählte Parzelle entfernt sie. Die Parzellen werden vereinigt; liegen sie nicht zusammen, wird nur der grösste zusammenhängende Teil gerechnet (mit Hinweis).

## Baulinien
Zürich: kantonaler WFS (Abstandslinien/Baulinien, maps.zh.ch). Übrige Kantone: geodienste.ch Nutzungsplanung, linienbezogene Festlegungen. Mit «auf die Baulinie bauen» steht die Fassade auf der Baulinie; die Strassenseite jenseits der Linie ist nicht bebaubar. Wird weniger Fläche benötigt, wird der Baukörper von hinten verkleinert, die Fassade bleibt auf der Linie.

## Bestand auf der Parzelle
swissBUILDINGS3D wird auf der Parzelle entfernt, auch Restfassaden auf der Parzellengrenze: Eine Fassade auf der Grenze, die nach aussen schaut und deren Gebäude auf der Parzelle liegt, wird entfernt. Brandmauern der Nachbarn bleiben stehen.

## Entwurfsprotokoll (10 Durchläufe)
Das Regelgeschoss wird iterativ entworfen: erster Wurf, Bewertung (HNF minus Abzüge für Schwachstellen wie fehlender Treppenhauszugang, Zimmer unter 12 m², zu grosse oder zu kleine Wohnungen, zu kleine Wohnräume, tiefe Flächeneffizienz, einseitiger Mix), dann pro Durchlauf gezielte Massnahmen gegen die drei grössten Schwachstellen und allgemeine Varianten (Treppenhaus mehr oder weniger oder verschieben, Wohnband tiefer, Wohnungsgrösse, Spänner/Mittelgang, Kleinwohnung vor dem Treppenhaus) plus die Kombination der zwei besten. Die beste Variante wird nur übernommen, wenn sie besser ist. Das Protokoll steht im Tab Grundrisse.

## Schritt 1: Rechtlicher Gabarit und Regeldaten (Dezember 2026)
Das Werkzeug rechnet in zwei Schritten. Zuerst zeigt der **Gabarit**, was baurechtlich über die ganze Parzelle möglich ist: Baubereich mit Grundabständen, zulässige Gebäude- bzw. Fassadenhöhe und das 45°-Dachprofil, im 3D als grüner Glaskörper. Danach entwickelt der Entwurf darin eine Bebauung.

- **Zwei Zahlen:** «rechtlich max. aGF» ist das Kleinere aus Gabarit und Nutzungsziffer, «Entwurf aGF» das, was der Baukörper erreicht. Die Kennwerte zeigen beide Zahlen und den Grund für die Begrenzung.
- **Regeldaten:** Sie liegen als Dateien in `rules/<kanton>/`. Jede Regel hat einen Wert, einen Artikel und einen Status (gesichert, Auslegung, prüfen). Eine neue Gemeinde ist eine neue Datei nach dem Muster von `rules/zh/261-zuerich.js`, die in `index.html` mit einem `<script>` eingebunden wird.
- **Stadt Zürich:** Erfasst sind die geltende BZO 2016 (Art. 7a, 11, 12, 13, 14) und als Option die BZO-Revision. Für die Revision ist bisher nur W4 erfasst, übernommen aus der Baurechtsstudie zu WI2432.
- **Manuell zu prüfen:** Unklare oder fehlende Regeln werden nicht erfunden. Sie stehen in den Kennwerten unter «Manuell zu prüfen».
- **Tests:** `node tests/regeln.test.js` prüft die Regeldaten und rechnet den Referenzfall WI2432 nach (1'147 m² aGF, DG 287 m², Grünfläche 430 m²).

### Terrain, Waldabstand, Reduktion (Dezember 2026)

- **Gabarit folgt dem Terrain:** zulässige Gebäude- bzw. Fassadenhöhe über dem gewachsenen Boden an jeder Stelle, im 3D und im Schnitt. Kapazität ohne Kniestock, Geschosshöhe 2.85 m.
- **Entwurf am Hang:** EG bergseitig eingegraben (Hanglösung, wenn das ein Geschoss bringt) oder Baukörper quer zur Falllinie in Stufen mit eigenem EG (Vorgabe «Am Hang»). Grundrisse und Schnitte je Stufe.
- **Waldabstand:** Waldabstandslinie aus dem Nutzungsplan (ZH-WFS oder geodienste.ch), sonst Abstand (Vorgabe 30 m, PBG ZH § 262) ab der Waldfläche der amtlichen Vermessung.
- **Anrechenbare Grundstücksfläche:** Flächen ausserhalb der Bauzone (Wald, Landwirtschaft, Freihaltezone …) laut ÖREB-Auszug werden abgezogen.
- **Reduktion Ausnützung %:** für Nutzungstransfer oder Reserve, wirkt auf das rechtliche Maximum und den Entwurf.

## Schritt 2: Entwurf steuern (AI-Feld)

Im 3D-Fenster unten rechts: «Entwurf steuern».

- **Ohne Schlüssel:** feste Befehle, z. B. «Näherbaurecht Ost 2 m», «Grenzbau West», «auf die Baulinie», «an die Süd-Seite stellen», «Rechteck 30 x 12», «3 VG», «Geschosshöhe 2.9», «Flachdach mit Attika», «zurücksetzen».
- **Mit eigenem Anthropic-API-Schlüssel:** freie Sätze. Claude (claude-opus-5-5) übersetzt sie in dieselben Steuerbefehle; die App wendet sie an und rechnet neu. Der Schlüssel bleibt im Browser (Sitzung oder, auf Wunsch, localStorage) und geht nur an api.anthropic.com.
- Näherbaurecht/Grenzbau setzt den Abstand einer Kante herab (gilt auch für den Gabarit) und wird in «Was den Baukörper begrenzt» als Dienstbarkeit ausgewiesen. Abweichungen von Zonenwerten werden markiert.
- **Attika je Fassade:** Rücksprung als fester Wert oder als Winkel (z. B. 45° ab Attikaprofil); je Fassade (Nord/Ost/Süd/West) kann ein Anteil der darunterliegenden Fassadenlänge fassadenbündig sein (Lage Mitte, Anfang oder Ende). Befehle: «Attika Süd bündig 1/3», «Attika 45°», «Attika Nord 50 % anfang».

## Architekturprojekt

- **Rücksprünge je Geschoss:** «Rücksprung EG Süd 3 m», «Rücksprung 2. OG Ost 2 m 50 %», «Rücksprung alle Geschosse West 1 m». Die frei werdende Fläche wird automatisch neu verteilt: Der Fussabdruck wächst innerhalb des Baubereichs, bis die Ziffer wieder ausgeschöpft ist.
- **Versionen:** «Version speichern» (Knopf oder Befehl) legt den Stand mit Kennzahlen im Browser ab; laden, als JSON exportieren und importieren (auch auf einem anderen Gerät; die Parzelle wird dabei geladen).
- Claude sieht im AI-Feld die letzten Versionen und kann Varianten anwenden, vergleichen und speichern.

### ABV Kanton Zürich (LS 700.2, Stand 1.10.2021)

Die Regeldaten (`rules/zh/kanton.js`) verweisen auf die ABV-Fassung vom 1.10.2021 (lexfind 207773). Regeln sind nach Geltung getrennt: `gilt: 'ZH'` für nicht harmonisierte Gemeinden (Anhang 2, Fassung 28.2.2017), `gilt: 'IVHB'` für harmonisierte. Neu: Untergeschoss als Vollgeschoss für die AZ (Anhang 2 § 9), Grundabstand radial über die Ecken (§ 22), Gebäudelänge (§ 28), verglaste Vorbauten 10 % bzw. 20 % (§ 10 lit. c), vor- und rückspringende Gebäudeteile (§§ 6 c, 6 d; Rücksprünge ≤ 1.5 m und ≤ 1/5 werden als unbedeutend markiert), Attika-Rückversatz h/2 an den Längsseiten (Figur 6.4, Option «nur Längsseiten, h/2»).

### PBG ZH (Stand 1.10.2026)

Die Regeldaten folgen dem Wortlaut des PBG, getrennt nach geltender (harmonisierter) Fassung und Übergangsrecht für nicht harmonisierte Gemeinden:

- § 255 Abs. 2 bzw. 3: Dach-, Attika- und Untergeschosse zählen an die AZ nur, soweit sie je Geschoss die zulässige Ausnützung ÷ zulässige Vollgeschosse überschreiten (Feld «Anrechnung DG/Attika»).
- § 259 Abs. 2 (Übergangsrecht): Wald und Waldabstandsflächen mehr als 15 m hinter der Waldabstandslinie zählen nicht zur Grundfläche.
- § 262 Abs. 1, § 66: Waldabstandslinie im Zonenplan, sonst 30 m.
- § 275: Kniestock 0.9 m (Übergangsrecht) bzw. 1.5 m; Attika auf den fiktiven Traufseiten um die halbe Höhe zurückversetzt; UG 2.5 / 3 m.
- § 279–281: Gebäudehöhe aus Geschosszahl, Messweise ab gewachsenem Boden, First 45° / 7 m; harmonisiert giebelseitig + 45°, max. 7 m, Attika bündig + 3.3 m.
- § 292: fassadenbündige Attikateile als Dachaufbauten höchstens 1/3 (Übergangsrecht) bzw. 1/2 der Fassadenlänge (Warnung).

### Grundrisse aus dem Gabarit und Grundriss-Dialog

- Der Reiter «Grundrisse» zeigt zuerst die Geschosse des Gabarits (rechtliche Hülle) mit Aussenwand (Vorgabe 0.30 m): Fläche je Geschoss, Fläche innerhalb der Wand, Dachgeschosse mit der Linie 1.5 m lichte Höhe, Attika.
- Die Wohnungsgrundrisse folgen je Geschoss dem eigenen Umriss (Rücksprünge sind jetzt gezeichnet). Wahlweise im Entwurf oder im Gabarit (Vorgabe «Wohnungsgrundrisse im»).
- Das Feld unten rechts heisst im Reiter Grundrisse «Grundrisse» und nimmt Vorgaben an: Treppenhäuser, Wohnungsgrösse, Spänner/Mittelgang, Kleinwohnung, Wohnband, Lage des Treppenhauses, Aussenwand, Mindestgrösse Zimmer. Mit eigenem API-Schlüssel auch freie Sätze; Claude sieht dabei je Geschoss die Wohnungen und Schwachstellen.
- Ganz oben im Reiter «Grundrisse» stehen die Geschosse des roten Entwurfs (EG, OG, DG/Attika) mit Aussenwand. Fassaden lassen sich im Plan nach innen ziehen (Rücksprung je Geschoss und Seite); unter jedem Plan können Seite, Tiefe, Anteil und Lage gesetzt, entfernt oder auf alle Geschosse übertragen werden. Beim Attikageschoss: bündiger Anteil je Seite und Rücksprung-Winkel.
- Neu aufgebaut: Der Reiter «Grundrisse» zeigt ein Geschoss des roten Baukörpers auf einmal, leer und ganz sichtbar (Geschosswahl oben, + / − / Einpassen, Mausrad und Ziehen zum Verschieben). Wohnungen erscheinen erst mit «Wohnungen einteilen» oder einem Grundriss-Befehl. Die Gabarit-Geschosse stehen zum Vergleich eingeklappt darunter.
- Neuer Grundriss-Entwerfer nach dem Muster der Studie G1082: Treppenhaus mit Lift im Kern (bei tiefen Baukörpern mittig mit bis zu vier Eckwohnungen «Windmühle», bei schmalen als Zweispänner an der Nordfassade), Kerne über alle Geschosse gleich. Je Wohnung Wohnen/Essen/Küche an der Ecke mit Balkon, Zimmer an den Fassaden, Bad, DU/WC, Reduit und Entrée innen; Möblierung, Türen und Fenster schematisch.
- Grundriss-Dialog neu: «3 Wohnungen pro Geschoss», «Wohnungen um 80 m²», «3.5 Zimmer», «Wohnraum grösser», «ohne Balkon», «Balkon 2.5 m», «Kern in die Mitte», «2 Treppenhäuser»; mit Geschoss davor nur für dieses («EG: 2.5 Zimmer»). Wirkt eine Vorgabe nicht, meldet das Feld den Grund.

### Grundrissgenerator «Zonenplan» mit Lernschleife (Dezember 2026)
Der Generator baut jede Wohnung in dieser Reihenfolge auf: Kern, Nassblock, Fassadenzimmer, Gang als Rest. Grundlage sind Kennzahlen aus dem Datensatz Swiss Dwellings (31'271 Wohnungen).
- **Kern:** an der Fassade (schmale Baukörper) oder innenliegend (tiefe Baukörper), 1 bis 4 Wohnungen je Treppenhaus. Kerntyp, Lage und Wohnseite werden über die Bewertung des Regelgeschosses und der Attika gewählt.
- **Varianten:** Je Wohnung werden mehrere Zonierungen gerechnet und bewertet. Dargestellt wird die beste.
- **Kriterien (alle weich, gewichtet):** Belichtung, Ganganteil, Steigzonen (Nasszellen beieinander), Zimmerform, Wohnraum, Erschliessung, Kern, Zimmerzone, Kontext, Vorgabe.
- **Produkt und Kontext** (Eingaben links oder im Dialog): Produkt (Standard, Luxus, preisgünstig), Nutzung (Miete, Eigentum), Lage (Stadt, Land), Lärmseite, Aussichtsseite. Die Besonnung folgt aus der Nordrichtung der Parzelle.
- **Bewertung:** Neben jedem Geschoss stehen Note und Kriterien. Mit «Gut» oder «Ungenügend» plus Begründung wird ein Urteil gespeichert. Stichworte in der Begründung (z. B. Gang, Nasszellen, Belichtung) erhöhen das passende Gewicht.
- **Regelbuch:** Gewichte, Regeln, Urteile und Vorher/Nachher-Korrekturen liegen im Browser (localStorage `vs_regelbuch`) und lassen sich als JSON exportieren, importieren und zurücksetzen. Claude liest das Regelbuch bei jedem Entwurf mit.
- **Dialogbefehle:** «Regel: …», «Gewicht gang 5», «Lärm von Norden», «Aussicht nach Süden», «Luxus», «preisgünstig», «Eigentum», «Miete», «Stadt», «Land».
- **Grenzen:** Schema, kein Projektplan. Lärm und Aussicht sind Handeingaben. Bei aussermittigem Innenkern werden die zwei Wohnungen ungleich gross.

### Kernbibliothek und Rücksprünge je Geschoss (Dezember 2026)

**Kernbibliothek.** «Wohnungen einteilen» zeigt neu den Kern im Detail und die Wohnungen als leere Zonen mit Fläche,
geschätzter Zimmerzahl, Orientierung und Wohnungseingang. Die Zimmer werden erst gezeichnet, wenn der Kern sitzt
(der alte Generator bleibt über «Zimmer (Versuch)» erreichbar). Die fünf Kerntypen stammen aus den vom Architekten
als gut bewerteten Treppenhäusern des Datensatzes Swiss Dwellings und folgen den Regeln in
`swiss-dwellings/regeln-treppenhaus.md`: Lauf und Podest mindestens 1.2 m, keine gewendelten Stufen, Ecken als Podeste,
Läufe bündig mit der Liftfront, Fläche hinter dem Lift geht an eine Wohnung.

| Kürzel | Typ | geeignet für |
|---|---|---|
| Z2K | zweiläufig, Lift am Kopf | 2 Wohnungen (erste Wahl) |
| Z2S | zweiläufig, Lift seitlich | 2 bis 4 |
| E1S | einläufig, Lift seitlich | 3 bis 5 |
| E1K | einläufig, Lift am Kopf | 4 |
| U3 | dreiläufig um den Lift, Eckpodeste | 2 bis 4, grosszügig, schiefwinklig |

Die Wahl ist eine gewichtete Summe weicher Kriterien: Typ zur Wohnungszahl, Wohnungsgrösse, Kerneffizienz
(stärker bei preisgünstig, schwächer bei Luxus), Gebäudetiefe (innenliegend ab rund 13.5 m), Kontext (Kern eher an der
Lärmseite, nicht an Sonnen- oder Aussichtsseite), Qualität der Wohnungszonen und ob der Kern in Attika, Dach und
zurückspringenden Geschossen noch im Grundriss liegt. Die Seitenleiste zeigt die drei besten Kerne zur Auswahl.
Dialog: «einläufig», «zweiläufig Lift seitlich», «dreiläufig», «Kerntyp automatisch»; KI-Feld `kernTyp`.
Lösungen mit Note «im Notfall» (Laubengang usw.) sind nicht in der Bibliothek und werden nie von selbst gewählt.

**Rücksprünge je Geschoss mit Kompensation.** Rücksprünge lassen sich für jedes Vollgeschoss, das Untergeschoss und
die Attika einzeln setzen (Seitenleiste der Grundrisse oder Dialog, z. B. «Rücksprung UG Nord 2 m»,
«Rücksprung Attika Süd 1.5 m»). Der Optimierer sucht danach den Fussabdruck neu und gleicht die verlorene Fläche aus,
soweit Abstände, Längen und Ziffern es zulassen. Der Kasten «Kompensation der Rücksprünge» nennt weggenommene und
ausgeglichene aGF und Kubatur sowie den Rest, der nicht kompensierbar ist. Offen: Die Schnitte zeichnen UG und Attika
noch in voller Breite, Dachgeschosse unter Schrägdach haben keine eigenen Rücksprünge.

## Wohnungsvorlagen aus Referenzgrundrissen (Dezember 2026)

Die Wohnungszonen der Kernbibliothek werden nach Vorlagen eingeteilt (`wvLayout`, `wvSVG`). Grundlage sind die Referenzgrundrisse in `grundriss-referenzen/` (nicht im Repository) und 50 Bewertungen von Swiss-Dwellings-Geschossen.

- Durchgesteckte Wohnung: Wohnen, Essen und Küche durchgesteckt am Eingang, Schlaftrakt dahinter mit Vorplatz und Nasszelle in der Mittelzone. Bei schiefem Gebäudeende liegt der Wohnraum am Ende.
- Flache Baukörper (unter 9.6 m Innentiefe): zwei Zimmerbänder mit Gang, Nasszellen an der Fassade.
- Einseitige und Eckwohnung: Zimmer an der Fassade, Gang, Nasszellen an der Rückwand, Wohnraum an der Gebäudeecke.
- Regeln aus den Bewertungen: Tag und Nacht trennen, Zimmer ab 12 m², nur rechte Winkel, Nasszellen gebündelt und nicht direkt am Wohnraum, Türen mit Platz für einen Schrank.

Der Knopf «Zimmer» blendet die Einteilung aus. Offen: Garderobe, Balkone, Rundlauf, Hallengrundriss als wählbare Vorlage.

## Treppenhaus anpassen und Messen (Dezember 2026)

- Das gesetzte Treppenhaus lässt sich in der Seitenleiste der Grundrisse drehen (90°, 180°), spiegeln und in 0.5-m-Schritten verschieben. Auch im Dialog: «Treppenhaus drehen 90», «Treppenhaus spiegeln», «Treppenhaus 1.5 m nach rechts», «Treppenhaus Grundstellung». Die Wohnungen werden neu eingeteilt (`kernDreh`, `kernSpiegel`, `kernDx`, `kernDy` in `S.ctl.plan`).
- Messen in der Karte: Punkte klicken, gezeigt werden Teilstrecken, Gesamtlänge und ab drei Punkten die Fläche (LV95).
- Messen in 3D: zwei Punkte klicken, gezeigt werden Abstand, horizontaler Anteil und Höhendifferenz. Ecken von Baukörpern werden gefangen.
- Fangfunktion: Beim Messen rastet der Punkt auf geometrisch wichtige Stellen ein und zeigt deren Namen an. Gefangen werden Parzellenecken und Parzellengrenze, Baulinie, Waldabstandslinie, Baubereich, Gebäudeecken und Fassaden, Geschossdecken, Dachrand, Attika, Unterkante Untergeschoss, senkrechte Gebäudekanten und bestehende Gebäude im Umkreis von 40 m. Punkte haben Vorrang vor Linien (12 bzw. 9 Pixel Fangradius).

## Mehrere getrennte Baukörper, UG herausragend (Dezember 2026)

- `koerper` (0 = automatisch, sonst Anzahl), `koerperTeilung` (laengs | quer), `gebAbst` (0 = Summe der kleinen Grundabstände), `fpMin` (Mindest-Fussabdruck je Baukörper, 80 m²). `splitBodies` teilt den Baubereich ohne Mehrlängenzuschlag durch Streifen in der Breite des Gebäudeabstands; `evalB` fasst die Körper als `parts` zusammen (`multi`), jeder mit eigenem EG. Bei «automatisch» bleibt ein Baukörper gewählt, die Varianten mit 2 bis 4 Körpern stehen im Feld «Was den Baukörper begrenzt».
- `ugHeraus` = ja hebt das EG an, soweit kein Vollgeschoss verloren geht, höchstens bis `ugMax` über dem mittleren Terrain.
- Offen: zusammengebaute Körper mit Versatz, unterschiedliche Geschosszahlen je Körper, Mehrlängenzuschlag je Körper.

## Boden EG auf Strassenniveau (Dezember 2026)

`egLage` = strasse (Voreinstellung): OK EG liegt auf dem Terrain an der Baulinie (falls berücksichtigt), sonst an der Strassengrenze, gemittelt über den Abschnitt vor dem Baukörper (`egStrasse`), plus `egOffset`. Liegt keine Strasse oder Baulinie näher als 15 m oder ginge damit kein Geschoss mehr, gilt wie bisher das mittlere Terrain (`egLage` = terrain).

## Zusammengebaute Baukörper mit Versatz (Dezember 2026)

`koerperArt` = zusammen teilt den Baubereich in Scheiben ohne Abstand, `versatz` setzt sie abwechselnd vorn und hinten zurück. Jeder Körper hat sein eigenes EG-Niveau und seine eigene Geschosszahl. Nur der Körper an der Strasse übernimmt das Strassenniveau (`egLage`), die übrigen folgen dem Terrain. Dialog: «2 Baukörper zusammengebaut», «Versatz 2», «Baukörper getrennt».

## Höhenlage EG steuerbar (Dezember 2026)

- Kostet das Strassenniveau ein Vollgeschoss, senkt das Werkzeug das EG so weit ab, dass das Geschoss wieder Platz hat.
- Von Hand: Feld «Höhenlage EG von Hand» (`egDelta`, alle Körper) oder Dialog «EG 0.5 m höher», «EG Haus 2 um 0.4 m tiefer», «EG Haus 1 auf 612.0», «Höhenlage automatisch» (op `hoehenlage`, gespeichert in `S.ctl.eg`).
