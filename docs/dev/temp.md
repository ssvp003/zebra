# zebra 仕様・設計ドキュメント

## 概要
Tauri v2 + React + TypeScript で構築されたデスクトップ向け Todo 管理アプリケーションです。
タスクの追加・完了・復元・削除に加え、期限日の設定と期限切れ警告、完了済みタスクの自動削除機能、設定の永続化を備えています。
データ永続化・状態更新・自動削除は Rust バックエンド（`#[tauri::command]`）に集約し、フロントエンドは表示と操作の呼び出しに専念する構成とします。

---

## 技術スタック・データ永続化
- **フロントエンド**: React, TypeScript（`@tauri-apps/api` の `invoke` / `listen` を使用）
- **バックエンド**: Tauri v2 / Rust（`serde`, `serde_json`, `uuid`）
- **永続化方式**: Rust 側での JSON ファイル直接管理（一時ファイル書き込み後のリネームによるアトミック保存）
- **保存先ファイル**: アプリデータディレクトリ（`app.path().app_data_dir()`）内の `todos.json`

### データスキーマ
既存の `todos.json` との互換性を維持するため、`todos` と `settings` の2つのキーをトップレベルに持つ JSON 構造とします（Rust 側では `#[serde(rename_all = "camelCase")]` を適用）。

#### `todos` (`Todo[]`)

| プロパティ | 型 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `id` | `string` | ○ | Rust 側（`uuid::Uuid::new_v4()`）で生成される一意識別子 |
| `text` | `string` | ○ | タスクの本文 |
| `completed` | `boolean` | ○ | 完了状態（`true`: 完了 / `false`: 未完了） |
| `completedAt` | `number` | - | 完了した日時の UNIX タイムスタンプ（ミリ秒）。未完了・復元時は省略（`None` / `undefined`） |
| `dueDate` | `string` | - | 期限日（`YYYY-MM-DD` 形式のローカル日付文字列）。未設定時は省略（`None` / `undefined`） |

#### `settings` (`AppSettings`)

| プロパティ | 型 | デフォルト値 | 説明 |
| :--- | :--- | :---: | :--- |
| `autoDeleteEnabled` | `boolean` | `true` | 完了済みタスクの自動削除機能の有効/無効フラグ |

---

## バックエンド設計（Tauri v2 / Rust）

### コマンド一覧（`#[tauri::command]`）

| コマンド名 | 引数 | 戻り値 | 役割 |
| :--- | :--- | :--- | :--- |
| `load_state` | なし | `Result<AppState, String>` | `todos.json` を読み込み、`autoDeleteEnabled` が `true` の場合は期限切れタスクを除いて保存し直したうえで返す |
| `add_todo` | `text: String`, `due_date: Option<String>` | `Result<Vec<Todo>, String>` | 空白のみの入力を除外して UUID を採番し、タスクを追加・保存して最新一覧を返す |
| `toggle_todo` | `id: String` | `Result<Vec<Todo>, String>` | 完了状態を反転し、完了時に UNIX ミリ秒で `completedAt` を付与、復元時に削除して保存する |
| `delete_todo` | `id: String` | `Result<Vec<Todo>, String>` | 指定された ID のタスクを削除・保存して最新一覧を返す |
| `set_auto_delete` | `enabled: bool` | `Result<AppState, String>` | `autoDeleteEnabled` を更新・保存し、`true` になった瞬間に期限切れタスクを即時削除する |

### バックグラウンド処理・イベント通知
- アプリ起動時の `setup` フック内で `tauri::async_runtime::spawn` を起動し、1時間ごとに期限切れタスク（完了から `7 * 24 * 60 * 60 * 1000` ミリ秒経過）をチェックする。
- 削除が発生した場合のみ `todos.json` を更新し、`app.emit("todos-updated", &todos)` でフロントエンドへ最新の一覧を通知する。

---

## ディレクトリ構成（リファクタリング後）

