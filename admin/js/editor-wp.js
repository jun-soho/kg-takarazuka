// editor.js が作った部品を2列に並べ替える
(() => {
  const root = document.getElementById('app');
  const [basic, thumb] = root.querySelectorAll(':scope > section.panel');
  if (!basic) return;
  const el = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
  const box = (title, ...kids) => el('section', 'panel', el('h2', '', title), ...kids);
  const [category, year] = basic.querySelector('.pair').children;
  const save = root.querySelector('.savebar');
  const dialog = root.querySelector('dialog');
  const title = basic.querySelector('label');
  basic.remove();
  const main = el('div', '', el('div', 'panel', title), ...[...root.children].filter(c => c !== thumb && c !== save && c !== dialog));
  const side = el('aside', '', box('公開', save), box('カテゴリー', category), box('年別', year), thumb);
  root.prepend(el('div', 'cols', main, side));
})();

// 記事ブロックの見出しバー・折りたたみ・途中追加(editor.js が描き直すたびに実行)
(() => {
  const root = document.getElementById('app');
  const adds = root.querySelector('.adds');
  if (!adds) return;
  const list = adds.previousElementSibling;
  const closed = []; // ブロックの位置ごとの開閉状態
  const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const button = (text, onclick) => Object.assign(make('button', '', text), { type: 'button', onclick });
  const blocks = () => [...list.children].filter(c => c.tagName === 'FIELDSET');

  function insert(at, type) {
    closed.splice(at, 0, false);
    adds.querySelectorAll('button')[type].click(); // 末尾に追加してから上へ移動
    for (let i = blocks().length - 1; i > at; i--) blocks()[i].querySelector(':scope > div:last-child button').click();
  }
  function inserter(at) {
    const box = make('div', 'inserter');
    const menu = make('div', 'choices');
    menu.hidden = true;
    menu.append(...[...adds.querySelectorAll('button')].map((b, type) => button(b.textContent, () => insert(at, type))));
    const plus = button('＋', () => menu.hidden = !menu.hidden);
    plus.title = plus.ariaLabel = 'ここにブロックを追加';
    box.append(plus, menu);
    return box;
  }
  function decorate(fs, i) {
    const tools = fs.querySelector(':scope > div:last-child');
    const [up, down, copy, del] = tools.querySelectorAll('button');
    const wrap = (b, change) => { const run = b.onclick; b.onclick = () => change(run); };
    const swap = (run, j) => { if (j >= 0 && j < blocks().length) [closed[i], closed[j]] = [closed[j], closed[i]]; run(); };
    wrap(up, run => swap(run, i - 1));
    wrap(down, run => swap(run, i + 1));
    wrap(copy, run => { closed.splice(i + 1, 0, closed[i]); run(); });
    wrap(del, run => { const n = blocks().length; run(); if (blocks().length < n) closed.splice(i, 1); });
    up.textContent = '↑'; up.title = up.ariaLabel = '上へ';
    down.textContent = '↓'; down.title = down.ariaLabel = '下へ';
    copy.textContent = '複製'; del.textContent = '削除';

    const name = fs.querySelector(':scope > legend').textContent;
    const summary = make('span', 'summary');
    const toggle = button('', () => set(!closed[i]));
    const set = value => {
      closed[i] = value;
      fs.classList.toggle('closed', value);
      toggle.textContent = (value ? '▶ ' : '▼ ') + name;
      toggle.ariaExpanded = String(!value);
      const first = fs.querySelector('textarea, input:not([type=file])');
      summary.textContent = value && first ? first.value.split('\n')[0].slice(0, 40) : '';
    };
    const bar = make('div', 'bar');
    bar.onclick = e => { if (e.target === bar || e.target === summary) set(!closed[i]); };
    tools.className = 'tools-right';
    bar.append(toggle, summary, tools);
    fs.querySelector(':scope > legend').after(bar);
    fs.classList.add('block');

    const cells = fs.querySelectorAll(':scope > fieldset');
    const cols = fs.querySelector(':scope > label > select');
    if (cols) {
      const grid = make('div', 'cells');
      const apply = () => grid.style.setProperty('--cols', cols.value);
      (cells[0] ? cells[0] : cols.parentElement.nextSibling).before(grid);
      grid.append(...cells);
      cols.addEventListener('change', apply);
      apply();
    }
    const scroll = fs.querySelector(':scope > .scroll');
    if (scroll) {
      fs.classList.add('is-table');
      const row = make('div', 'table-tools');
      row.append(...fs.querySelectorAll(':scope > button'));
      scroll.after(row);
    }
    set(!!closed[i]);
  }
  function refresh() {
    list.querySelectorAll(':scope > .inserter').forEach(e => e.remove());
    blocks().forEach((fs, i) => {
      if (!fs.classList.contains('block')) decorate(fs, i);
      fs.before(inserter(i));
    });
    observer.takeRecords();
  }
  const observer = new MutationObserver(refresh);
  observer.observe(list, { childList: true });
  refresh();
})();

