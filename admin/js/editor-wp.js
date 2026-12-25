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
