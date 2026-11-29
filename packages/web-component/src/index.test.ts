import { describe, it, expect, beforeEach } from 'vitest';
import './index';
import type { GraphiteDiagramElement } from './index';

async function mount(attrs: Record<string, string> = {}) {
  const el = document.createElement('graphite-diagram') as GraphiteDiagramElement;
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  document.body.appendChild(el);
  await el.updateComplete;
  await el.rendered;
  await el.updateComplete;
  return el;
}

const container = (el: GraphiteDiagramElement) => el.shadowRoot!.querySelector('#container')!;

describe('<graphite-diagram>', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('is registered as a custom element', () => {
    expect(customElements.get('graphite-diagram')).toBeDefined();
  });

  it('renders SVG from the src attribute', async () => {
    const el = await mount({ src: 'a "Alpha" -> b "Beta"' });
    const svg = container(el).querySelector('svg');
    expect(svg).not.toBeNull();
    expect(container(el).innerHTML).toContain('Alpha');
    expect(container(el).innerHTML).toContain('Beta');
  });

  it('shows a readable error for invalid source', async () => {
    const el = await mount({ src: 'erd { users {' });
    const error = el.shadowRoot!.querySelector('.error');
    expect(error?.textContent).toMatch(/Parsing error \(line 1/);
  });

  it('dispatches render events', async () => {
    const el = document.createElement('graphite-diagram') as GraphiteDiagramElement;
    const events: string[] = [];
    el.addEventListener('graphite-rendered', () => events.push('rendered'));
    el.addEventListener('graphite-error', () => events.push('error'));
    document.body.appendChild(el);
    el.src = 'a -> b';
    await el.updateComplete;
    await el.rendered;
    el.src = 'a ->';
    await el.updateComplete;
    await el.rendered;
    expect(events).toEqual(['rendered', 'error']);
  });

  it('re-renders when the source changes, keeping element identity', async () => {
    const el = await mount({ src: 'a -> b' });
    const before = container(el).querySelector('#node-a');
    el.src = 'a -> b\nb -> c';
    await el.updateComplete;
    await el.rendered;
    expect(container(el).querySelector('#node-c')).not.toBeNull();
    // morphdom patches the existing SVG instead of replacing it
    expect(container(el).querySelector('#node-a')).toBe(before);
  });

  it('applies the dark theme', async () => {
    const el = await mount({ src: 'a -> b', theme: 'dark' });
    expect(container(el).innerHTML).toContain('#1e1e1e');
  });

  it('clears output for empty source', async () => {
    const el = await mount({ src: 'a -> b' });
    el.src = '   ';
    await el.updateComplete;
    await el.rendered;
    expect(container(el).innerHTML).toBe('');
  });
});
