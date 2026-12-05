# サーバーへの自動反映（プル方式）

VPS が 5 分おきに GitHub の `master` を確認し、変更があれば `/usr/share/nginx/html/` へ反映します。
GitHub 側に鍵やパスワードは置きません。VPS へ新しく入口（ポート）を開ける必要もありません。

- 反映するのは `master` にマージされた内容だけです
- `count.dat`（アクセスカウンターの数値）はサーバー側の値をそのまま残します
- `.git` や `deploy/` フォルダなど、サイトに不要なものは公開フォルダへ送りません
- リポジトリから削除したファイルは、公開フォルダからは自動では消しません（必要なら手で削除）

## 設定手順（VPS 上で root として 1 回だけ）

### 1. 念のため今の公開フォルダをバックアップ

```bash
tar czf /root/html-backup-$(date +%Y%m%d).tgz -C /usr/share/nginx html
```

### 2. git と rsync があるか確認

```bash
git --version
rsync --version | head -1
git ls-remote https://github.com/VerzeArtie/WebSite.git master
```

最後のコマンドで英数字の列と `refs/heads/master` が表示されれば、VPS から GitHub に届いています。
git や rsync が無い場合は `dnf install git rsync` で入れます。

### 3. 反映専用のユーザーを作り、公開フォルダの書き込み権限を渡す

```bash
useradd -m -s /bin/bash webdeploy

# count.dat 以外を webdeploy の持ち物にする（count.dat は今の持ち主のまま）
find /usr/share/nginx/html ! -name count.dat -exec chown webdeploy:webdeploy {} +
```

root ではなく専用ユーザーで動かすので、万一スクリプトに問題があっても、触れるのは公開フォルダだけです。

### 4. スクリプトを置く

```bash
curl -fsSL -o /usr/local/bin/webdeploy.sh \
  https://raw.githubusercontent.com/VerzeArtie/WebSite/master/deploy/pull-deploy.sh
chmod 755 /usr/local/bin/webdeploy.sh
```

スクリプトはリポジトリの外（`/usr/local/bin`）に置きます。
リポジトリ側のスクリプトを書き換えても、サーバーで勝手に新しい処理が動くことはありません。
スクリプトを更新したいときは、この手順をもう一度実行します。

### 5. 手動で 1 回動かして確認

```bash
sudo -u webdeploy /usr/local/bin/webdeploy.sh
tail -n 5 /home/webdeploy/webdeploy.log
```

ログの最後に「反映しました: …」と出て、ブラウザでサイトが正しく表示されれば OK です。
初回だけは全ファイルが転送されます（中身が同じなら見た目は変わりません）。

### 6. 5 分おきに自動実行する

```bash
echo '*/5 * * * * webdeploy /usr/local/bin/webdeploy.sh' > /etc/cron.d/webdeploy
chmod 644 /etc/cron.d/webdeploy
```

## 日々の使い方

- GitHub で PR をマージ → 最大 5 分後にサイトへ反映されます
- 反映の記録: `tail /home/webdeploy/webdeploy.log`
- 自動反映を止めたいとき: `rm /etc/cron.d/webdeploy`

## うまくいかないとき

- ログに `ERROR` が出ている: その上の行に原因が出ています
- ページが 403 になる: SELinux のラベルを直します `restorecon -R /usr/share/nginx/html`
- 新しくカウンターを追加した場合: `count.dat` は送られないので、その 1 ファイルだけ手でアップロードします
