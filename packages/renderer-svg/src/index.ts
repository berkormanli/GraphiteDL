// Node / default entry point: MathJax is loaded eagerly so the synchronous `renderSVG`
// renders `$...$` labels without any setup. Browsers get `index.browser.ts` instead.
import { latexToSVG } from './math';
import { setMathRenderer } from './render';

setMathRenderer(latexToSVG);

export * from './render';