```text
zebra/
├── index.html                  # WebView が最初に読むページ
├── src/                        # フロントエンド (React + TypeScript)
│   ├── api/
│   │   └── todoApi.ts          # invoke / listen をまとめた薄いラッパー
│   ├── components/
│   │   ├── AddTodoModal.tsx    # タスク追加モーダル
│   │   ├── SettingsModal.tsx   # 設定モーダル
│   │   └── TodoList.tsx        # タスク一覧・期限切れ表示
│   ├── hooks/
│   │   └── useTodos.ts         # 初期ロード・イベント購読・状態反映
│   ├── types/
│   │   └── todo.ts             # Todo / AppSettings / AppState / FilterType
│   ├── App.tsx                 # レイアウト・タブ・モーダル開閉管理
│   ├── App.css                 # アプリケーションのスタイル定義
│   ├── main.tsx                # React エントリーポイント
│   └── vite-env.d.ts           # Vite 型定義
├── src-tauri/                  # バックエンド / ネイティブ側 (Rust)
│   ├── capabilities/
│   │   └── default.json        # Tauri v2 権限設定
│   ├── icons/                  # アプリアイコン各種
│   ├── src/
│   │   ├── lib.rs              # Tauri 初期化・コマンド登録・定期削除タスク
│   │   ├── main.rs             # アプリケーション起動エントリーポイント（変更なし）
│   │   ├── models.rs           # Todo / AppSettings / AppState 型定義
│   │   └── store.rs            # todos.json のアトミック読み書き・期限切れ除外ロジック
│   ├── Cargo.toml              # Rust 依存クレート定義（serde, serde_json, uuid）
│   ├── Cargo.lock              # ロックファイル（コミット対象）
│   ├── build.rs                # ビルドスクリプト（変更なし）
│   └── tauri.conf.json         # ウィンドウ設定・ビルド設定・アプリ識別子
├── package.json                # npm 依存パッケージ・スクリプト定義
├── package-lock.json           # ロックファイル（コミット対象）
├── tsconfig.json               # TypeScript 設定
└── vite.config.ts              # Vite ビルド・開発サーバー設定
```

---

## 機能一覧

1. **タスク管理（CRUD）**
   - **追加（モーダルウィンドウ形式）**: 「＋ 新しいタスクを追加」ボタンから専用モーダルを開き、タスク本文（必須）と期限日（任意）を入力して `add_todo` を呼び出す。空白のみの入力は除外し、追加後は自動的に「未完了」タブへ切り替わる。
   - **完了 / 復元**: チェックボックスまたは「復元」ボタンから `toggle_todo` を呼び出して状態を切り替え、Rust 側で `completedAt` を付与・破棄する。
   - **削除**: 「未完了」タブから `delete_todo` を呼び出して手動削除する。
2. **期限管理・期限切れアラート**
   - 期限日が設定されているタスクはリスト上に日付を表示する。
   - 未完了かつ現在日（ローカル日付）より前の日付が設定されているタスクをフロントエンド側で「期限切れ（`overdue`）」と判定し、視覚的に強調表示する。
3. **フィルタリング表示**
   - 「未完了 (`active`)」「完了 (`completed`)」のタブ切り替えと、それぞれの件数バッジ表示。
4. **自動削除機能**
   - 完了から1週間（`7 * 24 * 60 * 60 * 1000` ミリ秒）経過したタスクを Rust 側で自動的にリストから除外する（`load_state` 実行時・設定 ON 時・1時間ごとのバックグラウンドチェック）。
   - 設定モーダルから `set_auto_delete` を呼び出して機能の ON/OFF を切り替え可能。
5. **ライフサイクル同期**
   - 操作単位で Rust 側が保存を担うため、フロントエンド側の `isLoaded` フラグや全件上書き保存の `useEffect` を廃止する。
   - 読み込み失敗時に空配列で既存ファイルを上書きするリスクを排除し、エラー時は再読み込みを促す表示とする。

---

## 既知の課題・移行時の確認事項（TODO）
- 過去に報告されていたクリティカルなバグおよび本番用時間定数の調整はすべて解消済み。
- リファクタリング完了後、`@tauri-apps/plugin-store`（npm）および `tauri-plugin-store`（Cargo）への依存を削除し、`src-tauri/capabilities/default.json` から不要な store 権限を整理する。
