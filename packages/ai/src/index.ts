import { parseGraphite, GraphiteDiagram } from '@graphitedl/core';

/**
 * Minimal chat-completions surface used by GraphiteAI. Any OpenAI-compatible client
 * (OpenAI, Azure OpenAI, OpenRouter, Ollama, LM Studio...) satisfies it, and tests can
 * inject a stub.
 */
export interface ChatClient {
  chat: {
    completions: {
      create(body: any): Promise<ChatCompletion>;
    };
  };
}

/** The part of an OpenAI-style chat completion that GraphiteAI reads. */
export interface ChatCompletion {
  choices: Array<{ message: { content: string | null } }>;
  /** OpenAI-style usage block; optional because some providers and proxies omit it */
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AIConfig {
  /** API key for the built-in OpenAI client. Not needed when `client` is given. */
  apiKey?: string;
  baseURL?: string;
  /** Text model used for generation and repair */
  model?: string;
  /** Vision-capable model used for image-to-diagram (defaults to `model`) */
  visionModel?: string;
  /** Inject a pre-configured client instead of constructing one */
  client?: ChatClient;
  /** Maximum automatic repair attempts when generated source fails to parse (default 2) */
  maxRepairAttempts?: number;
  /**
   * Language for labels the model writes, e.g. "Turkish". Ids stay ASCII identifiers.
   * Can be overridden per call. Default: the model follows the language of the request.
   */
  language?: string;
}

export type DiagramType = GraphiteDiagram['type'];

export interface GenerateOptions {
  /** Force a diagram type instead of letting the model choose */
  diagramType?: DiagramType;
  /** Validate the result with the Graphite parser and ask the model to repair errors */
  validate?: boolean;
  /** Language for labels (overrides AIConfig.language) */
  language?: string;
}

export type EditOptions = Omit<GenerateOptions, 'diagramType'>;

export interface ImageToDiagramOptions extends GenerateOptions {
  /** MIME type for binary input (default: detected from magic bytes, else image/png) */
  mimeType?: string;
  /** Extra context, e.g. "this is a whiteboard sketch of our checkout flow" */
  hint?: string;
}

export interface GenerationResult {
  source: string;
  /** True when the final source parses without errors */
  valid: boolean;
  /** Parser errors of the final source (empty when valid) */
  errors: string[];
  /** Number of repair round-trips that were needed */
  repairs: number;
  /**
   * Tokens used across every request this result took (including repairs).
   * Null when the provider returned no usage block for any of them.
   */
  usage: TokenUsage | null;
}

export const GRAPHITE_SYSTEM_PROMPT = `
You are an expert at writing diagrams in the Graphite DSL. Reply with Graphite source only.

General
- A file contains one diagram: <type> { ... } where type is one of
  flowchart, sequence, erd, class, state, c4, gantt, mindmap, net, timeline, gitgraph.
- Identifiers: letters, digits, underscores (no spaces). Labels are double-quoted strings.
- Properties: [key: value, key2: "string value"]. Comments: // and /* */.
- Styling: style id { fill: "#hex", stroke: "#hex" }   variables: set brand = "#336699"
  mixins: mixin box { fill: surface, stroke: brand }  then [mixin: box]

flowchart
  id "Label"                       node (shapes: () rounded, [[]] stadium, [( )] cylinder, (()) circle, {} diamond)
  a -> b : "label"                 solid arrow;  -->  dashed;  <->  bidirectional;  <--  backward
  start "Start" -> mid "Work" -> end "End"   chained edges with inline labels
  group "Group" { a -> b }         nested nodes
  lane ops "Operations" { a -> b }  swimlane (top level only; lanes stack, nodes stay in their lane)

sequence
  client "Client App"              participant declaration (optional)
  a -> b : "request"   b --> a : "response"   activate b   deactivate b   note b "text"

erd
  users { pk id: integer   name: string }
  users ||--o{ posts : "writes"    (also o{--||, ||--||, }o--o{)

class
  class User { - id: integer   + login(name, password): boolean   + items(): Item[] }
  Dog --|> Animal   Repo ..|> IRepo   Order *-- Line : contains   Team o-- Player   A --> B : "uses"

state
  [*] -> Idle      Idle -> Busy : start      Busy -> [*]
  state Busy { Step1 -> Step2 }    composite state

c4
  person user "User" [description: "..."]
  system sys "System" [description: "..."]
  container api "API" [technology: "Node.js", description: "..."]
  boundary web "Web Tier" { container spa "SPA" [technology: "React"] }
  user -> spa : "Uses"

gantt
  task design "Design" [start: 0, duration: 5]
  task build "Build" [duration: 2w, dependsOn: design]       (start may be a day offset or "2024-01-15")
  milestone launch "Launch" : 25

mindmap
  root "Topic" { child "Child" { leaf "Leaf" } other "Other" }

net
  node fw "Firewall" [icon: "net.firewall"]   (icons: net.server, net.router, net.switch, net.db, net.firewall,
                                                aws.ec2, aws.s3, aws.lambda, aws.rds, azure.vm, gcp.compute)
  boundary dmz "DMZ" { node web "Web" [icon: "net.server"] }
  fw -> web : "HTTPS"

timeline
  event launch "Launch" : "2024-03-01"                      point in time (also "2024-03" or a year: 1969)
  event v1 "v1.0" [at: "2024-06-01", description: "GA"]
  period beta "Beta" [start: "2024-01-01", end: "2024-02-15"]   span (or duration: 6w instead of end)

gitgraph
  commit "Initial commit"          commit on the current branch (optional id: commit c1 "msg")
  branch develop                   create a branch at the current commit and switch to it ([from: c1] to start elsewhere)
  checkout main                    switch branch
  merge develop [tag: "v1.0"]      merge commit; commits also take [tag: "..."]
  quote branch names with slashes: branch "feature/login"

Rules
- Every identifier used in an edge should be declared with a readable label when the id alone is unclear.
- Do not invent syntax that is not listed above.
- Output ONLY the Graphite source, without markdown fences or explanations.
`.trim();

/** Detect an image MIME type from magic bytes. */
export function detectImageMimeType(data: Uint8Array): string | undefined {
  if (data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return 'image/png';
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.length >= 6 && data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) return 'image/gif';
  if (data.length >= 12 && data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46 &&
      data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50) return 'image/webp';
  return undefined;
}

function toBase64(data: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(data).toString('base64');
  let binary = '';
  for (let i = 0; i < data.length; i++) binary += String.fromCharCode(data[i]);
  return btoa(binary);
}

/** Remove markdown fences / chatter around a model reply and keep only Graphite source. */
export function cleanResponse(content: string): string {
  const fenced = content.match(/```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)```/);
  const body = fenced ? fenced[1] : content.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '');
  return body.trim();
}

