// Browser entry point (picked by bundlers through the "browser" export condition).
// MathJax is not bundled up front: call `await prepareMath(diagram)` before `renderSVG`
// and it is fetched only for diagrams that contain `$...$` labels. Without it those
// labels render as plain text.
export * from './render';
