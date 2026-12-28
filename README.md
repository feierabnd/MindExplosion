# MindExplosion

MindExplosion ist ein portables Mindmap-Tool für den Browser. Es benötigt kein Konto, keinen Server und keine externen Bibliotheken. Mindmaps werden im offenen draw.io-Format gespeichert und können in diagrams.net weiterbearbeitet werden.

## Starten

### Einzeldatei für Desktop und Handy

1. Die Datei **`MindExplosion.html`** herunterladen.
2. Die Datei auf dem Gerät speichern und mit einem aktuellen Browser öffnen.
3. Direkt mit der Beispiel-Mindmap arbeiten.

Diese eine Datei enthält bereits das komplette CSS und JavaScript. Es werden keine weiteren Dateien und keine Netzwerkressourcen benötigt. Auf dem Handy kann das Öffnen über den Dateimanager erfolgen; manche mobilen Browser schränken lokale HTML-Dateien jedoch ein.

### Entwicklungsversion

Für die Entwicklung kann stattdessen `index.html` geöffnet werden. Dann müssen `index.html`, `styles.css`, `model.js` und `app.js` zusammen im selben Ordner bleiben. Wer nur `index.html` ohne diese Dateien öffnet, sieht eine unformatierte Seite ohne Funktion.

## Funktionen

- Ideen als Unterpunkte oder auf gleicher Ebene anlegen
- Bezeichnungen bearbeiten
- Bilder und klickbare Links pro Item
- Item-Card mit allen Details bei einem normalen Klick
- Umschaltbarer Fokusmodus für ein Item und seine direkten Child-Elemente
- Aktueller Dateiname in der oberen Leiste, auch auf dem Handy
- Feste Hintergrundfarben je Ebene über das Einstellungsmenü festlegen
- Automatisch passende Text- und Rahmenfarben
- Knoten und Arbeitsfläche verschieben
- Zoom per Mausrad, Zwei-Finger-Geste oder Zoom-Schaltflächen
- Automatisches Anordnen der Hauptzweige links und rechts
- Rückgängig und Wiederholen
- Automatische lokale Speicherung als draw.io-XML
- Import und Export von `.drawio`- und `.xml`-Dateien
- Import unkomprimierter und komprimierter draw.io-Diagramme in Browsern mit `DecompressionStream`
- Responsive Oberfläche für Desktop und kleine Bildschirme

## Fokusmodus

Ein Item auswählen und in der **unteren Statusleiste** das **Fokus-Icon** antippen. Danach sind nur noch das ausgewählte Item und seine **direkten Child-Elemente** sichtbar; Eltern, Geschwister, entferntere Nachfahren und alle anderen Items werden ausgeblendet. Auch Kanten zu ausgeblendeten Items verschwinden.

- Das Fokus-Item trägt einen sichtbaren **„Fokus“-Badge** und eine kräftige Rahmenmarkierung.
- Das Fokus-Icon ist aktiv eingefärbt; die Fußleiste zeigt **„x von y Ideen“**.
- **Ansicht einpassen** berücksichtigt im Fokusmodus nur die sichtbaren Items.
- Ein erneutes Antippen des Fokus-Icons stellt alle Items sowie die vorherige Position und Zoomstufe wieder her.
- Der Fokusmodus ist eine temporäre Ansicht und wird nicht in der draw.io-Datei gespeichert.

## Item-Card

Ein normaler Klick auf ein Item öffnet eine schwebende **Item-Card** mit:

- Bezeichnung mit separatem Scrollbereich für lange Texte, Ebene, übergeordnetem Item und Anzahl direkter Unterpunkte
- Hintergrundfarbe, Bild und klickbarem Link
- aufklappbaren technischen Details zu Position, Größe, Ausrichtung und Textfarbe
- Aktionen zum Bearbeiten sowie zum Öffnen der Bild- und Link-Editoren

Die Karte schließt sich über **Schließen**, **Escape** oder einen Klick auf die leere Arbeitsfläche. Beim Ziehen eines Items öffnet sie sich nicht und schließt sich bei bereits geöffneter Anzeige. Ein Doppelklick schließt die Karte und öffnet direkt die Bearbeitungszeile.

## Bilder und Links

Ein Item auswählen und in der **unteren Statusleiste** das **Bild-Icon** oder **Link-Icon** antippen. Erst dann öffnet sich der jeweilige Editor; der Inspector bleibt dadurch frei. Ein kleiner Punkt am Icon zeigt, dass das Item bereits ein Bild oder einen Link besitzt.

- Der **Bildeditor** akzeptiert PNG, JPEG, WebP und GIF bis 10 MB. Das Bild wird auf höchstens 512 × 512 Pixel verkleinert und als JPEG-Data-URL direkt in der Mindmap eingebettet – ohne Cloud oder externe Bild-URL.
- Im **Linkeditor** sind HTTP, HTTPS und Mailto erlaubt. Fehlt das Protokoll, wird automatisch `https://` ergänzt. Die Übernahme erfolgt mit `Enter` oder beim Verlassen des Feldes.
- Das **↗-Symbol** am Item öffnet den Link direkt in einem neuen Tab. Bild und Link lassen sich in ihren Dialogen separat wieder entfernen.

