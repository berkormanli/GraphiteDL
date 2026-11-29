import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'fs';
import { dirname } from 'path';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { nanoid } from 'nanoid';

export interface DiagramVersion {
  version: number;
  source: string;
  message?: string;
  createdAt: string;
}

export interface StoredDiagram {
  id: string;
  title?: string;
  /** sha256 of the edit token; the token itself is only returned once, on creation */
  editTokenHash: string;
  createdAt: string;
  updatedAt: string;
  versions: DiagramVersion[];
}

export interface DiagramStore {
  get(id: string): Promise<StoredDiagram | undefined>;
  put(diagram: StoredDiagram): Promise<void>;
}

export class MemoryStore implements DiagramStore {
  private data = new Map<string, StoredDiagram>();
  async get(id: string) {
    const d = this.data.get(id);
    return d ? structuredClone(d) : undefined;
  }
  async put(diagram: StoredDiagram) {
    this.data.set(diagram.id, structuredClone(diagram));
  }
}

/**
 * Persists all diagrams in a single JSON file. Writes are atomic (write + rename)
 * and serialised, which is plenty for a self-hosted instance.
 */
export class FileStore implements DiagramStore {
  private cache: Record<string, StoredDiagram> | undefined;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly path: string) {}

  private load(): Record<string, StoredDiagram> {
    if (!this.cache) {
      this.cache = existsSync(this.path) ? JSON.parse(readFileSync(this.path, 'utf8')) : {};
    }
    return this.cache!;
  }

  async get(id: string) {
    const d = this.load()[id];
    return d ? structuredClone(d) : undefined;
  }

  async put(diagram: StoredDiagram) {
    this.queue = this.queue.then(() => {
      const all = this.load();
      all[diagram.id] = structuredClone(diagram);
      mkdirSync(dirname(this.path), { recursive: true });
      const tmp = `${this.path}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(all));
      renameSync(tmp, this.path);
    });
    return this.queue;
  }
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const newEditToken = () => randomBytes(24).toString('base64url');
export const newId = () => nanoid(10);

export function tokenMatches(token: string | undefined, hash: string): boolean {
  if (!token) return false;
  const a = Buffer.from(hashToken(token), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
