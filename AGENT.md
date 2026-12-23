# AGENT.md — zebra プロジェクトガイド

## プロジェクト概要
**zebra** は **Tauri v2 + React + TypeScript** で構築されたデスクトップ向け Todo 管理アプリケーションです。
データの永続化・状態更新・完了タスクの自動削除は **Rust バックエンド** に集約し、フロントエンドは UI 表示・ローカル日付での期限切れ判定・コマンド呼び出しに専念するアーキテクチャを採用しています。
また、同じデータファイルを操作できる Rust 製 CLI バイナリ（`zeb`）を同一クレート内のマルチバイナリ（`[[bin]]`）としてビルド・同梱しています。

---

## 技術スタック
- **フロントエンド**: React, TypeScript, Vite (`@tauri-apps/api` の `invoke` / `listen`)
- **バックエンド & CLI**: Tauri v2 / Rust (`serde`, `serde_json`, `tokio`, `uuid`, `clap`, `dirs`)
- **データ永続化**: Rust 側での JSON ファイル直接管理（`data_dir()/zebra/todo.json` へのアトミック書き込み）
  - ※ 旧 `@tauri-apps/plugin-store` / `tauri-plugin-store` は廃止済み
- **CI / リリース**: `.github/workflows/release.yml` が `v*` タグをトリガーに Windows / macOS Universal / Linux をビルドし、`zeb` CLI を同梱した GitHub Releases ドラフトを作成

---

## ディレクトリ構成

```text
zebra/
├── .github/
│   └── workflows/
│       └── release.yml         # v* タグプッシュ時の Windows / macOS Universal / Linux ビルドと Draft Release 作成
├── AGENT.md                    # 本ファイル（開発エージェント向け指示書）
├── README.md                   # ユーザー向けドキュメント
├── index.html                  # HTML エントリーポイント
├── package.json                # npm 依存・スクリプト・バージョン定義
├── vite.config.ts              # Vite 設定（ポート 1420 等）
├── tsconfig.json               # TypeScript 設定
├── src/                        # フロントエンド (React + TypeScript)
│   ├── api/
│   │   └── todoApi.ts          # Tauri invoke / listen ラッパー（install_cli 含む）
│   ├── components/
│   │   ├── AddTodoModal.tsx    # タスク追加モーダル
│   │   ├── SettingsModal.tsx   # 設定モーダル（自動削除 ON/OFF・zeb コマンド有効化）
│   │   └── TodoList.tsx        # タスク一覧表示・期限切れ判定
│   ├── hooks/
│   │   └── useTodos.ts         # 初期ロード・todos-updated 購読・状態操作
│   ├── types/
│   │   └── todo.ts             # Todo / AppSettings / AppState / FilterType
│   ├── App.tsx                 # レイアウト・タブ切り替え・モーダル制御
│   ├── App.css                 # スタイル定義（.error-banner 等含む）
│   └── main.tsx                # React マウント
└── src-tauri/                  # バックエンド & CLI (Rust)
    ├── capabilities/
    │   └── default.json        # Tauri v2 権限設定（core:default）
    ├── src/
    │   ├── bin/
    │   │   └── zeb.rs          # CLI コマンド（zeb add / ls / check / mv / rm）エントリーポイント
    │   ├── lib.rs              # Tauri 初期化・コマンド登録（install_cli 含む）・定期削除タスク
    │   ├── main.rs             # デスクトップ起動エントリーポイント（原則変更不要）
    │   ├── models.rs           # Todo / AppSettings / AppState 構造体（camelCase）
    │   └── store.rs            # todo.json のパス解決（GUI/CLI共通）・アトミック読み書き・期限切れ除外
    ├── Cargo.toml              # Rust 依存クレート・[[bin]] 定義・バージョン定義
    └── tauri.conf.json         # Tauri 設定（identifier・バージョン・バンドル設定）
```

---

## データスキーマ (`todo.json`)
保存先は OS 標準の `data_dir()` 配下の `zebra/todo.json`（GUI の `store_path` と CLI の `get_todos_path` で共通）です。
Rust 側は `#[serde(rename_all = "camelCase")]` を使用し、TypeScript 側の型定義とプロパティ名を一致させています。

```json
{
  "todos": [
    {
      "id": "uuid-v4-string",
      "text": "タスク本文",
      "completed": false,
      "completedAt": 1734350000000,
      "dueDate": "2026-12-20"
    }
  ],
  "settings": {
    "autoDeleteEnabled": true
  }
}
```

- `completedAt`: 完了時のみ UNIX ミリ秒タイムスタンプを保持（未完了・復元時は省略）。
- `dueDate`: `YYYY-MM-DD` 形式のローカル日付文字列（未設定時は省略）。
- `store.rs` の `load_from_disk` は、旧 `tauri-plugin-store` 形式（`{ "data": { ... } }`）を検出した場合に自動で新形式へマイグレーションします。

---

## IPC コマンド & イベント仕様

### Tauri コマンド (`#[tauri::command]`)

