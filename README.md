# Urlaubsplaner · Jahresplanung Sachsen

Webanwendung zur Planung des Jahresurlaubs aller Mitarbeitenden – mit **gesetzlichen Feiertagen** und **Schulferien in Sachsen**, Besetzungskontrolle, Urlaubskonten und Antragsworkflow. Klare, aufgeräumte Oberfläche im Aero-Milchglas-Design mit 3D-Seitenübergängen und hellem und dunklem Farbschema.

Die App ist statisch (HTML/CSS/JavaScript, ohne Build-Schritt) und läuft direkt im Browser. Über **Cloudflare Pages** ausgeliefert, wird der Planungsstand **automatisch im Cloudflare-KV-Namespace `radplan-urlaub-kv` gespeichert** und auf allen Geräten synchron gehalten. Über einen Webserver ausgeliefert, ist sie zusätzlich installierbar und offline nutzbar (PWA).

## Schnellstart

1. Repository herunterladen bzw. klonen.
2. `index.html` im Browser öffnen (Chrome, Edge, Firefox oder Safari in aktueller Version).

Optional als lokaler Webserver: `npx serve .` und dann `http://localhost:3000` aufrufen. Für den Teamzugriff mit gemeinsamem Datenstand wird die App über Cloudflare Pages bereitgestellt (siehe [Cloud-Speicherung](#cloud-speicherung-cloudflare-kv)); GitHub Pages oder ein Intranet-Webserver funktionieren ebenfalls, dann aber nur mit lokaler Speicherung je Browser. Über `http(s)` ausgeliefert, lässt sich die App im Browser **installieren** (Symbol in der Adressleiste) und funktioniert danach auch **ohne Internet**.

## Funktionen

### Ansichten

| Ansicht | Inhalt |
|---|---|
| **Übersicht** (Standard) | Alle Mitarbeitenden als Zeilen untereinander, nach Gruppen gegliedert – tageweise und **horizontal durch das Jahr scrollbar**, auf Knopfdruck auch als **ganzes Jahr auf einen Blick**. Wochenenden, Feiertage (rot), Schulferien (gelb), Brückentage (grün), Urlaubssperren (schraffiert) und die Linie für „Heute“ sind farbig hinterlegt. Am unteren Rand steht je Gruppe die tägliche Anzahl Anwesender, Unterschreitungen der Mindestbesetzung sind rot markiert. |
| **Kalender** | Klassischer 12-Monats-Jahreskalender mit Kalenderwochen. Für „Alle“ steht an jedem Tag die Anzahl Abwesender, für eine einzelne Person ihre Einträge. Seitenleiste mit Feiertagen, Schulferien, Brückentagen sowie Sperrzeiten und Terminen. |
| **Auswertung** | Kennzahlen, Urlaubskonten je Person (Anspruch, Übertrag, genehmigt, beantragt, geplant, Rest), Engpassliste, Monatsdiagramm und eine Liste aller Einträge mit „Genehmigen“ (einzeln oder alle). |

### Planen und bearbeiten

- **Eintragen per Ziehen:** In der Zeile einer Person über die gewünschten Tage ziehen. Vorausgewählt ist beim Start immer **Urlaub**; eine andere Art (Leiste oben oder Tasten `1`–`9`) gilt bis zum nächsten Start. Die vorausgewählte Art lässt sich unter Einstellungen → Allgemein ändern. Im Kalender funktioniert das ebenso.
- **Verschieben und verlängern:** Balken mit der Maus verschieben oder an den Rändern ziehen. Überschneidungen werden verhindert.
- **Kontextmenü (Rechtsklick):** Bearbeiten, Duplizieren, Status und Art ändern, Löschen.
- **Dialog mit Live-Prüfung:** Arbeitstage, Kalendertage, enthaltene Feiertage, Resturlaub vorher und nachher, Warnung bei Unterschreitung der Mindestbesetzung, bei Urlaubssperren und bei überzogenem Anspruch. Zusätzlich Hinweis, wer im selben Zeitraum abwesend ist und welche Schulferien betroffen sind. Schnellwahl für 1 Tag, bis Freitag, 2 oder 3 Wochen. Halbe Tage sind möglich.
- **Status:** *Geplant* (umrandet), *Beantragt* (schraffiert), *Genehmigt* (vollflächig).
- **Rückgängig/Wiederholen** für alle Datenänderungen (`Strg+Z` / `Strg+Y`), dazu Rückgängig-Knopf in jeder Bestätigung.
- **Horizontal scrollen:** Mausrad (über der Übersicht scrollt es seitwärts), `Umschalt`+Mausrad, Touchpad-Wischen, Scrollleiste, Ziehen an der Kopfzeile (Monate/Tage) oder mit gedrückter mittlerer Maustaste, Pfeil-Schaltflächen am Rand (ein Monat) sowie Tasten `←`/`→` (eine Woche), `Umschalt`+`←`/`→` bzw. `Bild↑`/`Bild↓` (ein Monat), `Pos1`/`Ende` (Jahresanfang/-ende). Randschatten zeigen, dass es links oder rechts weitergeht.
- **Unauffällige Scrollleisten:** Sie blenden sich automatisch aus und erscheinen nur beim Scrollen oder wenn der Mauszeiger an den unteren bzw. rechten Rand eines Bereichs fährt (zum Greifen).
- **Zoom:** „Ganzes Jahr“ ein/aus (Taste `G`), Klick auf einen Monat springt dorthin (im Ganzjahresmodus: hineinzoomen), `Strg`+Mausrad, Schieberegler, `+`/`−`.
- **Filter:** nach Gruppe (FA/AÄ) oder Name (über die Befehlspalette); Gruppen lassen sich auf- und zuklappen.

### Befehlspalette (`Strg+K` / `⌘K`)

Ein Suchfeld für alles: Aktionen, Ansichten, Export, Einstellungen und Personen (Kalender öffnen, Eintrag anlegen). Datumseingaben wie `24.12.` oder `15.07.2027` springen direkt zum Tag oder legen dort einen Eintrag an; eine Jahreszahl wie `2027` wechselt das Jahr. Bedienung komplett per Tastatur (`↑` `↓` `Enter`).

### Arbeitstage und Urlaubskonten

- Urlaubstage werden nur an **individuellen Arbeitstagen** der Person gezählt, ohne Wochenenden und Feiertage (Teilzeit wird über die Auswahl der Arbeitstage abgebildet) und nur innerhalb der Beschäftigung (Eintritt/Austritt).
- Jahresanspruch je Person (Standard und abweichend pro Jahr) sowie **Übertrag aus dem Vorjahr** – der Resturlaub des Vorjahres lässt sich per Klick übernehmen.
- Einstellbare Regel für 24.12./31.12.: ganzer Tag, halber Tag oder arbeitsfrei.
- Nur Abwesenheitsarten mit „zählt als Urlaub“ werden vom Anspruch abgezogen (Krankheit, Fortbildung, Freizeitausgleich usw. nicht).

### Feiertage und Schulferien Sachsen

- **Gesetzliche Feiertage** werden für jedes Jahr berechnet: Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt, Pfingstmontag, Tag der Deutschen Einheit, **Reformationstag**, **Buß- und Bettag**, 1. und 2. Weihnachtsfeiertag. Optional kommt Fronleichnam hinzu (sorbisches Siedlungsgebiet).
- **Schulferien** (inkl. unterrichtsfreier Tage) sind von 2024 bis Sommer 2030 hinterlegt. Quelle sind die amtlichen Termine des Sächsischen Staatsministeriums für Kultus/KMK, bezogen über die [OpenHolidays API](https://www.openholidaysapi.org). Für spätere Jahre weist die App auf fehlende Daten hin; die Termine lassen sich in `assets/js/data.js` ergänzen.
- **Brückentage** werden automatisch erkannt und mit ihrer Effizienz angezeigt (z. B. „1 Tag → 4 frei“). Per Klick lassen sie sich direkt als Urlaub eintragen.

### Einstellungen

Region und Zählregeln, vorausgewählte Art beim Markieren (Standard: Urlaub), Standard-Status neuer Einträge, Schnellerfassung ohne Dialog, Farbschema (System/Hell/Dunkel), Zeilenhöhe, Einblendungen (Schulferien, Brückentage, KW, inaktive Personen), Animationen und 3D-Effekte, Gruppen mit **Mindestbesetzung**, frei definierbare **Abwesenheitsarten** (Name, Kürzel, Farbe, Anrechnung) sowie **Urlaubssperren und Termine**.

### Design, 3D und Animationen

- **Glassmorphism:** Kopfzeile, Legende, Karten, Dialoge und Menüs sind schwebende Milchglas-Paneele mit Lichtkante, weichem Schatten und Hintergrundunschärfe. Dahinter fließen kräftige, stark weichgezeichnete Farbflächen. Die klebenden Bereiche der Übersicht (Kopfzeile, Namensspalte, Besetzung) sind dichteres Glas, damit Text gut lesbar bleibt.
- **App-Symbol und Favicon** im gleichen Stil: Milchglas-Kalenderblatt, durch das Farbflächen und Sonne unscharf durchscheinen, mit orangem Urlaubsbalken. Es gibt Varianten für Browser-Tab (`favicon.ico`, SVG), Installation als Web-App (192/512 px, „maskable“ für Android) und iOS-Homescreen (`apple-touch-icon`).
- **3D-Seitenübergänge (View-Transitions-API):** Ansichtswechsel als rotierender **3D-Würfel**, Jahreswechsel als **umgeblättertes Kalenderblatt**, Wechsel des Farbschemas als **kreisförmige Enthüllung** vom Schalter aus.
- **Eintritts-Choreografie:** Mitarbeitendenzeilen klappen wie eine Fallblattanzeige auf, Abwesenheitsbalken fliegen als Welle von links nach rechts ein, Monatskarten im Kalender werden wie ein Kartenspiel ausgeteilt, Kennzahlen kippen ein und Diagrammbalken wachsen.
- **Interaktion:** Gezogene Balken heben sich in 3D an, neue Einträge erscheinen mit einem 3D-Effekt, genehmigte Einträge drehen sich einmal um die eigene Achse, dazu Konfetti. Kalenderkarten neigen sich unter dem Mauszeiger.
- **Abschaltbar** unter Einstellungen → Darstellung. Bei aktivierter Systemeinstellung „Bewegung reduzieren“ entfallen alle Animationen automatisch.

### Mitarbeitende

Anlegen, bearbeiten, sortieren, deaktivieren und löschen. Voreingestellt sind die Personen aus `Mitarbeitende.txt`:

| Fachärztinnen & Fachärzte | Assistenzärztinnen & Assistenzärzte |
|---|---|
| Prof. Schäfer, Dr. Lurz, Dr. Polednia, Fr. Dalitz, Dr. Becker, Dr. Hellmann, Dr. Martin | Fr. Licenji, Hr. Sebastian, Hr. Safari, Hr. Linke (ab 01.02.2027) |

**Eintritt und Austritt:** Je Person lassen sich Eintritts- und Austrittsdatum hinterlegen. Die Person erscheint nur in den Jahren ihrer Beschäftigung; Tage davor bzw. danach sind schraffiert, zählen weder als Urlaubstage noch für die Besetzung und lassen sich nicht markieren. Der Jahresurlaub wird im Eintritts- bzw. Austrittsjahr automatisch anteilig berechnet (1/12 je vollem Monat, Bruchteile ab einem halben Tag aufgerundet, § 5 BUrlG) – z. B. Hr. Linke 2027: 11/12 × 30 = 27,5 → **28 Tage**. Ein abweichender Jahreswert im Personendialog hat Vorrang. Hr. Linke wird bei bestehenden Datenständen beim nächsten Öffnen einmalig automatisch ergänzt.

### Export, Import und Druck

- **Sicherung** als JSON exportieren und importieren (z. B. für die Ablage auf einem Netzlaufwerk oder den Gerätewechsel).
- **CSV** (Excel-kompatibel, UTF-8 mit Semikolon) für Einträge und Urlaubskonten.
- **iCal (.ics)** für Outlook, Google oder Apple Kalender.
- **Drucken/PDF:** Die Übersicht wird quartalsweise im A4-Querformat mit Legende gedruckt; Kalender und Auswertung werden direkt gedruckt.

## Tastenkürzel

| Aktion | Taste |
|---|---|
| Neuer Eintrag | `N` |
| Rückgängig / Wiederholen | `Strg+Z` / `Strg+Y` |
| Vorjahr / Folgejahr | `Alt+←` / `Alt+→` |
| Heute | `T` |
| Ganzes Jahr ein/aus | `G` |
| Übersicht scrollen: Woche / Monat | `←` `→` / `Umschalt+←` `→`, `Bild↑` `Bild↓` |
| Jahresanfang / -ende | `Pos1` / `Ende` |
| Ansicht Übersicht / Kalender / Auswertung | `Z` / `K` / `A` |
| Abwesenheitsart wählen | `1`–`9` |
| Zoom | `+` / `−`, `Strg`+Mausrad |
| Befehlspalette | `Strg+K` / `⌘K` oder `/` |
| Drucken | `Strg+P` |
| Fokussierten Eintrag verschieben / verlängern | `←` `→` / `⇧+←` `⇧+→` |
| Eintrag öffnen / löschen | `Enter` / `Entf` |
| Hilfe | `?` |

## Datenhaltung

- Jede Änderung wird sofort im **localStorage des Browsers** gespeichert (Offline-Betrieb, schneller Start). Mehrere Tabs desselben Browsers werden synchronisiert.
- Über Cloudflare Pages ausgeliefert, wird der Stand zusätzlich **automatisch in Cloudflare KV** gespeichert und mit allen anderen Geräten abgeglichen – siehe unten. Ohne Cloudflare (lokale Datei, GitHub Pages, Intranet) bleibt alles lokal; das Wolken-Symbol ist dann ausgeblendet.
- Unabhängig davon lässt sich jederzeit eine **Sicherung als JSON** exportieren.

## Cloud-Speicherung (Cloudflare KV)

Der aktuelle Planungsstand wird ohne Anmeldung und ohne Einrichtung in der App **immer automatisch** im KV-Namespace gespeichert:

| | |
|---|---|
| Namespace | `radplan-urlaub-kv` |
| Namespace-ID | `0c419981440840cf85177b0a9236d5a9` |
| Variablenname (Bindung) | `radplan-urlaub-kv` |
| Schlüssel | `state` (aktueller Stand), `backup:JJJJ-MM-TT` (Tagessicherung, 90 Tage) |
| Endpunkt | `/api/state` (Pages Function `functions/api/state.js`) |

**Verhalten**

- **Speichern:** Jede Änderung wird nach ca. 0,7 s übertragen; beim Schließen bzw. Verlassen des Tabs sofort.
- **Anderes Gerät öffnen:** Das Gerät lädt beim Start den gemeinsamen Stand aus KV und **springt automatisch in das Jahr mit Einträgen** (das angezeigte Jahr ist eine Geräteeinstellung; ohne diesen Sprung wirkte ein 2027er-Plan im Jahr 2026 leer). Zeigt ein Gerät später ein leeres Jahr, erscheint ein Hinweis mit „Zu JJJJ wechseln“. Hat es noch eigene Einträge, fragt die App einmalig: *Übernehmen* (Cloud-Stand ersetzt den lokalen) oder *Zusammenführen* (fehlende lokale Einträge werden ergänzt, Mitarbeitende über den Namen zugeordnet – keine Dubletten).
- **Synchron halten:** Änderungen anderer Geräte werden alle 20 s, beim Zurückkehren in den Tab und bei wiederhergestellter Verbindung abgeholt („Aktualisiert von …“).
- **Gleichzeitige Änderungen:** Der Server führt eine Revisionsnummer und eine eindeutige Versionskennung je Speichervorgang. Hat ein anderes Gerät zwischenzeitlich gespeichert, werden die Änderungen **je Eintrag zusammengeführt** (neu/geändert/gelöscht) und erneut gespeichert; nichts geht verloren.
- **Offline:** Änderungen bleiben lokal und werden bei Verbindung automatisch nachgetragen.
- **Status:** Punkt am Wolken-Symbol in der Kopfzeile (grün = gespeichert, gelb = speichert, rot = offline/Fehler). Ein Klick zeigt letzten Abgleich, Version und den Gerätenamen.

**Bereitstellung (Cloudflare Pages)**

1. Cloudflare-Dashboard → *Workers & Pages* → Pages-Projekt mit diesem GitHub-Repository verbinden. Build-Befehl: leer, Ausgabeverzeichnis: `/` (Wurzel). Der Ordner `functions/` wird automatisch als Pages Function erkannt.
2. Projekt → *Einstellungen* → *Bindungen* → *KV-Namespace hinzufügen*: Variablenname `radplan-urlaub-kv`, Namespace `radplan-urlaub-kv` – für **Produktion und Vorschau**.
3. Neu bereitstellen (Bindungen greifen erst nach einem neuen Deployment).
4. Prüfen: `https://<projekt>.pages.dev/api/state` liefert JSON (`{"exists":false,…}` vor der ersten Speicherung).

**Zugriffsschutz (empfohlen):** Ohne weiteren Schutz kann jeder mit der Adresse den Plan lesen und ändern. Optionen:
- **Cloudflare Access** (Zero Trust) vor die Pages-Domain schalten – z. B. Anmeldung per E-Mail-Code nur für die Klinikadressen. Keine Änderung an der App nötig.
- Oder Secret **`SYNC_TOKEN`** im Pages-Projekt setzen. Dann akzeptiert `/api/state` nur Anfragen mit diesem Schlüssel; er wird je Gerät einmalig im Wolken-Dialog eingegeben oder per Link `https://…/#key=<SCHLÜSSEL>` übernommen.

**Grenzen:** KV ist „eventually consistent“: Auf Geräten an anderen Cloudflare-Standorten kann eine Änderung bis zu ~60 s später sichtbar werden. Veraltete Antworten werden erkannt und ignoriert; überschreibt ein anderer Standort mit veralteten Daten eine Speicherung, erkennt das Gerät dies an der abweichenden Versionskennung und spielt seine Änderung erneut ein. Ein leerer Plan wird nie als Ausgangsstand hochgeladen. Kostenloser Tarif: 1.000 Schreibvorgänge/Tag – für ein Team dieser Größe ausreichend.

## Technik und Projektstruktur

```
index.html              Einstieg, Icon-Sprite, Grundgerüst
manifest.webmanifest    Web-App-Manifest (Installation, Icons)
sw.js                   Service Worker (Offline-Betrieb; /api wird nie gecacht)
favicon.ico             Favicon (16/32/48 px)
functions/api/state.js  Cloudflare Pages Function: Planungsstand in KV (GET/PUT, Revision, Tagessicherung)
assets/icon.svg         App-Symbol (Vorlage)
assets/icons/           Favicon (SVG/PNG), App-Icons 192/512 px, maskable, apple-touch-icon
assets/css/app.css      Design-System (Hell/Dunkel), Aero-Glas, 3D-Übergänge und -Animationen, Druck
assets/js/data.js       Schulferien Sachsen, Standard-Arten, -Gruppen, -Mitarbeitende
assets/js/calendar.js   Datumslogik, Feiertage (Osterformel, Buß- und Bettag), Brückentage, Arbeitstage
assets/js/store.js      Zustand, Undo/Redo, Persistenz, Validierung, Urlaubskonten, Besetzung
assets/js/ui.js         Tooltips, Kontextmenü, Dialoge, Toasts, Downloads
assets/js/views.js      Übersicht (Zeitstrahl), Jahreskalender, Auswertung
assets/js/dialogs.js    Eintrags-, Personen-, Einstellungs- und Hilfedialoge, Import/Export/Druck
assets/js/palette.js    Befehlspalette (Strg+K)
assets/js/sync.js       Automatische Cloud-Speicherung in Cloudflare KV und Geräteabgleich
assets/js/app.js        Steuerung, Seitenübergänge, Werkzeugleiste, Legende, Tastatur, Effekte
Mitarbeitende.txt       Ursprüngliche Mitarbeitendenliste
```

- Kein Build-Schritt, kein Framework. Optional über CDN: Schriftart *Inter* (Google Fonts) und [canvas-confetti](https://github.com/catdad/canvas-confetti) für den Konfetti-Effekt. Beides wird asynchron geladen; ohne Internet bleibt die App voll funktionsfähig (Systemschrift, kein Konfetti).
- Moderne Browser-APIs mit Rückfallebene: View-Transitions-API (Chrome/Edge 111+, Safari 18+; sonst einfache Überblendung), `backdrop-filter`, `color-mix()`, `:has()`, natives `<dialog>`, Service Worker.
- Barrierearm: per Tastatur bedienbar, ARIA-Rollen, sichtbarer Fokus. `prefers-reduced-motion` wird berücksichtigt, und Animationen lassen sich abschalten.
- Responsive bis Smartphone-Breite; auf Touch-Geräten öffnet ein Tippen auf einen Tag den Eintragsdialog.
