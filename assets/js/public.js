(() => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const q = new URLSearchParams(location.search);
  const data = DB.load();
  const folder = location.pathname.split('/').slice(-2, -1)[0];
  const cat = data.categories.find(c => c.slug === (q.get('cat') || folder));
  const catQuery = q.get('cat') ? 'cat=' + encodeURIComponent(q.get('cat')) : '';
  const heading = cat ? (cat.slug === 'success' ? '活躍中の宝塚支部会員' : cat.name) : '記事一覧';
  const detailUrl = p => 'detail.html?' + (catQuery ? catQuery + '&' : '') + 'id=' + encodeURIComponent(p.id);
  const posts = data.posts.filter(p => !cat || p.category === cat.slug).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const date = p => new Date(p.createdAt).toLocaleDateString('ja-JP');
  const img = (src, alt = '') => h('img', { src: DB.assetUrl(src), alt });

  function list() {
    document.title = heading;
    const ul = h('ul', { className: 'cards' });
    const empty = h('p');
    const select = h('select', {}, new Option('すべて', ''), ...DB.years().map(y => new Option(y + '年', y)));
    const word = h('input', { type: 'search', placeholder: 'タイトルで検索' });
    const draw = () => {
      const shown = posts.filter(p => !select.value || p.year === Number(select.value))
        .filter(p => p.title.toLowerCase().includes(word.value.trim().toLowerCase()));
      ul.replaceChildren(...shown.map(p => h('li', {}, h('a', { href: detailUrl(p) },
        p.thumbnail ? img(p.thumbnail) : h('div', { className: 'noimage', textContent: '画像なし' }),
        h('div', { textContent: p.title })), h('small', { textContent: p.year + '年　' + date(p) }))));
      empty.textContent = shown.length ? '' : posts.length ? '条件に合う記事はありません' : '記事はまだありません';
    };
    select.onchange = word.oninput = draw;
    app.append(h('h1', { textContent: heading }), h('label', {}, '年別 ', select), ' ', word, empty, ul);
    draw();
  }

  function detail() {
    const p = posts.find(x => x.id === q.get('id'));
    const back = h('a', { href: 'index.html' + (catQuery ? '?' + catQuery : ''), textContent: '一覧に戻る' });
    if (!p) { app.append(h('p', { textContent: '記事が見つかりません' }), back); return; }
    document.title = p.title;
    app.append(h('h1', { textContent: p.title }),
      h('small', { textContent: p.year + '年　' + date(p) }),
      h('article', {}, p.thumbnail ? img(p.thumbnail) : '', ...Render(p.blocks)),
      nav(p), back);
  }
  function nav(p) {
    const i = posts.indexOf(p);
    const link = (x, text) => x ? h('a', { href: detailUrl(x), textContent: text + x.title }) : h('span');
    return h('nav', { className: 'pager' }, link(posts[i + 1], '前の記事：'), link(posts[i - 1], '次の記事：'));
  }
  document.body.dataset.page === 'detail' ? detail() : list();
})();
