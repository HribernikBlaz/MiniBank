---
name: write-adr
description: Uporabi, ko je treba zapisati arhitekturno odločitev (ADR), npr. pri izbiri med več pristopi, novi odvisnosti, spremembi podatkovnega modela ali odstopanju od obstoječega ADR.
---

# Pisanje ADR

1. Preberi `docs/adr/README.md` in ADR-je, ki se dotikajo teme. Ne ponovi že sprejete odločitve.
2. Določi naslednjo zaporedno številko (štiri mesta). Datoteka: `docs/adr/NNNN-kratek-opis.md`, male črke, brez šumnikov.
3. Izhajaj iz `docs/adr/adr-template.md` in ohrani vse razdelke: kontekst in problem, alternative, odločitev z utemeljitvijo, posledice (pozitivne in negativne), povezave.
4. `status: proposed`, `date:` današnji datum. Status `accepted` nastavi šele uporabnik.
5. Navedi vsaj dve resnični alternativi in zakaj sta bili zavrnjeni. Opiši dejansko stanje kode, ne načrta, ki ga ni.
6. Dodaj vrstico v tabelo v `docs/adr/README.md`.
7. Sprejetega ADR ne prepisuj. Če ga nova odločitev nadomešča, to napiši v »Povezave« novega ADR in vprašaj, preden spremeniš status starega.
8. Preveri, da vse relativne povezave kažejo na obstoječe datoteke.
