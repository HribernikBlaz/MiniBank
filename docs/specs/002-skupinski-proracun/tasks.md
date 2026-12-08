# 002 – Naloge: skupinski proračun

Podlaga: [spec.md](spec.md), [plan.md](plan.md). Vrstni red je obvezen; naloga je končana, ko velja »Gotovo, ko«.

- [ ] **T1 – Model in migracija.** Stolpci v `GroupModel.cs` in migracija `GroupBudget`.
  Gotovo, ko migracija samo doda tri stolpce in se rešitev prevede.
- [ ] **T2 – Končni točki.** `Budgets.cs` (`MapBudgets`) in registracija v `Program.cs`. (AK-1–AK-7)
  Gotovo, ko se rešitev prevede in `dotnet format --verify-no-changes` uspe.
- [ ] **T3 – Backend testi.** `BudgetTests.cs` s testi iz načrta; pomožne metode iz `ExportTests.cs` postanejo `internal`.
  Gotovo, ko `dotnet test` uspe.
- [ ] **T4 – Vmesnik.** `Budget.tsx` in vključitev v `Community.tsx`. (AK-8)
  Gotovo, ko `npm run lint`, `npm test` in `npm run build` uspejo.
- [ ] **T5 – Dokumentacija.** `README.md`, `AGENTS.md`, `docs/03-podatkovni-model.md`.
- [ ] **T6 – Preverjanje.** Testi in migracije na PostgreSQL (začasen vsebnik); tok v brskalniku z MCP `playwright`: določitev, sprememba, presežek, napaka in pogled člana.
  Gotovo, ko so rezultati zapisani spodaj.
