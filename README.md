# MindExplosion

MindExplosion ist ein portables Mindmap-Tool für den Browser. Es benötigt kein Konto, keinen Server, kein Build und keine externen Bibliotheken. Mindmaps werden im offenen draw.io-Format gespeichert und können in diagrams.net weiterbearbeitet werden.

## Starten

1. Den gesamten Projektordner auf einen beliebigen Datenträger kopieren.
2. `index.html` in einem aktuellen Browser öffnen.
3. Direkt mit der Beispiel-Mindmap arbeiten.

Die Dateien `index.html`, `styles.css`, `model.js` und `app.js` müssen zusammen im selben Ordner bleiben. Es werden keine Netzwerkressourcen geladen.

## Funktionen

- Ideen als Unterpunkte oder auf gleicher Ebene anlegen
- Bezeichnungen und Farben bearbeiten
- Knoten verschieben, Arbeitsfläche verschieben und zoomen
- Automatisches Anordnen der Hauptzweige links und rechts
- Rückgängig und Wiederholen
- Automatische lokale Speicherung als draw.io-XML
- Import und Export von `.drawio`- und `.xml`-Dateien
- Import unkomprimierter und komprimierter draw.io-Diagramme in Browsern mit `DecompressionStream`
- Responsive Oberfläche für Desktop und kleine Bildschirme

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

## Tests

Für die Tests wird nur Node.js benötigt; es gibt keine Paketabhängigkeiten.

```bash
node --check app.js
node --check model.js
node --test tests/*.test.js
```

Die Tests decken das Datenmodell, automatische Layouts, XML-Sonderzeichen, komprimierte und unkomprimierte draw.io-Roundtrips, zyklische Kanten sowie die lokalen HTML-/Script-Referenzen ab.

## Projektstruktur

```text
index.html          Oberfläche
styles.css          Responsives Design
model.js            Datenmodell, Layout und draw.io-Konvertierung
app.js              Interaktionen und lokale Speicherung
tests/              Node-Tests ohne externe Abhängigkeiten
```
