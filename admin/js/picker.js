// 画像欄に「画像一覧から選ぶ」を追加する
(() => {
  const root = document.getElementById('app');
  const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const folder = make('select', { ariaLabel: 'フォルダ', onchange: () => draw() });
  const note = make('p');
  const grid = make('ul', { className: 'media' });
  const dialog = make('dialog', { className: 'picker' });
  dialog.append(make('button', { type: 'button', textContent: '閉じる', onclick: () => dialog.close() }), folder, note, grid);
  document.body.append(dialog);
  let images = [], target;

  // editor.js の画像読み込みは、一覧から選んだ場合はパスをそのまま受け取る
  const read = DB.readImage;
  DB.readImage = file => file.picked ? Promise.resolve(file.picked) : read(file);

  function choose(path) {
    Object.defineProperty(target, 'files', { configurable: true, get: () => [{ picked: path }] });
    target.onchange();
    delete target.files;
    target.value = '';
    dialog.close();
  }
  function draw() {
    const shown = images.filter(x => !folder.value || x.path.split('/')[2] === folder.value);
    grid.replaceChildren(...shown.map(x => {
      const name = x.path.split('/').pop();
      const b = make('button', { type: 'button', className: 'shot', onclick: () => choose(x.path) });
      b.append(make('img', { src: DB.assetUrl(x.path.split('/').map(encodeURIComponent).join('/')), alt: '', loading: 'lazy' }), name);
      const li = make('li');
      li.append(b);
      return li;
    }));
    note.textContent = shown.length ? '画像をクリックして選んでください' : '画像はありません';
  }
  async function open(input) {
    target = input;
    grid.replaceChildren();
    note.textContent = '読み込み中…';
    dialog.showModal();
    try {
      const res = await fetch('api.php?action=media');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      images = data.sort((a, b) => b.time - a.time);
      const names = DB.load().categories;
      const value = folder.value;
      folder.replaceChildren(new Option('すべてのフォルダ', ''), ...[...new Set(images.map(x => x.path.split('/')[2]))].map(f =>
        new Option((names.find(c => c.slug === f) || {}).name || f, f)));
      folder.value = value;
      if (folder.selectedIndex < 0) folder.value = '';
      draw();
    } catch (e) { note.textContent = e.message || '画像一覧を読み込めません'; }
  }
  const add = () => root.querySelectorAll('input[type=file]').forEach(input => {
    if (input.dataset.picker) return;
    input.dataset.picker = '1';
    input.closest('label').after(make('button', { type: 'button', textContent: '画像一覧から選ぶ', onclick: () => open(input) }));
  });
  new MutationObserver(add).observe(root, { childList: true, subtree: true });
  add();
})();