| コマンド名 | 引数（JS 側） | 戻り値 | 挙動 |
| :--- | :--- | :--- | :--- |
| `load_state` | なし | `AppState` | `todo.json` を読み込み、`autoDeleteEnabled` が有効なら1週間経過タスクを削除・保存して返す |
| `add_todo` | `{ text, dueDate }` | `Todo[]` | 空白チェック後に UUID v4 を採番して追加・保存し、最新一覧を返す |
| `toggle_todo` | `{ id }` | `Todo[]` | 完了状態を反転し、`completedAt` を付与または削除して保存する |
| `delete_todo` | `{ id }` | `Todo[]` | 指定 ID を削除・保存し、最新一覧を返す |
| `set_auto_delete` | `{ enabled }` | `AppState` | 設定を更新・保存し、`true` に切り替わった瞬間に期限切れタスクを即時削除する |
| `install_cli` | なし | `string` | 同梱された `zeb` バイナリへ OS 別の方法で PATH（Windows はユーザー環境変数、macOS は `/usr/local/bin/zeb`、Linux は `~/.local/bin/zeb` と rc ファイル追記）を設定する |

### Tauri イベント
- `todos-updated` (`Todo[]`): バックグラウンドの1時間ごと定期チェック（`spawn_cleanup_task`）で期限切れタスクが1件以上削除されたときのみ Rust 側から emit され、`useTodos` が受け取って一覧を更新します。

---

## 開発・設計上のルール（エージェント向け規約）
1. **責務の境界を守る**:
   - ファイル I/O・UUID 採番・データバリデーション・完了タスクの自動削除ロジックをフロントエンド側に戻さないこと。
   - 期限切れ（`overdue`）の視覚判定のみ、ユーザーのローカルタイムゾーンに合わせるためフロントエンド（`TodoList.tsx`）で行うこと。
   - GUI と CLI のデータ操作ロジック・保存パス（`store.rs`）は常に共通化すること。
2. **データ破壊の防止**:
   - `todo.json` への書き込みは必ず `store::save_to_disk`（一時ファイル `todo.json.tmp` へ書き込み・同期後にリネーム）を経由すること。
   - 読み込み・パース失敗時にデフォルト値や空配列で既存ファイルを上書きしないこと（`StoreState` 内で `Result<AppState, String>` としてエラーを保持する）。
3. **型の整合性**:
   - `src-tauri/src/models.rs` と `src/types/todo.ts` のフィールド名・Optional 扱いは常に同期させること。
4. **マルチバイナリ（`[[bin]]`）による CLI 同梱**:
   - `Cargo.toml` に `[[bin]] name = "zeb"` が定義されており、通常は Tauri のリリースビルドで本体とあわせてコンパイル・パッケージ同梱される。
   - macOS Universal リリースでは `.github/workflows/release.yml` が `aarch64-apple-darwin` / `x86_64-apple-darwin` 向けに `zeb` を個別ビルドし、`lipo` で Universal バイナリを作成してから Tauri ビルドを実行する。この手順を変更する場合は Universal バイナリの同梱を維持すること。
   - Linux の `.rpm` ビルド時にパス重複エラー（`/usr/bin/zeb`）を引き起こすため、`tauri.conf.json` の `externalBin` や `src-tauri/binaries/` への事前コピー処理は使用しないこと。
5. **不要プラグインの再導入禁止**:
   - `@tauri-apps/plugin-store` / `tauri-plugin-store` は使用しない。`src-tauri/capabilities/default.json` にも `store:*` 権限を追加しないこと。
6. **リリース時のバージョン同期**:
   - 新バージョンをリリースする際は、`package.json`・`src-tauri/tauri.conf.json`・`src-tauri/Cargo.toml` の `version` を同じ値に揃えること。
   - `src-tauri/tauri.conf.json` の `identifier` は `io.github.ssvp003.zebra` を維持すること。

---

## リリース手順（GitHub Releases）
`.github/workflows/release.yml` により、`v*` 形式の Git タグをプッシュすると Windows / macOS（Universal）/ Linux のインストーラー（`zeb` バイナリ同梱）がビルドされ、GitHub Releases に **Draft（下書き）** として自動作成されます。macOS では `zeb` の 2 アーキテクチャ分のビルドと `lipo` による Universal 化を Tauri ビルド前に行います。Linux のビルド依存パッケージ、Windows の NSIS / EnVar プラグイン、Node.js / Rust のセットアップは workflow が行います。

1. `package.json`・`src-tauri/tauri.conf.json`・`src-tauri/Cargo.toml` のバージョンを更新してコミット・プッシュする。
2. リリースタグを作成してプッシュする:
   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```
3. GitHub リポジトリの **Actions** で全ジョブの完了を確認後、**Releases** に作成された Draft のリリースノートを確認し **Publish release** で公開する。

---

## よく使うコマンド
```bash
# 開発サーバー起動
npm run tauri dev

# CLI 単体のビルド・動作確認（開発時に install_cli をテストする際も事前にビルドが必要）
cargo run --manifest-path src-tauri/Cargo.toml --bin zeb -- ls

# フロントエンド型チェック・ビルド
npm run build

# Rust 側ビルド・チェック
cargo check --manifest-path src-tauri/Cargo.toml
```

---

## Roadmap
- [x] CLI操作：GUIアプリを起動しなくてもRust製コマンド`zeb <command> --<option>`を通してターミナルから操作できるようにしたい
  - [ ] コマンド整理：`docs/dev/zeb.md`を参照
