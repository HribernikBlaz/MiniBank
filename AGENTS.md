# AGENTS.md

MiniBank je učna simulacija skupnostnega bančništva (EUR, izmišljeni podatki): .NET 10 minimal API, EF Core, PostgreSQL 17 in React 19 + TypeScript + Vite.

## Ukazi

Ukaze izvajaj v korenu repozitorija. `global.json` zahteva SDK 10.0.1xx. Če obstaja `.tools/dotnet`, ga daj na začetek PATH:

```sh
export DOTNET_ROOT="$PWD/.tools/dotnet" PATH="$PWD/.tools/dotnet:$PATH"        # bash
```

```powershell
$env:DOTNET_ROOT="$PWD\.tools\dotnet"; $env:PATH="$env:DOTNET_ROOT;$env:PATH"  # PowerShell
```

| Namen | Backend | Frontend (v `frontend/`) |
| --- | --- | --- |
| Namestitev | `dotnet tool restore`, `dotnet restore --locked-mode --configfile NuGet.Config` | `npm ci` |
| Zagon | `docker compose up -d db`, `dotnet run --project backend/MiniBank.Api --launch-profile Development` | `npm run dev` |
| Lint | `dotnet format MiniBank.slnx --verify-no-changes --no-restore` | `npm run lint` |
| Popravi slog | `dotnet format MiniBank.slnx --no-restore` | `npx eslint --fix .` |
| Testi | `dotnet test` | `npm test` |
| E2E testi | | `npm run test:e2e` (app mora teči, glej spodaj) |
| Gradnja in tipi | `dotnet build` | `npm run build` |

- API teče na `localhost:8080`, Vite na `localhost:5173` (proxy za `/api`).
- Pred prvim zagonom mora uporabnik nastaviti `.env` in user-secrets (README, »Lokalni zagon«). Teh vrednosti ne beri in ne ugibaj.
- Testi privzeto tečejo na SQLite. Testi sočasnosti se preverijo samo na PostgreSQL (`MINIBANK_TEST_POSTGRES`), kar naredi CI.

## Struktura

- `backend/MiniBank.Api/`: `Program.cs` (nastavitve, prijava, računi), po ena datoteka na področje (`Transfers.cs`, `Groups.cs`, `Expenses.cs`, `Obligations.cs`, `Export.cs`, `Budgets.cs`, `Administration.cs`), skupna logika pisanja v `MvpWrite.cs`, model v `Data.cs` in `GroupModel.cs`, `Migrations/`.
- `backend/MiniBank.Tests/`: integracijski testi API prek `BankFactory` (v `AcceptanceTests.cs`).
- `frontend/src/`: `main.tsx` (prijava, pregled), `Banking.tsx`, `Community.tsx`, `Obligations.tsx`, `Export.tsx`, `Budget.tsx`, `Administration.tsx`, `api.ts` (edini dostop do API). Testi so `*.test.ts`.
- `frontend/e2e/`: Playwright testi glavnih tokov (`*.e2e.ts`) in skupni koraki (`helpers.ts`).
- `mcp-server/`: MCP strežnik (TypeScript), ki prek API-ja daje agentu orodja in vir. Gradnja in testi: `npm ci`, `npm test` v `mcp-server/` (lint ni nastavljen, tipe preveri `tsc`). Geslo računa agenta je samo v okoljskih spremenljivkah (`mcp-server/README.md`).
- `.github/workflows/ci-cd.yml`: lint, build, test, e2e in megalinter (ob PR), deploy na Azure.
- `.github/workflows/agent-scan.yml`: Snyk Agent Scan ob spremembi skillov, `.claude/` ali konfiguracije MCP.
- `.github/agent-loop/`, `.github/workflows/agent-loop.yml`, `merge-policy.yml`: pregled, popravki in pravila združevanja za PR agenta. Testi: `node --test .github/agent-loop/*.test.mjs`. Občutljive datoteke našteva `.github/CODEOWNERS`.
- `.mega-linter.yml`, `.jscpd.json`, `.semgrep/`, `backend/CodeMetricsConfig.txt`: analiza kode ob PR. Najdeno napako popravi v kodi; pravila ali praga ne omili brez potrditve uporabnika.

