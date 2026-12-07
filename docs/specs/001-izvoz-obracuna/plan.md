# 001 – Tehnični načrt: izvoz obračuna skupine

Status: potrjen 2026-12-07. Podlaga: [spec.md](spec.md), skill `add-api-endpoint`.

Brez migracij, novih odvisnosti in sprememb zaščitenih datotek.

## API

`GET /api/groups/{groupId}/export?from=LLLL-MM-DD&to=LLLL-MM-DD&until=<UTC>`

| Primer | Odgovor |
| --- | --- |
| uspeh | 200, `text/csv; charset=utf-8`, priloga `obracun-<od>-<do>.csv` |
| brez prijave | 401 |
| uslužbenec, administrator | 403 |
| nečlan, nesprejeto povabilo, neznana skupina | 404 |
| neveljaven vhod (AK-1) | 400 s slovenskim sporočilom |

- `until` je neobvezen, v obliki ISO 8601 z `Z` (kot vrne `toISOString()`). Brez njega velja trenutni čas.
- Parametri se berejo kot nizi in razčlenijo ročno, da ima tudi napačna oblika naše sporočilo.
- Najprej se preveri članstvo, nato vhod.

## Backend: nova datoteka `Export.cs`

- `internal static class Export` z `MapExport`; klic v `Program.cs` poleg ostalih `Map…`.
- **Ena poizvedba:** potrjeni stroški v obdobju, njihovi deleži, imeni plačnika in udeleženca, leva povezava na obveznost in podatek, ali ima izvedeno nakazilo do `until`. Ena poizvedba pomeni dosleden posnetek tudi ob sočasnem plačilu.
- `Povrnjeno` je celoten znesek obveznosti ali 0, ker je izvedeno nakazilo na obveznost največ eno (enolični indeks). Z delnimi plačili (US-09) bo treba nakazila sešteti.
- Zapis CSV je majhna pomožna metoda v isti datoteki: predpona proti formulam, narekovaji, `CRLF`, BOM. Zneski prek `Money(...)` z vejico namesto pike.
- Rezultat se sestavi v pomnilniku (brez ostranjevanja), kar za velikost skupine v tej aplikaciji zadošča.

## Frontend

- `api.ts`: nova funkcija `apiFile(path)`, ki vrne datoteko in njeno ime iz `Content-Disposition`. Obravnava napak se iz `api()` izloči v skupno funkcijo.
- Nova komponenta `Export.tsx` (`ExportPanel`): polji »od« in »do« (`date`), neobvezen presečni čas (`datetime-local`, krajevni čas brskalnika, pretvorjen v UTC) in gumb »Izvozi CSV«.
- `Community.tsx`: `ExportPanel` pod obveznostmi izbrane skupine.

## Testi

Nova datoteka `ExportTests.cs`. Pomožne metode iz `MvpTests` postanejo `internal`, da se ne podvajajo. Tretjega komitenta test doda sam; skupne semenske podatke pustimo pri miru. Čas izvedbe nakazila test nastavi na znano vrednost, da je preverjanje presečnega časa ponovljivo.

| Test | Kriteriji |
| --- | --- |
| `US15_Export_shows_shares_and_reimbursements_until_cutoff` | AK-2, AK-3, AK-4, AK-9 |
| `US15_Export_includes_only_confirmed_expenses_in_period` | AK-5, AK-6 |
| `US15_Export_rejects_invalid_period_and_cutoff` | AK-1 |
| `US15_Export_is_limited_to_members` | AK-7 |
| `US15_Export_keeps_text_and_neutralizes_formulas` | AK-8 |
| `api.test.ts`: prenos datoteke in napaka | AK-10 (del) |

AK-10 v celoti preverimo v brskalniku z MCP `playwright`, ker projekt nima testov komponent.

## Dokumentacija

- `README.md`: omemba izvoza in novo število testov.
- `AGENTS.md`: `Export.cs` in `Export.tsx` v strukturi.

## Tveganja

- Testi lokalno tečejo na SQLite; poizvedbo na PostgreSQL preverim z `MINIBANK_TEST_POSTGRES` (lokalna baza) in nato še CI.
- Presečni čas brez sekund pomeni začetek izbrane minute; za »vse do zdaj« pustimo polje prazno.
