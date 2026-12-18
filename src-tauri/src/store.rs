// app_data_dir()/todos.json へのアトミック書き込み（一時ファイルへ書き出して fs::rename）と、1週間経過した完了タスクの除外ロジックをまとめている
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

use crate::models::{AppState, Todo};

pub const ONE_WEEK_MS: u64 = 7 * 24 * 60 * 60 * 1000; // １週間
const STORE_FILE_NAME: &str = "todo.json";
const TEMP_FILE_NAME: &str = "todo.json.tmp";
const STORE_DIR_NAME: &str = "zebra";

// 現在時刻（UNIXミリ秒）
pub fn now_ms() -> u64
{
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

// CLI 用：GUI と同じ保存先パスを取得する
pub fn get_todos_path() -> Result<PathBuf, String> {
    let base_dir = dirs::data_dir()
        .ok_or_else(|| "データディレクトリの取得に失敗しました".to_string())?;

    let dir = base_dir.join(STORE_DIR_NAME);

    fs::create_dir_all(&dir)
        .map_err(|e| format!("データディレクトリの作成に失敗しました: {e}"))?;

    Ok(dir.join(STORE_FILE_NAME))
}

// GUI用:保存先を取得する
pub fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let base_dir = app
        .path()
        .data_dir()
        .map_err(|e| format!("ローカルデータディレクトリの取得に失敗しました: {e}"))?;
    let dir = base_dir.join("zebra");
    fs::create_dir_all(&dir)
        .map_err(|e| format!("データディレクトリの作成に失敗しました: {e}"))?;
    Ok(dir.join(STORE_FILE_NAME))
}

// 保存データを読み込む
pub fn load_from_disk(path: &Path) -> Result<AppState, String> {
    if !path.exists() {
        return Ok(AppState::default());
    }
    let content = fs::read_to_string(path)
        .map_err(|e| format!("todos.json の読み込みに失敗しました: {e}"))?;
    if content.trim().is_empty() {
        return Ok(AppState::default());
    }

    // 1. 新形式（トップレベルに todos / settings がある形式）でパース
    if let Ok(state) = serde_json::from_str::<AppState>(&content) {
        return Ok(state);
    }

    // 2. 旧 tauri-plugin-store 形式（{ "data": { "todos": [...], "settings": {...} } }）の互換読み込み
    let raw: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("todos.json のパースに失敗しました: {e}"))?;

    if let Some(inner) = raw.get("data").filter(|v| v.is_object()) {
        let state = serde_json::from_value::<AppState>(inner.clone())
            .map_err(|e| format!("todos.json（旧形式）の変換に失敗しました: {e}"))?;
        // 新形式へ自動マイグレーションして保存
        save_to_disk(path, &state)?;
        return Ok(state);
    }

    Err("todos.json の構造が想定と一致しません".to_string())
}

// データを保存する
pub fn save_to_disk(path: &Path, state: &AppState) -> Result<(), String>
{
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("JSON シリアライズに失敗しました: {e}"))?;
    let temp_path = path.with_file_name(TEMP_FILE_NAME);

    let mut file = File::create(&temp_path)
        .map_err(|e| format!("一時ファイルの作成に失敗しました: {e}"))?;
    file.write_all(json.as_bytes())
        .map_err(|e| format!("一時ファイルへの書き込みに失敗しました: {e}"))?;
    file.sync_all()
        .map_err(|e| format!("一時ファイルの同期に失敗しました: {e}"))?;

    // Windows 環境でも上書きできるよう既存ファイルがある場合のエラーを吸収
    if let Err(err) = fs::rename(&temp_path, path)
    {
        if path.exists()
        {
            fs::remove_file(path)
                .map_err(|e| format!("既存 todos.json の置き換え準備に失敗しました: {e}"))?;
            fs::rename(&temp_path, path)
                .map_err(|e| format!("todos.json の更新に失敗しました: {e}"))?;
        }
        else
        {
            return Err(format!("todos.json の更新に失敗しました: {err}"));
        }
    }

    Ok(())
}

// 完了から1週間以上経過したタスクを除外し、1件以上削除されたら true を返す
pub fn prune_expired_todos(todos: &mut Vec<Todo>, now: u64) -> bool
{
    let before = todos.len();

    todos.retain(|todo| match (todo.completed, todo.completed_at)
    {
        (true, Some(completed_at)) => now.saturating_sub(completed_at) < ONE_WEEK_MS, _ => true,
    });

    todos.len() != before
}
