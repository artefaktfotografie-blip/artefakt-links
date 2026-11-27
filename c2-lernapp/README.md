# C2-Lernapp

Lern-App für Deutsch auf C2-Niveau, ausgerichtet auf das Programm **Treffpunkt C2** (Sprachenzentrum Uni Basel) und das **Goethe-Zertifikat C2**. Sie läuft als installierbare Web-App auf dem Tablet. Der Server läuft im Docker-Container auf dem UGREEN-NAS.

Einrichtung: siehe [ANLEITUNG-UGREEN.md](ANLEITUNG-UGREEN.md).

## Version 1 enthält

- **Lernvertrag:** Ziel, Lerntage, Uhrzeit, Versprechen, Konsequenz, Belohnung, strenger Coach ja/nein
- **Tägliche Pflicht:**
  - fällige Wortschatzkarten (verteilte Wiederholung, aktives Erinnern vor dem Aufdecken)
  - 5 Grammatikaufgaben
  - fällige Fehler aus dem Fehlerbuch
- **Tagesziel und Lernserie:** Gezählt wird nur aktive Zeit in der App. Es gibt einen Joker pro Woche. Wird ein Lerntag verpasst, kommen im strengen Modus am nächsten Tag 10 Minuten Nachholzeit dazu.
- **Kür ist gesperrt, bis die Pflicht erledigt ist** (strenger Modus)
- **Grammatik:** die 6 Themen aus Treffpunkt C2 mit 57 Aufgaben (Lücke, Auswahl, Umformulierung im Goethe-Stil)
- **Fehlerbuch:** Ein Fehler gilt erst als erledigt, wenn er dreimal hintereinander richtig ist. Fehler aus Korrekturen werden automatisch übernommen.
- **Themenmodul „Analog versus Digital“:**
  - Lesetext mit Aufgaben
  - Register-Übung
  - Hörjournal
  - Sprechaufnahme
  - Erörterung mit 400–800 Wörtern und Abgabefrist
- **Wochenrückblick:** muss vor der neuen Woche geschrieben werden
- **Lernstand:** Serie, Minuten, Diagramm der letzten 14 Tage, Quoten, Verlauf
- **Erinnerungen:** über eine Kalenderdatei (.ics) für den Samsung-Kalender
- **Wörterbuch Deutsch ↔ Englisch:**
  - Über den Knopf „Nachschlagen“ jederzeit erreichbar, auch mitten in einer Übung
  - Ein markiertes Wort im Lesetext lässt sich direkt nachschlagen.
  - Jeder Treffer lässt sich als Wortschatzkarte speichern.
  - Links zu Duden, DWDS und LEO
  - Die Lehrer-Ansicht zeigt, was nachgeschlagen wurde.
  - Daten: Ding/BEOLINGUS der TU Chemnitz, rund 580 000 Einträge, GPL-2+, siehe `server/woerterbuch/QUELLE.txt`
- **Tests mit Schweizer Noten** (Note = 1 + 5 × Punkte / Maximum, ab 4.0 genügend = 60 %):
  - Kapiteltests: einer zum Themenmodul, je einer pro Grammatikthema (mit neuen, nicht geübten Aufgaben)
  - Gesamttests: Probeprüfung C2 (120 Min) und C1 (90 Min) mit Lesen, Zuordnen, Wortschatz/Grammatik, Umformulieren, Schreiben, Sprechen
  - Zeitlimit, Wörterbuch gesperrt, automatische Korrektur
  - Schreiben, Sprechen und abweichende Umformulierungen bewertet der Lehrer; danach steht die Endnote fest.
  - Falsche Antworten landen im Fehlerbuch.
- **Lehrer-Ansicht** unter `/lehrer/`:
  - Fortschritt
  - Texte und Aufnahmen korrigieren
  - selbst bewertete Antworten prüfen

## Geplant

- Weitere Module: Philosophie, Völkerrecht, Medizin, KI, Ästhetik, Literatur, Sprache und Kommunikation, Medien
- Freitagstest mit Zeitlimit
- Phasen-System (die Strenge nimmt ab, sobald die Selbstdisziplin wächst)
- Push-Benachrichtigungen

## Technik

- Server: `server/server.js` (Node.js ab Version 20, ohne Zusatzpakete). Speichert alles als Dateien in `DATA_DIR`.
- App: `public/` (reines HTML, CSS und JavaScript, mit Service Worker für den Offline-Betrieb)
- Inhalte: `public/inhalt.js`. Neue Module und Aufgaben werden dort ergänzt.

Lokal starten:

```
SCHUELER_PASSWORT=… LEHRER_PASSWORT=… node server/server.js
```

Danach ist die App unter http://localhost:8080 erreichbar.
