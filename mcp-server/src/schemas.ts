import { z } from 'zod';

export const groupId = z.uuid('ID skupine mora biti UUID (dobite ga z orodjem list_groups).')
  .describe('ID skupine (UUID) iz orodja list_groups.');

// Enaka pravila kot v API-ju (Amount): niz z največ dvema decimalkama, pika kot ločilo.
export const amount = z.string()
  .regex(/^\d{1,13}(\.\d{1,2})?$/, 'Znesek zapišite kot niz z največ dvema decimalkama, npr. "300.00".')
  .refine(value => Number(value) > 0, 'Znesek mora biti večji od 0.')
  .describe('Znesek proračuna v EUR kot niz, npr. "300.00".');

const date = (label: string) => z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} zapišite kot LLLL-MM-DD.`)
  .refine(value => {
    const parsed = new Date(`${value}T00:00:00Z`);
    // Datum, ki ga Date popravi (npr. 30. februar), ni veljaven.
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, `${label} ni veljaven datum.`);

export const budgetShape = {
  groupId,
  amount,
  from: date('Začetek obdobja').describe('Prvi dan obdobja (vključen), LLLL-MM-DD.'),
  to: date('Konec obdobja').describe('Zadnji dan obdobja (vključen), LLLL-MM-DD; ne pred začetkom.'),
};

// Niza v obliki LLLL-MM-DD se primerjata kot besedilo.
export function ensurePeriod(from: string, to: string) {
  if (to < from)
    throw new Error('Konec obdobja ne sme biti pred začetkom.');
}
