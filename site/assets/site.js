// GraphiteDL site behaviour: theme, navigation, tabs, copy buttons, highlighting, docs TOC.
(function () {
  'use strict';

  const root = document.documentElement;
  const THEME_KEY = 'graphitedl-theme';

  // ---------- Theme ----------
  function setTheme(theme) {
    root.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* private mode */ }
    document.querySelectorAll('.theme-toggle').forEach((btn) => {
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    btn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  });

  // ---------- Mobile menu ----------
  document.querySelectorAll('.menu-toggle').forEach((btn) => {
    const nav = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    });
  });

  // ---------- Current page in navigation ----------
  const here = normalise(location.pathname);
  function normalise(path) { return path.replace(/index\.html$/, '').replace(/\/$/, '/'); }
  document.querySelectorAll('.docs-sidebar a, .site-nav a').forEach((a) => {
    const target = normalise(new URL(a.getAttribute('href'), location.href).pathname);
    if (target === here) a.setAttribute('aria-current', 'page');
  });
  // "Docs" in the top bar stays highlighted anywhere under /docs/
  if (/\/docs\//.test(location.pathname) && !document.querySelector('.site-nav a[aria-current="page"]')) {
    document.querySelectorAll('.site-nav a[data-section="docs"]').forEach((a) => a.setAttribute('aria-current', 'page'));
  }

  // The docs menu is always visible on wide screens; on small screens start it collapsed.
  const docsMenu = document.querySelector('.docs-sidebar details');
  if (docsMenu && matchMedia('(max-width: 860px)').matches) docsMenu.open = false;

  // ---------- Syntax highlighting ----------
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const GRAPHITE_KEYWORDS = [
    'flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net', 'node', 'boundary',
    'person', 'system', 'container', 'component', 'task', 'milestone', 'set', 'mixin', 'style', 'note',
    'activate', 'deactivate', 'interface', 'abstract', 'pk', 'lane', 'timeline', 'event', 'period',
    'gitgraph', 'commit', 'branch', 'checkout', 'merge',
  ];

  const GRAMMARS = {
    graphite: [
      ['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//],
      ['str', /"(?:[^"\\\n]|\\.)*"/],
      ['key', /@import\b/],
      ['op', /\[\*\]|\[\(\s*\)\]|\[\[\]\]|\(\(\)\)|\.\.\|>|--\|>|\.\.>|\*--|(?<![\w])o--|--o(?![\w])|\|\|--o\{|\|\|--\|\||\}o--o\{|o\{--\|\||<->|<--|-->|->/],
      ['prop', /[A-Za-z_][\w.]*(?=:(?!:))/],
      ['key', new RegExp('\\b(?:' + GRAPHITE_KEYWORDS.join('|') + ')\\b')],
      ['num', /\b\d+(?:\.\d+)?[dwhm]?\b/],
      ['mute', /[+#~](?=\s)|(?<=^\s*)-(?=\s)/],
    ],
    ts: [
      ['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//],
      ['str', /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/],
      ['key', /\b(?:import|from|export|default|const|let|var|await|async|function|return|new|if|else|for|of|in|interface|type|extends|implements|class|throw|try|catch|true|false|null|undefined|process)\b/],
      ['num', /\b\d+(?:\.\d+)?\b/],
      ['fn', /[A-Za-z_$][\w$]*(?=\()/],
      ['op', /=>/],
    ],
    bash: [
      ['com', /#[^\n]*/],
      ['str', /'[^'\n]*'|"(?:[^"\\\n]|\\.)*"/],
      ['key', /(?<=^|\n|&&\s|\|\s)\s*(?:graphite(?:-autodoc-(?:ts|py|go))?|pnpm|npm|npx|node|git|cd|export|curl|cargo|wasm-pack|python3|code)\b/],
      ['prop', /(?<=\s)--?[A-Za-z][\w-]*/],
    ],
    yaml: [
      ['com', /#[^\n]*/],
      ['str', /'[^'\n]*'|"(?:[^"\\\n]|\\.)*"/],
      ['prop', /(?<=^|\n)\s*-?\s*[\w./@-]+(?=:)/],
      ['key', /\b(?:true|false)\b/],
    ],
    html: [
      ['com', /<!--[\s\S]*?-->/],
      ['str', /"[^"]*"|'[^']*'/],
      ['key', /<\/?[\w-]+|\/?>/],
      ['prop', /[\w-]+(?==)/],
    ],
    json: [
      ['prop', /"(?:[^"\\]|\\.)*"(?=\s*:)/],
      ['str', /"(?:[^"\\]|\\.)*"/],
      ['num', /-?\b\d+(?:\.\d+)?\b/],
      ['key', /\b(?:true|false|null)\b/],
    ],
  };
  GRAMMARS.typescript = GRAMMARS.js = GRAMMARS.javascript = GRAMMARS.ts;
  GRAMMARS.sh = GRAMMARS.shell = GRAMMARS.bash;
  GRAMMARS.yml = GRAMMARS.yaml;
  GRAMMARS.gr = GRAMMARS.graphite;

  function compile(rules) {
    const source = rules.map(([, re]) => '(' + re.source + ')').join('|');
    return new RegExp(source, 'gm');
  }
  const compiled = {};

  function highlight(text, lang) {
    const rules = GRAMMARS[lang];
    if (!rules) return esc(text);
    const re = compiled[lang] || (compiled[lang] = compile(rules));
    re.lastIndex = 0;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      let kind = 'mute';
      for (let i = 1; i < m.length; i++) if (m[i] !== undefined) { kind = rules[i - 1][0]; break; }
      out += esc(text.slice(last, m.index)) + '<span class="tok-' + kind + '">' + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }

  document.querySelectorAll('code[class*="lang-"]').forEach((code) => {
    const lang = (code.className.match(/lang-([\w-]+)/) || [])[1];
    if (!lang || code.dataset.highlighted) return;
    code.innerHTML = highlight(code.textContent.replace(/^\n/, ''), lang);
    code.dataset.highlighted = 'true';
  });

  // ---------- Copy buttons ----------
  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (__) { /* ignore */ }
      ta.remove();
    }
    const label = btn.textContent;
    btn.textContent = 'Copied';
    btn.dataset.copied = '';
    setTimeout(() => { btn.textContent = label; delete btn.dataset.copied; }, 1400);
  }

  document.querySelectorAll('pre:not([data-no-copy])').forEach((pre) => {
    if (pre.closest('.terminal, .board-source')) return;
    const wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy code');
    btn.addEventListener('click', () => copyText(pre.textContent, btn));
    wrap.appendChild(btn);
  });

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy, btn));
  });

  // ---------- Tabs (hero board, integration explorer) ----------
  document.querySelectorAll('[role="tablist"]').forEach((list) => {
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      list.dispatchEvent(new CustomEvent('tabchange', { detail: tab }));
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', (e) => {
        const vertical = list.getAttribute('aria-orientation') === 'vertical';
        const next = vertical ? 'ArrowDown' : 'ArrowRight';
        const prev = vertical ? 'ArrowUp' : 'ArrowLeft';
        let j = null;
        if (e.key === next) j = (i + 1) % tabs.length;
        else if (e.key === prev) j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
  });

  // Hero board footer follows the selected diagram
  const boardTabs = document.querySelector('.board-tabs');
  if (boardTabs) {
    const cmd = document.getElementById('board-cmd');
    const stats = document.getElementById('board-stats');
    const update = (tab) => {
      const name = tab.dataset.file;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      const lines = panel.querySelector('code').textContent.trim().split('\n').length;
      cmd.innerHTML = '<span class="prompt">$ </span>graphite render ' + esc(name);
      stats.textContent = lines + ' lines of text, rendered by GraphiteDL';
    };
    boardTabs.addEventListener('tabchange', (e) => update(e.detail));
    const first = boardTabs.querySelector('[aria-selected="true"]');
    if (first) update(first);
  }

  // ---------- Docs: heading anchors + table of contents ----------
  const main = document.querySelector('.docs-main');
  const toc = document.querySelector('.docs-toc ul');
  if (main) {
    const slug = (s) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
    const headings = Array.from(main.querySelectorAll('h2, h3'));
    headings.forEach((h) => {
      if (!h.id) h.id = slug(h.textContent);
      const a = document.createElement('a');
      a.className = 'anchor';
      a.href = '#' + h.id;
      a.setAttribute('aria-label', 'Link to this section');
      a.textContent = '#';
      h.appendChild(a);
    });
    if (toc) {
      const tocHeadings = headings.filter((h) => h.tagName === 'H2');
      tocHeadings.forEach((h) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.firstChild.textContent.trim();
        li.appendChild(a);
        toc.appendChild(li);
      });
      if (!tocHeadings.length) toc.closest('.docs-toc').hidden = true;
      const links = new Map(Array.from(toc.querySelectorAll('a')).map((a) => [a.getAttribute('href').slice(1), a]));
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.remove('active'));
          const a = links.get(entry.target.id);
          if (a) a.classList.add('active');
        });
      }, { rootMargin: '-80px 0px -70% 0px' });
      tocHeadings.forEach((h) => observer.observe(h));
    }
  }
})();
