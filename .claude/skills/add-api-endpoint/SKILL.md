---
name: add-api-endpoint
description: Uporabi, ko dodajaš ali spreminjaš API končno točko v MiniBank (nova pot pod /api, nov GET ali POST, izvoz, nova akcija), vključno z integracijskimi testi in klicem iz frontenda.
---

# Dodajanje API končne točke

## 1. Pred pisanjem

- Preberi zgodbo v `docs/05-uporabniske-zgodbe.md` (ali `docs/specs/NNN-*/spec.md`) in pravila pravic v `docs/02-funkcionalnosti-in-obseg.md`.
- Zapiši si: pot, metodo, vlogo, kdo sme videti vir, vhode in njihove meje, odgovore (uspeh in napake).
- Če potrebuješ nov stolpec ali tabelo, se ustavi in vprašaj (migracije).

## 2. Backend

Upoštevaj »Slog in dobre prakse« iz `AGENTS.md` (npr. brez inline `if`).

1. Končno točko dodaj v datoteko področja. Za novo področje ustvari `internal static class <Področje>` z `Map<Področje>(this WebApplication app)` in klic dodaj v `Program.cs` **pred** `MapFallbackToFile`.
2. Skupina poti ima vlogo: `app.MapGroup("/api/…").RequireAuthorization(p => p.RequireRole("CLIENT"))`.
3. Uporabnika preberi z `Id(user)`. Nikoli ne zaupaj ID-ju uporabnika iz zahteve.
4. Dostop do vira: za skupine `Groups.IsMember(db, groupId, Id(user))`, sicer `Results.NotFound()`.

**Branje (GET):** `AsNoTracking()`, projekcija samo potrebnih polj (brez stanj in računov drugih), določen vrstni red.

**Pisanje (POST):** vhod preveri pred transakcijo, nato:

```csharp
return Run(db, async () =>
{
    if (!await HasAccess(db, user, "CLIENT"))
        return Results.Unauthorized();
    // preveri pravice in stanje, spremeni entitete; SaveChanges in commit naredi Run
    return Results.NoContent();
});
```

- Delegat se ob konfliktu **ponovi**, zato v njem ne delaj stranskih učinkov zunaj baze.
- CSRF za POST preveri `Program.cs`; ne dodajaj izjem.
- Prenos denarja gre skozi `Transfers.Create` in zahteva `Idempotency-Key`.
- Zneske sprejemaj z `Amount(...)`, vračaj z `Money(...)`. Napake z `Error(status, "slovensko sporočilo")`.

## 3. Testi (obvezno)

V `backend/MiniBank.Tests/`, ime `USnn_Kaj_se_preverja`. Predloga:

```csharp
[Fact]
public async Task US15_Export_is_limited_to_members()
{
    using var app = new BankFactory();
    using var client = app.Start();
    Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/…")).StatusCode);
    await app.Login(client); // privzeto "ana"; še: "empty" (drugi komitent), "employee", "admin"
    // uspeh, preveri vsebino, ne samo status
}
```

Pokrij vsak pogoj sprejema in najmanj:

- brez prijave → 401, napačna vloga → 403,
- tuj vir ali nečlan → 404,
- neveljaven vhod → 400, stanje v bazi nespremenjeno,
- uspešna pot z natančnimi vrednostmi,
- pri pisanju: ponovitev zahteve; sočasnost kot ločen test, ki brez `MINIBANK_TEST_POSTGRES` takoj konča.

## 4. Frontend

- JSON kliči prek `api<T>(path, body?, key?)` iz `api.ts`. `api()` vedno bere JSON; za prenos datoteke uporabi `apiFile(path)`.
- Ob uporabniški akciji: onemogoči gumb med zahtevo, napako pokaži z `role="alert"`, uspeh z `role="status"`.
- Pri nalaganju v `useEffect` zavrzi zastarel odgovor (zastavica kot v `Obligations.tsx`).

## 5. Zaključek

Poženi lint in teste iz `AGENTS.md`. Če je vmesnik spremenjen in app teče, ga preveri z MCP `playwright`. Posodobi README ali dokumentacijo, če se spremeni vedenje.