// 記事エリアを1つの枠にまとめる
(() => {
  const adds = document.querySelector('#app .adds');
  if (!adds) return;
  const list = adds.previousElementSibling;
  const heading = list.previousElementSibling;
  const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const area = make('section', 'area');
  const empty = make('p', 'empty', 'ブロックがありません。下のボタンから追加してください');
  heading.before(area);
  list.className = 'block-list';
  area.append(heading, make('p', 'note', '上から順に、記事ページに表示されます'), empty, list, adds);
  adds.className = 'adds';
  adds.prepend(make('p', '', 'ブロックを末尾に追加'));
  const count = () => {
    const n = list.querySelectorAll(':scope > fieldset').length;
    heading.textContent = '記事エリア（' + n + 'ブロック）';
    empty.hidden = n > 0;
  };
  new MutationObserver(count).observe(list, { childList: true });
  count();
})();

// すべて開閉・追加や移動の強調・本文欄の自動高さ
(() => {
  const area = document.querySelector('#app .area');
  if (!area) return;
  const list = area.querySelector('.block-list');
  const blocks = () => [...list.querySelectorAll(':scope > fieldset')];
  const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

  const grow = () => area.querySelectorAll('textarea').forEach(t => {
    if (!t.offsetParent) return; // 閉じているブロックは開いたときに調整
    const y = scrollY;
    t.rows = 2;
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 2 + 'px';
    scrollTo(scrollX, y);
  });
  const mark = () => blocks().forEach(fs => fs.dataset.type = fs.querySelector(':scope > legend').textContent);

  const all = make('div', 'all-toggle');
  [['すべて閉じる', 'true'], ['すべて開く', 'false']].forEach(([text, state]) => {
    const b = make('button', '', text);
    b.type = 'button';
    b.onclick = () => {
      list.querySelectorAll(':scope > fieldset > .bar > button:first-child').forEach(t => { if (t.ariaExpanded === state) t.click(); });
      grow();
    };
    all.append(b);
  });
  list.before(all);

  area.addEventListener('click', e => {
    const b = e.target.closest('button, .bar');
    if (!e.isTrusted || !b) return;
    const i = blocks().indexOf(b.closest('.block-list > fieldset'));
    let to = -1;
    if (b.title === '上へ') to = i - 1;
    else if (b.title === '下へ') to = i + 1;
    else if (b.textContent === '複製') to = i + 1;
    else if (b.closest('.adds')) to = blocks().length;
    else if (b.closest('.choices')) {
      for (let n = b.closest('.inserter').nextElementSibling; n && to < 0; n = n.nextElementSibling) to = blocks().indexOf(n);
      if (to < 0) to = blocks().length;
    }
    setTimeout(() => {
      grow();
      const fs = blocks()[to];
      if (!fs) return;
      fs.classList.add('flash');
      fs.scrollIntoView({ block: 'nearest' });
      setTimeout(() => fs.classList.remove('flash'), 1200);
    });
  }, true);
  area.addEventListener('input', grow);
  addEventListener('resize', grow);
  new MutationObserver(() => { mark(); grow(); }).observe(list, { childList: true });
  mark();
  grow();
})();
