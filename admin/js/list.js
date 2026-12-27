Auth.require();
(() => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const PER = 20;
  let limit = PER;
  const selected = new Set();
  let removed = [];
  const justSaved = sessionStorage.getItem('blog-saved');
  sessionStorage.removeItem('blog-saved');
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem('blog-list-filter')) || {}; } catch (e) {}
  let current = saved.cat || '';
  const when = v => new Date(v).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });
  const run = (fn, done) => {
    try { fn(); show(); msg.className = 'ok'; msg.textContent = done; return true; } catch (e) { msg.className = ''; msg.textContent = e.message; return false; }
  };

  function refill(select, first, pairs) {
    const value = select.value;
    select.replaceChildren(new Option(first, ''), ...pairs.map(([t, v]) => new Option(t, v)));
    select.value = value;
    if (select.selectedIndex < 0) select.value = '';
  }

  function row(p, categories, marks) {
    const id = encodeURIComponent(p.id);
    const special = ['activity', 'success'].includes(p.category);
    const view = special ? '../' + p.category + '/detail.html?id=' : '../detail.html?cat=' + encodeURIComponent(p.category) + '&id=';
    const name = (categories.find(c => c.slug === p.category) || {}).name || p.category;
    const button = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, onclick, className });
    const cell = (className, ...kids) => h('td', { className }, ...kids);
    const check = h('input', { type: 'checkbox', checked: selected.has(p.id), ariaLabel: p.title + 'を選択', onchange: e => { e.target.checked ? selected.add(p.id) : selected.delete(p.id); marks(); } });
    const menu = h('details', { className: 'menu' });
    menu.setAttribute('name', 'rowmenu');
    menu.append(
      h('summary', { textContent: '︙', ariaLabel: p.title + 'のその他の操作' }),
      h('div', {},
        button('表示する', () => { menu.open = false; open(view + id, '_blank'); }),
        button('複製する', () => run(() => DB.savePost({ ...p, id: undefined, title: p.title + '（コピー）' }), '複製しました。公開ページにも表示されます')),
        button('削除する', () => remove([p]), 'danger')));
    return h('tr', { className: p.id === justSaved ? 'saved' : '' },
      cell('c-check', check),
      cell('c-img', p.thumbnail ? h('img', { className: 'thumb', src: DB.assetUrl(p.thumbnail), alt: '' }) : h('div', { className: 'thumb', textContent: '画像なし' })),
      cell('c-title', h('a', { className: 'title', href: 'edit.html?id=' + id, textContent: p.title })),
      cell('c-cat', h('span', { className: 'badge ' + (p.category === 'success' ? 'success' : ''), textContent: name })),
      cell('c-year', p.year + '年'),
      cell('c-date', when(p.updatedAt || p.createdAt)),
      cell('c-act', h('div', { className: 'actions' }, button('編集する', () => location.href = 'edit.html?id=' + id, 'primary'), menu)));
  }

  function show() {
    const data = DB.load();
    const cats = data.categories.map(c => [c.name, c.slug]);
    if (current && !cats.some(([, s]) => s === current)) current = '';
    tabs.replaceChildren(...[['すべて', ''], ...cats].map(([name, slug]) => {
      const num = data.posts.filter(p => !slug || p.category === slug).length;
      const b = h('button', { type: 'button', textContent: name + '（' + num + '）', onclick: () => { current = slug; filter(); } });
      b.setAttribute('aria-pressed', String(current === slug));
      return b;
    }));
    refill(year, 'すべて', DB.years().map(y => [y + '年', String(y)]));
    refill(delsel, '選んでください', cats.filter(([, s]) => !['activity', 'success'].includes(s)));

    const key = word.value.trim().toLowerCase();
    const found = data.posts.filter(p => (!current || p.category === current) &&
      (!year.value || p.year === Number(year.value)) && p.title.toLowerCase().includes(key));
    found.sort({
      new: (a, b) => b.createdAt.localeCompare(a.createdAt),
      old: (a, b) => a.createdAt.localeCompare(b.createdAt),
      updated: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
      title: (a, b) => a.title.localeCompare(b.title, 'ja')
    }[sort.value]);

    for (const id of selected) if (!found.some(p => p.id === id)) selected.delete(id);
    const shown = found.slice(0, limit);
    const marks = () => {
      all.checked = shown.length > 0 && shown.every(p => selected.has(p.id));
      all.disabled = !shown.length;
      bulkdel.hidden = !selected.size;
      bulkdel.textContent = '選択した' + selected.size + '件を削除する';
    };
    all.onchange = () => { shown.forEach(p => all.checked ? selected.add(p.id) : selected.delete(p.id)); show(); };
    bulkdel.onclick = () => { if (confirm(selected.size + '件の記事を削除しますか？')) remove(found.filter(p => selected.has(p.id))); };
    marks();
    items.replaceChildren(...shown.map(p => row(p, data.categories, marks)));
    count.textContent = data.posts.length
      ? '全' + data.posts.length + '件中 ' + found.length + '件が該当' + (found.length ? '' : '。条件を変えてください')
      : '記事はまだありません。「新規作成」から追加してください';
    more.hidden = found.length <= limit;
  }

  function remove(posts) {
    if (!run(() => posts.forEach(p => DB.deletePost(p.id)), posts.length + '件削除しました')) return;
    removed = posts;
    undo.hidden = false;
  }
  undo.onclick = () => { if (run(() => DB.restorePosts(removed), '元に戻しました')) undo.hidden = true; };
  msgclose.onclick = () => { msg.textContent = ''; undo.hidden = true; };
  addEventListener('click', e => items.querySelectorAll('.menu[open]').forEach(m => { if (!m.contains(e.target)) m.open = false; }));
  addEventListener('keydown', e => {
    const m = e.key === 'Escape' && items.querySelector('.menu[open]');
    if (m) { m.open = false; m.querySelector('summary').focus(); }
  });
  const remember = () => sessionStorage.setItem('blog-list-filter', JSON.stringify({ cat: current, word: word.value, year: year.value, sort: sort.value }));
  const filter = () => { limit = PER; if (undo.hidden) msg.textContent = ''; show(); remember(); };
  word.oninput = year.onchange = sort.onchange = filter;
  more.onclick = () => { limit += PER; show(); };
  exp.onclick = () => DB.exportJson();
  file.onchange = async () => {
    const f = file.files[0];
    file.value = '';
    if (!f || !confirm('今の記事をすべて置き換えますか？')) return;
    const text = await f.text();
    if (run(() => DB.importJson(text), '読み込みました')) undo.hidden = true;
  };
  delcat.onclick = () => {
    if (delsel.value && confirm('このカテゴリーを削除しますか？')) run(() => DB.removeCategory(delsel.value), 'カテゴリーを削除しました');
  };
  word.value = saved.word || '';
  sort.value = saved.sort || 'new';
  show();
  year.value = saved.year || '';
  show();
  if (justSaved) {
    const saved = items.querySelector('.saved');
    msg.className = 'ok';
    msg.textContent = saved ? '保存しました' : '保存しました。今の絞り込み条件では、この記事は表示されていません';
    if (saved) saved.scrollIntoView({ block: 'nearest' });
  }
  // 編集画面で削除した記事も、ここで取り消せるようにする
  const deleted = sessionStorage.getItem('blog-deleted');
  if (deleted) {
    sessionStorage.removeItem('blog-deleted');
    removed = [JSON.parse(deleted)];
    undo.hidden = false;
    msg.className = 'ok';
    msg.textContent = '1件削除しました';
  }
})();
