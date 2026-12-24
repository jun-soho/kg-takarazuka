// テスト用の簡易ログイン。安全性はないので本番では使わない
const Auth = {
  login(id, pass) {
    if (id !== 'admin' || pass !== 'test1234') return false;
    sessionStorage.setItem('blog-test-login', '1');
    return true;
  },
  isLoggedIn: () => sessionStorage.getItem('blog-test-login') === '1',
  require() { if (!this.isLoggedIn()) location.replace('login.html'); },
  logout() { sessionStorage.removeItem('blog-test-login'); location.replace('login.html'); }
};
