# 002 – Skupinski proračun (US-11, F11)

Status: potrjen 2026-12-08.

## Zgodba

Kot organizator želim spremljati porabo glede na proračun, da opazim prekoračitev načrtovanih stroškov.

Viri: [US-11](../../05-uporabniske-zgodbe.md), [pravila F11](../../02-funkcionalnosti-in-obseg.md).

## Zahteve

### Proračun

- Skupina ima največ en proračun: znesek v EUR, datum »od« in datum »do«. Vsi trije so obvezni.
- Znesek je pozitiven in ima največ dve decimalki.
- Datuma sta vključena v obdobje; »do« ne sme biti pred »od«. Obdobje je lahko v preteklosti ali prihodnosti.
- Določi in spremeni ga samo organizator. Nova vrednost nadomesti prejšnjo.

### Poraba

- Porabo sestavljajo stroški skupine s statusom `CONFIRMED` in datumom stroška v obdobju, vsak enkrat s celotnim zneskom.
- Osnutki, čakajoči, sporni, preklicani in nadomeščeni predlogi ter povračila ne štejejo.
- Prikazani so: proračun, obdobje, poraba, odstotek porabe, preostanek ali presežek in poraba po kategorijah.
- Odstotek je zaokrožen na eno decimalko in lahko preseže 100.
- Poraba se izračuna ob vsakem branju in se ne shranjuje.
- Prekoračitev je samo opozorilo in ne omeji stroškov ali nakazil.

### Dostop in zasebnost

- Proračun in porabo vidi komitent z aktivnim članstvom v skupini.
- Prikaz ne vsebuje bančnih stanj, računov ali deležev posameznikov.

### Vmesnik

- V pogledu skupine je razdelek »Proračun«. Če proračun ni določen, to sporoči.
- Organizator ima v njem obrazec z zneskom in datumoma, izpolnjen s trenutnimi vrednostmi.
- Prikaz se osveži skupaj s skupino (npr. po potrditvi stroška). Med shranjevanjem je gumb onemogočen.
- Napaka se izpiše v razdelku; neuspela osvežitev ne izbriše že prikazanih podatkov.

## Sprejemni kriteriji

| ID | Kriterij |
| --- | --- |
| AK-1 | Manjkajoč, ničeln ali negativen znesek, več kot dve decimalki, manjkajoč datum ali »do« pred »od« vrnejo napako 400; obstoječi proračun ostane nespremenjen. |
| AK-2 | Pri proračunu 300 EUR in potrjenih stroških 90 ter 60 EUR je poraba 150,00 EUR, 50 % in preostanek 150,00 EUR. |
| AK-3 | Nepotrjen strošek, strošek zunaj obdobja in povračilo ne spremenijo porabe; strošek na prvi ali zadnji dan obdobja šteje. |
| AK-4 | Pri porabi 320 EUR je prikazan presežek 20,00 EUR; nov strošek in nakazilo sta še vedno mogoča. |
| AK-5 | Poraba po kategorijah vsebuje samo kategorije s porabo; njihova vsota je enaka skupni porabi. |
| AK-6 | Brez prijave 401; uslužbenec in administrator 403; nečlan in povabljenec 404. |
| AK-7 | Član, ki ni organizator, proračun vidi, ob poskusu spremembe pa dobi 403. |
| AK-8 | Član vidi porabo v vmesniku, organizator pa proračun tudi določi in spremeni; napaka se prikaže s sporočilom. |

## Izven obsega

- Omejitve po kategorijah, več proračunov na skupino, zgodovina sprememb.
- Brisanje proračuna.
- Obvestila o prekoračitvi (US-13).

## Potrjene odločitve

1. **En proračun na skupino**, ki ga sprememba prepiše. Zgodba ne zahteva zgodovine ali več obdobij.
2. **Kategorije so samo razčlenitev porabe**, brez ločenih omejitev po kategorijah.
3. **Brisanje ni vključeno.** Organizator lahko proračun samo spremeni.
