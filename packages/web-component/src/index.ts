import { LitElement, html, css, PropertyValues } from 'lit';
import { customElement, property, state, query } from 'lit/decorators.js';
import { parseGraphite } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG, prepareMath } from '@graphitedl/renderer-svg';
import morphdom from 'morphdom';

@customElement('graphite-diagram')
export class GraphiteDiagramElement extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: auto;
      overflow: auto;
    }
    svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .error {
      color: #ff3e00;
      padding: 1rem;
      border: 1px solid #ff3e00;
      background: #fff5f5;
      font-family: monospace;
      white-space: pre-wrap;
    }
    #container {
      width: 100%;
      height: auto;
    }
  `;

  @property({ type: String }) src = '';
  @property({ type: String }) theme: 'light' | 'dark' = 'light';
  @property({ type: String }) activeElementId = '';

  @state() private _error = '';
  /** Resolves when the most recent render has finished (useful for tests and screenshots) */
  public rendered: Promise<void> = Promise.resolve();
  @query('#container') private _container?: HTMLElement;

  protected async updated(changedProperties: PropertyValues) {
    if (changedProperties.has('src') || changedProperties.has('theme') || changedProperties.has('activeElementId')) {
      this.rendered = this._renderDiagram();
      await this.rendered;
      this.dispatchEvent(new CustomEvent(this._error ? 'graphite-error' : 'graphite-rendered', {
        detail: this._error ? { message: this._error } : undefined,
        bubbles: true,
        composed: true
      }));
    }
  }

  private async _renderDiagram() {
    if (!this.src.trim()) {
      if (this._container) this._container.innerHTML = '';
      this._error = '';
      return;
    }

    try {
      this._error = '';
      
      const { diagram, errors } = parseGraphite(this.src);
      if (errors.length > 0) {
        const e = errors[0];
        const where = e.line !== undefined ? ` (line ${e.line}, column ${e.column ?? 0})` : '';
        throw new Error(`${e.kind === 'lexing' ? 'Lexing' : 'Parsing'} error${where}: ${e.message}`);
      }

      const [layoutData] = await Promise.all([layoutDiagram(diagram), prepareMath(diagram)]);
      const newSvgContent = renderSVG(diagram, layoutData, { 
        theme: this.theme,
        activeElementId: this.activeElementId
      });

      if (this._container) {
        if (this._container.innerHTML === '') {
          this._container.innerHTML = newSvgContent;
        } else {
          const temp = document.createElement('div');
          temp.innerHTML = newSvgContent;
          const newSvg = temp.querySelector('svg');
          const oldSvg = this._container.querySelector('svg');
          
          if (newSvg && oldSvg) {
            morphdom(oldSvg, newSvg, {
              getNodeKey: (node) => (node as HTMLElement).id || null
            });
          } else {
            this._container.innerHTML = newSvgContent;
          }
        }
      }
    } catch (err: any) {
      this._error = err.message;
    }
  }

  render() {
    return html`
      ${this._error ? html`<div class="error">${this._error}</div>` : ''}
      <div id="container"></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'graphite-diagram': GraphiteDiagramElement;
  }
}
