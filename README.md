# Bot-Control

Ein Roboter-Actionspiel von oben, im Geist der 8-Bit-Zeit, für Browser und Android.
*A top-down robot action game for browser and Android. Playable in English, German, Italian, French and Simplified Chinese.*

Kaltgrund ist eine Forschungsstation tief im Gletscher. Seit dem Kälteeinbruch halten seine Maschinen alles
Warme für einen Fehler. Du bist **Motte**, ein kleines Wartungslicht: schwach, aber fähig, auf stärkere Maschinen
zu springen und ihren Körper im Taktikduell **Glutfeld** zu übernehmen. Befreie alle zwölf Sektionen, dann kehrt
das warme Licht zurück. Jeder neue Lauf erzeugt eine neue Anlage, der Spielstand wird automatisch gesichert.

## Steuerung

| | Touch | Tastatur und Maus | Gamepad |
|---|---|---|---|
| Bewegen | links ziehen | WASD / Pfeile | linker Stick |
| Schießen | Feuer (zielt selbst) | Leertaste, Maustaste zielt | A / rechter Stick |
| Koppeln | Koppeln | E / rechte Maustaste | X |
| Schacht, Konsole | gelber Knopf | F | B |
| Gegenstand | auf das Symbol tippen | 1, 2, 3 | Y |
| Ton an/aus | Pausenmenü (Musik und Geräusche einzeln) | M | |
| Im Duell tauschen / aufwerten | Knöpfe | Q / E | X / Y |
| Pause | Pausenknopf | P / Esc | Start |

## Wie stark ist eine Maschine?

Unter jeder Maschine stehen fünf Rauten, jede halbe Raute zählt eine Stufe (1 bis 10). Grün ist schwächer als dein
jetziger Körper, gelb ähnlich, rot stärker. Oben links stehen Panzerung und Angriff der nächsten Maschine, alle
Werte zeigt die Maschinenkunde im Menü.

## Was in Kaltgrund wartet

- **14 übernehmbare Körper**, darunter Spinne (bremst mit Netzen), Igel (Stacheln rundum), Gecko (tarnt sich), Wisent (Sturmlauf) und Mammut (Druckwelle)
- **Friedliche Helfer:** Die Biene schaltet Dienstkonsolen frei, die Schnecke wärmt
- **Gefahren:** Bodenplatten, die sich im Takt entladen, und Risse, die dich versetzen
- **Leitmaschinen** in drei Sektionen; ihre Kernkammer öffnet nur ein bestimmter Körper
- **Gegenstände:** Wärmezelle, Störimpuls, Eisschild, Lockfeuer, Duellkristall, dazu Ladungen, mit denen du im Duell Kristalle tauschst oder aufwertest

## Starten

Kein Build, keine Abhängigkeiten. Einen beliebigen Webserver im Ordner starten:

```
npm start        # http://localhost:8080
npm test         # Tests, darunter ein Bot, der ganze Läufe spielt
```

Mit GitHub Pages (Settings → Pages → Branch `main`) läuft das Spiel direkt im Browser.

## Namen und Bestenliste

Wer sich mit einem Benutzernamen anmeldet, bekommt einen eigenen Spielstand. Bestenliste und Historie liegen im
Speicher des Geräts (`src/scores.js`).

Mit einem GitHub-Token zählt ein Gerät zur gemeinsamen Liste (`src/online.js`). Die Ergebnisse liegen dann zusätzlich im
privaten Repo `kaltlicht-ergebnisse`, eine Datei pro Monat. Einrichten:

1. [Token anlegen](https://github.com/settings/personal-access-tokens/new?name=Bot-Control&description=Bestenliste&contents=write)
   mit *Only select repositories* → `kaltlicht-ergebnisse` und *Contents: Read and write*.
2. Im Spiel unter **Bestenliste → Online-Liste** einfügen und verbinden.

Der Token wird nur auf dem Gerät gespeichert und gehört nie in den Quelltext: Webseite und APK sind öffentlich lesbar.
Wer ihn hat, kann alle Ergebnisse lesen, ändern und löschen.

Neue Version: Nummer in `package.json` und `src/version.js` ändern, ein Test vergleicht beide.

## Eine Sprache hinzufügen

1. `src/lang/en.js` kopieren, zum Beispiel nach `src/lang/es.js`, und die Texte übersetzen. `{name}`, `{n}` usw. stehen lassen.
2. In `src/lang/index.js` importieren und in `LANGUAGES` eintragen.

Der Knopf im Menü erscheint von selbst, und `npm test` meldet fehlende Texte.

## Name

Das Spiel hieß bis Version 2.6 „Kaltlicht“. Android-Paket und Speicherschlüssel heißen weiter so, damit
Updates und Spielstände erhalten bleiben. Die Webseite läuft unter `/bot-control/` und `/kaltlicht/`, je nach Repo-Name. Der sichtbare Name steht in `index.html`, `manifest.webmanifest` und
`android/res/values/values.xml`.

## App installieren

Auf Android im Titelbild der [Browser-Version](https://alexander10091973.github.io/kaltlicht/) auf **App installieren** tippen.
Der Browser richtet das Spiel dann direkt als Web-App ein (`manifest.webmanifest`, `sw.js`), es läuft auch ohne Netz.
Alternativ gibt es dort die APK aus `downloads/`. Sie ist eine eigene App mit eigenen Spielständen und meldet neue Versionen.

Beim Erhöhen der Version auch `CACHE` in `sw.js` anpassen, neue Dateien dort in `FILES` eintragen. Ein Test prüft beides.

## Android-APK bauen

```
ANDROID_HOME=/pfad/zum/sdk android/build.sh     # erzeugt dist/kaltlicht.apk, mit eigenem KEYSTORE auch downloads/
```

Benötigt werden JDK 17 und die SDK-Pakete `platforms;android-35` und `build-tools;35.0.0`. Für Updates muss
immer derselbe Signaturschlüssel benutzt werden (`KEYSTORE`, `KEYSTORE_PASS`). Er gehört nicht ins Repository.

## Aufbau

`game.js` Spielregeln · `world.js` Anlagengenerator · `duel.js`, `duelview.js` Glutfeld · `art.js` Grafik ·
`audio.js` Klang und Musik · `input.js` Eingabe · `main.js` Bildschirm und Menüs · `robots.js` Maschinenwerte · `help.js` Hilfe ·
`lang/` Texte · `android/` App-Hülle. Mehr in [docs/BAUPLAN.md](docs/BAUPLAN.md).

Grafik, Musik, Karten und Texte sind eigens für dieses Spiel entstanden und werden vollständig im Code erzeugt.
