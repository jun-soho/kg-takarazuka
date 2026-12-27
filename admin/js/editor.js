Auth.require();
(() => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const button = (text, onclick) => h('button', { type: 'button', textContent: text, onclick });
  const label = (text, el) => h('label', {}, text, el);
  const fail = e => { msg.textContent = e.message; };
  let dirty = false;

  const id = new URLSearchParams(location.search).get('id');
  const isEdit = document.body.dataset.mode === 'edit';
  const found = isEdit && DB.load().posts.find(p => p.id === id);
  if (isEdit && !found) { fail(new Error('記事が見つかりません。一覧から選び直してください')); return; }
  const post = found || { title: '', category: '', year: new Date().getFullYear(), thumbnail: '', blocks: [] };

  function imageField(text, obj, key) {
    const img = h('img', { className: 'preview', alt: '' });
    const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/gif,image/webp' });
    const remove = button('画像を外す', () => { obj[key] = ''; input.value = ''; dirty = true; show(); });
    const show = () => { img.hidden = remove.hidden = !obj[key]; if (obj[key]) img.src = DB.assetUrl(obj[key]); };
    input.onchange = async () => {
      if (!input.files[0]) return;
      try { obj[key] = await DB.readImage(input.files[0]); dirty = true; show(); } catch (e) { fail(e); }
    };
    show();
    return h('div', {}, label(text, input), img, remove);
  }
  const area = (text, value, set) => label(text, h('textarea', { rows: 4, value, oninput: e => set(e.target.value) }));

  const names = { text: 'テキスト', list: 'リスト', grid: 'グリッド', table: 'テーブル', image: '画像' };
  const create = {
    text: () => ({ type: 'text', text: '' }),
    list: () => ({ type: 'list', items: [] }),
    grid: () => ({ type: 'grid', columns: 2, cells: [{ text: '', image: '' }, { text: '', image: '' }] }),
    table: () => ({ type: 'table', rows: [['', ''], ['', '']] }),
    image: () => ({ type: 'image', src: '', alt: '' })
  };
  const fields = {
    text: b => [area('本文', b.text, v => b.text = v)],
    list: b => [area('1行に1項目', b.items.join('\n'), v => b.items = v.split('\n'))],
    image: b => [imageField('画像ファイル', b, 'src'), label('画像の説明', h('input', { value: b.alt, oninput: e => b.alt = e.target.value }))],
    grid: b => {
      const cols = h('select', { onchange: e => b.columns = Number(e.target.value) }, new Option('2列', 2), new Option('3列', 3));
      cols.value = b.columns;
      return [label('列数', cols),
        ...b.cells.map((c, i) => h('fieldset', {}, h('legend', { textContent: 'マス ' + (i + 1) }),
          area('本文', c.text, v => c.text = v), imageField('画像', c, 'image'),
          label('画像の説明', h('input', { value: c.alt || '', oninput: e => c.alt = e.target.value })),
          button('このマスを削除する', () => {
            if ((c.text || c.image) && !confirm('このマスを削除しますか？')) return;
            b.cells.splice(i, 1); changed();
          }))),
        button('マスを追加する', () => { b.cells.push({ text: '', image: '' }); changed(); })];
    },
    table: b => [
      h('div', { className: 'scroll' }, h('table', {}, ...b.rows.map(row => h('tr', {},
        ...row.map((v, i) => h('td', {}, h('input', { value: v, ariaLabel: 'セル', oninput: e => row[i] = e.target.value }))))))),
      button('行を追加する', () => { b.rows.push(b.rows[0].map(() => '')); changed(); }),
      button('列を追加する', () => { b.rows.forEach(r => r.push('')); changed(); }),
      button('最後の行を削除する', () => {
        if (b.rows.length <= 1) return;
        if (b.rows[b.rows.length - 1].some(v => v) && !confirm('最後の行を削除しますか？')) return;
        b.rows.pop(); changed();
      }),
      button('最後の列を削除する', () => {
        if (b.rows[0].length <= 1) return;
        if (b.rows.some(r => r[r.length - 1]) && !confirm('最後の列を削除しますか？')) return;
        b.rows.forEach(r => r.pop()); changed();
      }),
      h('label', { className: 'check' },
        h('input', { type: 'checkbox', checked: b.header !== false, onchange: e => { b.header = e.target.checked; dirty = true; } }),
        '1行目を見出しにする')]
  };

  const blocks = h('div');
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= post.blocks.length) return;
    [post.blocks[i], post.blocks[j]] = [post.blocks[j], post.blocks[i]];
    changed();
  };
  function draw() {
    blocks.replaceChildren(...post.blocks.map((b, i) => h('fieldset', {}, h('legend', { textContent: names[b.type] }),
      ...fields[b.type](b),
      h('div', {}, button('上へ', () => move(i, -1)), button('下へ', () => move(i, 1)),
        button('複製する', () => { post.blocks.splice(i + 1, 0, structuredClone(b)); changed(); }),
        h('button', { type: 'button', className: 'danger', textContent: 'ブロックを削除する', onclick: () => { if (confirm('このブロックを削除しますか？')) { post.blocks.splice(i, 1); changed(); } } })))));
  }
  function changed() { dirty = true; draw(); }

  const title = h('input', { value: post.title });
  const category = h('select');
  const year = h('select');
  function options(cat, y) {
    category.replaceChildren(new Option('選んでください', ''), ...DB.load().categories.map(c => new Option(c.name, c.slug)));
    category.value = cat;
    year.replaceChildren(...DB.years().map(v => new Option(v + '年', v)));
    year.value = y;
  }
  options(post.category, post.year);

  const addCategory = button('カテゴリーを追加する', () => {
    const name = prompt('カテゴリー名');
    if (name === null) return;
    const slug = prompt('フォルダ名（半角英数字とハイフン）');
    if (slug === null) return;
    try { DB.addCategory(slug.trim(), name); options(slug.trim(), year.value); } catch (e) { fail(e); }
  });
  const addYear = button('年を追加する', () => {
    const y = prompt('追加する年（西暦）');
    if (y === null) return;
    try { DB.addYear(y); options(category.value, Number(y)); } catch (e) { fail(e); }
  });
  const save = button('保存する', async () => {
    save.disabled = true;
    msg.textContent = '';
    try {
      const input = { ...post, title: title.value, category: category.value, year: year.value,
        blocks: cleanBlocks() };
      const savedPost = DB.savePost(input);
      post.id = savedPost.id; // やり直しても記事が重複しないようにする
      post.updatedAt = savedPost.updatedAt; // 自分の保存を「別の画面の更新」と扱わないようにする
      if (ImageStore.has(savedPost)) {
        if (ImageStore.supported()) {
          try { await ImageStore.writeAll(savedPost); }
          catch (e) { throw new Error('記事は保存しましたが、画像をファイルにできませんでした。もう一度「保存する」を押してください（' + (e.name === 'AbortError' ? 'フォルダが選ばれていません' : e.message) + '）'); }
          post.updatedAt = DB.savePost(savedPost).updatedAt;
        } else {
          alert('このブラウザは assets/img/ への保存に対応していないため、画像はデータ内に保存しました。ChromeかEdgeで保存し直すとファイルになります');
        }
      }
      sessionStorage.setItem('blog-saved', savedPost.id);
      dirty = false;
      location.href = 'list.html';
    } catch (e) { fail(e); save.disabled = false; }
  });

  function cleanBlocks() {
    return post.blocks.map(b => b.type === 'list' ? { ...b, items: b.items.filter(s => s.trim()) } : b);
  }
  // プレビューは iframe に表示し、公開ページと同じ site.css だけを当てる
  const dialog = h('dialog', { className: 'preview-dialog' });
  function preview() {
    const frame = h('iframe', { title: 'プレビュー' });
    const width = (text, value) => button(text, () => frame.style.width = value);
    frame.onload = () => {
      const date = new Date(post.createdAt || Date.now()).toLocaleDateString('ja-JP');
      frame.contentDocument.querySelector('main').append(
        h('h1', { textContent: title.value }),
        h('small', { textContent: year.value + '年　' + date }),
        h('article', {}, post.thumbnail ? h('img', { src: DB.assetUrl(post.thumbnail), alt: '' }) : '', ...Render(cleanBlocks())));
    };
    frame.srcdoc = '<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="../assets/site.css"></head><body><main></main></body></html>';
    dialog.replaceChildren(h('div', { className: 'preview-tools' },
      width('PC幅', '100%'), width('スマホ幅', '375px'), button('プレビューを閉じる', () => dialog.close())), frame);
    dialog.showModal();
  }
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save.click(); }
  });
  function postInfo() {
    const special = ['activity', 'success'].includes(post.category);
    const url = (special ? '../' + post.category + '/detail.html?id=' : '../detail.html?cat=' + encodeURIComponent(post.category) + '&id=') + encodeURIComponent(post.id);
    const info = h('div', { className: 'info' },
      h('div', { textContent: 'ID：' + post.id }),
      h('div', { textContent: '作成日時：' + new Date(post.createdAt).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' }) }),
      h('a', { href: url, target: '_blank', rel: 'noopener', textContent: '公開ページを表示（保存済みの内容）' }));
    const del = button('この記事を削除する', () => {
      if (!confirm('この記事を削除しますか？\n一覧画面で取り消せます。未保存の変更は戻りません')) return;
      try {
        const last = DB.load().posts.find(p => p.id === post.id); // 最後に保存した内容
        if (!last) throw new Error('記事が見つかりません');
        DB.deletePost(last.id);
        sessionStorage.setItem('blog-deleted', JSON.stringify(last));
        dirty = false;
        location.href = 'list.html';
      } catch (e) { fail(e); }
    });
    del.className = 'danger delete';
    return [info, del];
  }
  const panel = (heading, ...kids) => h('section', { className: 'panel' }, h('h2', { textContent: heading }), ...kids);
  app.append(
    panel('基本情報',
      label('タイトル（必須）', title),
      h('div', { className: 'pair' },
        h('div', {}, label('記事カテゴリー（必須）', category), addCategory),
        h('div', {}, label('年別（必須）', year), addYear))),
    panel('サムネイル', imageField('サムネイル画像', post, 'thumbnail')),
    h('h2', { textContent: '記事エリア' }), blocks,
    h('div', { className: 'panel adds' }, ...Object.keys(names).map(t => button('＋ ' + names[t] + 'を追加', () => { post.blocks.push(create[t]()); changed(); }))),
    h('div', { className: 'savebar' }, h('div', { className: 'main-actions' }, button('プレビュー', preview), save), ...(isEdit ? postInfo() : [])), dialog);
  save.className = 'primary';
  app.addEventListener('input', () => dirty = true);
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
  draw();
})();
