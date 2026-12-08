# 002 – Naloge: skupinski proračun

Podlaga: [spec.md](spec.md), [plan.md](plan.md). Vrstni red je obvezen; naloga je končana, ko velja »Gotovo, ko«.

- [x] **T1 – Model in migracija.** Stolpci v `GroupModel.cs` in migracija `GroupBudget`.
  Gotovo, ko migracija samo doda tri stolpce in se rešitev prevede.
- [x] **T2 – Končni točki.** `Budgets.cs` (`MapBudgets`) in registracija v `Program.cs`. (AK-1–AK-7)
  Gotovo, ko se rešitev prevede in `dotnet format --verify-no-changes` uspe.
- [x] **T3 – Backend testi.** `BudgetTests.cs` s testi iz načrta; pomožne metode iz `ExportTests.cs` postanejo `internal`.
  Gotovo, ko `dotnet test` uspe.
- [x] **T4 – Vmesnik.** `Budget.tsx` in vključitev v `Community.tsx`. (AK-8)
  Gotovo, ko `npm run lint`, `npm test` in `npm run build` uspejo.
- [x] **T5 – Dokumentacija.** `README.md`, `AGENTS.md`, `docs/03-podatkovni-model.md`.
- [x] **T6 – Preverjanje.** Testi in migracije na PostgreSQL (začasen vsebnik); tok v brskalniku z MCP `playwright`: določitev, sprememba, presežek, napaka in pogled člana.
  Gotovo, ko so rezultati zapisani spodaj.

## Rezultat preverjanja (2026-12-08)

- 36 backend testov na SQLite in na PostgreSQL 17.6, 7 frontend testov; lint, `dotnet format` in gradnja uspejo.
- `dotnet ef database update` na prazni bazi PostgreSQL uspe. Nadgradnja baze z obstoječimi skupinami ni bila posebej preizkušena.
- MCP `playwright` na lokalni app z začasno bazo: brez proračuna; določitev (300 EUR); po potrditvi stroška 90 EUR poraba 30 %; sprememba na 50 EUR pokaže presežek 40 EUR; napačno obdobje prikaže sporočilo in pusti proračun; neuspela osvežitev ohrani podatke, naslednja uspešna počisti napako; član vidi porabo brez obrazca.
