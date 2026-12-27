// 記事ブロックの表示(公開ページとプレビューで共通)
const Render = (() => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const img = (src, alt = '') => h('img', { src: DB.assetUrl(src), alt });
  const render = {
    text: b => h('p', { textContent: b.text }),
    list: b => h('ul', {}, ...b.items.map(t => h('li', { textContent: t }))),
    image: b => b.src ? img(b.src, b.alt) : '',
    grid: b => {
      const el = h('div', { className: 'grid' }, ...b.cells.map(c => h('div', {},
        c.image ? img(c.image, c.alt || '') : '', h('p', { textContent: c.text }))));
      el.style.setProperty('--cols', b.columns === 3 ? 3 : 2);
      return el;
    },
    table: b => {
      const head = b.header !== false;
      const merges = b.merges || [];
      const row = (values, r) => h('tr', {}, ...values.flatMap((v, c) => {
        const m = merges.find(m => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs);
        if (m && (m.r !== r || m.c !== c)) return []; // 結合で隠れるセル
        const isHead = (head && r === 0) || (b.headerCol && c === 0);
        const el = h(isHead ? 'th' : 'td', { textContent: v });
        if (m) { el.rowSpan = m.rs; el.colSpan = m.cs; }
        el.style.whiteSpace = 'pre-wrap';
        const align = (b.align || [])[c];
        if (align === 'center' || align === 'right') el.style.textAlign = align;
        return [el];
      }));
      const rows = b.rows.map(row);
      // 1行目から下へ結合している場合は thead に分けない
      const split = head && !merges.some(m => m.r === 0 && m.rs > 1);
      const table = h('table', {});
      if ((b.widths || []).some(w => w > 0)) {
        table.append(h('colgroup', {}, ...b.rows[0].map((_, c) => {
          const col = h('col');
          if (b.widths[c] > 0) col.style.width = b.widths[c] + '%';
          return col;
        })));
      }
      if (split) table.append(h('thead', {}, rows[0]));
      table.append(h('tbody', {}, ...rows.slice(split ? 1 : 0)));
      return h('div', { className: 'scroll' }, table);
    }
  };

  return blocks => blocks.map(b => render[b.type] ? render[b.type](b) : '');
})();
