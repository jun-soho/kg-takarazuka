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
      const row = (r, tag) => h('tr', {}, ...r.map(v => h(tag, { textContent: v })));
      return h('div', { className: 'scroll' }, h('table', {},
        ...(head ? [h('thead', {}, row(b.rows[0], 'th'))] : []),
        h('tbody', {}, ...b.rows.slice(head ? 1 : 0).map(r => row(r, 'td')))));
    }
  };

  return blocks => blocks.map(b => render[b.type] ? render[b.type](b) : '');
})();
