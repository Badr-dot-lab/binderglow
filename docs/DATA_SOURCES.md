# Datenquellen – Stand 24.12.2026

| Art | Anbieter | Status | Daten und Einschränkung |
|---|---|---|---|
| Pokémon | [TCGdex REST/Prices](https://tcgdex.dev/markets-prices) | Implementiert, Live-Abfrage geprüft | Englischer Katalog; Cardmarket EUR und TCGplayer USD, sofern vorhanden. Preisindikationen, keine Kaufgarantie. |
| Magic | [Scryfall](https://scryfall.com/docs/api) | Implementiert, Live-Abfrage geprüft | Einzelne Druckvarianten; Preise bei verfügbaren Quellen (normal/foil/etched). Keine abgeschlossenen Verkäufe abgeleitet. |
| Yu-Gi-Oh! | [Cardmarket Produktliste](https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json), [Preisguide](https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json); ältere IDs: [YGOPRODeck](https://ygoprodeck.com/api-guide/) | Live-Abfrage und Preis-Refresh geprüft | Eindeutige Cardmarket-Produkt-ID pro Anbieterdruck, Markttrend in EUR, Set-ID; keine erfundene Seltenheit/Sprache/Kartennummer, keine Bildrechte. Ältere Typ-IDs bleiben ohne Druckpreis erhalten. |
| Diverse Spiele | [Cardmarket öffentliche Price Guides](https://www.cardmarket.com/en/Magic/Data/Price-Guide), [Ankündigung](https://news.cardmarket.com/en/Lorcana/were-making-the-price-guide-and-product-catalogue-available-for-download) | Für 8 TCGs implementiert und live geprüft | Tagesdaten und Produktkatalog; direkte API-Neuanmeldungen eingeschränkt. |
| Magic Historie | [MTGJSON](https://mtgjson.com/downloads/all-files/) | Nicht integriert | 90-Tage-Archiv, sehr große Dateien; Streaming-Import und Scryfall-ID-Mapping möglich. |
| Multi-TCG | [Scrydex](https://scrydex.com/docs) | Nicht integriert | Konto, API-Key/Team-ID und kostenpflichtige Stufe nötig. Bilderkennung und historische/Grading-Preise möglich. |
| TCGplayer | [API](https://docs.tcgplayer.com/), indirekt über Anbieter | kein Direktzugang | Keine neue API-Zulassung festgestellt; Nutzungs- und Lizenzbedingungen überprüfen. |
| eBay | [Buy API](https://developer.ebay.com/api-docs/buy/ref-buy-browse-filters.html) | Nicht integriert | Historie abgeschlossener Verkäufe beschränkt. Keine Umgehung/Scraping. |
| PriceCharting | [API](https://www.pricecharting.com/api-documentation) | Nicht integriert | Kostenpflichtiger Token; öffentliche Weiterverteilung bedarf Vertragsprüfung. |
| PSA | [API](https://www.psacard.com/publicapi/documentation) | Nicht integriert | Zertifikat-Suche nur mit freigeschaltetem Token. |

Die Integration gibt Quelleninformationen zurück. Scryfall-Angaben werden mit dem **Beobachtungstag**, TCGdex wenn möglich mit Anbieterstand gespeichert. Keine historischen Kurse aus Durchschnittswerten rekonstruiert. Preislücken bleiben leer. Nicht mischen: Angebotspreis, verkaufter Preis, Trend und Variante. Die Portfolio-Indikation ist nicht zustands- und gradinggerecht; für als gegradet markierte Karten gibt es bewusst keinen simulierten Preis.

Vor kommerzieller Veröffentlichung: Bedingungen der APIs, Rechte an Marken, Texten und Bildern und erforderliche Verträge prüfen. APIs können sich ändern; Daten müssen bei Fehler/Rate-Limit als nicht verfügbar gekennzeichnet werden. Keine Zusage, dass Daten für jede Druckvariante wiedergegeben werden dürfen.

Die frühere Kategorieauswahl wurde durch zwölf priorisierte TCGs ersetzt und ist kein wissenschaftlich abgesichertes Ranking. Auswahl gestützt durch [TCGplayer Q3 2026](https://seller.tcgplayer.com/blog/best-selling-trading-card-games-q3-2026), [Cardmarket Sortimentsausbau](https://insight.cardmarket.com/en/Articles/more-games-sealed-only-on-cardmarket), [PSA Population Report Taxonomie](https://www.psacard.com/Pop) und [Topps NOW](https://www.topps.com/pages/topps-now). Hersteller wie Topps, Panini und Upper Deck sind keine eigenständigen Spiele.

## Fokussierter Katalog v0.2 (24.12.2026)

Die vorherigen 100 historischen Kategorien wurden bewusst auf zwölf relevante Spiele reduziert. Die acht Kernspiele entsprechen Europas Cardmarket-Jahresauswertung [2026](https://insight.cardmarket.com/en/Articles/2026-christmas-contest-pkmn); BVS bestätigt die besondere Pokémon-Nachfrage in Deutschland ([Pressemeldung](https://www.bvspielwaren.de/News/Pressemitteilung/Spielwarenhandel-erwartet-15-%25-Umsatzplus)); [SPIEL 2026](https://insight.cardmarket.com/en/Articles/cardmarket-at-spiel-2026) betont Pokémon, Magic, Yu-Gi-Oh! und One Piece. Die vier Erweiterungsspiele folgen den [Q3-Verkäufen von TCGplayer](https://seller.tcgplayer.com/blog/best-selling-trading-card-games-q3-2026) und [Q2](https://seller.tcgplayer.com/blog/best-selling-trading-card-games-q2-2026). Das ist eine priorisierte Auswahl, kein behauptetes weltweites Spielerzahl-Ranking.

Die zusätzliche Cardmarket-Integration nutzt ausschließlich ausdrücklich für Drittanwendungen bereitgestellte [Produkt-/Preisdownloads](https://insight.cardmarket.com/en/Articles/whats-new-on-cardmarket-7-2025?ht-comment-id=32723859): `https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_{id}.json`, `https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_{id}.json`. Join über exakte `idProduct`, Quellzeitpunkt `createdAt`, trend/trend-foil > 0. `idExpansion` ist eine Anbieterkategorisierung, nicht erfundener Set-Name. Kein `dateAdded` als Erscheinungsdatum. Keine Kartenbilder oder Spielregeln aus diesen Downloads. Ausgewählte Kataloge live am 24.12.2026 per Adapter geprüft:

| Spiel | Cardmarket-ID | Produkte (Tagesstichprobe) |
|---|---:|---:|
| One Piece | 18 | 13.373 |
| Lorcana | 19 | 3.702 |
| Riftbound | 22 | 1.973 |
| Flesh and Blood | 16 | 18.790 |
| Star Wars Unlimited | 21 | 9.581 |
| Gundam | 24 | 2.198 |
| Dragon Ball Super Fusion World | 13 | 4.504 Einträge mit `[Fusion World]` (kein Masters-Mix) |
| Digimon | 17 | 9.895 |

Union Arena bleibt manuell; [API TCG](https://docs.apitcg.com/) bzw. [JustTCG](https://www.justtcg.com/supported-games) erfordern Zugang und Prüfung ihres Lizenzumfangs. Riot verlangt app-spezifische Freigaben für seine IP ([Riftbound Developer Policy](https://developer.riotgames.com/policies/riftbound)); hier werden vorerst ausschließlich Cardmarket-Fakten ohne Riot-Assets bereitgestellt. Öffentlich-kommerzielle Freigabe gesondert klären. Der Cache ist tagesbezogen, nicht als Echtzeit-Verkaufspreis zu verstehen.

### Große Yu-Gi-Oh!-Dateien
Stand 25.12.2026: Produktliste 14,95 MB, Preisguide 17,78 MB. Zeilenweiser JSON-Parser mit 24 MiB Obergrenze und täglich validiertem Cache; exakte Verknüpfung über `idProduct`, nicht über Kartenname. Pro Suche bis 120 Produktkandidaten; Preisfiltersuche, Set-ID, weitere Metadaten und 24er-Seiten beziehen sich auf die begrenzten geladenen Treffer. Keine vollständige Katalog- oder Endpreisgarantie.
