// ログインは api.php(PHPのセッション)で確認する
const Auth = {
  send(action, body) {
    const x = new XMLHttpRequest();
    x.open('POST', 'api.php?action=' + action, false);
    x.setRequestHeader('X-Requested-With', 'blog');
    x.send(body ? JSON.stringify(body) : null);
    return x.status === 200;
  },
  login(id, pass) {
    if (!this.send('login', { id, pass })) return false;
    sessionStorage.setItem('blog-test-login', '1');
    return true;
  },
  isLoggedIn: () => sessionStorage.getItem('blog-test-login') === '1',
  require() { if (!this.isLoggedIn()) location.replace('login.html'); },
  logout() { this.send('logout'); sessionStorage.removeItem('blog-test-login'); location.replace('login.html'); }
};
