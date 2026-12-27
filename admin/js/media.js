// 画像一覧
Auth.require();
(() => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const button = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, onclick, className });
  const folderOf = x => x.path.split('/')[2];
  let images = [], posts = [], categories = [];

  async function call(action, body) {
    const res = await fetch('api.php?action=' + action, body
      ? { method: 'POST', headers: { 'X-Requested-With': 'blog' }, body: JSON.stringify(body) } : {});
    const data = await res.json().catch(() => ({ error: 'サーバーと通信できません' }));
    if (!res.ok || data.error) throw new Error(data.error || '通信に失敗しました');
    return data;
  }
  const usedBy = path => posts.filter(p => p.thumbnail === path ||
    p.blocks.some(b => b.src === path || (b.cells || []).some(c => c.image === path)));

  async function copy(path) {
    try { await navigator.clipboard.writeText(path); msg.textContent = 'パスをコピーしました'; }
    catch (e) { prompt('このパスをコピーしてください', path); }
  }
  async function remove(path) {
    if (!confirm('この画像を削除しますか？元に戻せません。\n' + path)) return;
    try { await call('delete-image', { path }); await load(); msg.textContent = '削除しました'; }
    catch (e) { msg.textContent = e.message; }
  }
  function card(x) {
    const name = x.path.split('/').pop();
    const src = DB.assetUrl(x.path.split('/').map(encodeURIComponent).join('/'));
    const used = usedBy(x.path);
    return h('li', {},
      h('button', { type: 'button', className: 'shot', ariaLabel: name + 'を拡大表示', onclick: () => { big.src = src; zoom.showModal(); } },
        h('img', { src, alt: '', loading: 'lazy' })),
      h('strong', { textContent: name }),
      h('small', { textContent: folderOf(x) + '／' + Math.ceil(x.size / 1024) + 'KB／' + new Date(x.time * 1000).toLocaleString('ja-JP') }),
      used.length
        ? h('div', {}, '使用中：', ...used.map(p => h('a', { href: 'edit.html?id=' + encodeURIComponent(p.id), textContent: p.title })))
        : h('div', { className: 'unused', textContent: '未使用' }),
      h('div', {}, button('パスをコピー', () => copy(x.path)), used.length ? '' : button('削除', () => remove(x.path), 'danger')));
  }
  function draw() {
    const shown = images.filter(x => !folder.value || folderOf(x) === folder.value);
    media.replaceChildren(...shown.map(card));
    count.textContent = shown.length ? shown.length + '件' : '画像はありません';
  }
  async function load() {
    const data = DB.load();
    posts = data.posts;
    categories = data.categories;
    images = (await call('media')).sort((a, b) => b.time - a.time);
    const value = folder.value;
    folder.replaceChildren(new Option('すべてのフォルダ', ''), ...[...new Set(images.map(folderOf))].map(f =>
      new Option((categories.find(c => c.slug === f) || {}).name || f, f)));
    folder.value = value;
    if (folder.selectedIndex < 0) folder.value = '';
    draw();
  }
  folder.onchange = draw;
  target.replaceChildren(...DB.load().categories.map(c => new Option(c.name + 'に保存', c.slug)));
  upload.onsubmit = async e => {
    e.preventDefault();
    send.disabled = true;
    let done = 0;
    const errors = [];
    for (const f of files.files) {
      msg.textContent = 'アップロード中… ' + f.name;
      try { await call('upload-image', { folder: target.value, data: await DB.readImage(f) }); done++; }
      catch (err) { errors.push(f.name + '：' + err.message); }
    }
    files.value = '';
    send.disabled = false;
    await load().catch(err => errors.push(err.message));
    msg.textContent = done + '件アップロードしました ' + errors.join(' ');
  };
  load().catch(e => msg.textContent = e.message);
})();
