// 行の操作ボタンをタイトルの下へ移す(list.js が行を描き直すたびに実行)
(() => {
  const move = () => items.querySelectorAll('tr').forEach(tr => {
    const actions = tr.querySelector('.c-act .actions');
    if (!actions) return;
    const [edit, ...rest] = actions.querySelectorAll('button');
    const [view, copy, del] = rest;
    edit.textContent = '編集'; edit.className = '';
    view.textContent = '表示'; copy.textContent = '複製'; del.textContent = '削除';
    const box = document.createElement('div');
    box.className = 'row-actions';
    box.append(edit, copy, del, view);
    tr.querySelector('.c-title').append(box);
    actions.remove();
  });
  new MutationObserver(move).observe(items, { childList: true });
  move();
})();
