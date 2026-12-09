import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ApiError, type MiniBankClient } from './api.js';
import { modelDescription } from './model.js';
import { budgetShape, ensurePeriod, groupId } from './schemas.js';

// Napaka zaledja postane rezultat orodja (isError), da jo agent prebere in se odzove.
async function run(action: () => Promise<unknown>) {
  try {
    const result = await action();
    return { content: [{ type: 'text' as const, text: JSON.stringify(result ?? { ok: true }, null, 2) }] };
  } catch (error) {
    const message = error instanceof ApiError || error instanceof Error ? error.message : 'Neznana napaka.';
    return { isError: true, content: [{ type: 'text' as const, text: message }] };
  }
}

export function createServer(client: MiniBankClient) {
  const server = new McpServer({ name: 'minibank', version: '1.0.0' });

  server.registerTool('list_groups', {
    title: 'Seznam skupin',
    description: 'Vrne skupine, v katerih je agent član ali povabljen: id, ime, ime organizatorja in status članstva '
      + '(ACTIVE, INVITED). Uporabi ga prvega, da dobiš groupId za druga orodja.',
    annotations: { readOnlyHint: true },
  }, () => run(() => client.get('/api/groups')));

  server.registerTool('get_group_budget', {
    title: 'Proračun skupine',
    description: 'Vrne proračun skupine (znesek, obdobje) in porabo potrjenih stroškov v obdobju: poraba, odstotek, '
      + 'preostanek, presežek in poraba po kategorijah. Če proračun ni določen, vrne budget: null. Znesek je niz z dvema decimalkama.',
    inputSchema: { groupId },
    annotations: { readOnlyHint: true },
  }, ({ groupId }) => run(() => client.get(`/api/groups/${groupId}/budget`)));

  server.registerTool('set_group_budget', {
    title: 'Določi proračun skupine',
    description: 'Določi ali spremeni proračun skupine; nova vrednost nadomesti prejšnjo (brisanja ni). '
      + 'Dovoljeno samo organizatorju skupine, sicer vrne napako 403. Prekoračitev proračuna ne ustavi stroškov. '
      + 'Po uspehu preberi stanje z get_group_budget.',
    inputSchema: budgetShape,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  }, ({ groupId, amount, from, to }) => run(async () => {
    ensurePeriod(from, to);
    await client.post(`/api/groups/${groupId}/budget`, { amount, from, to });
    return { ok: true, message: 'Proračun je shranjen.' };
  }));

  server.registerResource('model', 'minibank://model', {
    title: 'Model in pravila MiniBank',
    description: 'Entitete, pravila proračuna, zapis denarja in datumov ter pomen kod napak. Preberi pred uporabo orodij.',
    mimeType: 'text/markdown',
  }, uri => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: modelDescription }] }));

  return server;
}
