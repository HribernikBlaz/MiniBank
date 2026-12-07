# 001 – Naloge: izvoz obračuna skupine

Podlaga: [spec.md](spec.md), [plan.md](plan.md). Vrstni red je obvezen; naloga je končana, ko velja »Gotovo, ko«.

- [ ] **T1 – Končna točka.** `Export.cs` (`MapExport`, preverjanje članstva in vhoda, poizvedba, zapis CSV) in registracija v `Program.cs`.
  Gotovo, ko se rešitev prevede in `dotnet format --verify-no-changes` uspe.
- [ ] **T2 – Backend testi.** `ExportTests.cs` s petimi testi iz načrta; pomožne metode v `MvpTests.cs` postanejo `internal`. (AK-1–AK-9)
  Gotovo, ko `dotnet test` uspe.
- [ ] **T3 – Prenos datoteke.** `apiFile()` v `api.ts`, skupna obravnava napak in test v `api.test.ts`.
  Gotovo, ko `npm test` uspe.
- [ ] **T4 – Vmesnik.** `Export.tsx` in vključitev v `Community.tsx`. (AK-10)
  Gotovo, ko `npm run lint` in `npm run build` uspeta.
- [ ] **T5 – Dokumentacija.** `README.md` (izvoz, število testov) in `AGENTS.md` (struktura).
- [ ] **T6 – Preverjanje.** Testi na PostgreSQL (začasen vsebnik) in migracije; tok izvoza v brskalniku z MCP `playwright`: uspešen prenos, vsebina datoteke in prikaz napake.
  Gotovo, ko so rezultati zapisani v opisu PR.
