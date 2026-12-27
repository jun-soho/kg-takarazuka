// テーブルブロックの編集部品
// b: {type:'table', rows:[[]], header?, headerCol?, align?:[], widths?:[], merges?:[{r,c,rs,cs}]}
const TableEditor = (b, onChange) => {
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const root = h('div', { className: 'te' });
  let sel = { r: 0, c: 0, r2: 0, c2: 0 }; // 起点と終点
  let extend = false, message = '';

  const nr = () => b.rows.length;
  const nc = () => b.rows[0].length;
  // 古いデータにも列の設定をそろえる
  function normalize() {
    b.merges = b.merges || [];
    b.align = b.align || [];
    b.widths = b.widths || [];
    while (b.align.length < nc()) b.align.push('');
    while (b.widths.length < nc()) b.widths.push(0);
  }
  const at = (r, c) => b.merges.find(m => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs);

  // 選択範囲。結合セルにかかる場合は、結合全体まで広げる
  function range() {
    let r1 = Math.min(sel.r, sel.r2), r2 = Math.max(sel.r, sel.r2);
    let c1 = Math.min(sel.c, sel.c2), c2 = Math.max(sel.c, sel.c2);
    for (let grown = true; grown;) {
      grown = false;
      for (const m of b.merges) {
        const me = m.r + m.rs - 1, ce = m.c + m.cs - 1;
        if (m.r > r2 || me < r1 || m.c > c2 || ce < c1) continue;
        if (m.r < r1 || me > r2 || m.c < c1 || ce > c2) {
          r1 = Math.min(r1, m.r); r2 = Math.max(r2, me);
          c1 = Math.min(c1, m.c); c2 = Math.max(c2, ce);
          grown = true;
        }
      }
    }
    return { r1, r2, c1, c2 };
  }

  // 行と列で共通の挿入・削除(axis: 'r' か 'c')
  const size = axis => axis === 'r' ? 'rs' : 'cs';
  function insert(axis, i) {
    if (axis === 'r') b.rows.splice(i, 0, Array(nc()).fill(''));
    else {
      b.rows.forEach(row => row.splice(i, 0, ''));
      b.align.splice(i, 0, '');
      b.widths.splice(i, 0, 0);
    }
    b.merges.forEach(m => {
      if (m[axis] >= i) m[axis]++;
      else if (i < m[axis] + m[size(axis)]) m[size(axis)]++;
    });
  }
  function remove(axis, i) {
    // 結合の起点を消すときは、文字を隣へ移す
    b.merges.forEach(m => {
      if (m[axis] !== i || m[size(axis)] < 2) return;
      const r = m.r + (axis === 'r' ? 1 : 0), c = m.c + (axis === 'c' ? 1 : 0);
      b.rows[r][c] = b.rows[m.r][m.c];
    });
    if (axis === 'r') b.rows.splice(i, 1);
    else {
      b.rows.forEach(row => row.splice(i, 1));
      b.align.splice(i, 1);
      b.widths.splice(i, 1);
    }
    b.merges.forEach(m => {
      if (m[axis] > i) m[axis]--;
      else if (i < m[axis] + m[size(axis)]) m[size(axis)]--;
    });
    b.merges = b.merges.filter(m => m.rs > 0 && m.cs > 0 && m.rs * m.cs > 1);
  }
  function move(axis, d) {
    const i = sel[axis], j = i + d;
    if (j < 0 || j >= (axis === 'r' ? nr() : nc())) return false;
    // その方向に結合している行・列は入れ替えない
    if (b.merges.some(m => m[size(axis)] > 1 && [i, j].some(k => k >= m[axis] && k < m[axis] + m[size(axis)]))) {
      message = '結合セルがあるため移動できません。先に結合を解除してください';
      return true;
    }
    const swap = a => { [a[i], a[j]] = [a[j], a[i]]; };
    if (axis === 'r') swap(b.rows);
    else { b.rows.forEach(swap); swap(b.align); swap(b.widths); }
    b.merges.forEach(m => { if (m[axis] === i) m[axis] = j; else if (m[axis] === j) m[axis] = i; });
    sel[axis] = j;
    sel.r2 = sel.r; sel.c2 = sel.c;
  }

  function merge() {
    const { r1, r2, c1, c2 } = range();
    if (r1 === r2 && c1 === c2) { message = '結合するセルを2つ以上選んでください（Shift＋クリックか「範囲選択」）'; return; }
    const texts = [];
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      if (b.rows[r][c]) texts.push(b.rows[r][c]);
      b.rows[r][c] = '';
    }
    b.rows[r1][c1] = texts.join('\n');
    b.merges = b.merges.filter(m => !(m.r >= r1 && m.r <= r2 && m.c >= c1 && m.c <= c2));
    b.merges.push({ r: r1, c: c1, rs: r2 - r1 + 1, cs: c2 - c1 + 1 });
    sel = { r: r1, c: c1, r2: r1, c2: c1 };
  }
  function unmerge() {
    const { r1, r2, c1, c2 } = range();
    const rest = b.merges.filter(m => !(m.r >= r1 && m.r <= r2 && m.c >= c1 && m.c <= c2));
    if (rest.length === b.merges.length) message = '結合セルを選んでください';
    b.merges = rest;
  }

  // Excelなどのタブ区切りを2次元配列にする("" で囲まれた改行・タブに対応)
  function parseTsv(text) {
    const rows = [[]];
    let v = '', quoted = false;
    const s = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quoted) {
        if (ch !== '"') v += ch;
        else if (s[i + 1] === '"') { v += '"'; i++; }
        else quoted = false;
      } else if (ch === '"' && !v) quoted = true;
      else if (ch === '\t') { rows[rows.length - 1].push(v); v = ''; }
      else if (ch === '\n') { rows[rows.length - 1].push(v); v = ''; rows.push([]); }
      else v += ch;
    }
    rows[rows.length - 1].push(v);
    return rows;
  }
  function paste(e, r, c) {
    const text = e.clipboardData.getData('text/plain');
    const html = e.clipboardData.getData('text/html');
    if (!text.includes('\t') && !/<table/i.test(html)) return; // 普通の文字はそのまま貼り付ける
    e.preventDefault();
    const data = parseTsv(text);
    const h2 = data.length, w = Math.max(...data.map(x => x.length));
    const overwrites = data.some((row, i) => row.some((v, j) => (i || j) && (b.rows[r + i] || [])[c + j]));
    if (overwrites && !confirm('入力済みのセルを上書きします。よろしいですか？')) return;
    while (nr() < r + h2) insert('r', nr());
    while (nc() < c + w) insert('c', nc());
    // 貼り付け先にかかる結合は解除する
    b.merges = b.merges.filter(m => m.r >= r + h2 || m.r + m.rs <= r || m.c >= c + w || m.c + m.cs <= c);
    data.forEach((row, i) => row.forEach((v, j) => b.rows[r + i][c + j] = v));
    sel = { r, c, r2: r + h2 - 1, c2: c + w - 1 };
    message = h2 + '行×' + w + '列を貼り付けました';
    onChange();
    draw(true);
  }

  const cell = (r, c) => root.querySelector('textarea[data-r="' + r + '"][data-c="' + c + '"]');
  const fit = t => { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
  function mark() {
    const { r1, r2, c1, c2 } = range();
    root.querySelectorAll('textarea').forEach(t => {
      const r = Number(t.dataset.r), c = Number(t.dataset.c);
      t.parentElement.classList.toggle('selected', r >= r1 && r <= r2 && c >= c1 && c <= c2);
    });
    const col = sel.c;
    root.querySelector('.te-pos').textContent = (sel.r + 1) + '行目・' + (col + 1) + '列目';
    root.querySelector('.te-align').value = b.align[col];
    root.querySelector('.te-width').value = b.widths[col] || '';
  }
  function keydown(e, r, c) {
    // Enterは下のセルへ。Shift・Alt＋Enterは改行。日本語変換の確定は無視する
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    const m = at(r, c);
    let next = r + (m ? m.rs : 1);
    if (next >= nr()) return;
    const under = at(next, c);
    const t = under ? cell(under.r, under.c) : cell(next, c);
    t.focus();
    t.select();
  }

  const act = (text, fn, className = '') => h('button', { type: 'button', textContent: text, className, onclick: () => {
    message = '';
    if (fn() === false) return;
    onChange();
    draw(true);
  } });
  const group = (name, ...kids) => h('div', { className: 'te-group' }, h('span', { textContent: name }), ...kids);
  const toggleBox = (text, checked, set) => h('label', { className: 'check' },
    h('input', { type: 'checkbox', checked, onchange: e => { set(e.target.checked); onChange(); draw(); } }), text);
  const insertAt = (axis, after) => () => {
    const { r1, r2, c1, c2 } = range();
    const i = axis === 'r' ? (after ? r2 + 1 : r1) : (after ? c2 + 1 : c1);
    insert(axis, i);
    sel[axis] = i;
    sel.r2 = sel.r; sel.c2 = sel.c;
  };
  const removeSelected = axis => () => {
    const { r1, r2, c1, c2 } = range();
    const [from, to] = axis === 'r' ? [r1, r2] : [c1, c2];
    const total = axis === 'r' ? nr() : nc();
    const name = axis === 'r' ? '行' : '列';
    if (to - from + 1 >= total) { message = 'すべての' + name + 'は削除できません'; return; }
    const filled = b.rows.some((row, r) => row.some((v, c) => v && (axis === 'r' ? r : c) >= from && (axis === 'r' ? r : c) <= to));
    if (filled && !confirm('選択した' + name + 'を削除しますか？')) return false;
    for (let i = to; i >= from; i--) remove(axis, i);
    sel[axis] = Math.min(from, total - (to - from + 1) - 1);
    sel.r2 = sel.r; sel.c2 = sel.c;
  };

  function draw(focus) {
    normalize();
    const table = h('table', {}, ...b.rows.map((row, r) => h('tr', {}, ...row.flatMap((v, c) => {
      const m = at(r, c);
      if (m && (m.r !== r || m.c !== c)) return [];
      const t = h('textarea', { rows: 2, value: v, ariaLabel: (r + 1) + '行目' + (c + 1) + '列目',
        oninput: () => { row[c] = t.value; fit(t); },
        onkeydown: e => keydown(e, r, c),
        onpaste: e => paste(e, r, c),
        onpointerdown: e => {
          if (!e.shiftKey && !extend) return;
          e.preventDefault();
          sel.r2 = r; sel.c2 = c; mark();
        },
        onfocus: () => { sel = { r, c, r2: r, c2: c }; mark(); } });
      t.dataset.r = r; t.dataset.c = c;
      t.style.textAlign = b.align[c] || 'left';
      const head = (b.header !== false && r === 0) || (b.headerCol && c === 0);
      return [h('td', { rowSpan: m ? m.rs : 1, colSpan: m ? m.cs : 1, className: head ? 'head' : '' }, t)];
    }))));

    const align = h('select', { className: 'te-align', ariaLabel: '文字揃え', onchange: () => {
      const { c1, c2 } = range();
      for (let c = c1; c <= c2; c++) {
        b.align[c] = align.value;
        root.querySelectorAll('textarea[data-c="' + c + '"]').forEach(t => t.style.textAlign = align.value || 'left');
      }
      onChange();
    } }, new Option('左揃え', ''), new Option('中央揃え', 'center'), new Option('右揃え', 'right'));
    const width = h('input', { type: 'number', className: 'te-width', min: 5, max: 90, placeholder: '自動',
      oninput: () => {
        const n = Number(width.value);
        b.widths[sel.c] = n > 0 ? Math.min(n, 100) : 0;
        onChange();
      } });
    const range_ = act('範囲選択', () => { extend = !extend; });
    range_.setAttribute('aria-pressed', String(extend));

    root.replaceChildren(
      h('div', { className: 'te-bar' },
        group('行', act('上に挿入', insertAt('r', false)), act('下に挿入', insertAt('r', true)),
          act('↑移動', () => move('r', -1)), act('↓移動', () => move('r', 1)), act('行を削除', removeSelected('r'), 'danger')),
        group('列', act('左に挿入', insertAt('c', false)), act('右に挿入', insertAt('c', true)),
          act('←移動', () => move('c', -1)), act('→移動', () => move('c', 1)), act('列を削除', removeSelected('c'), 'danger')),
        group('セル', range_, act('結合', merge), act('結合を解除', unmerge)),
        group('列の設定', align, h('label', {}, '幅 ', width, ' %'))),
      h('div', { className: 'te-status' }, h('span', { className: 'te-pos' }), h('strong', { textContent: message, role: 'status' })),
      h('div', { className: 'scroll' }, table),
      h('p', { className: 'te-help', textContent: 'Enter：下のセルへ／Shift＋Enter：改行／Excelの表はセルに貼り付けできます' }),
      toggleBox('1行目を見出しにする', b.header !== false, v => b.header = v),
      toggleBox('1列目を見出しにする', !!b.headerCol, v => b.headerCol = v));
    mark();
    requestAnimationFrame(() => root.querySelectorAll('textarea').forEach(fit));
    if (focus) {
      const m = at(sel.r, sel.c);
      const keep = { ...sel };
      const t = m ? cell(m.r, m.c) : cell(sel.r, sel.c);
      t.focus({ preventScroll: true });
      sel = keep;
      mark();
    }
  }
  draw();
  return root;
};
