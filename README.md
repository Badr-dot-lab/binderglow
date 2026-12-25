# BinderGlow — Sammlerkarten, transparent verwaltet

**Gewählter Produktname · private Entwicklungsfreigabe · v0.4.0**

Aus der ersten nutzbaren Version wurde eine erweiterte Trading-Card-Anwendung mit fokussiertem Katalog, lokaler Bilderkennung als Text-Suchhilfe, persistentem Sammelalbum, Marktdaten, Community, digitalem Tausch und bedingt konfigurierbarer Stripe-Connect-Integration. Kein öffentlich freigegebener kommerzieller Marktplatz: tatsächliche Zahlungs- und Rechtsfreigaben fehlen noch. BinderGlow wurde als Produktname gewählt; die amtliche Markenprüfung bleibt offen. Der technische Datenbankpfad, der Schlüssel-Speichername und das Export-/Backupformat bleiben aus Kompatibilitätsgründen unverändert.

## Starten

Node.js 24+ (WebCrypto und `node:sqlite`). Keine Datenbank- oder API-Schlüssel für den lokalen Start notwendig.

```sh
npm run build
npm run check
npm test
npm start
# http://localhost:8787
```

Für externe Katalogdaten und den erstmaligen OCR-Asset-Abruf wird Netzwerkzugang zu den dokumentierten Datenquellen benötigt. `NODE_USE_ENV_PROXY=1` bei HTTP(S)-Proxy. Die Datenbank liegt standardmäßig unter `data/cardvestra.sqlite`; `DATABASE_PATH`, `PHOTO_PATH` und `BACKUP_DIR` sind konfigurierbar. `npm run dev -- --host 127.0.0.1 --port 3000` für lokalen Testserver.

Container: `docker compose up --build` (Docker erforderlich). Für externen Betrieb TLS, korrekte HTTPS-Origin (`PUBLIC_ORIGIN`) und geprüftes Reverse-Proxy-Setup einsetzen. Cloudflare-Worker-Build mit D1 und R2: `dist/server/index.js`. Eigene D1-/R2-Konfiguration beim unabhängigen Hosting erforderlich. Datenbank-Migrationen niemals nachträglich überschreiben.

## Funktionsumfang

- **12 gewählte TCGs** statt einer willkürlichen großen Liste. **11 Live-Kataloge**: Pokémon, Magic, Yu-Gi-Oh!, One Piece, Lorcana, Riftbound, Flesh and Blood, Star Wars Unlimited, Gundam, Dragon Ball Super Fusion World, Digimon. Union Arena ist bis zum zugelassenen Datenanbieter nur manuell verfügbar. Bestehende ältere Albumdaten werden nicht gelöscht.
- 8 Cardmarket-Kataloge mit aktuellen EUR-Preisindikationen ergänzt; exakte Produkt-IDs, getrennte Normal/Foil-Angaben, Quell- und Zeitstempel, keine erfundenen Daten. Kartenauswahl und Set-Vervollständigung mit tatsächlichen Anbieterlisten, soweit verfügbar.
- Echte **lokale Texterkennung** auf Kartenfotos via Tesseract.js 6.0.1 und WebAssembly. Pinnen und Prüfen der Modell-/Programmdaten; Foto bleibt im Browser. Suchvorschläge müssen bestätigt werden. Keine Zusage perfekter Varianten-, Zustands-, Sprach- oder Bildidentifikation.
- Kryptografische Registrierung mit optionalem Alias, öffentliche Schlüssel-Fingerabdrucksuche, private P-256-Schlüssel, verschlüsselte Backup-Datei und Wiederherstellung, einmalige signierte Challenges, `__Host-` Secure/HttpOnly/SameSite-Strict-Sessions, Sitzungsliste und Widerruf, schlüsselbestätigte Kontolöschung.
- Privates Album und Vorder-/Rückseitenfotos, gezielte Freigaben, öffentliche Sammlungen, Wunschlisten, Import/Export, Grading-Felder und Preisalarme auf Basis realer Beobachtungen.
- Portfolio getrennt nach Währung, Preis-/Kostenabdeckung, echte Beobachtungshistorie, realisierte Verkäuferwerte nur bei verifizierten Transaktionen und bekannter Anschaffung in gleicher Währung (abzüglich Plattformgebühr, ohne erfundene Steuern/Versandkosten).
- Community: Follower, Blockieren, private Freigaben, Nachrichten nach gegenseitigem Folgen oder akzeptiertem Handel, Aktivitätsfeed, Mitteilungen, Rangliste öffentlicher Sammlungen, verifizierbare Handelsbewertungen und private Meldungen.
- Marktplatz: reale Verkaufsangebote/-anfragen und atomarer digitaler Kartentausch. Stripe-Onboarding, Reservierung, Checkout, signierte Webhook-Verifikation, Bestellstatus und Versand-/Empfangsmeldungen sind im Code umgesetzt und gegen Test-Mocks geprüft; **tatsächliche Zahlung bleibt deaktiviert**. Siehe `docs/PAYMENTS.md`.
- Authentifizierter Hintergrund-Preisjob, inklusive tatsächlicher Ergebnisaufzeichnung. Im unabhängigen Betrieb Schlüsselkonfiguration und Scheduling erforderlich. Kein künstlicher historischer Backfill.