/** Parse source and return human-readable error messages (empty when valid). */
export function validateGraphite(source: string): string[] {
  return parseGraphite(source).errors.map(e =>
    `${e.line !== undefined ? `line ${e.line}${e.column !== undefined ? `:${e.column}` : ''}: ` : ''}${e.message}`);
}

interface Completion {
  text: string;
  usage: TokenUsage | null;
}

function readUsage(response: ChatCompletion): TokenUsage | null {
  const u = response.usage;
  if (!u) return null;
  const prompt = Number(u.prompt_tokens);
  const completion = Number(u.completion_tokens);
  if (!Number.isFinite(prompt) || !Number.isFinite(completion)) return null;
  const total = Number(u.total_tokens);
  return { promptTokens: prompt, completionTokens: completion, totalTokens: Number.isFinite(total) ? total : prompt + completion };
}

function addUsage(a: TokenUsage | null, b: TokenUsage | null): TokenUsage | null {
  if (!a) return b;
  if (!b) return a;
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens
  };
}

export class GraphiteAI {
  private config: AIConfig;
  private client: Promise<ChatClient> | undefined;
  private model: string;
  private visionModel: string;
  private maxRepairAttempts: number;

  constructor(config: AIConfig) {
    this.config = config;
    this.client = config.client ? Promise.resolve(config.client) : undefined;
    this.model = config.model || 'gpt-4o';
    this.visionModel = config.visionModel || this.model;
    this.maxRepairAttempts = config.maxRepairAttempts ?? 2;
  }

  /** The OpenAI SDK is only loaded when no client was injected. */
  private getClient(): Promise<ChatClient> {
    if (!this.client) {
      const { apiKey, baseURL } = this.config;
      if (!apiKey) {
        return Promise.reject(new Error('GraphiteAI needs either an apiKey or a client'));
      }
      this.client = import('openai').then(({ default: OpenAI }) => new OpenAI({
        apiKey,
        baseURL: baseURL || 'https://api.openai.com/v1',
        dangerouslyAllowBrowser: true
      }) as unknown as ChatClient);
      // Let a failed load (e.g. openai not installed) be retried on the next call
      this.client.catch(() => { this.client = undefined; });
    }
    return this.client;
  }

