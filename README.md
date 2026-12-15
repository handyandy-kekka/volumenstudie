# Volumenstudie

Web-App für Machbarkeits- und Volumenstudien auf Parzellen in der Deutschschweiz. Der Nutzer entwirft die Baukörper selbst; die App lädt das Baurecht der Parzelle und prüft laufend dagegen. Eine automatische Volumenoptimierung gibt es nicht mehr.

`index.html` im Browser öffnen (Doppelklick genügt). Internet nötig, keine Installation, kein Server.

Die bisherige App mit Optimierer liegt während des Umbaus unter `alt/index.html` (Beschreibung in `alt/README.md`).

## Stand: Etappe 0 (Gerüst und Projekte)

- **Parzelle:** Adresse suchen oder auf der Karte klicken (Shift + Klick für weitere Parzellen). Geladen werden Parzellengeometrie, Zone und BZO-Dokumente (ÖREB), Terrain, Baulinien, Waldabstandslinie, amtliche Vermessung und swissBUILDINGS3D, wie bisher.
- **Projekte:** Pro Parzelle (bzw. Parzellenauswahl) ein oder mehrere Projekte, benannt nach der Adresse. «Version speichern» legt jedes Mal eine neue Version an; Versionen laden, kopieren und löschen. Gespeichert wird im Browser (IndexedDB); «Export» schreibt das Projekt als `.volumenstudie.json`, «Projekt importieren» liest es wieder ein, auch auf einem anderen Gerät.
- **Baukörper:** vorläufig ohne Zeichnungseditor (folgt in Etappe 1): Rechteck L × B entlang der längsten Parzellenkante oder Baubereich übernehmen. Je Baukörper Vollgeschosse, Untergeschosse, Attika (aus dem Rückversatz der Zone), Geschosshöhe EG und OG oder je Geschoss, OK Boden EG (automatisch: mittleres Terrain + 0.15 m, oder Kote von Hand), Nutzung EG.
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
| `src/speicher/projekte.js` | IndexedDB, Export und Import |
| `src/ui/karte.js`, `ansicht3d.js`, `app.js` | Karte, 3D, Seitenleiste und Kennwerte |

### Datenmodell

```
Projekt   {id, name, key, parzellen: [{nr, egrid, pt}], versionen: [Version]}
Version   {nr, name, notiz, datum, modell, kpi}
Modell    {v, baurecht: {zoneSel, bzoStand, P}, koerper: [Baukörper]}
Baukörper {id, name, fp: [[E, N], …], egModus, egKote, nutzungEG, geschosse: [Geschoss]}
Geschoss  {art: UG | VG | ATT, h, umriss: null (= Fussabdruck) | [[E, N], …]}
```

Koordinaten der Baukörper in LV95. Ein Geschoss ohne eigenen Umriss erbt den Fussabdruck; Rücksprünge und das Attika sind eigene Umrisse.

## Tests

```
node tests/regeln.test.js
node tests/modell.test.js
```

`regeln.test.js` prüft die Regeldaten (Artikel, Status) und den Referenzfall WI2432. `modell.test.js` prüft Geschossstapel, GF/aGF/GV nach SIA 416 und PBG § 255, Geschosse anpassen sowie Versionen, Export und Import.

## Etappen

0. Gerüst und Projekte (dieser Stand)
1. Zeichnungseditor: Parzelle, Grenzabstände, Baulinien, Höhenzonen; Rechteck, freie Form, mehrere Baukörper; 3D live
2. Geschosse: Rücksprünge, Attika erzeugen und bearbeiten, Schnitte
3. Prüfung: alle BZO/PBG-Regeln mit Markierung in Plan und 3D
4. Wohnungen: Wohnungsmix je Geschoss, Treppenbibliothek, Wohnungsspiegel
5. Variantenvergleich
6. PDF-Bericht mit Editor und Logo

Vorübergehend nicht verfügbar (kommt mit Etappe 1 und 2 zurück): Messwerkzeug mit Fang, Situation, Schnitte, Grundrisse.
