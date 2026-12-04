import { describe, it, expect, vi } from 'vitest';
import { GraphiteAI, ChatClient, cleanResponse, detectImageMimeType, validateGraphite, GRAPHITE_SYSTEM_PROMPT } from './index';

function stubClient(replies: string[], usage?: { prompt_tokens: number; completion_tokens: number; total_tokens?: number }) {
  const create = vi.fn(async (_body: any) => ({
    choices: [{ message: { content: replies.shift() ?? '' } }],
    usage
  }));
  const client: ChatClient = { chat: { completions: { create } } };
  return { client, create };
}

describe('cleanResponse', () => {
  it('extracts source from a fenced block surrounded by chatter', () => {
    expect(cleanResponse('Here you go:\n```graphite\na -> b\n```\nEnjoy!')).toBe('a -> b');
  });

  it('strips bare fences', () => {
    expect(cleanResponse('```\nflowchart { a -> b }\n```')).toBe('flowchart { a -> b }');
  });

  it('keeps plain source untouched', () => {
    expect(cleanResponse('  a -> b  ')).toBe('a -> b');
  });
});

describe('detectImageMimeType', () => {
  it('detects common image formats', () => {
    expect(detectImageMimeType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(detectImageMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageMimeType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe('image/gif');
    expect(detectImageMimeType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe('image/webp');
    expect(detectImageMimeType(new Uint8Array([1, 2, 3]))).toBeUndefined();
  });
});

describe('validateGraphite', () => {
  it('returns no errors for valid source', () => {
    expect(validateGraphite('a -> b')).toEqual([]);
  });

  it('returns positioned errors for invalid source', () => {
    const errors = validateGraphite('erd {\n users {');
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('GraphiteAI', () => {
  it('generates a diagram with the system prompt and user request', async () => {
    const { client, create } = stubClient(['```\nflowchart { a -> b }\n```']);
    const ai = new GraphiteAI({ apiKey: 'test', client, model: 'test-model' });

    const source = await ai.generateDiagram('a simple pipeline');

    expect(source).toBe('flowchart { a -> b }');
    const body = create.mock.calls[0][0];
    expect(body.model).toBe('test-model');
    expect(body.messages[0]).toEqual({ role: 'system', content: GRAPHITE_SYSTEM_PROMPT });
    expect(body.messages[1].content).toContain('a simple pipeline');
  });

  it('honours a requested diagram type', async () => {
    const { client, create } = stubClient(['sequence { a -> b : "hi" }']);
    const ai = new GraphiteAI({ apiKey: 'test', client });
    await ai.generate('login', { diagramType: 'sequence' });
    expect(create.mock.calls[0][0].messages[1].content).toContain('"sequence" diagram');
  });

  it('repairs invalid output using parser errors', async () => {
    const { client, create } = stubClient(['erd { users {', 'erd { users { pk id: integer } }']);
    const ai = new GraphiteAI({ apiKey: 'test', client });

    const result = await ai.generate('users table');

    expect(result.valid).toBe(true);
    expect(result.repairs).toBe(1);
    expect(result.source).toBe('erd { users { pk id: integer } }');
    const repairRequest = create.mock.calls[1][0].messages[1].content;
    expect(repairRequest).toContain('Fix the following Graphite diagram source');
    expect(repairRequest).toContain('erd { users {');
  });

  it('gives up after maxRepairAttempts and reports errors', async () => {
    const { client, create } = stubClient(['a ->', 'a ->', 'a ->']);
    const ai = new GraphiteAI({ apiKey: 'test', client, maxRepairAttempts: 2 });

    const result = await ai.generate('broken');

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it('skips repair when validation is disabled', async () => {
    const { client, create } = stubClient(['a ->']);
    const ai = new GraphiteAI({ apiKey: 'test', client });
    const result = await ai.generate('x', { validate: false });
    expect(result.valid).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('fixDiagram sends source and error', async () => {
    const { client, create } = stubClient(['a -> b']);
    const ai = new GraphiteAI({ apiKey: 'test', client });
    expect(await ai.fixDiagram('a ->', 'unexpected EOF')).toBe('a -> b');
    expect(create.mock.calls[0][0].messages[1].content).toContain('unexpected EOF');
  });

  describe('imageToDiagram', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

    it('sends the image as a data URI to the vision model', async () => {
      const { client, create } = stubClient(['flowchart { idea -> sketch }']);
      const ai = new GraphiteAI({ apiKey: 'test', client, model: 'text', visionModel: 'vision' });

      const result = await ai.imageToDiagram(png, { hint: 'whiteboard from standup' });

      expect(result).toMatchObject({ source: 'flowchart { idea -> sketch }', valid: true, repairs: 0 });
      const body = create.mock.calls[0][0];
      expect(body.model).toBe('vision');
      const content = body.messages[1].content;
      expect(content[0].type).toBe('text');
      expect(content[0].text).toContain('whiteboard from standup');
      expect(content[1].image_url.url).toBe(`data:image/png;base64,${Buffer.from(png).toString('base64')}`);
    });

    it('passes URLs through untouched', async () => {
      const { client, create } = stubClient(['a -> b']);
      const ai = new GraphiteAI({ apiKey: 'test', client });
      await ai.imageToDiagram('https://example.com/sketch.jpg');
      expect(create.mock.calls[0][0].messages[1].content[1].image_url.url).toBe('https://example.com/sketch.jpg');
    });

    it('repairs transcriptions that do not parse', async () => {
      const { client } = stubClient(['state { [*] -> ', 'state { [*] -> Idle }']);
      const ai = new GraphiteAI({ apiKey: 'test', client });
      const result = await ai.imageToDiagram(png, { mimeType: 'image/png' });
      expect(result.valid).toBe(true);
      expect(result.repairs).toBe(1);
    });
  });

  describe('editDiagram', () => {
    it('sends the current source and the instruction, and returns the updated source', async () => {
      const { client, create } = stubClient(['flowchart { api -> cache -> db }']);
      const ai = new GraphiteAI({ client });

      const result = await ai.editDiagram('flowchart { api -> db }', 'put a cache between api and db');

      expect(result).toMatchObject({ source: 'flowchart { api -> cache -> db }', valid: true, repairs: 0 });
      const request = create.mock.calls[0][0].messages[1].content;
      expect(request).toContain('flowchart { api -> db }');
      expect(request).toContain('put a cache between api and db');
      expect(request).toContain('complete updated source');
    });

    it('repairs an edit that does not parse', async () => {
      const { client, create } = stubClient(['flowchart { a -> ', 'flowchart { a -> b }']);
      const ai = new GraphiteAI({ client });
      const result = await ai.editDiagram('flowchart { a }', 'connect a to b');
      expect(result.valid).toBe(true);
      expect(result.repairs).toBe(1);
      expect(create).toHaveBeenCalledTimes(2);
    });
  });

  describe('language', () => {
    it('asks for labels in the configured language', async () => {
      const { client, create } = stubClient(['a -> b']);
      const ai = new GraphiteAI({ client, language: 'Turkish' });
      await ai.generate('onay akışı');
      expect(create.mock.calls[0][0].messages[1].content).toContain('in Turkish');
    });

    it('lets a call override the configured language', async () => {
      const { client, create } = stubClient(['a -> b']);
      const ai = new GraphiteAI({ client, language: 'Turkish' });
      await ai.editDiagram('a -> b', 'rename b', { language: 'English' });
      const request = create.mock.calls[0][0].messages[1].content;
      expect(request).toContain('in English');
      expect(request).not.toContain('Turkish');
    });

    it('adds no language instruction by default', async () => {
      const { client, create } = stubClient(['a -> b']);
      const ai = new GraphiteAI({ client });
      await ai.generate('x');
      expect(create.mock.calls[0][0].messages[1].content).not.toContain('Write every label');
    });
  });

  describe('usage', () => {
    it('adds up token usage across repairs', async () => {
      const { client } = stubClient(['erd { users {', 'erd { users { pk id: integer } }'], { prompt_tokens: 100, completion_tokens: 20 });
      const ai = new GraphiteAI({ client });
      const result = await ai.generate('users table');
      expect(result.usage).toEqual({ promptTokens: 200, completionTokens: 40, totalTokens: 240 });
    });

    it('is null when the provider reports no usage', async () => {
      const { client } = stubClient(['a -> b']);
      const ai = new GraphiteAI({ client });
      expect((await ai.generate('x')).usage).toBeNull();
    });
  });

  it('rejects when there is neither an apiKey nor a client', async () => {
    const ai = new GraphiteAI({});
    await expect(ai.generate('x')).rejects.toThrow('apiKey or a client');
  });
});
