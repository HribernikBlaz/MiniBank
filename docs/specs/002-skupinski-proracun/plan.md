# 002 – Tehnični načrt: skupinski proračun

Status: potrjen 2026-12-08. Podlaga: [spec.md](spec.md), skill `add-api-endpoint`.

Brez novih odvisnosti. Potrebna je **ena nova migracija** (zahteva potrditev).

## Podatki

`BankGroup` dobi tri neobvezne stolpce: `BudgetAmount` (`decimal(15,2)`), `BudgetFrom` in `BudgetTo` (`date`). Vsi trije so prazni ali vsi izpolnjeni, kar zagotovi edina pot za pisanje.

Ker ima skupina največ en proračun brez zgodovine, ločena tabela ni potrebna. Migracija `GroupBudget` samo doda stolpce, obstoječih podatkov ne spreminja.

## API

`GET /api/groups/{groupId}/budget`

```json
{
  "budget": {
    "amount": "300.00", "from": "2026-01-01", "to": "2026-01-31",
    "spent": "150.00", "percent": 50.0, "remaining": "150.00", "exceeded": "0.00",
    "categories": [{ "category": "FOOD", "amount": "150.00" }]
  }
}
```

Če proračun ni določen: `{ "budget": null }`.

`POST /api/groups/{groupId}/budget` s telesom `{ "amount": "300.00", "from": "2026-01-01", "to": "2026-01-31" }`.

| Primer | Odgovor |
| --- | --- |
| uspešno branje | 200 |
| uspešna sprememba | 204 |
| brez prijave | 401 |
| uslužbenec, administrator | 403 |
| nečlan, nesprejeto povabilo, neznana skupina | 404 |
| član, ki ni organizator (POST) | 403 |
| neveljaven vhod (AK-1) | 400 s slovenskim sporočilom |

- Datuma se sprejmeta kot niza in razčlenita z obstoječo metodo iz `Export.cs` (postane `internal`), da ima tudi napačna oblika naše sporočilo.
- Vhod se preveri pred transakcijo, članstvo in vloga organizatorja pa znotraj `MvpWrite.Run`.
- Ponovljena enaka zahteva ne spremeni ničesar; pri sočasnih spremembah velja zadnja uspešna.

## Backend

- Nova datoteka `Budgets.cs`: `internal static class Budgets` z `MapBudgets`; klic v `Program.cs` poleg ostalih `Map…`.
- Branje: skupina in nato `CONFIRMED` stroški v obdobju (samo kategorija in znesek).
- Seštevanje po kategorijah poteka v pomnilniku, ker SQLite (lokalni testi) ne zna seštevati `decimal`.
- `percent` je zaokrožen na eno decimalko, polovica navzgor.
- `GroupModel.cs`: lastnosti in natančnost zneska.

## Frontend

- Nova komponenta `Budget.tsx` (`BudgetPanel` z `groupId`, `organizer`, `revision`).
- Zastarel odgovor se zavrže; neuspela osvežitev ohrani prikazane podatke, uspešna počisti napako.
- Obrazec vidi samo organizator, šele ko so podatki naloženi.
- Imena kategorij: obstoječi `categories` iz `Community.tsx` kot lastnost komponente (brez krožnega uvoza).
- `Community.tsx`: `BudgetPanel` pod obveznostmi izbrane skupine.
- `api.ts` ostane nespremenjen.

## Testi

Nova datoteka `BudgetTests.cs`. Pomožne metode iz `ExportTests` postanejo `internal`; kategorijo test nastavi neposredno v bazi, ker se `CreateExpense` konča s `params`.

| Test | Kriteriji |
| --- | --- |
| `US11_Budget_counts_only_confirmed_expenses_in_period_by_category` | AK-2, AK-3, AK-5 |
| `US11_Budget_reports_excess_without_blocking` | AK-4 |
| `US11_Budget_rejects_invalid_input_and_keeps_previous` | AK-1 |
| `US11_Budget_is_changed_only_by_organizer` | AK-6, AK-7, ponovljena zahteva |
| `US11_Concurrent_budget_changes_stay_consistent` (samo PostgreSQL) | zapisane so vse tri vrednosti iste zahteve |

AK-8 preverim v brskalniku z MCP `playwright`, ker projekt nima testov komponent.

## Dokumentacija

- `README.md`: omemba proračuna in novo število testov.
- `AGENTS.md`: `Budgets.cs` in `Budget.tsx` v strukturi.
- `docs/03-podatkovni-model.md`: stolpci proračuna.

## Tveganja

- Migracije se v teku aplikacije izvedejo samo, če je `Seed:Enabled=true` (`Program.cs`). Pred združitvijo mora uporabnik preveriti to nastavitev na Azure, sicer zasloni skupin po namestitvi ne bodo delovali.
- Testi lokalno tečejo na SQLite; migracijo in sočasnost preverim še na PostgreSQL (začasen vsebnik), nato CI.
