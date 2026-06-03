# mcp-test-server

A local MCP (Model Context Protocol) server for testing MCP tool calls, transport behaviour, and Claude Code integration. Uses the **StreamableHTTP** transport — no SSE sessions needed; every POST is self-contained.

---

## Tools

| Tool | Description |
|---|---|
| `ping` | Responds with pong + server timestamp + uptime |
| `get_server_info` | Returns server metadata and list of all tools |
| `echo` | Returns the input message unchanged |
| `echo_json` | Returns any JSON object pretty-printed |
| `reverse_string` | Reverses a string character by character |
| `count_words` | Counts words, characters, and lines |
| `base64_encode` | Encodes UTF-8 text to Base64 |
| `base64_decode` | Decodes Base64 back to UTF-8 |
| `calculate` | Evaluates arithmetic expressions (`(3 + 4) * 2 ** 3`) |
| `generate_uuid` | Generates a cryptographically random UUID v4 |
| `timestamp` | Returns current time in ISO 8601, Unix ms/s, UTC, date, time |

---

## Quick start

```bash
npm install
node server.js
# → mcp-test-server listening on :3001
```

Set `PORT` to change the default:

```bash
PORT=8080 node server.js
```

---

## Test with curl

```bash
# Health check
curl http://localhost:3001/health

# Ping (empty params)
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ping","arguments":{}}}' | jq

# Echo
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"echo","arguments":{"message":"hello world"}}}' | jq

# Calculate
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"calculate","arguments":{"expression":"(3 + 4) * 2 ** 3"}}}' | jq

# Generate UUID
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"generate_uuid","arguments":{}}}' | jq

# List all available tools
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":5,"method":"tools/list","params":{}}' | jq
```

---

## Claude Code integration

Add to your project's `.mcp.json` (or `~/.claude/mcp.json` for global):

```json
{
  "mcpServers": {
    "mcp-test-server": {
      "type": "http",
      "url": "http://localhost:3001/mcp"
    }
  }
}
```

Then restart Claude Code — you will see the tools prefixed as `mcp__mcp-test-server__*`.

---

## Docker

```bash
# Build
docker build -t mcp-test-server .

# Run
docker run -p 3001:3001 mcp-test-server

# Run on a different port
docker run -p 8080:3001 -e PORT=3001 mcp-test-server
```

### Docker Compose

```yaml
services:
  mcp-test-server:
    build: .
    ports:
      - "3001:3001"
    restart: unless-stopped
```

---

## Project structure

```
mcp-test-server/
├── server.js       # MCP server + Express HTTP layer
├── package.json
├── Dockerfile
├── .mcp.json       # Claude Code MCP config example
└── README.md
```

---

## Dependencies

| Package | Purpose |
|---|---|
| `@modelcontextprotocol/sdk` | MCP server SDK (StreamableHTTP transport) |
| `express` | HTTP server |
| `zod` | Input schema validation |
