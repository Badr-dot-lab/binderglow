# Abnahme-Status v0.4.0 und Launch-Blocker

## Funktionsumfang, der tatsächlich implementiert ist

- 12 TCGs fokussiert, 11 Live-Kataloge. Pokémon/Magic/Yu-Gi-Oh! plus 8 echte Cardmarket-Produkt-/Preisadapter. Union Arena manuell mangels freigegebenem Schlüssel. Alte Sammlungsdaten bleiben erhalten.
- Tatsächliche lokale OCR: gepinnter Open-Source-WASM-Kern und Modell im Browser. Testbild korrekt erkannt (`VESPER KNIGHT`, `GK23-457`; 95% OCR-Konfidenz). Suchvorschläge, nicht Kartenidentitätswahrscheinlichkeit. Kein Upload der Fotos bei OCR; persistente private Albumfotos separat nur bei gewähltem Upload.
- Realer Konto-, Katalog-, Sammlungs-, Markt- und Portfolio-Ablauf, private/öffentliche/gezielt freigegebene Sammlungen; Wunschliste, Preisalarme, Set-Fortschritt bei verfügbaren Daten.
- Digitale, atomare Tauschübertragung; Community mit Follows, Blocking, sicherer Nachrichtenberechtigung, Mitteilungen, Feed, Rangliste, Meldungen, Handelsbewertungen. Meldungsqueue braucht operativen Moderator.
- Streng fail-closed Stripe-Connect-Backend und Bestelloberfläche: reale API-Routen, testisolierte Konfiguration, Checkout-Reservierung, Webhook-Signatur/Nachprüfung, Replay- und Doppeltransfer-Schutz. Kein Fake-Zahlungsabschluss. Live und Sandbox noch nicht gegen tatsächliches Stripe-Konto freigeschaltet.
- Preisjob und Preisalarme arbeiten ausschließlich mit beobachteten Anbieterpreisen. Hintergrundzeitplan muss im Hosting aktiv eingerichtet und geprüft werden.
- 28 automatisierte Tests einschließlich Stripe-Mock-Suite, Kryptographie-Client-Regression, Session-/Alias-/Löschschutz, Community-/Preis-/Job- und Foto-Aufräumtests; OCR-Asset-Abruf und OCR-Engine zusätzlich separat im echten Browser geprüft. Kein durchgängiger mobiler Playwright-Run oder externes Security-Audit.

- Blau-violettes Albumdesign; Registrierung ohne Alias erzeugte im Browser eine neue Identität, optionaler Alias erfolgreich verändert, öffentliche Fingerabdruckansicht geprüft, schlüsselbestätigte Kontolöschung des isolierten Testkontos bestätigt.
- Server- und Client-Kanonisierung des Public Keys, strikte Signatur-Challenge-Prüfung, P-256-Systemzufall, Backup-Integritätskontrolle, Sitzungsliste/Widerruf, hostgebundenes HTTPS-Cookie, Rate Limits und atomare doppelte Angebots-Sperre. Persistente Objekt-Löschwarteschlange bei vorübergehendem Storage-Fehler.

- Yu-Gi-Oh!: echte Cardmarket-Produkt-ID und EUR-Trends; begrenzter Streaming-Parser und Cache. Lokaler Live-Test mit 120 geladenen Treffern, Browser-Seite 2 und Filter bis 5 EUR (40 von 120 Treffern) erfolgreich; unbekannte Metadaten bleiben leer.
- Offline SQLite-/Foto-Backup und Restore, SHA-256, FK-/Integritätsprüfung, keine Überschreibung, alte Sitzungen/Challenges bei Wiederherstellung verworfen; beschädigte und unvollständige Sicherungen werden abgelehnt. Hosted D1/R2 bleibt offen.

## Konkrete offene Voraussetzungen für den öffentlichen Betrieb

| Bereich | Was noch zu erledigen ist |
|---|---|
| Marke / Domain | Name BinderGlow vom Auftraggeber gewählt. Markenähnlichkeit amtlich und Domain beim Registrar prüfen (vorläufige RDAP-Suche ohne registrierte .de/.com, keine Freigabe). |
| GitHub | Öffentlicher Quellcode wurde auf GitHub veröffentlicht; CI erfolgreich. |
| Kartendaten | Union-Arena-Vertrag/API-Key und Rechteprüfung, Bild-/Riot-/Datenlizenzen; verlässliche Grading- und Variantenspezifik, Kursarchive und Währungskurse. Kein jahrzehntelanger nachträglich erfundener Verlauf. |
| Kamera | OCR funktioniert, aber kein trainierter visueller Kartenklassifikator, exakte automatische Foil-/Grading-Erkennung oder Echtheitsprüfung. |
| Offizieller Zahlungsbetrieb | Stripe-Connect-Konfiguration, echte Testumgebung + Webhook-Zugang, rechtliche/steuerliche Prüfung, vollständige manuelle Rückerstattungs- und Streitfallprozesse, KYC, Monitoring und operative Verantwortung. |
| Moderation / Recht | Tatsächlicher Betreiber, Impressum, Datenschutz/AGB, Melde- und Moderationsprozesse, Datenschutzfristen, E-Mail- und Push-/Echtzeit-System, Rechtsprüfung. |
| Infrastruktur | Lasttests und unabhängiges Audit, PostgreSQL/Queue bei größerer Last, automatisierte D1/R2-Backups und Recovery-Runs, Monitoring. |

Die Anwendung ist eine private, funktionsfähige Entwicklungsfreigabe, nicht die Garantie für eine komplett freigegebene internationale Produktionsplattform. Alle Testkarten und Mock-Stripe-Transaktionen bleiben ausschließlich in isolierten Tests.
