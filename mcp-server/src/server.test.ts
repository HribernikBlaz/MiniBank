import assert from 'node:assert/strict';
import { createServer as createHttp, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { MiniBankClient } from './api.js';
import { createServer } from './server.js';

const group = '3f2b8c1e-6a4d-4e0b-9d1a-0c5f7a2b9e11';

// Lažno zaledje: isti stik kot pravi API (CSRF, piškotek seje, 401 ob izteku seje).
let backend: Server;
let base = '';
let logins = 0;
let sessions = new Set<string>();
let budget: unknown = null;
let posts: { csrf?: string; body: unknown }[] = [];

const json = (response: import('node:http').ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) => {
  response.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  response.end(body === undefined ? undefined : JSON.stringify(body));
};
const read = async (request: IncomingMessage) => {
  let text = '';
  for await (const chunk of request)
    text += chunk;
  return text ? JSON.parse(text) : undefined;
};

before(async () => {
  backend = createHttp(async (request, response) => {
    const body = await read(request);
    const cookie = request.headers.cookie ?? '';
    if (request.url === '/api/auth/csrf')
      return json(response, 200, { token: 'zeton' });

    if (request.url === '/api/auth/login') {
      logins++;
      if (body.password !== 'geslo')
        return json(response, 401, { message: 'Prijava ni uspela' });

      const id = `s${logins}`;
      sessions.add(id);
      return json(response, 200, { role: 'CLIENT' }, { 'Set-Cookie': `MiniBank.Auth=${id}; path=/; httponly` });
    }

    const session = /MiniBank\.Auth=(\w+)/.exec(cookie)?.[1];
    if (!session || !sessions.has(session))
      return json(response, 401, { message: 'Seja je potekla' });

    if (request.method === 'POST')
      posts.push({ csrf: request.headers['x-csrf-token'] as string, body });

    if (request.url === '/api/groups')
      return json(response, 200, [{ id: group, name: 'Test', organizer: 'Agent', status: 'ACTIVE' }]);

    if (request.url === `/api/groups/${group}/budget` && request.method === 'GET')
      return json(response, 200, { budget });

    if (request.url === `/api/groups/${group}/budget`) {
      budget = { amount: body.amount, from: body.from, to: body.to };
      return json(response, 204);
    }

    json(response, 404, { message: 'Ni najdeno' });
  });
  await new Promise<void>(resolve => backend.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(backend.address() as AddressInfo).port}`;
});

after(() => backend.close());

async function connect(password = 'geslo') {
  logins = 0;
  sessions = new Set();
  budget = null;
  posts = [];
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(new MiniBankClient(base, 'agent@minibank.test', password)).connect(serverSide);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(clientSide);
  return client;
}

const text = (result: unknown) => (result as { content: { text: string }[] }).content[0].text;

test('strežnik ponuja 3 orodja in vir', async () => {
  const client = await connect();
  const names = (await client.listTools()).tools.map(tool => tool.name).sort();
  assert.deepEqual(names, ['get_group_budget', 'list_groups', 'set_group_budget']);
  const model = await client.readResource({ uri: 'minibank://model' });
  assert.match(JSON.stringify(model.contents[0]), /Pravila proračuna/);
});

test('branje in pisanje: prijava, CSRF žeton in shranjen proračun', async () => {
  const client = await connect();
  const groups = JSON.parse(text(await client.callTool({ name: 'list_groups', arguments: {} })));
  assert.equal(groups[0].id, group);

  const args = { groupId: group, amount: '300.00', from: '2026-01-01', to: '2026-01-31' };
  assert.equal((await client.callTool({ name: 'set_group_budget', arguments: args })).isError, undefined);
  assert.equal(posts[0].csrf, 'zeton');
  assert.deepEqual(JSON.parse(text(await client.callTool({ name: 'get_group_budget', arguments: { groupId: group } }))),
    { budget: { amount: '300.00', from: '2026-01-01', to: '2026-01-31' } });
  assert.equal(logins, 1);
});

test('sočasni klici se prijavijo enkrat', async () => {
  const client = await connect();
  await Promise.all([1, 2, 3].map(() => client.callTool({ name: 'list_groups', arguments: {} })));
  assert.equal(logins, 1);
});

test('potekla seja sproži eno novo prijavo in klic uspe', async () => {
  const client = await connect();
  await client.callTool({ name: 'list_groups', arguments: {} });
  sessions.clear();
  const result = await client.callTool({ name: 'list_groups', arguments: {} });
  assert.equal(result.isError, undefined);
  assert.equal(logins, 2);
});

test('neveljaven vhod ne doseže zaledja', async () => {
  const client = await connect();
  const bad = [
    { groupId: group, amount: '-5', from: '2026-01-01', to: '2026-01-31' },
    { groupId: group, amount: '10.00', from: '2026-02-01', to: '2026-01-31' },
  ];
  for (const arguments_ of bad) {
    const result = await client.callTool({ name: 'set_group_budget', arguments: arguments_ }).catch(() => ({ isError: true }));
    assert.equal(result.isError, true);
  }
  assert.equal(logins, 0);
  assert.equal(posts.length, 0);
});

test('napačno geslo agenta vrne razumljivo napako', async () => {
  const client = await connect('narobe');
  const result = await client.callTool({ name: 'list_groups', arguments: {} });
  assert.equal(result.isError, true);
  assert.match(text(result), /Prijava agenta ni uspela/);
});
