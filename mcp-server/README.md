# MiniBank MCP strežnik

MCP strežnik, prek katerega kodirni agent (npr. Claude Code) **uporablja** aplikacijo MiniBank: bere skupine in skupinski proračun ter ga spreminja. Strežnik teče lokalno (stdio) in kliče obstoječi API zaledja. Z zaledjem se prijavi z ločenim računom agenta, ki ima vlogo komitenta (`CLIENT`), zato agent nima več pravic kot navaden uporabnik.

Uporabljen je uradni TypeScript SDK (`@modelcontextprotocol/sdk`), vhodi so preverjeni z `zod`.

## Zagon

Potrebujete Node.js 22.14 ali novejši in zagnano zaledje MiniBank (README v korenu, »Lokalni zagon«).

1. **Račun agenta.** Kot administrator (zaslon »Upravljanje dostopov«) ustvarite uporabnika z vlogo `CLIENT`, npr. `agent@minibank.test`, in geslom z vsaj 12 znaki. Če naj agent spreminja proračun, mora biti organizator skupine; skupino naj torej ustvari ta račun, ostali pa jo sprejmejo kot povabljeni člani.
2. **Okoljske spremenljivke** (vrednosti niso v repozitoriju):

   | Spremenljivka | Pomen |
   | --- | --- |
   | `MINIBANK_AGENT_EMAIL` | e-pošta računa agenta (obvezno) |
   | `MINIBANK_AGENT_PASSWORD` | geslo računa agenta (obvezno) |
   | `MINIBANK_URL` | naslov zaledja, privzeto `http://localhost:8080` |

   ```sh
   export MINIBANK_AGENT_EMAIL="agent@minibank.test" MINIBANK_AGENT_PASSWORD="…"        # bash
   ```

   ```powershell
   $env:MINIBANK_AGENT_EMAIL="agent@minibank.test"; $env:MINIBANK_AGENT_PASSWORD="…"    # PowerShell
   ```

3. **Gradnja:** `cd mcp-server`, `npm ci`, `npm run build`.
4. **Agent.** Strežnik je vpisan v [`.mcp.json`](../.mcp.json) kot `minibank`. Claude Code ga zažene sam, ko ga odobrite; spremenljivke mora imeti nastavljene v okolju, iz katerega je bil zagnan (po nastavitvi ga zaženite znova). Povezavo preverite z `/mcp`.

Ročni zagon (za preizkus): `npm start`. Strežnik komunicira prek stdin/stdout, zato sam ne izpiše ničesar; napake izpisuje na stderr.

## Orodja

Prijava in CSRF žeton sta samodejna. Ob izteku seje se strežnik enkrat znova prijavi.

| Orodje | Vrsta | Argumenti | Opis |
| --- | --- | --- | --- |
| `list_groups` | branje | / | Skupine agenta: `id`, `name`, `organizer`, `status`. |
| `get_group_budget` | branje | `groupId` (UUID) | Proračun, poraba potrjenih stroškov v obdobju, odstotek, preostanek, presežek in poraba po kategorijah. Brez proračuna `budget: null`. |
| `set_group_budget` | pisanje | `groupId` (UUID), `amount` (niz, npr. `"300.00"`), `from`, `to` (`LLLL-MM-DD`) | Določi ali spremeni proračun; samo organizator. |

Vhodi so preverjeni, preden gredo na API: znesek mora biti pozitiven niz z največ dvema decimalkama, datuma veljavna, konec ne pred začetkom, `groupId` UUID. Napaka (neveljaven vhod, 403 za člana, ki ni organizator, 404 za tujo skupino) se vrne kot rezultat orodja z `isError`, da jo agent prebere in se odzove.

## Viri

| URI | Vsebina |
| --- | --- |
| `minibank://model` | Entitete, pravila proračuna, zapis denarja in datumov, pomen kod napak. Agent ga prebere za kontekst pred uporabo orodij. |

## Primer uporabe z agentom

Naloga: *»Ali je skupina Poletna zabava prekoračila proračun? Če je, ga povečaj na 200 EUR za isto obdobje.«*

Agent opravi tri klice:

1. `list_groups` → `id` skupine.
2. `get_group_budget` → proračun 100,00 EUR, poraba 150,00 EUR, presežek 50,00 EUR.
3. `set_group_budget` z `amount: "200.00"` in istim obdobjem → »Proračun je shranjen.«

Nato preveri z `get_group_budget`: poraba 75 %, preostanek 50,00 EUR.

## Razvoj in testi

```sh
npm test    # tsc in node --test; zaledje je v testih lažno, resnično zaledje ni potrebno
```

Testi pokrivajo validacijo vhodov, prijavo in CSRF, eno prijavo pri sočasnih klicih, ponovno prijavo ob izteku seje, napake in seznam orodij ter virov prek `InMemoryTransport`.

## Varnost

- Geslo agenta je samo v okoljskih spremenljivkah; v `.mcp.json` so le sklici `${…}`.
- Agent ima pravice navadnega komitenta in vidi samo svoje skupine; administracije in uslužbenskih funkcij ne doseže.
- Strežnik ne omogoča nakazil ali brisanja; edino pisanje je proračun skupine.
- Račun lahko administrator kadar koli deaktivira (ali zamenja geslo), ne da bi to vplivalo na druge uporabnike.