Eingebettete Bilder vergrößern die draw.io-Datei und den benötigten lokalen Browserspeicher. Bei vielen oder großen Bildern ist ein regelmäßiger Export als Sicherungskopie wichtig.

## Einstellungen

Das Zahnrad in der Kopfzeile öffnet das Einstellungsmenü. Die erste Einstellung ist **„Hintergrundfarbe der Elemente“**:

- **Ebene 1** legt die Farbe des Hauptthemas fest.
- Jede weitere vorhandene Ebene erhält eine eigene Farbe und einen eigenen Farbwähler.
- Alle Elemente derselben Ebene verwenden immer dieselbe Farbe; individuelle Knotenfarben gibt es nicht mehr.
- Text- und Rahmenfarben werden anhand der gewählten Hintergrundfarbe automatisch angepasst.
- **Übernehmen** wendet die Auswahl an, **Abbrechen** verwirft sie und **Standardfarben** stellt die Vorlage wieder her.

Die Ebenening wird zusammen mit der Mindmap lokal und in der exportierten draw.io-Datei gespeichert.

## Zoom

- **Mausrad** über der Arbeitsfläche vergrößert oder verkleinert die Ansicht am Mauszeiger.
- **Zwei Finger auseinanderziehen** vergrößert die Ansicht, **zusammenziehen** verkleinert sie. Werden beide Finger gemeinsam bewegt, verschiebt sich die Arbeitsfläche mit.
- Die Schaltflächen **+**, **−** und die Prozentanzeige unten rechts zoomen stufig beziehungsweise passen die komplette Mindmap ein.
- Der Zoombereich reicht von 20 % bis 250 %. Während einer Zwei-Finger-Geste werden Item-Ziehen und Link-Klicks pausiert.

## Tastenkürzel

Die Kürzel für `Tab` und `Enter` gelten, wenn die Arbeitsfläche oder ein Knoten fokussiert ist.

| Aktion | Kürzel |
| --- | --- |
| Untergeordnete Idee | `Tab` |
| Idee auf gleicher Ebene | `Enter` |
| Bezeichnung bearbeiten | `F2` oder Doppelklick |
| Idee löschen | `Entf` |
| Als draw.io-Datei speichern | `Strg/Cmd + S` |
| Rückgängig | `Strg/Cmd + Z` |
| Wiederholen | `Strg/Cmd + Umschalt + Z` |
| Ansicht einpassen | `Strg/Cmd + 0` |

## Speicherung und draw.io

Die lokale Autospeicherung nutzt den `localStorage` des Browsers und serialisiert die Karte bei jeder Änderung als draw.io-XML. Je nach Browser und Sicherheitseinstellung kann lokaler Speicher für direkt geöffnete Dateien eingeschränkt sein. In diesem Fall bleiben Import und Export vollständig nutzbar.

Über **Speichern** wird eine `.drawio`-Datei heruntergeladen. Diese Datei ist die portable Sicherungskopie und kann in diagrams.net geöffnet werden. Über **Öffnen** lassen sich eigene Exporte sowie vorhandene draw.io-Dateien importieren. Bei komplexen freiformigen Diagrammen wird eine Baumstruktur aus den vorhandenen Knoten-Kanten-Beziehungen übernommen.

## Entwicklung

Die Oberfläche und das Verhalten liegen in `index.html`, `styles.css`, `model.js` und `app.js`. Nach Änderungen wird die eigenständige Datei ohne zusätzliche Pakete neu erzeugt:

```bash
node build.js
node build.js --check
```

`MindExplosion.html` ist eine generierte Datei und sollte nicht direkt bearbeitet werden.

## Tests

Für die Tests wird nur Node.js benötigt; es gibt keine Paketabhängigkeiten.

```bash
node --check app.js
node --check model.js
node --check build.js
node build.js --check
node --test tests/*.test.js
```

Die Tests decken das Datenmodell, Bilder und Links, die festen Ebenenfarben, automatische Layouts, XML-Sonderzeichen, komprimierte und unkomprimierte draw.io-Roundtrips, zyklische Kanten, lokale HTML-/Script-Referenzen, das Einstellungsmenü sowie die eigenständige HTML-Datei ab.

## Projektstruktur

```text
MindExplosion.html  Generierte Einzeldatei für die direkte Nutzung
index.html          HTML-Quellvorlage
styles.css          Responsives Design
model.js            Datenmodell, Layout und draw.io-Konvertierung
app.js              Interaktionen und lokale Speicherung
build.js            Erzeugt die eigenständige HTML-Datei
tests/              Node-Tests ohne externe Abhängigkeiten
```