## Architektur und Betrieb

- `public/`: responsives UI; eigene Same-Origin-OCR-Worker- und Assets-Routen. Die vier extern abgerufenen, unveränderlichen OCR-Abhängigkeiten werden serverseitig via SHA-256 geprüft und optional in R2 zwischengespeichert.
- `src/`: API-Router und modulare Quellen-/Community-/Bewertungs-/Zahlungs-/OCR-/Job-Komponenten.
- `drizzle/`: versionierte SQL-Migrationen auch für Daten aus v0.1, Fremdschlüssel, Indizes, Trigger und Atomarität. `scripts/db.mjs`: SQLite-Adapter (WAL); D1 für Hosted-Worker. R2 für private Fotos und Katalog-/OCR-Cache.
- `scripts/refresh-prices.mjs`: lokale Preisjobs; `scripts/backup.mjs`: offline SQLite- und referenzierte Foto-Sicherung mit Prüfsummen, Integritätsprüfung und Wiederherstellung in ein neues Verzeichnis. Siehe [Backup](docs/BACKUP.md). Für D1/R2 ist ein Betreiber-Backupverfahren erforderlich.
- `tests/`: automatisierte API-, DB-, Auth-, Rechte-, Preisalarm-, Job- und Mock-Zahlungsregressionstests. Browser-Smoke-Suite für isolierte Testdatenbank unter `tests/e2e/`.

```sh
npm run refresh-prices
BACKUP_OFFLINE=yes npm run backup -- create backups/snapshot-YYYY-MM-DD
npm run backup -- verify backups/snapshot-YYYY-MM-DD
npm run backup -- restore backups/snapshot-YYYY-MM-DD recovered-new
```

## Vor öffentlichem Start

Betreiberidentität und juristische Impressums-/Datenschutz-/AGB- und Plattformprozesse, Marken-/Domainprüfung, kommerzielle Rechte an Anbieterdaten/Bildern, insbesondere Riot-Lizenz/zulässige App-Nutzung von Riftbound, Live-Stripe-Connect/KYC samt Sandbox- und Echtgeld-Verifikation, Gebühren/Erstattungs-/Streitfall- und Steuerprozesse, Monitoring, unabhängiges Security-Audit, Lasttests und belastbarer Wiederherstellungsplan. Kein öffentlicher Start mit ungeprüften Zahlungs- oder Lizenzvoraussetzungen. Keine Garantie für Marktwerte oder physische Kartenübereinstimmung. Siehe [Status](docs/STATUS.md), [Datenquellen](docs/DATA_SOURCES.md), [OCR](docs/OCR.md), [Zahlungen](docs/PAYMENTS.md), [Community](docs/COMMUNITY.md).

Apache-2.0 gilt für diesen Quellcode, nicht für fremde Kartenbilder, Markenzeichen oder Anbieterdaten. OCR-Drittanbieter-Lizenzen liegen in `licenses/ocr/`.

Die Version v0.3 verwendet ein neues HTTPS-Sitzungscookie: bestehende Nutzer können sich mit ihrem gespeicherten Geräteschlüssel oder dem bisherigen verschlüsselten Backup erneut anmelden. Identitätsfingerabdruck, Alias, Datenbank und Backupformat bleiben kompatibel.
