import { describe, it, expect } from 'vitest';
import { parseGraphite } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
// The browser entry point: MathJax is not loaded until prepareMath() asks for it.
import { renderSVG, prepareMath, needsMath, isMathLoaded } from './index.browser';

const MATH_SOURCE = 'a "$\\sqrt{x}$" -> b "plain"';

describe('lazy math (browser entry point)', () => {
  it('detects formula labels', () => {
    expect(needsMath(parseGraphite(MATH_SOURCE).diagram)).toBe(true);
    expect(needsMath(parseGraphite('a "costs $5" -> b').diagram)).toBe(false);
  });

  it('does not load MathJax for a diagram without formulas', async () => {
    await prepareMath(parseGraphite('a -> b').diagram);
    expect(isMathLoaded()).toBe(false);
  });

  it('renders formulas as text until MathJax is loaded, then as SVG', async () => {
    const { diagram } = parseGraphite(MATH_SOURCE);
    const layout = await layoutDiagram(diagram);

    const before = renderSVG(diagram, layout);
    expect(before).toContain('>$\\sqrt{x}$</text>');

    await prepareMath(diagram);
    expect(isMathLoaded()).toBe(true);
    const after = renderSVG(diagram, layout);
    expect(after).not.toContain('>$\\sqrt{x}$</text>');
    expect(after.match(/<svg/g)!.length).toBeGreaterThan(1);
  });
});
