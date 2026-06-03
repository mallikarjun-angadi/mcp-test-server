import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { randomUUID } from 'crypto';
import { z } from 'zod';

const app = express();
app.use(express.json());

const SERVER_START_TIME = new Date();

function buildServer() {
  const server = new McpServer({ name: 'mcp-test-server', version: '1.0.0' });

  // ── Basic connectivity ────────────────────────────────────────────────────

  server.tool(
    'ping',
    'Responds with pong and the current server timestamp — useful for testing connectivity',
    {},
    async () => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            pong: true,
            timestamp: new Date().toISOString(),
            uptime_seconds: Math.round((Date.now() - SERVER_START_TIME.getTime()) / 1000),
          }),
        },
      ],
    }),
  );

  server.tool(
    'get_server_info',
    'Returns metadata about this MCP server',
    {},
    async () => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            name: 'mcp-test-server',
            version: '1.0.0',
            transport: 'StreamableHTTP',
            started_at: SERVER_START_TIME.toISOString(),
            uptime_seconds: Math.round((Date.now() - SERVER_START_TIME.getTime()) / 1000),
            tools: [
              'ping',
              'get_server_info',
              'echo',
              'echo_json',
              'reverse_string',
              'count_words',
              'calculate',
              'generate_uuid',
              'timestamp',
              'base64_encode',
              'base64_decode',
            ],
          }),
        },
      ],
    }),
  );

  // ── Echo / reflection ─────────────────────────────────────────────────────

  server.tool(
    'echo',
    'Returns whatever message it receives — good for verifying tool calls work end-to-end',
    { message: z.string().describe('The message to echo back') },
    async ({ message }) => ({
      content: [{ type: 'text', text: `Echo: ${message}` }],
    }),
  );

  server.tool(
    'echo_json',
    'Returns the input object as formatted JSON',
    { payload: z.record(z.unknown()).describe('Any JSON object to echo back') },
    async ({ payload }) => ({
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    }),
  );

  // ── String utilities ──────────────────────────────────────────────────────

  server.tool(
    'reverse_string',
    'Returns the input string reversed character by character',
    { text: z.string().describe('The string to reverse') },
    async ({ text }) => ({
      content: [{ type: 'text', text: text.split('').reverse().join('') }],
    }),
  );

  server.tool(
    'count_words',
    'Counts words, characters, and lines in the given text',
    { text: z.string().describe('The text to analyse') },
    async ({ text }) => ({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            words: text.trim() === '' ? 0 : text.trim().split(/\s+/).length,
            characters: text.length,
            characters_no_spaces: text.replace(/\s/g, '').length,
            lines: text.split('\n').length,
          }),
        },
      ],
    }),
  );

  // ── Encoding ──────────────────────────────────────────────────────────────

  server.tool(
    'base64_encode',
    'Encodes a UTF-8 string to Base64',
    { text: z.string().describe('The plain-text string to encode') },
    async ({ text }) => ({
      content: [{ type: 'text', text: Buffer.from(text, 'utf8').toString('base64') }],
    }),
  );

  server.tool(
    'base64_decode',
    'Decodes a Base64 string back to UTF-8',
    { encoded: z.string().describe('The Base64 string to decode') },
    async ({ encoded }) => {
      try {
        const decoded = Buffer.from(encoded, 'base64').toString('utf8');
        return { content: [{ type: 'text', text: decoded }] };
      } catch {
        return { content: [{ type: 'text', text: 'Error: invalid Base64 input' }], isError: true };
      }
    },
  );

  // ── Numbers ───────────────────────────────────────────────────────────────

  server.tool(
    'calculate',
    'Evaluates a simple arithmetic expression — supports +, -, *, /, ** and parentheses',
    { expression: z.string().describe('e.g. "(3 + 4) * 2 ** 3"') },
    async ({ expression }) => {
      // Only allow numeric expressions (no code injection)
      if (!/^[\d\s+\-*/().%**]+$/.test(expression)) {
        return {
          content: [{ type: 'text', text: 'Error: only numeric expressions are allowed' }],
          isError: true,
        };
      }
      try {
        // eslint-disable-next-line no-new-func
        const result = Function(`"use strict"; return (${expression})`)();
        return { content: [{ type: 'text', text: String(result) }] };
      } catch {
        return { content: [{ type: 'text', text: 'Error: invalid expression' }], isError: true };
      }
    },
  );

  // ── Randomness / time ─────────────────────────────────────────────────────

  server.tool(
    'generate_uuid',
    'Generates a cryptographically random UUID v4',
    {},
    async () => ({
      content: [{ type: 'text', text: randomUUID() }],
    }),
  );

  server.tool(
    'timestamp',
    'Returns the current date and time in multiple formats',
    {},
    async () => {
      const now = new Date();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              iso8601: now.toISOString(),
              unix_ms: now.getTime(),
              unix_s: Math.floor(now.getTime() / 1000),
              utc: now.toUTCString(),
              date: now.toISOString().split('T')[0],
              time_utc: now.toISOString().split('T')[1].replace('Z', ''),
            }),
          },
        ],
      };
    },
  );

  return server;
}

// ── HTTP endpoints ────────────────────────────────────────────────────────────

// Stateless: each POST creates a fresh server+transport pair
app.post('/mcp', async (req, res) => {
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  const server = buildServer();
  res.on('close', () => transport.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.get('/health', (_req, res) =>
  res.json({
    status: 'ok',
    service: 'mcp-test-server',
    uptime_seconds: Math.round((Date.now() - SERVER_START_TIME.getTime()) / 1000),
  }),
);

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`mcp-test-server listening on :${PORT}`);
  console.log(`  MCP endpoint  → http://localhost:${PORT}/mcp`);
  console.log(`  Health check  → http://localhost:${PORT}/health`);
});
