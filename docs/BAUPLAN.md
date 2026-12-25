# Bot-Control – Bauplan (früher „Kaltlicht“)

Eigenständiges Spiel. Keine Namen, Nummern, Karten, Grafiken, Duelle, Layouts oder Klänge
aus bestehenden Spielen übernehmen.

**Welt:** Kaltgrund, eine Forschungsstation tief im Gletscher. Ein Kälteeinbruch hat den Takt der
Maschinen verstellt: Sie halten alles Warme für einen Fehler. Du bist *Motte*, ein kleines
fliegendes Wartungslicht. Wer eine Sektion von allen feindlichen Maschinen befreit, bringt ihr das warme Licht
zurück: kaltes Blau wird zu Bernstein.

**Ablauf:** 12 Sektionen, verbunden durch Schächte. Motte ist schwach. Berührt sie im
Koppelmodus eine Maschine, beginnt das Duell *Glutfeld*. Sieg: Motte steckt im neuen Körper.
Fremde Körper kühlen aus (Attribut `heat` = Sekunden); Thermalquellen wärmen und heilen.

**Look:** flach, klare Vektorformen auf Canvas 2D, dunkles Petrol/Eisblau gegen Bernstein/Glut.
Käfer- und Tierformen von oben, keine Ziffern auf Robotern. Lichtkegel und Sichtlinie.

**Technik:** ES-Module, kein Build, keine Abhängigkeiten, keine externen Dateien/Schriften.
Alle sichtbaren Texte Deutsch. Hoch- und Querformat, Touch zuerst. `src/robots.js` = Stammdaten.
Logikmodule ohne DOM, damit `node --test` sie prüfen kann.

## Schnittstellen

### src/duel.js (Logik, ohne DOM) und src/duelview.js
Glutfeld: Sechseckfeld mit 19 Zellen (Radius 2, axiale Koordinaten). Zwei Seiten: `warm` (Spieler) und
`kalt`. Abwechselnd legt man einen Kristall der Stärke 1–3 aus einer offenen Auslage von drei auf eine freie
Zelle. Angrenzende gegnerische Kristalle mit *kleinerer* Stärke kippen auf die eigene Seite.
Einzelne Zellen sind vereist (gesperrt). Ist das Feld voll, gewinnt die Mehrheit.
Stufenunterschied der Maschinen bestimmt Vorteile (Startkristalle, bessere Auslage) und KI-Güte.
- `createDuel({playerTier, enemyTier, rng}) -> state` ; `legalMoves(state)`, `play(state, handIndex, cellIndex)`,
  `aiMove(state) -> {hand, cell}`, `state.turn`, `state.over`, `state.winner: 'warm'|'kalt'|'tie'|null`
- duelview: `class DuelView { constructor({state, playerId, enemyId, drawRobot, audio, onDone}) ; update(dt) ;
  draw(ctx, w, h) ; pointer(type, x, y) ; key(code) }` type: 'down'|'move'|'up'. Koordinaten in CSS-Pixeln.
  `onDone(winner)` nach kurzer Schlussanimation. Zugzeit 8 s, dann legt das System zufällig für den Spieler.

### src/art.js
- `drawRobot(ctx, id, x, y, size, {angle, t, moving, hurt, possessed, frozen})` size = Durchmesser in px
- `buildFloor(level, tilePx) -> canvas-Paar {cold, warm}` vorgerenderte Karte in kalter/warmer Stimmung
- `drawTileFx(ctx, level, view, t)` bewegte Kacheln (Quellen, Schächte, Türen, Konsolen) im sichtbaren Bereich
- `drawShot(ctx, shot, tilePx, t)`, `PALETTE`
- `drawTitleScene(ctx, w, h, t)` Hintergrund für den Titel
view = {x0,y0,x1,y1} sichtbare Kachelgrenzen; ctx ist so verschoben, dass Kachel (tx,ty) bei (tx*tilePx, ty*tilePx) liegt,
`view.tilePx` enthält die Kachelgröße.

### src/world.js (ohne DOM)
`level = {id, name, w, h, tiles: Uint8Array(w*h), doors:[{x,y,vertical,open:0..1}], shafts:[{x,y,link}],
wells:[{x,y,charge:0..1}], consoles:[{x,y}], cleared:boolean, warmth:0..1}`
Kacheln `T = {VOID:0, FLOOR:1, WALL:2, DOOR:3, SHAFT:4, WELL:5, CONSOLE:6, CRATE:7, GRATE:8, SERVICE:9, GATE:10}`; x,y = Kachelindex.
`vertical:true` heißt: der Durchgang verläuft links-rechts, das Türblatt steht senkrecht.

### src/audio.js
WebAudio, alles synthetisch, eigene Komposition. `createAudio() -> {unlock(), play(name, {pan=0, gain=1}={}),
music(mode), setMusic(an), setSfx(an), musicOn, sfxOn}`. mode: 'title'|'cold'|'warm'|'duel'|'off'.
Namen: shoot_bolt shoot_arc shoot_burst shoot_lance hit hurt explode door shaft well couple_on couple_fail
duel_place duel_flip duel_win duel_lose duel_tick clear console cool_warning gameover victory ui
Muss in Umgebungen ohne AudioContext still und fehlerfrei bleiben.
