# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.


---
## 環境構築・起動手順

### 前提条件
開発を始める前に、以下のツールがインストールされていることを確認してください。
- **Node.js** (推奨: v18 以上) & **npm**
- **Rust** (`rustup` / `cargo`)
- **Tauri のシステム依存関係**
  - macOS: Xcode Command Line Tools (`xcode-select --install`)
  - Windows: Microsoft C++ Build Tools / WebView2
  - Linux: `libwebkit2gtk-4.1-dev` などの必須パッケージ（公式ドキュメント参照）

### セットアップ

1. **リポジトリのクローン**
   ```bash
   git clone <repository-url>
   cd <project-directory>
   ```

2. **依存パッケージのインストール**
   ```bash
   npm install
   ```

### 開発サーバーの起動
フロントエンド（Vite）と Tauri ウィンドウを同時に起動します。
```bash
npm run tauri dev
# または
cargo tauri dev
```

### 本番用ビルド
配布用の実行ファイル（`.app`, `.exe`, `.dmg` など）を生成します。
```bash
npm run tauri build
# または
cargo tauri build
```