  private async complete(messages: any[], model = this.model, temperature = 0.2): Promise<Completion> {
    const client = await this.getClient();
    const response = await client.chat.completions.create({ model, messages, temperature });
    return { text: cleanResponse(response.choices?.[0]?.message?.content || ''), usage: readUsage(response) };
  }

  private typeInstruction(options: GenerateOptions = {}) {
    return options.diagramType ? ` Use a "${options.diagramType}" diagram.` : '';
  }

  private languageInstruction(options: { language?: string } = {}) {
    const language = options.language ?? this.config.language;
    return language
      ? ` Write every label, note and description in ${language}; keep identifiers as ASCII letters, digits and underscores.`
      : '';
  }

  /** Generate Graphite source from a natural-language description. */
  async generateDiagram(prompt: string, options: GenerateOptions = {}): Promise<string> {
    return (await this.generate(prompt, { validate: true, ...options })).source;
  }

  /** Generate Graphite source and report whether it is valid. */
  async generate(prompt: string, options: GenerateOptions = {}): Promise<GenerationResult> {
    const first = await this.complete([
      { role: 'system', content: GRAPHITE_SYSTEM_PROMPT },
      { role: 'user', content: `Create a Graphite diagram for: ${prompt}${this.typeInstruction(options)}${this.languageInstruction(options)}` }
    ]);
    return this.finish(first, options);
  }

  /**
   * Change an existing diagram according to an instruction ("add a cache between the API
   * and the database", "make the payment step red") and return the complete updated source.
   */
  async editDiagram(source: string, instruction: string, options: EditOptions = {}): Promise<GenerationResult> {
    const first = await this.complete([
      { role: 'system', content: GRAPHITE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          'Apply the requested change to the Graphite diagram below and reply with the complete updated source.',
          'Keep the diagram type, identifiers, labels, styles, comments and ordering of everything the change does not touch.',
          `Requested change: ${instruction}${this.languageInstruction(options)}`,
          '',
          'Current source:',
          source
        ].join('\n')
      }
    ]);
    return this.finish(first, options);
  }

  /** Ask the model to fix source given a reported error. */
  async fixDiagram(source: string, error: string): Promise<string> {
    return (await this.requestFix(source, error)).text;
  }

  private requestFix(source: string, error: string): Promise<Completion> {
    return this.complete([
      { role: 'system', content: GRAPHITE_SYSTEM_PROMPT },
      { role: 'user', content: `Fix the following Graphite diagram source. Error reported: ${error}\n\nSource:\n${source}` }
    ], this.model, 0.1);
  }

  /**
   * Convert a picture of a diagram (whiteboard photo, hand-drawn sketch, screenshot of
   * another tool's diagram) into Graphite source using a vision-capable model.
   *
   * `image` may be raw bytes, a data: URI or an http(s) URL.
   */
  async imageToDiagram(image: Uint8Array | string, options: ImageToDiagramOptions = {}): Promise<GenerationResult> {
    let url: string;
    if (typeof image === 'string') {
      url = image;
    } else {
      const mime = options.mimeType || detectImageMimeType(image) || 'image/png';
      url = `data:${mime};base64,${toBase64(image)}`;
    }

    const instructions = [
      'Transcribe the diagram in this image into Graphite source.',
      'Preserve every box, label, connection, arrow direction and grouping you can see.',
      'Choose the diagram type that best matches the picture.' + this.typeInstruction(options),
      'If handwriting is ambiguous, pick the most plausible reading.',
      options.hint ? `Context from the user: ${options.hint}` : '',
      this.languageInstruction(options).trim()
    ].filter(Boolean).join(' ');

    const first = await this.complete([
      { role: 'system', content: GRAPHITE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: instructions },
          { type: 'image_url', image_url: { url } }
        ]
      }
    ], this.visionModel);

    return this.finish(first, options);
  }

  private finish(first: Completion, options: GenerateOptions): Promise<GenerationResult> | GenerationResult {
    if (options.validate === false) {
      const errors = validateGraphite(first.text);
      return { source: first.text, valid: errors.length === 0, errors, repairs: 0, usage: first.usage };
    }
    return this.repairUntilValid(first);
  }

  private async repairUntilValid(first: Completion): Promise<GenerationResult> {
    let current = first.text;
    let usage = first.usage;
    let errors = validateGraphite(current);
    let repairs = 0;
    while (errors.length > 0 && repairs < this.maxRepairAttempts) {
      const fixed = await this.requestFix(current, errors.join('; '));
      current = fixed.text;
      usage = addUsage(usage, fixed.usage);
      repairs++;
      errors = validateGraphite(current);
    }
    return { source: current, valid: errors.length === 0, errors, repairs, usage };
  }
}
