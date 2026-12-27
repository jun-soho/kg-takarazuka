// データは admin/db.json に保存する(読み書きは admin/api.php)
const DB = (() => {
  // 表示中のページから見たサイトの一番上の場所
  const own = typeof document !== 'undefined' && document.currentScript ? document.currentScript.getAttribute('src') : '';
  const BASE = own === 'js/db.js' ? '../' : own.replace('admin/js/db.js', '');
  const assetUrl = src => String(src).startsWith('assets/') ? BASE + src : src;
  const initial = () => ({
    categories: [
      { slug: 'activity', name: '活動報告' },
      { slug: 'success', name: '宝塚支部会員' }
    ],
    extraYears: [],
    posts: []
  });
  const isValid = d => d && Array.isArray(d.categories) && Array.isArray(d.extraYears) && Array.isArray(d.posts);

  // ID = 作成日時(日本時間・24時間表記)の YYYYMMDDHHmm。同じ分に複数あるときは -2, -3 を付ける
  const ID_RE = /^\d{12}(-\d+)?$/;
  function makeId(createdAt, used) {
    const d = new Date(new Date(createdAt).getTime() + 9 * 60 * 60 * 1000);
    const base = d.toISOString().replace(/\D/g, '').slice(0, 12);
    let id = base;
    for (let n = 2; used.has(id); n++) id = base + '-' + n;
    used.add(id);
    return id;
  }

  function request(method, body) {
    const x = new XMLHttpRequest();
    x.open(method, BASE + 'admin/api.php', false);
    if (body) x.setRequestHeader('X-Requested-With', 'blog');
    x.send(body || null);
    let data;
    try { data = JSON.parse(x.responseText); } catch (e) { throw new Error('サーバーと通信できません。PHPが動く場所で開いてください'); }
    if (x.status !== 200) throw new Error(data.error || '通信に失敗しました');
    return data;
  }
  function load() {
    const data = request('GET');
    if (data === null) return initial();
    if (!isValid(data)) throw new Error('db.jsonの形式が正しくありません');
    // 以前の形式のIDは作成日時の形式に置き換える
    const used = new Set(data.posts.map(p => p.id).filter(id => ID_RE.test(id)));
    data.posts.forEach(p => { if (!ID_RE.test(p.id)) p.id = makeId(p.createdAt, used); });
    return data;
  }
  const store = data => request('POST', JSON.stringify(data));
  function years() {
    const list = load().extraYears.slice();
    for (let y = new Date().getFullYear(); y >= 2015; y--) list.push(y);
    return [...new Set(list)].sort((a, b) => b - a);
  }

  // post: {id?, title, category, year, thumbnail, blocks}
  // blocks: {type:'text', text} | {type:'list', items:[]} | {type:'grid', columns, cells:[]}
  //         {type:'table', rows:[[]], header?} | {type:'image', src, alt}
  function savePost(input) {
    const data = load();
    const title = String(input.title || '').trim();
    const year = Number(input.year);
    if (!title) throw new Error('タイトルを入力してください');
    if (!data.categories.some(c => c.slug === input.category)) throw new Error('記事カテゴリーを選んでください');
    if (!years().includes(year)) throw new Error('年別を選んでください');
    const old = data.posts.find(p => p.id === input.id);
    if (input.id && !old) throw new Error('記事が見つかりません');
    if (old && old.updatedAt !== input.updatedAt) throw new Error('この記事は別の画面で更新されています。入力内容を控えてから、再読み込みしてください');
    const now = new Date().toISOString();
    const post = {
      id: old ? old.id : makeId(now, new Set(data.posts.map(p => p.id))),
      createdAt: old ? old.createdAt : now,
      updatedAt: now,
      title, category: input.category, year,
      thumbnail: input.thumbnail || '',
      blocks: Array.isArray(input.blocks) ? input.blocks : []
    };
    if (old) data.posts[data.posts.indexOf(old)] = post; else data.posts.push(post);
    // サーバーが画像をパスに置き換えた後の記事を返す
    return store(data).posts.find(p => p.id === post.id);
  }
  function deletePost(id) {
    const data = load();
    data.posts = data.posts.filter(p => p.id !== id);
    store(data);
  }
  function addCategory(slug, name) {
    const data = load();
    name = String(name || '').trim();
    if (!/^[a-z0-9-]{1,30}$/.test(slug) || ['admin', 'assets'].includes(slug)) throw new Error('フォルダ名は半角英数字とハイフンで入力してください');
    if (!name) throw new Error('カテゴリー名を入力してください');
    if (data.categories.some(c => c.slug === slug || c.name === name)) throw new Error('同じカテゴリーがあります');
    data.categories.push({ slug, name });
    store(data);
  }
  function addYear(year) {
    year = Number(year);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) throw new Error('年は1900〜2100で入力してください');
    const data = load();
    if (!years().includes(year)) { data.extraYears.push(year); store(data); }
  }
  // 画像は縮小して data URL にする(保存時にサーバーがファイルにする)
  async function readImage(file, max = 1200) {
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) throw new Error('JPEG・PNG・GIF・WebPの画像を選んでください');
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.8);
  }
  function exportJson() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(load(), null, 2)], { type: 'application/json' }));
    a.download = 'db.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function removeCategory(slug) {
    const data = load();
    if (data.posts.some(p => p.category === slug)) throw new Error('記事があるカテゴリーは削除できません');
    if (['activity', 'success'].includes(slug)) throw new Error('初期カテゴリーは削除できません');
    data.categories = data.categories.filter(c => c.slug !== slug);
    store(data);
  }
  function importJson(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('JSONとして読み込めません'); }
    if (!isValid(data) || !data.categories.every(c => c && /^[a-z0-9-]{1,30}$/.test(c.slug)) ||
        !data.posts.every(p => p && typeof p.id === 'string' && typeof p.title === 'string' && typeof p.createdAt === 'string' && Array.isArray(p.blocks))) {
      throw new Error('このサイトのdb.jsonではありません');
    }
    store(data);
  }
  function restorePosts(posts) {
    const data = load();
    const used = new Set(data.posts.map(p => p.id));
    posts.forEach(p => {
      data.posts.push(used.has(p.id) ? { ...p, id: makeId(p.createdAt, used) } : p);
      used.add(p.id);
    });
    store(data);
  }
  return { assetUrl, restorePosts, removeCategory, importJson, load, years, savePost, deletePost, addCategory, addYear, readImage, exportJson };
})();
