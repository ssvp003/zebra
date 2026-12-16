# zebra

**zebra** は、Tauri v2 + React + TypeScript で作られたシンプルで軽量なデスクトップ向け Todo 管理アプリです。  
データはすべてお使いの PC のローカル環境に JSON ファイルとして保存され、外部サーバーへの送信は一切行いません。

---

## 主な機能

- **タスクの追加・完了・復元・削除**: モーダルからタスク名と期限日（任意）を入力して登録。完了したタスクの復元にも対応しています。
- **期限日の表示・期限切れハイライト**: 期限日を過ぎた未完了タスクを自動で強調表示します。
- **未完了 / 完了タブ切り替え**: タブごとの件数バッジ付きで現在のタスク状況をすぐに把握できます。
- **完了済みタスクの自動削除**: 完了してから 1 週間経過したタスクを自動的に整理します（設定画面からいつでも ON / OFF 切り替え可能）。

---

## ダウンロード & インストール

[GitHub Releases](https://github.com/ssvp003/zebra/releases) の最新リリースから、お使いの OS に対応するインストーラーをダウンロードしてください。

| OS | 配布ファイル |
| :--- | :--- |
| **Windows** | `zebra_<version>_x64-setup.exe` または `zebra_<version>_x64_en-US.msi` |
| **macOS**（Apple Silicon / Intel 両対応） | `zebra_<version>_universal.dmg` |
| **Linux**（Debian / Ubuntu 系） | `zebra_<version>_amd64.deb` または `zebra_<version>_amd64.AppImage` |

### 初回起動時に警告が表示される場合
本アプリはコード署名証明書を付与していないため、初回起動時に OS のセキュリティ警告が出ることがあります。

- **Windows（SmartScreen）**: 「詳細情報」→「実行」をクリックして起動してください。
- **macOS（Gatekeeper）**: アプリを「アプリケーション」フォルダへコピーしたあと、**Control キーを押しながらクリック（または右クリック）→「開く」** を選択してください。
- **Linux（AppImage）**: 実行権限を付与してから起動してください。
  ```bash
  chmod +x zebra_*.AppImage
  ./zebra_*.AppImage
  ```

---

## 使い方

1. **タスクを追加する**: 画面上部の「**＋ タスクを追加**」ボタンを押し、タスク名（必須）と期限日（任意）を入力して「追加」をクリックします。
2. **タスクを完了・復元する**: タスク左側のチェックボックスをクリックすると「完了」タブへ移動します。「完了」タブの「復元」ボタンから未完了に戻せます。
3. **タスクを削除する**: 「未完了」タブの各タスク右側にある「削除」ボタンで完全に削除します。
4. **自動削除を設定する**: 右上の「**設定**」ボタンから「完了済みタスクの自動削除」の ON / OFF を切り替えられます（初期設定は ON）。

---

## データの保存場所

タスクと設定は、各 OS のアプリデータディレクトリ内の `todos.json` に自動保存されます。

- **Windows**: `%APPDATA%\<bundle-identifier>\todos.json`
- **macOS**: `~/Library/Application Support/<bundle-identifier>/todos.json`
- **Linux**: `~/.local/share/<bundle-identifier>/todos.json`

---

## 開発者向け情報

開発環境での起動・ビルド手順は以下です（事前要件: Node.js 22 以上、Rust stable、Tauri v2 の OS 別ビルド依存パッケージ）。

```bash
# 依存パッケージのインストール
npm install

# 開発モードで起動
npm run tauri dev

# リリース用インストーラーのローカルビルド
npm run tauri build
```

アーキテクチャや開発規約の詳細は [`AGENT.md`](./AGENT.md) を参照してください。

---

## ライセンス
[GPL v3](./LICENSE)
