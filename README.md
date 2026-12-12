# Schloss Erlangen 3D

**Live:** https://bies93.github.io/SchlossER/

## Was ist das?
Ein begehbares Schloss Erlangen samt Schlossgarten im Browser, gebaut mit Three.js. Es ist komplett nutzlos aber halbwegs maßstabsgetreu, hat dafür paar seltsame Geheimnisse, die man erst finden muss. 
Ähnlichkeiten zu realen Personen sind zufällig.


## Steuerung
- **WASD**: gehen · **Umschalt**: rennen · **Leertaste**: springen
- **Maus**: umsehen · **E**: interagieren / aufheben
- **Mausrad**: Waffe wechseln / wegstecken · **Rechtsklick**: zielen · **Linksklick**: schießen
- **Esc**: Pause · **M**: Ton · **F3** zeigt FPS, Bildzeiten und Renderaufwand
- **Touch**: links gehen, rechts umsehen, Buttons für Waffe, Schießen, Sprung

## Licht und Wetter
Im Start- und Pausenmenü lassen sich Abendsonne und Mondnacht mit Sommerbrise, Sommerregen oder Dunst kombinieren. Der Browser merkt sich die Auswahl lokal. Der Regen verändert auch die Oberflächen von Wegen und Pflaster und erzeugt Wellen auf dem Wasser.

Unter **Grafik & Bildrate** zeigt das Spiel, ob die zusätzlichen Kontaktschatten und der Lichtschein aktiv sind. Diese Effekte brauchen Multisampling mit vier Abtastungen und ein HDR-fähiges Renderziel. Die Grafikstufe „Flüssig“ und besonders große Bildpuffer verwenden die direkte Ausgabe. Die Grenze liegt bei 2,85 Millionen Renderpixeln für „Normal“ und 4,25 Millionen für „Hoch“. Die gewählte Auflösung bleibt dabei erhalten.

## Bildrate
Im Start- und Pausenmenü ist die Bildrate standardmäßig unbegrenzt. Für gleichmäßige Bildzeiten auf einem 60-Hz-Bildschirm eignet sich die Grenze von 30 FPS. Die Grenze von 45 FPS passt besonders gut zu 90 Hz. „Automatisch“ passt die zusätzliche Auflösung auf hochauflösenden Displays an und behält mindestens einen Renderpixel je CSS-Pixel bei. Modelle, Materialien und Schatten bleiben auf der gewählten Grafikstufe.

Die F3-Anzeige wertet die letzten 180 gezeichneten Spielbilder aus. Bei 30 FPS stehen pro Bild rund 33,3 ms zur Verfügung, bei 45 FPS rund 22,2 ms. Der P99-Wert zeigt, welche Bildzeit 99 Prozent der gemessenen Bilder einhalten.

## Rest
- Three.js, esbuild
- `npm run build` (online) · `npm run offline` (Einzeldatei)
- Kopfhörer empfohlen
- Suchen lohnt sich
- Danke Codex

- Franken muss sich unabhängig machen!
