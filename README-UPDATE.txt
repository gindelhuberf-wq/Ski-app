SKITRACK 4.0.0 – INSTALLATION & FEATURE STATUS
================================================

INSTALLATION
1. Entpacke SkiTrack_4.0.0.zip.
2. Lade ALLE Dateien und Ordner in denselben GitHub-Pages-Webroot hoch und ersetze die alten Dateien:
   index.html, sw.js, version.json, manifest.webmanifest, features.js,
   community.html, icon-192.png, icon-512.png und den Ordner supabase/.
3. Committen und warten, bis GitHub Pages neu veröffentlicht hat.
4. Auf dem iPhone Safari neu laden. Falls die alte Version hängen bleibt: Website-Daten/Cache für die Seite löschen und erneut öffnen.
5. Für PWA-Installation: Safari > Teilen > Zum Home-Bildschirm.

WAS DIESE VERSION TATSÄCHLICH ENTHÄLT
- Bestehendes SkiTrack-Frontend und Tracking bleiben erhalten.
- PWA-Manifest und installierbare App-Metadaten.
- Service Worker cached die App-Shell und lokale Assets; die App-Oberfläche kann nach dem ersten Laden offline öffnen.
- Separate IndexedDB-Outbox speichert abgeschlossene Skitage zusätzlich lokal.
- Online-/Offline-Anzeige und Akkuwarnung unter 20 %, sofern die Battery API verfügbar ist.
- Neue Seite Party & Territory: lokale Party erstellen, Einladungs-URL/QR anzeigen (QR benötigt beim ersten Laden Internet), GeoJSON-Polygon/MultiPolygon lokal prüfen und GPS-Position testen.
- SQL-Grundschema für spätere Supabase-Party-/Territory-Anbindung.

WICHTIGE GRENZEN – NICHT ALS FERTIGES MULTIPLAYER VERSTEHEN
- Die Party-Seite ist derzeit ein lokaler Prototyp. Einladungscodes werden noch nicht serverseitig eingelöst; Freunde auf anderen Geräten werden nicht live synchronisiert.
- Territory-Besitz wird nur lokal auf diesem Gerät vorgemerkt. Es gibt noch keine fälschungssichere Servervalidierung oder gemeinsame Rangliste.
- Die Outbox puffert lokal. Ein echter Upload-Endpunkt ist absichtlich nicht erfunden oder mit unsicheren Zugangsdaten eingebaut. Die vorhandene Profil-Cloud-Synchronisierung der App bleibt separat.
- Die Service Worker Datei kann keine GPS-Positionen erfassen.
- Offline bedeutet App-Shell + lokal vorhandene Daten. Externe Wetterdienste, Overpass-Daten und nicht zuvor geladene Kartenkacheln benötigen weiterhin Internet. Keine massenhaften OSM-Kachel-Downloads durchführen; Offline-Karten brauchen einen Anbieter mit entsprechender Offline-Lizenz.
- iOS Safari garantiert keine GPS-Aufzeichnung bei gesperrtem Display. Screen Wake Lock kann die Anzeige nur wach halten, solange die Seite sichtbar ist; es ist keine Hintergrund-GPS-Lösung. Flugmodus mit eingeschaltetem Gerät kann GPS-Empfang erlauben, aber ohne Netz keine Synchronisierung. Ein vollständig ausgeschaltetes Gerät zeichnet nicht auf.

BACKEND AKTIVIEREN (SEPARATER SCHRITT)
1. SQL in supabase/migrations/001_party_territory.sql in einem eigenen Supabase-Projekt prüfen und ausführen.
2. Edge Functions implementieren: create-party-invite, redeem-party-invite, submit-track-batch und claim-zone.
3. Invite-Tokens nur gehasht speichern, Ablauf und Nutzungsgrenzen serverseitig prüfen.
4. Territory-Claims nur serverseitig validieren (Trackpunkte, Genauigkeit, Dauer, Distanz, Duplikate, Rate Limits) und in einer Transaktion aktualisieren.
5. Private Realtime-Kanäle und Presence erst nach Prüfung der Mitgliedschaft freischalten.
6. RLS vor Veröffentlichung mit mindestens zwei Testkonten prüfen. Service-Role-Key niemals in die Web-App einbauen.

HINTERGRUND-GPS
Für zuverlässiges Tracking bei gesperrtem Bildschirm ist ein nativer iOS-/Android-Teil nötig (z. B. Capacitor mit nativen Location-Plugins; Android Foreground Service). Eine reine PWA kann das nicht zuverlässig garantieren.
