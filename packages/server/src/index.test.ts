import { describe, it, expect } from 'vitest';
import { processGraphite } from '../src/index';
import { inflateSync, deflateSync } from 'zlib';

describe('server', () => {
  describe('processGraphite', () => {
    it('should process a simple flowchart', async () => {
      const source = `
        a -> b : "connects"
      `;

      const result = await processGraphite(source);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should return valid SVG', async () => {
      const source = `a -> b`;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
      expect(result).toContain('</svg>');
    });

    it('should process flowchart with styled nodes', async () => {
      const source = `
        node a "Node A" [fill: "#ff0000"]
        node b "Node B"
        a -> b
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process sequence diagram', async () => {
      const source = `
        sequence {
          alice -> bob : "hello"
          bob --> alice : "hi"
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process ERD diagram', async () => {
      const source = `
        erd {
          Users {
            pk id: int
            name: string
          }
          Posts {
            pk id: int
            title: string
          }
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process class diagram', async () => {
      const source = `
        class {
          Shape {
            + x: int
            - color: string
            + draw()
          }
          Circle {
            + radius: int
          }
          Circle --|> Shape
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process state diagram', async () => {
      const source = `
        state {
          [*] -> Idle
          Idle -> Processing
          Processing -> [*]
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process C4 diagram', async () => {
      const source = `
        c4 {
          person customer "Customer"
          system api "API"
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process gantt chart', async () => {
      const source = `
        gantt {
          task implementation "Implementation"
          milestone beta : "2024-01-01"
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should process mind map', async () => {
      const source = `
        mindmap {
          root "Central" {
            branch1 "Branch 1"
            branch2 "Branch 2"
          }
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should apply light theme', async () => {
      const source = `a -> b`;

      const result = await processGraphite(source, 'light');

      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should apply dark theme', async () => {
      const source = `a -> b`;

      const result = await processGraphite(source, 'dark');

      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should throw on invalid graphite syntax', async () => {
      const invalidSource = `this is not valid @#$%`;

      await expect(processGraphite(invalidSource)).rejects.toThrow('Lexing error');
    });

    it('should handle empty input (produces minimal SVG)', async () => {
      const result = await processGraphite('');
      expect(result).toContain('<svg');
    });

    it('should handle node with icon property', async () => {
      const source = `
        server [icon: server]
        client
        server -> client
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should handle nested nodes', async () => {
      const source = `
        parent "Parent" {
          child1 "Child 1"
          child2 "Child 2"
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should include defs section for markers', async () => {
      const source = `a -> b`;

      const result = await processGraphite(source);

      expect(result).toContain('<defs');
    });

    it('should handle network diagram type', async () => {
      const source = `
        net {
          router "Router"
          server "Server"
          client "Client"
        }
      `;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });

    it('should handle bidirectional edges', async () => {
      const source = `a <-> b`;

      const result = await processGraphite(source);

      expect(result).toContain('<svg');
    });
  });

  describe('compression utility', () => {
    it('should compress and decompress source correctly', () => {
      const source = `
        a -> b : "connects"
        c -> d
      `;

      const compressed = deflateSync(source);
      const decompressed = inflateSync(compressed).toString();

      expect(decompressed).toBe(source);
    });

    it('should produce base64url compatible output', () => {
      const source = 'a -> b';

      const compressed = deflateSync(source);
      const base64 = compressed.toString('base64url');

      expect(base64).toBeDefined();
      expect(typeof base64).toBe('string');
      expect(base64.length).toBeGreaterThan(0);

      const buffer = Buffer.from(base64, 'base64url');
      const decompressed = inflateSync(buffer).toString();
      expect(decompressed).toBe(source);
    });
  });
});
