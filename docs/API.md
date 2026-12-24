# API v0.1

Same-origin JSON, Cookie-Session. JSON-POST/PATCH: `Content-Type: application/json`. Fehler: HTTP-Status und `{error: string}`. Geschützte Endpunkte erfordern die HttpOnly-Session; fremder Origin wird abgewiesen. Kosten je Exemplar, Währung explizit, Zahlen werden validiert. Kein privater Schlüssel an den Server übertragen.

| Methode / Pfad | Verhalten |
|---|---|
| GET `/api/health`, `/api/me`, `/api/games` | Status, gegenwärtige Identität, Taxonomie |
| POST `/api/auth/challenge` | `{publicKey: JWK,action: register\|login}` → einmalige 5-Minuten-Challenge und ID |
| POST `/api/auth/verify` | `{id,publicKey,signature,handle?}`; ECDSA SHA-256 Signatur der UTF-8-Challenge (P-256, base64url); erstellt Cookie, Challenge wird atomar konsumiert |
| POST `/api/auth/logout` | Session widerrufen |
| GET `/api/catalog?q=...&game=...&sort=...` | echte Anbieterergebnisse und gespeicherter Katalog, limitierte Suche |
| POST `/api/catalog` | authentifizierter manueller Kartendatensatz `{game,name,set,number,language,rarity,variant}` |
| GET `/api/cards/:id` | Kartendetails und echte beobachtete Preise |
| GET/POST `/api/collection` | eigene Einträge lesen/erstellen (`cardId,quantity,condition,language,variant,acquiredAt,cost,currency,notes,album,grading,serial`) |
| PATCH/DELETE `/api/collection/:id` | eigener Eintrag bearbeiten/löschen, aktive Angebote sperren Handelsmerkmale |
| GET/PUT/DELETE `/api/collection/:id/images/front` bzw. `back` | private Fotos lesen/hochladen/löschen; PUT JPEG/PNG/WebP Binärdaten max. 2 MB |
| GET `/api/portfolio` | Summen pro Währung, Preis-/Kostenabdeckung, Karten und tägliche Snapshots |
| POST `/api/portfolio/refresh` | echte Aktualisierung von bis zu 10 gehaltenen Karten, Rate Limit |
| GET/POST `/api/wishlist` | lesen/anlegen mit `cardId` |
| DELETE `/api/wishlist/:id` | eigene Wunschkarte entfernen |
| GET/PATCH `/api/profile` | eigene Identität; `visibility` private/public |
| GET `/api/profiles/:handle` | freigegebene Sammlung ohne Kosten/Notizen |
| GET/POST `/api/market` | aktive Listings / eigenes Angebot `{itemId,kind,quantity,price,currency}` |
| DELETE `/api/market/:id` | zurückziehen |
| POST `/api/market/:id/offer` | `{itemIds: [...],message}`; mehrere ganze Bestandspositionen für Tausch oder leere Liste für Kaufanfrage |
| GET `/api/offers` | eigene empfangene/gesendete Anfragen |
| POST `/api/offers/:id/respond` | `{decision:accept\|decline\|cancel}`; nur autorisierte Seite. Kaufannahme nicht ohne Zahlungsanbieter. |
| GET `/api/export` | eigene Sammlungsdaten als JSON |
| POST `/api/import` | `{items:[...]}` mit vorhandenen Katalogreferenzen, atomarer Batch (max. 500) |
| DELETE `/api/account` | eigenes Konto und abhängige Daten löschen, Sitzung widerrufen |

Schema siehe `drizzle/`, E2E API-Beispiele in `tests/app.test.mjs`.

## Erweiterungen ab v0.2

- `GET /api/sets/:game/:setId?page=1`: reale Kartenliste, Gesamtheit, besessene unterschiedliche Karten, fehlende Karten, Pagination; `missingCount:null` bei unvollständiger Quelle.
- `GET/POST /api/alerts` und `DELETE /api/alerts/:id`, `POST /api/alerts/read`: benutzerbezogene Preisalarme je Karte und EUR/USD sowie tatsächlich beobachtete Schwellenereignisse.
- Community-Endpunkte unter `/api/community/`: siehe `COMMUNITY.md`.
- `POST /api/reviews` (`offerId,rating,comment`), `GET /api/reviews/:handle`: eine Bewertung pro Teilnehmer und bestätigtem digitalem Tausch bzw. empfangener bezahlter Bestellung; Privatsphäre/Blocking werden geprüft.
- Stripe-Connect: siehe `PAYMENTS.md`; deaktiviert, solange Konfiguration/Freigaben fehlen.
- `POST /api/jobs/refresh`, `GET /api/jobs/status`: explizit konfigurierter Job-Zugang mit `X-Price-Job-Token`, serverseitiger Hashvergleich. Kein öffentlich offener Refresh. Registrierte Nutzer können ihre eigenen gehaltenen Karten weiterhin manuell aktualisieren.
- `/ocr/*`: erlaubte, exakt versionierte und SHA-256-geprüfte OCR-Web-Assets; Foto bleibt clientseitig.

## Identität und Sicherheit ab v0.3

`POST /api/auth/verify`: Register-Alias optional. Serverseitig generierter Alias, wenn nicht gewählt. `GET /api/me` und `GET /api/profile` geben öffentlichen JWK und SHA-256-Fingerabdruck aus, niemals private Koordinaten. `PATCH /api/profile` `{handle?,visibility?}`; reservierte und doppelte Aliase abgewiesen. `GET /api/profiles/:handleOrFingerprint` und Community-Suche erlauben exakten öffentlichen Fingerabdruck nur bei öffentlicher Sammlung/gewährtem Zugriff; private Profile bleiben geschützt. `GET /api/auth/sessions` eigene aktive Sitzungen (opaque IDs), `POST /api/auth/sessions/revoke-other` alle anderen abmelden, `POST /api/auth/sessions/:id/revoke` ausgewählte eigene fremde Sitzung beenden. `POST /api/auth/delete-challenge` einmaliges Lösch-Nachweisobjekt (aktive Sitzung), `DELETE /api/account` mit `{id,signature}` erforderlich, ECDSA SHA-256-Signatur über exakte Challenge. Wiederholung, falsche Signatur, fremde Sitzung werden abgelehnt. Account-Zugriff über HTTPS-Hostcookie; bestehende Geräteschlüssel funktionsfähig, erneutes Login erforderlich. Privates Fotoentfernen entzieht Zugriff sofort; bei Storage-Störung darf `cleanupPending:true` zurückgegeben werden, der Hintergrundjob wiederholt die physische Löschung ohne aktive Referenzen zu entfernen.
