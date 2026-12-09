// Vir minibank://model: povzetek modela in pravil, ki jih agent potrebuje za pravilno rabo orodij.
export const modelDescription = `# MiniBank: model in pravila za agenta

MiniBank je učna simulacija skupnostnega bančništva (EUR, izmišljeni podatki). Agent dela kot navaden komitent (vloga CLIENT): ne vidi administracije in uslužbenskih funkcij.

## Entitete

- **Skupina**: ime, organizator (en komitent), člani. Članstvo ima status INVITED, ACTIVE ali DECLINED; vidno je samo ACTIVE članom.
- **Strošek skupine**: naziv, kategorija (FOOD, TRANSPORT, ACCOMMODATION, HOUSEHOLD, OTHER), datum, znesek, plačnik, deleži udeležencev. Status: DRAFT, PENDING_CONFIRMATION, DISPUTED, CONFIRMED, CANCELLED, SUPERSEDED.
- **Proračun skupine**: največ en na skupino (znesek, obdobje od–do, oba dneva vključena). Nova vrednost nadomesti prejšnjo; brisanja ni.

## Pravila proračuna

- Porabo sestavljajo samo stroški v statusu CONFIRMED z datumom v obdobju. Osnutki, čakajoči, sporni, preklicani in povračila ne štejejo.
- Poraba se izračuna ob vsakem branju. Odstotek je zaokrožen na eno decimalko in lahko preseže 100.
- Prekoračitev je samo opozorilo (polje exceeded > 0); stroškov ne ustavi.
- Proračun lahko določi ali spremeni samo organizator skupine. Vidijo ga vsi aktivni člani.

## Zapis podatkov

- Denar je niz z natanko dvema decimalkama ("300.00"), pika kot ločilo. Nikoli število.
- Datumi so v obliki LLLL-MM-DD.
- Napake imajo slovensko sporočilo. Pomen kod: 400 neveljaven vhod, 401 seja ni veljavna, 403 dejanje ni dovoljeno (npr. član, ki ni organizator, spreminja proračun), 404 skupina ne obstaja ali agent ni njen član.

## Orodja strežnika

- list_groups: skupine agenta (branje).
- get_group_budget: proračun, poraba, odstotek in presežek (branje).
- set_group_budget: določi ali spremeni proračun (pisanje; samo organizator).
`;