## Dokumentacija in kdaj jo prebrati

| Datoteka | Preberi, preden |
| --- | --- |
| `docs/05-uporabniske-zgodbe.md` | spreminjaš vedenje; pogoji sprejema so merilo |
| `docs/02-funkcionalnosti-in-obseg.md` | se dotakneš pravic, zasebnosti, denarja ali stanj |
| `docs/03-podatkovni-model.md` | spreminjaš entitete ali poizvedbe |
| `docs/adr/README.md` in ustrezni ADR | spreminjaš arhitekturo ali sprejmeš novo odločitev |
| `docs/06-wireframes.md`, `docs/wireframes/` | dodajaš ali spreminjaš zaslon |
| `docs/specs/NNN-ime/` | delaš na funkcionalnosti s specifikacijo |

Dokumentacija je delno nastala pred kodo. Pri neskladju velja koda, neskladje pa sporoči:

- Vlogi sta v kodi `CLIENT` in `EMPLOYEE` (dokumenti pišejo `CUSTOMER` in `CLERK`). Administrator je `ADMIN`.
- ADR 0008 opisuje zaklepe vrstic; koda uporablja `Serializable` transakcije s ponovitvami (`MvpWrite.Run`).

## Konvencije

- Koda (tipi, metode, spremenljivke) je v angleščini. Sporočila uporabniku, komentarji in dokumentacija so v slovenščini.
- C#: 4 presledki, file-scoped namespace, `internal static class` z razširitveno metodo `Map<Področje>`, vhodni podatki kot `record`. Statusi so konstante z vrednostmi `UPPER_SNAKE_CASE`.
- Napake vrača `MvpWrite.Error(status, sporočilo)`. Tuj ali neobstoječ vir vrne 404.
- Denar je `decimal`, v JSON pa niz z dvema decimalkama (`Money`, `Amount`). Nikoli `float` ali `double`.
- Vsako spreminjanje podatkov teče v `MvpWrite.Run` in znotraj preveri `HasAccess`. Prenosi denarja zahtevajo `Idempotency-Key`.
- TypeScript: 2 presledka, enojni narekovaji, funkcijske komponente v `PascalCase`, API klici samo prek `api.ts` (`api()`, za datoteke `apiFile()`).
- Testi se imenujejo po zgodbi ali vedenju, npr. `US15_Export_is_limited_to_members`.
- Veje: `feat/…`, `fix/…`, `docs/…`, `ci/…`. Commiti: `tip: opis v slovenščini`.
- Nova odvisnost zahteva potrditev uporabnika; po njej posodobi lock datoteko.

## Slog in dobre prakse

Velja za novo in spremenjeno kodo. Obstoječe kode zaradi sloga ne preoblikuj.

- **Brez inline `if`.** Telo je vedno v naslednji vrstici, zamaknjeno za eno raven (presledki po `.editorconfig`). Enako velja za primere v dokumentaciji in skillih.
  ```csharp
  if (!await Groups.IsMember(db, groupId, owner))
      return Results.NotFound();
  ```
- Korake znotraj funkcije loči s prazno vrstico; kar sodi k istemu koraku, naj stoji skupaj.
- Komentar je kratek (ena vrstica) in pove, zakaj.
- Uporabi obstoječe pomožne funkcije, sporočila in vzorce sosednje kode; ne podvajaj pravil in poti.
- Brez abstrakcij, možnosti ali kode »za kasneje«, ki je zgodba ne zahteva.
- Vhode preveri na meji (API). Neuspela zahteva ne sme pustiti delno spremenjenih podatkov.
- V vmesniku zavrzi zastarel odgovor, onemogoči gumb med zahtevo in stanje počisti na vseh izidih. Neuspela osvežitev ne izbriše že prikazanih podatkov.
- Sporočila uporabniku naj trdijo samo to, kar koda res ve.
- Ko popraviš napako, preišči enak vzorec drugod.

