(() => {
  document.body.classList.add('admin');
  const here = location.pathname.split('/').pop();
  const links = [['list.html', '投稿一覧'], ['entry.html', '新規追加'], ['category.html', 'カテゴリー'], ['year.html', '年別'], ['media.html', '画像一覧'], ['list.html#data', 'データ管理']];
  document.body.insertAdjacentHTML('afterbegin',
    '<div id="bar"><button type="button" id="toggle">☰ メニュー</button><a href="../index.html">サイトを表示</a><button type="button" class="out">ログアウト</button></div>' +
    '<nav id="side">' + links.map(([url, text]) => `<a href="${url}"${url === here + location.hash ? ' aria-current="page"' : ''}>${text}</a>`).join('') + '</nav>');
  document.querySelector('#bar .out').onclick = () => Auth.logout();
  document.getElementById('toggle').onclick = () => document.body.classList.toggle('open');
  addEventListener('hashchange', () => location.reload());
})();
