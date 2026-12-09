import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { MiniBankClient } from './api.js';
import { createServer } from './server.js';

// Poverilnice so samo v okoljskih spremenljivkah. Stdout je namenjen protokolu, zato izpisujemo na stderr.
const email = process.env.MINIBANK_AGENT_EMAIL;
const password = process.env.MINIBANK_AGENT_PASSWORD;
if (!email || !password) {
  console.error('Manjkata MINIBANK_AGENT_EMAIL in MINIBANK_AGENT_PASSWORD (glej mcp-server/README.md).');
  process.exit(1);
}

const base = (process.env.MINIBANK_URL || 'http://localhost:8080').replace(/\/+$/, '');
await createServer(new MiniBankClient(base, email, password)).connect(new StdioServerTransport());
