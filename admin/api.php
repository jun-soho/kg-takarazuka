<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => !empty($_SERVER['HTTPS'])]);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$db = __DIR__ . '/db.json';

function out($code, $body) { http_response_code($code); echo $body; exit; }
function fail($code, $msg) { out($code, json_encode(['error' => $msg], JSON_UNESCAPED_UNICODE)); }

// 埋め込み画像を assets/img/カテゴリー/ のファイルにして、パスに置き換える
function save_images(&$v, $cat, $id) {
  if (is_array($v) || is_object($v)) { foreach ($v as &$child) save_images($child, $cat, $id); return; }
  if (!is_string($v) || !preg_match('#^data:image/(jpeg|png|gif|webp);base64,#', $v, $m)) return;
  $bin = base64_decode(substr($v, strlen($m[0])), true);
  if ($bin === false || !getimagesizefromstring($bin)) fail(400, '画像が正しくありません');
  $dir = dirname(__DIR__) . "/assets/img/$cat";
  if (!is_dir($dir) && !mkdir($dir, 0755, true)) fail(500, '画像フォルダを作れません');
  $name = preg_replace('/[^0-9-]/', '', $id) . '-' . substr(md5($bin), 0, 8) . '.' . $m[1];
  if (file_put_contents("$dir/$name", $bin) === false) fail(500, '画像を保存できません');
  $v = "assets/img/$cat/$name";
}

// 画像一覧と未使用画像の削除(ログイン中のみ)
function used_paths($v, &$set) {
  if (is_array($v) || is_object($v)) { foreach ($v as $child) used_paths($child, $set); }
  elseif (is_string($v)) $set[$v] = true;
}
if (($_GET['action'] ?? '') === 'media') {
  session_start();
  if (empty($_SESSION['login'])) fail(401, 'ログインし直してください');
  $root = dirname(__DIR__) . '/';
  $list = [];
  foreach (glob($root . 'assets/img/*/*') ?: [] as $f) {
    if (!is_file($f) || !preg_match('#\.(jpe?g|png|gif|webp)$#i', $f)) continue;
    $list[] = ['path' => substr($f, strlen($root)), 'size' => filesize($f), 'time' => filemtime($f)];
  }
  out(200, json_encode($list, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') out(200, is_file($db) ? file_get_contents($db) : 'null');
if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'blog') fail(403, '不正なリクエストです');
session_start();
$action = $_GET['action'] ?? 'save';
$body = file_get_contents('php://input');

if ($action === 'login') {
  $conf = require __DIR__ . '/config.php';
  $in = json_decode($body, true);
  if (($in['id'] ?? '') !== $conf['id'] || ($in['pass'] ?? '') !== $conf['pass']) { sleep(1); fail(401, 'IDかパスワードが違います'); }
  session_regenerate_id(true);
  $_SESSION['login'] = true;
  out(200, '{}');
}
if ($action === 'logout') { $_SESSION = []; session_destroy(); out(200, '{}'); }
if (empty($_SESSION['login'])) fail(401, 'ログインし直してください');

if ($action === 'upload-image') {
  $in = json_decode($body, true);
  $folder = $in['folder'] ?? '';
  $v = $in['data'] ?? '';
  $saved = is_file($db) ? json_decode(file_get_contents($db), true) : null;
  $slugs = array_merge(['activity', 'success'], array_column($saved['categories'] ?? [], 'slug'));
  if (!is_string($folder) || !preg_match('/\A[a-z0-9-]{1,30}\z/', $folder) || !in_array($folder, $slugs, true)) fail(400, 'フォルダを選んでください');
  if (!is_string($v) || strpos($v, 'data:image/') !== 0) fail(400, '画像が送られていません（大きすぎる可能性があります）');
  save_images($v, $folder, date('YmdHis'));
  if (strpos($v, 'assets/') !== 0) fail(400, '画像が正しくありません');
  out(200, json_encode(['path' => $v], JSON_UNESCAPED_SLASHES));
}

if ($action === 'delete-image') {
  $path = json_decode($body, true)['path'] ?? '';
  if (!is_string($path) || !preg_match('#\Aassets/img/[a-z0-9-]{1,30}/[^/\\\\]+\.(jpe?g|png|gif|webp)\z#i', $path)) fail(400, '画像の指定が正しくありません');
  $saved = is_file($db) ? json_decode(file_get_contents($db)) : new stdClass();
  if ($saved === null) fail(500, 'db.jsonを読めないため削除を中止しました');
  $used = [];
  used_paths($saved, $used);
  if (isset($used[$path])) fail(409, '記事で使用中の画像は削除できません');
  $file = dirname(__DIR__) . "/$path";
  if (!is_file($file) || !unlink($file)) fail(500, '画像を削除できませんでした');
  out(200, '{}');
}

$data = json_decode($body);
if (!is_object($data) || !is_array($data->categories ?? null) || !is_array($data->posts ?? null)) fail(400, '送信データが正しくありません（大きすぎる可能性があります）');
foreach ($data->posts as $post) {
  $cat = $post->category ?? '';
  if (!preg_match('/^[a-z0-9-]{1,30}$/', $cat)) fail(400, 'カテゴリーが正しくありません');
  save_images($post, $cat, (string)($post->id ?? ''));
}
$json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if (is_file($db)) copy($db, "$db.bak");
if (file_put_contents("$db.tmp", $json, LOCK_EX) === false || !rename("$db.tmp", $db)) fail(500, 'db.jsonに書き込めません。権限を確認してください');
out(200, $json);
