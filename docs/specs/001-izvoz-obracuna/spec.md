# 001 – Izvoz obračuna skupine (US-15, F15)

Status: potrjen 2026-12-07.

## Zgodba

Kot član skupine želim izvoziti obračun stroškov, da shranim pregled dogovorov in plačil.

Viri: [US-15](../../05-uporabniske-zgodbe.md), [pravila F15](../../02-funkcionalnosti-in-obseg.md).

## Zahteve

### Vhod

- **Obdobje:** datum »od« in datum »do«, oba obvezna in vključena.
- **Presečni čas:** do kdaj se upoštevajo plačila. Če je prazen, velja trenutek izvoza.

### Vsebina

- Zajeti so stroški izbrane skupine s statusom `CONFIRMED` in datumom stroška v obdobju. Osnutki, čakajoči, sporni, preklicani in nadomeščeni predlogi niso zajeti.
- Ena vrstica je en udeleženec enega stroška, tudi plačnik in udeleženec z deležem 0.
- Stolpci: `Strošek`, `Datum`, `Plačnik`, `Udeleženec`, `Delež`, `Povrnjeno`, `Odprto`.
- `Povrnjeno` je znesek nakazil za to obveznost s statusom `EXECUTED`, izvedenih najpozneje ob presečnem času. Čakajoča, zavrnjena in neuspešna nakazila ne štejejo.
- `Odprto` je obveznost udeleženca do plačnika minus `Povrnjeno`. Plačnik in udeleženec z deležem 0 nimata obveznosti, zato je pri njiju 0.
- Presečni čas vpliva samo na plačila, ne na izbor stroškov.
- Vrstni red: datum stroška, naziv, nato udeleženec; enak izvoz da vedno enak vrstni red.

### Datoteka

- CSV v kodiranju UTF-8 z BOM, ločilo `;`, zneski z decimalno vejico in dvema decimalkama (odpre se neposredno v slovenskem Excelu).
- Datumi v obliki `LLLL-MM-DD`.
- Polja z ločilom, narekovajem ali prelomom vrstice so v narekovajih; narekovaj se podvoji.
- Besedilno polje, ki se začne z `=`, `+`, `-`, `@`, tabulatorjem ali prelomom vrstice, dobi predpono `'`, da se ne izvede kot formula.
- Ime datoteke: `obracun-<od>-<do>.csv`.

### Dostop in zasebnost

- Izvoz dobi samo komitent z aktivnim članstvom v skupini. Vsebuje deleže in povračila vseh udeležencev.
- Datoteka ne vsebuje bančnih stanj, številk računov, e-poštnih naslovov, internih ID-jev ali razlogov zavrnitve.

### Vmesnik

- V pogledu skupine je razdelek »Izvoz obračuna« z datumoma, neobveznim presečnim časom in gumbom »Izvozi CSV«.
- Med izvozom je gumb onemogočen. Napaka se izpiše v razdelku, drugi podatki na zaslonu ostanejo.

## Sprejemni kriteriji

| ID | Kriterij |
| --- | --- |
| AK-1 | Manjkajoč ali neveljaven datum, »od« po »do« ali presečni čas v prihodnosti vrnejo napako 400 brez datoteke. |
| AK-2 | Pri večerji za 90 EUR s tremi enakimi deleži ima izvoz tri vrstice z deležem 30,00; plačnik ima odprto 0,00, ostala po 30,00. |
| AK-3 | Pri dolgu 30 EUR izvoz s presečnim časom pred izvedbo plačila pokaže povrnjeno 0,00 in odprto 30,00, po izvedbi pa 30,00 in 0,00. |
| AK-4 | Nakazilo, ki čaka na odobritev (npr. 650 EUR), dolga ne zmanjša. Odobreno po presečnem času se prav tako ne upošteva. |
| AK-5 | Nepotrjen strošek in strošek zunaj obdobja nista v izvozu; prvi in zadnji dan obdobja sta vključena. |
| AK-6 | Prazno obdobje vrne datoteko samo z vrstico naslovov. |
| AK-7 | Brez prijave 401; uslužbenec in administrator 403; nečlan ali povabljenec, ki še ni sprejel, 404. |
| AK-8 | Šumniki, narekovaji, podpičja in vejice se ohranijo; naziv `=1+1` se zapiše kot besedilo. |
| AK-9 | Datoteka ne vsebuje stanj, številk računov ali e-poštnih naslovov. |
| AK-10 | Član v vmesniku izbere obdobje in prenese datoteko; napaka se prikaže s sporočilom. |

## Izven obsega

- Drugi formati (XLSX, PDF), pošiljanje po e-pošti, shranjevanje izvozov.
- Dostop nekdanjih članov (pride z US-14).
- Spremembe podatkovnega modela in migracije.

## Potrjene odločitve

1. **Ločilo `;` in decimalna vejica** namesto vejice po RFC 4180, ker slovenski Excel sicer odpre vse v enem stolpcu.
2. **Presečni čas je neobvezen** (prazno pomeni zdaj). Zgodba pravi, da ga član izbere; privzeta vrednost prepreči, da bi pravkar izvedeno plačilo izpadlo zaradi zaokroževanja na minuto.
3. **Član vidi povračila vseh udeležencev.** [Pravila](../../02-funkcionalnosti-in-obseg.md) članom dovolijo povzetek stanja poravnav, zaslon obveznosti pa zdaj kaže samo lastne.