## Pred oddajo spremembe (obvezno)

1. Poženi lint za backend in frontend.
2. Poženi `dotnet test`, `npm test` in `npm run build`.
3. Poročaj dejanske rezultate. Če česa nisi mogel pognati, to napiši.

Hook po urejanju (`.claude/hooks/format.mjs`) popravi samo urejeno datoteko in ne nadomesti teh korakov.

## Preverjanje na PostgreSQL in v brskalniku (brez skrivnosti)

Ne uporabljaj uporabnikovega `.env` in user-secrets. Zaženi začasno bazo (Docker Desktop zažene uporabnik):

```sh
docker run -d --name minibank-verify -p 127.0.0.1:55432:5432 -e POSTGRES_USER=minibank -e POSTGRES_PASSWORD=verify-local-only -e POSTGRES_DB=minibank postgres:17.6
until docker exec minibank-verify pg_isready -h 127.0.0.1 -U minibank; do sleep 1; done
export MINIBANK_TEST_POSTGRES="Host=127.0.0.1;Port=55432;Database=minibank;Username=minibank;Password=verify-local-only"
dotnet test
```

Za app v isti lupini nastavi spremenljivke, ki preglasijo user-secrets, nato jo zaženi v ozadju skupaj z `npm run dev`:

```sh
export ConnectionStrings__MiniBank="$MINIBANK_TEST_POSTGRES" Seed__Enabled=true Seed__Password="verify-geslo-12345"
dotnet run --project backend/MiniBank.Api --launch-profile Development
```

- Prazna baza dobi migracije in uporabnike `ana@`, `bor@`, `cene@minibank.test` z zgornjim geslom.
- E2E testi pričakujejo zgornje geslo in višja stanja: `docker exec minibank-verify psql -U minibank -c 'UPDATE "Accounts" SET "Balance" = 10000'`, nato v `frontend/` `npx playwright install chromium` in `npm run test:e2e`. Teste poženi samo na začasni bazi.
- Tudi `dotnet ef migrations add` zaženi z začasnim `ConnectionStrings__MiniBank`.
- Na koncu ustavi oba strežnika in `docker rm -f minibank-verify`. Preveri, da port 5173 ni ostal zaseden (proces Vite lahko preživi ustavitev naloge).

## Brez izrecne potrditve uporabnika ne spreminjaj

- `backend/MiniBank.Api/Migrations/` (obstoječih migracij nikoli ne urejaj; novo ustvari samo po potrditvi)
- `.github/workflows/`
- `compose.yaml`, `global.json`, `NuGet.Config`, `dotnet-tools.json`, `.env*`, `Properties/launchSettings.json`
- `.claude/settings.json`, `.claude/hooks/`, `.mcp.json`
- `docs/adr/` s statusom `accepted` (spremembo zapiši kot nov ADR)

Prav tako samo po potrditvi: `git commit`, `git push`, odpiranje ali združevanje PR. Nikoli ne delaj neposredno na `main`.

Repozitorij je fork. Push in PR gresta samo v `hribernik-rirs/MiniBank` (`gh pr create --repo hribernik-rirs/MiniBank --base main`), nikoli v izvorni `JakaM1/MiniBank`.

## Git in pull request

1. Delaj v ločeni veji iz posodobljenega `main` (`docs/07-razvojni-postopek.md`).
2. En commit je en zaključen korak (`tip: opis v slovenščini`). Pri funkcionalnosti so `spec.md`, `plan.md`, `tasks.md` in implementacija ločeni commiti, v tem vrstnem redu.
3. Pred commitom preglej `git status` in `git diff`; datoteke dodajaj poimensko, nikoli skrivnosti.
4. `spec.md` in `plan.md` pregleda uporabnik, preden nadaljuješ.
5. PR sledi `.github/pull_request_template.md`. Pri delu z agentom dodaj: orodje in model, število uporabnikovih popravkov in ročnih posegov, kaj je bilo zaradi njih dodano v `AGENTS.md` ali skille ter kako je bil uporabljen skill.
6. Cevovod mora biti zelen. PR pregleda in združi uporabnik.

