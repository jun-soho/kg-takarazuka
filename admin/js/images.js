// 画像を assets/img/カテゴリー/ に書き出す(Chrome・Edge の File System Access API を使用)
const ImageStore = (() => {
  const supported = () => typeof window.showDirectoryPicker === 'function';

  // 選んだフォルダを IndexedDB に覚えておく(使えない場合は毎回選ぶ)
  function idb(mode, fn) {
    return new Promise(resolve => {
      try {
        const open = indexedDB.open('blog-test', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('handles');
        open.onerror = () => resolve(null);
        open.onsuccess = () => {
          try {
            const req = fn(open.result.transaction('handles', mode).objectStore('handles'));
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
          } catch (e) { resolve(null); }
        };
      } catch (e) { resolve(null); }
    });
  }

  async function siteFolder() {
    const saved = await idb('readonly', s => s.get('site'));
    if (saved && await saved.requestPermission({ mode: 'readwrite' }) === 'granted') return saved;
    alert('画像の保存先として、サイトのフォルダ（admin と assets があるフォルダ）を選んでください');
    const dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    try { await dir.getDirectoryHandle('admin'); await dir.getDirectoryHandle('assets'); }
    catch (e) { throw new Error('admin と assets があるフォルダを選んでください'); }
    await idb('readwrite', s => s.put(dir, 'site'));
    return dir;
  }

  const embedded = src => typeof src === 'string' && src.startsWith('data:image/');
  // 記事内の画像の場所を [オブジェクト, キー] で集める
  function slots(post) {
    const list = [[post, 'thumbnail']];
    post.blocks.forEach(b => {
      if (b.type === 'image') list.push([b, 'src']);
      if (b.type === 'grid') b.cells.forEach(c => list.push([c, 'image']));
    });
    return list.filter(([o, k]) => embedded(o[k]));
  }

  // post 内の埋め込み画像をファイルにして、パスに置き換える
  async function writeAll(post) {
    let dir = await siteFolder();
    for (const name of ['assets', 'img', post.category]) dir = await dir.getDirectoryHandle(name, { create: true });
    const stamp = Date.now().toString(36);
    let n = 0;
    for (const [obj, key] of slots(post)) {
      const blob = await (await fetch(obj[key])).blob();
      const name = post.id + '-' + stamp + '-' + (++n) + '.' + blob.type.split('/')[1];
      const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await out.write(blob);
      await out.close();
      obj[key] = 'assets/img/' + post.category + '/' + name;
    }
  }
  return { supported, writeAll, has: post => slots(post).length > 0 };
})();
