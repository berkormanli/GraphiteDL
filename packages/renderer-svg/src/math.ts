import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';

// MathJax is large, so it lives in its own module: the browser entry point loads it on demand.
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const mathjaxDocument = mathjax.document('', {
  InputJax: new TeX({ packages: AllPackages }),
  OutputJax: new SVG({ fontCache: 'local' })
});

/** Render a `$...$` label as SVG markup ('' when the text is not a formula). */
export function latexToSVG(text: string): string {
  const match = text.match(/^\$(.*)\$$/);
  if (!match) return '';

  const tex = match[1];
  const svgNode = mathjaxDocument.convert(tex, {
    display: true,
    em: 16,
    ex: 8,
    containerWidth: 80 * 16
  });

  return adaptor.innerHTML(svgNode);
}
