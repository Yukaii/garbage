import { describe, expect, test } from 'bun:test';
import { POST } from '../handler';

async function rpc(method: string, params: Record<string, unknown> = {}) {
  const res = await POST(
    new Request('https://mcp.example/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': '2025-11-25',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }),
  );
  const raw = await res.text();
  const payload = raw.includes('data: ') ? raw.split('\n').find(l => l.startsWith('data: '))!.slice(6) : raw;
  return { status: res.status, body: JSON.parse(payload) };
}

describe('MCP handler', () => {
  test('initialize advertises all 9 cities in instructions', async () => {
    const { status, body } = await rpc('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' },
    });
    expect(status).toBe(200);
    expect(body.result.instructions).toContain('9 Taiwan cities');
    expect(body.result.instructions).toContain('Keelung');
    expect(body.result.instructions).toContain('Yunlin');
  });

  test('list_cities returns compact text summary alongside structuredContent', async () => {
    const { status, body } = await rpc('tools/call', { name: 'list_cities', arguments: {} });
    expect(status).toBe(200);
    const { content, structuredContent } = body.result;
    expect(structuredContent.cities).toHaveLength(9);
    expect(content[0].text).toContain('9 supported cities');
    expect(content[0].text).not.toContain('{"cities"');
  });

  test('get_live_trucks rejects partial coordinates (lat without lng)', async () => {
    const { status, body } = await rpc('tools/call', {
      name: 'get_live_trucks',
      arguments: { city: 'taichung', lat: 24.16 },
    });
    expect(status).toBe(200);
    expect(body.result.isError).toBe(true);
    expect(body.result.content[0].text).toContain('both lat and lng');
  });
});
