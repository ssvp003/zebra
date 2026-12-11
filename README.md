# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## Directly
```text
my-app/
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

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
