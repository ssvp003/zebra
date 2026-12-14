## 全体像


```text
zebra/
├── index.html               編集する  WebView が最初に読むページ
├── src/                     編集する  main.ts・styles.css・assets/
├── package.json             編集する  npm スクリプトと @tauri-apps/* の依存
├── package-lock.json        触らない  コミットする
├── vite.config.ts           たまに    ポート 1420 の固定など Tauri 向けの設定
├── tsconfig.json            たまに
├── .vscode/extensions.json  たまに    推奨する VS Code 拡張の一覧
├── .gitignore
├── node_modules/            生成物    npm install
├── dist/                    生成物    npm run build の出力
└── src-tauri/
    ├── tauri.conf.json      編集する  アプリの設定
    ├── Cargo.toml           編集する  Rust の依存クレート
    ├── Cargo.lock           触らない  コミットする
    ├── build.rs             触らない
    ├── capabilities/        編集する  default.json などの権限
    ├── icons/               差し替え  tauri icon で一括生成
    ├── src/main.rs          触らない
    ├── src/lib.rs           編集する  Rust のコードはここに書く
    ├── .gitignore                     /target/ と /gen/schemas を除外
    ├── gen/schemas/         生成物    ビルドのたびに作り直される
    └── target/              生成物    Rust のビルド出力
```


```text
.
├── src/                        # フロントエンド (React + TypeScript)
│   ├── App.tsx                 # メインコンポーネント（タスク管理・自動削除・設定モーダル）
│   ├── App.css                 # アプリケーションのスタイル定義
│   ├── main.tsx                # React エントリーポイント
│   └── vite-env.d.ts           # Vite 型定義
├── src-tauri/                  # バックエンド / ネイティブ側 (Rust)
│   ├── capabilities/           # Tauri v2 権限設定（store プラグインの許可など）
│   │   └── default.json
│   ├── icons/                  # アプリアイコン各種
│   ├── src/
│   │   ├── lib.rs              # Tauri プラグイン初期化・コマンド登録
│   │   └── main.rs             # アプリケーション起動エントリーポイント
│   ├── Cargo.toml              # Rust 依存クレート定義 (`tauri-plugin-store` 等)
│   └── tauri.conf.json         # ウィンドウ設定・ビルド設定・アプリ識別子
├── index.html                  # HTML テンプレート
├── package.json                # npm 依存パッケージ・スクリプト定義
├── tsconfig.json               # TypeScript 設定
└── vite.config.ts              # Vite ビルド・開発サーバー設定
```
