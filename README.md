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

## Privates Deathmatch für zwei bis vier Personen

1. Im Hauptmenü **Deathmatch** öffnen, einen Namen und eine Figur wählen und einen privaten Raum erstellen.
2. **Link kopieren** und mit Freunden teilen. Nach dem Laden führt der Link zur Beitrittsmaske mit ausgefülltem Raumcode. Gäste wählen **Beitreten**. Alternativ lässt sich dort auch der Code oder der ganze Link einfügen.
3. Alle wählen **Karte betreten**. Der erste Spieler kann sich bereits umsehen. Mit dem zweiten beginnt die Wertung. Weitere Gäste können während der Runde dazukommen.

Die Startplätze liegen rund um den Schlossplatz. Die gesamte Karte einschließlich der Untergeschosse bleibt zugänglich. Die Runde endet bei zehn Punkten. Nach drei Sekunden steigt man wieder ein und hat kurz Startschutz. Der Gastgeber kann eine Revanche starten. **Esc** öffnet die Tabelle und den Einladungslink. Die anderen spielen weiter und die eigene Figur bleibt im Spiel.

Im Deathmatch siehst du die Ausrüstung der Mitspieler inklusive Wechsel, Zielen, Schuss und Nachladen. Beim Betreten der Karte startet „Letztes Geläut“ in Dauerschleife. Der Musikregler und die Stummschaltung gelten auch hier. Beim Öffnen des Menüs pausiert die Musik und setzt danach an derselben Stelle wieder ein.

Der Gastgeber hält den Tab offen. Wenn er den Raum verlässt, endet die Sitzung. Der Link gilt nur für diese Sitzung und sollte privat bleiben. PeerJS vermittelt die Verbindung über das Internet. Die Browser tauschen Spieldaten per WebRTC aus. Bei Direktverbindungen können Mitspieler die IP-Adresse sehen. Das Spiel benötigt keinen eigenen Server und auch die Einzeldatei braucht für diesen Modus eine Internetverbindung. Bei Verbindungsproblemen hilft ein anderes Netz. Die Treffer werden vom meldenden Browser ermittelt, der Gastgeber verwaltet Lebenspunkte und Punktestand. Der Modus ist für vertraute Mitspieler ausgelegt.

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