## Samodejna zanka (Pullfrog)

Velja samo, kadar te zažene omemba `@pullfrog` ali workflow `agent-loop.yml`. Omemba na issue šteje kot potrditev za vejo, commite, push in en PR; vmesnih potrditev ne čakaj. Druge omejitve ostanejo v veljavi.

Najprej preberi tip (Issue Type) in oznake issue, nato izberi pristop:

| Issue | Pristop |
| --- | --- |
| Bug ali Task, `size:small` | Omejena sprememba brez preurejanja okolice. Pri napaki najprej test, ki jo pokaže. Poženi ustrezne teste in lint. |
| Bug ali Task, `size:large` | Pred kodo v opis PR zapiši načrt: koraki, prizadete datoteke in kaj je treba po spremembi preveriti. Nato izvedi in vse našteto preveri. |
| Feature, `size:small` | V `docs/specs/NNN-ime/` kratki `spec.md`, `plan.md` in `tasks.md` (skupaj do ene strani), nato implementacija. |
| Feature, `size:large` | Polni `spec.md`, `plan.md` in `tasks.md` po zgledu obstoječih specifikacij, nato implementacija. |

- Če tip ali natanko ena oznaka `size:` manjka, kode ne piši. V komentarju povej, kaj manjka, in končaj.
- Če issue ni dovolj jasen ali nasprotuje dokumentaciji, vprašaj v komentarju in ne ugibaj.
- En issue je en PR v `main`. Opis PR vsebuje `Closes #številka`, opravljena preverjanja in česa nisi mogel preveriti.
- Datoteke iz `.github/CODEOWNERS` spremeni samo, če issue to izrecno zahteva. Tak PR vedno potrdi človek.
- Ob popravku popravi samo navedene težave na isti veji. Zanka dovoli največ 3 popravke, nato doda `needs-human`.
- PR ne potrjuj, ne združuj in ne spreminjaj oznak ali tipa issue.

## Varnostne omejitve (`.claude/settings.json`)

- **Prepovedano:** branje in urejanje `.env`, zasebnih ključev (`*.pem`, `*.key`, `*.pfx`, `*.p12`), `secrets.json`, mape user-secrets in `~/.ssh`; `rm -rf` in rekurzivni `Remove-Item`; `git push --force`, `git reset --hard`, `git clean`; brisanje baze (`dotnet ef database drop`, `docker compose down -v`); izpis GitHub tokena.
- **Zahteva potrditev:** `git commit`, `git push`, `dotnet ef`, urejanje zgoraj naštetih zaščitenih datotek.
- Pravila primerjajo besedilo ukaza in niso peskovnik. Ne obhajaj jih s skriptami ali drugačnim zapisom ukaza.

## Orodja

- Skilli v `.claude/skills/`: `add-api-endpoint` (nova ali spremenjena končna točka), `write-adr` (arhitekturna odločitev) in `check-compliance` (skladnost združenega PR s specifikacijami in ADR).
- GitHub CLI, če obstaja prenosna različica: `.tools/gh/bin/gh` z `GH_CONFIG_DIR=<koren>/.tools/gh-config`.
- MCP `playwright` (`.mcp.json`): preverjanje vmesnika v brskalniku, ko app teče. Uporabljaj samo na `localhost`.
- MCP `minibank` (`.mcp.json`, `mcp-server/`): `list_groups`, `get_group_budget`, `set_group_budget` in vir `minibank://model`. Pred prvo rabo je treba zgraditi strežnik (`npm run build`). Ne zahtevaj ali beri `MINIBANK_AGENT_PASSWORD`; če orodja ne delujejo, to sporoči. Orodje za pisanje uporabi samo, ko uporabnik to zahteva.
