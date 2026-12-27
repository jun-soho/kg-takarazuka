// カテゴリー画面と年別画面
Auth.require();
(() => {
  const isCat = document.body.dataset.kind === 'category';
  const cell = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  function draw() {
    const data = DB.load();
    const list = isCat ? data.categories : DB.years().map(y => ({ year: y }));
    rows.replaceChildren(...list.map(x => {
      const n = data.posts.filter(p => isCat ? p.category === x.slug : p.year === x.year).length;
      const tr = document.createElement('tr');
      if (!isCat) { tr.append(cell('td', x.year + '年'), cell('td', n)); return tr; }
      const last = document.createElement('td');
      if (!n && !['activity', 'success'].includes(x.slug)) {
        const b = cell('button', '削除');
        b.className = 'danger';
        b.onclick = () => { if (confirm('このカテゴリーを削除しますか？')) run(() => DB.removeCategory(x.slug), '削除しました'); };
        last.append(b);
      }
      tr.append(cell('td', x.name), cell('td', x.slug), cell('td', n), last);
      return tr;
    }));
  }
  function run(fn, done) {
    try { fn(); draw(); msg.textContent = done; return true; } catch (e) { msg.textContent = e.message; return false; }
  }
  add.onsubmit = e => {
    e.preventDefault();
    if (run(() => isCat ? DB.addCategory(slug.value.trim(), catname.value) : DB.addYear(newyear.value), '追加しました')) add.reset();
  };
  draw();
})();
