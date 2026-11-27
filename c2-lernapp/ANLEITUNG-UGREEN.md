# C2-Lernapp auf dem UGREEN-NAS einrichten

Dauer: etwa 15 Minuten. Du brauchst: UGREEN-NAS mit UGOS Pro, die App **Docker** aus dem App Center und diesen Ordner `c2-lernapp`.

> Die Menünamen können je nach UGOS-Version leicht anders heißen.

## 1. Ordner auf das NAS kopieren

1. Öffne auf dem NAS die **Dateien**-App.
2. Lege einen Ordner an, z. B. `docker/c2-lernapp`.
3. Lade dort diese Dateien und Ordner hoch:
   - `docker-compose.yml`
   - `.env.beispiel`
   - Ordner `server`
   - Ordner `public`

## 2. Passwörter festlegen

Hier musst du nichts tun. Die Passwörter legst du nach dem Start direkt im Browser fest (siehe Schritt 3).

Wer die Passwörter lieber in einer Datei festlegt, benennt `.env.beispiel` in `.env` um und trägt sie dort ein. Dann erscheint die Einrichtungsseite nicht.

## 3. In Docker starten

1. Öffne **Docker**, dann **Projekt** und dann **Erstellen**.
2. Gib als Name `c2-lernapp` ein und wähle als Pfad den Ordner aus Schritt 1.
3. UGOS erkennt die `docker-compose.yml`. Klicke auf **Bereitstellen / Starten**.
4. Docker lädt das offizielle Image `node:22-alpine` herunter und startet den Container.

**Einrichten:** Öffne im Browser `http://IP-DES-NAS:8090` (bei dir `http://192.168.155.40:8090`). Beim ersten Öffnen erscheint die Seite **„App einrichten“**. Lege dort den Benutzernamen und das Passwort für Tasha und für dich fest. Das geht nur ein einziges Mal, danach ist die Seite gesperrt. Notiere dir die Passwörter.

**Test im Heimnetz:** Öffne im Browser `http://IP-DES-NAS:8090`. Die IP findest du in UGOS unter *Einstellungen → Netzwerk*. Dort sollte die Anmeldung der C2 Lernapp erscheinen.

Das eingebaute Wörterbuch wird beim ersten Nachschlagen geladen. Das dauert einmalig ein paar Sekunden und belegt danach rund 400 MB Arbeitsspeicher auf dem NAS.

Tashas Daten liegen danach im Unterordner `data`. **Nimm diesen Ordner in deine NAS-Datensicherung auf.**

## 4. Sichere Adresse (HTTPS) einrichten

Ohne HTTPS kann Android die App nicht installieren, sie funktioniert nicht offline, und das Mikrofon für die Sprachaufnahmen bleibt gesperrt. Wähle **eine** der beiden Möglichkeiten.

### Möglichkeit A: Cloudflare Tunnel (empfohlen, wenn du eine eigene Domain hast)

Damit bekommt die App eine feste Adresse wie `https://c2.deine-domain.ch`. Am Router musst du keine Ports öffnen.

1. Leg ein kostenloses Konto bei Cloudflare an und verwalte deine Domain dort.
2. Gehe zu **Zero Trust**, dann **Networks**, dann **Tunnels**, und klicke auf **Create a tunnel** (Typ *Cloudflared*). Kopiere den angezeigten **Token**.
3. Ergänze in `docker-compose.yml` unter `services:` diesen zweiten Dienst und trage `CLOUDFLARE_TOKEN=…` in die `.env` ein:
   ```yaml
     tunnel:
       image: cloudflare/cloudflared:2024.12.2
       restart: unless-stopped
       command: tunnel --no-autoupdate run --token ${CLOUDFLARE_TOKEN}
       depends_on: [c2-lernapp]
   ```
4. Lege im Tunnel unter **Public Hostname** Folgendes an:
   - Subdomain: `c2`
   - Domain: deine Domain
   - Service: `http://c2-lernapp:8080`
5. Starte das Projekt in Docker neu.

### Möglichkeit B: Tailscale

Tailscale ist ein privates Netz zwischen NAS und Tablet. Es ist sehr sicher, aber Tasha muss die Tailscale-App installieren und eingeschaltet lassen.

1. Installiere Tailscale auf dem NAS (im App Center oder als Docker-Container) und auf Tashas Tablet (Play Store).
2. Aktiviere in der Tailscale-Verwaltung **MagicDNS** und **HTTPS Certificates**.
3. Gib die App auf dem NAS frei: `tailscale serve --bg 8090`.
4. Die Adresse lautet dann `https://NAS-NAME.DEIN-NETZ.ts.net`.

## 5. App auf Tashas Tablet installieren

1. Öffne die HTTPS-Adresse in **Chrome** oder **Samsung Internet**.
2. Melde dich mit Benutzer `tasha` und Tashas Passwort an.
3. Tippe auf das Menü **⋮** und dann **Zum Startbildschirm hinzufügen** bzw. **App installieren**. Ab jetzt hat die App ein eigenes Icon.
4. Schließe den Lernvertrag ab.
5. Tippe unter **Vertrag** auf **Lernzeiten in den Kalender** und öffne die heruntergeladene Datei mit dem Samsung-Kalender. Ab dann erinnert das Tablet an jede Lerneinheit.

## 6. Lehrer-Ansicht

Öffne `https://…/lehrer/` und melde dich mit `lehrer` und deinem Passwort an. Dort siehst du:

- Tashas Lernminuten, Serie und Grammatik-Quoten
- ihre Texte und Aufnahmen
- ihre Wochenrückblicke

Korrekturen schreibst du direkt unter den Text oder die Aufnahme, eine Zeile pro Fehler:

```
wegen dem Regen => wegen des Regens | wegen + Genitiv in der Schriftsprache
```

Diese Fehler landen automatisch in Tashas Fehlerbuch und kommen so lange wieder, bis sie dreimal hintereinander richtig sind.

## Updates einspielen

1. Ersetze auf dem NAS die Ordner `public` und `server` durch die neue Version. Den Ordner `data` und die Datei `.env` lässt du unverändert.
2. Starte das Projekt in Docker neu.

Tasha bekommt die neue Version beim nächsten Öffnen der App automatisch.
