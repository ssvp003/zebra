pub mod models;
pub mod store;

use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use uuid::Uuid;
use models::{AppState, Todo};
use store::{load_from_disk, now_ms, prune_expired_todos, save_to_disk, store_path};

const CLEANUP_INTERVAL: Duration = Duration::from_secs(60 * 60);

struct StoreState
{
    path: PathBuf,
    data: Mutex<Result<AppState, String>>,
}

fn with_state_mut<R, F>(store: &StoreState, action: F) -> Result<R, String>
where
    F: FnOnce(&mut AppState) -> Result<(bool, R), String>,
{
    let mut guard = store
        .data
        .lock()
        .map_err(|_| "状態ロックの取得に失敗しました".to_string())?;
    let state = guard.as_mut().map_err(|e| e.clone())?;
    let mut working = state.clone();
    let (should_save, result) = action(&mut working)?;

    if should_save
    {
        save_to_disk(&store.path, &working)?;
    }

    *state = working;

    Ok(result)
}

#[tauri::command]
fn load_state(store: State<'_, StoreState>) -> Result<AppState, String>
{
    with_state_mut(&store, |state|
    {
        let changed = if state.settings.auto_delete_enabled
        {
            prune_expired_todos(&mut state.todos, now_ms())
        }
        else
        {
            false
        };

        Ok((changed, state.clone()))
    })
}

#[tauri::command]
fn add_todo(
    text: String,
    due_date: Option<String>,
    store: State<'_, StoreState>,
) -> Result<Vec<Todo>, String> {
    let trimmed = text.trim().to_string();
    if trimmed.is_empty() {
        return Err("タスク名を入力してください".to_string());
    }
    let normalized_due = due_date
        .map(|d| d.trim().to_string())
        .filter(|d| !d.is_empty());

    with_state_mut(&store, |state| {
        state.todos.push(Todo {
            id: Uuid::new_v4().to_string(),
            text: trimmed,
            completed: false,
            completed_at: None,
            due_date: normalized_due,
        });
        Ok((true, state.todos.clone()))
    })
}

#[tauri::command]
fn toggle_todo(id: String, store: State<'_, StoreState>) -> Result<Vec<Todo>, String> {
    with_state_mut(&store, |state| {
        let Some(todo) = state.todos.iter_mut().find(|t| t.id == id) else {
            return Err("指定されたタスクが見つかりません".to_string());
        };
        todo.completed = !todo.completed;
        todo.completed_at = if todo.completed { Some(now_ms()) } else { None };
        Ok((true, state.todos.clone()))
    })
}

#[tauri::command]
fn delete_todo(id: String, store: State<'_, StoreState>) -> Result<Vec<Todo>, String> {
    with_state_mut(&store, |state| {
        let before = state.todos.len();
        state.todos.retain(|t| t.id != id);
        let changed = state.todos.len() != before;
        Ok((changed, state.todos.clone()))
    })
}

#[tauri::command]
fn set_auto_delete(enabled: bool, store: State<'_, StoreState>) -> Result<AppState, String> {
    with_state_mut(&store, |state| {
        state.settings.auto_delete_enabled = enabled;
        if enabled {
            prune_expired_todos(&mut state.todos, now_ms());
        }
        Ok((true, state.clone()))
    })
}

fn spawn_cleanup_task(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut interval = tokio::time::interval(CLEANUP_INTERVAL);
        interval.tick().await; // 起動直後の1回目をスキップ

        loop {
            interval.tick().await;
            let store = app.state::<StoreState>();
            let updated = with_state_mut(&store, |state| {
                if !state.settings.auto_delete_enabled {
                    return Ok((false, None));
                }
                let removed = prune_expired_todos(&mut state.todos, now_ms());
                let payload = if removed {
                    Some(state.todos.clone())
                } else {
                    None
                };
                Ok((removed, payload))
            });

            if let Ok(Some(todos)) = updated {
                let _ = app.emit("todos-updated", &todos);
            }
        }
    });
}

#[tauri::command]
fn install_cli() -> Result<String, String> {
    let exe_path = std::env::current_exe()
        .map_err(|e| format!("実行ファイルのパス取得に失敗しました: {e}"))?;
    let exe_dir = exe_path
        .parent()
        .ok_or_else(|| "インストール先ディレクトリの特定に失敗しました".to_string())?;

    #[cfg(target_os = "windows")]
    {
        let cli_path = exe_dir.join("zeb.exe");
        if !cli_path.exists() {
            return Err("同梱された zeb.exe が見つかりません".to_string());
        }
        let dir_str = exe_dir.to_string_lossy();
        let script = format!(
            "$p = [Environment]::GetEnvironmentVariable('Path', 'User'); \
             if ($p -split ';' -notcontains '{0}') {{ \
               [Environment]::SetEnvironmentVariable('Path', ($p.TrimEnd(';') + ';{0}'), 'User') \
             }}",
            dir_str.replace('\'', "''")
        );
        let status = std::process::Command::new("powershell")
            .args(["-NoProfile", "-Command", &script])
            .status()
            .map_err(|e| format!("PowerShell の実行に失敗しました: {e}"))?;

        if !status.success() {
            return Err("環境変数 PATH の更新に失敗しました".to_string());
        }
        Ok("PATH に登録しました。新しいターミナルを開いて `zeb` を実行できます。".to_string())
    }

    #[cfg(not(target_os = "windows"))]
    {
        use std::os::unix::fs::symlink;
        use std::path::Path;

        let cli_path = exe_dir.join("zeb");
        if !cli_path.exists() {
            return Err("同梱された zeb バイナリが見つかりません".to_string());
        }
        let link_path = Path::new("/usr/local/bin/zeb");

        // 1. まず通常権限で /usr/local/bin/zeb にシンボリックリンク作成を試みる
        let _ = std::fs::remove_file(link_path);
        if symlink(&cli_path, link_path).is_ok() {
            return Ok("/usr/local/bin/zeb にリンクを作成しました。ターミナルから `zeb` を実行できます。".to_string());
        }

        // 2. 権限不足の場合は OS 標準の管理者認証ダイアログ経由で実行
        #[cfg(target_os = "macos")]
        {
            let cmd = format!(
                "mkdir -p /usr/local/bin && ln -sf '{}' /usr/local/bin/zeb",
                cli_path.to_string_lossy()
            );
            let apple_script = format!(
                "do shell script \"{}\" with administrator privileges",
                cmd.replace('\\', "\\\\").replace('"', "\\\"")
            );
            let status = std::process::Command::new("osascript")
                .args(["-e", &apple_script])
                .status()
                .map_err(|e| format!("管理者権限での実行に失敗しました: {e}"))?;

            if !status.success() {
                return Err("キャンセルされたか、リンクの作成に失敗しました".to_string());
            }

            Ok("/usr/local/bin/zeb にリンクを作成しました。ターミナルから `zeb` を実行できます。".to_string())
        }

        #[cfg(target_os = "linux")]
        {
            use std::io::Write;

            let home = std::env::var("HOME")
                .map_err(|_| "ホームディレクトリの取得に失敗しました".to_string())?;
            let local_bin = Path::new(&home).join(".local").join("bin");
            std::fs::create_dir_all(&local_bin)
                .map_err(|e| format!("~/.local/bin の作成に失敗しました: {e}"))?;

            let user_link = local_bin.join("zeb");
            let _ = std::fs::remove_file(&user_link);
            symlink(&cli_path, &user_link)
                .map_err(|e| format!("シンボリックリンクの作成に失敗しました: {e}"))?;

            // ~/.bashrc と ~/.zshrc に ~/.local/bin の PATH 設定が無ければ追記する
            let export_line = "\n# Added by zebra\nexport PATH=\"$HOME/.local/bin:$PATH\"\n";
            for rc_name in [".bashrc", ".zshrc"] {
                let rc_path = Path::new(&home).join(rc_name);
                if rc_path.exists() {
                    let content = std::fs::read_to_string(&rc_path).unwrap_or_default();
                    if !content.contains(".local/bin") {
                        if let Ok(mut file) = std::fs::OpenOptions::new().append(true).open(&rc_path) {
                            let _ = file.write_all(export_line.as_bytes());
                        }
                    }
                }
            }

            return Ok("~/.local/bin/zeb にリンクを作成しました。新しいターミナルを開く（または source ~/.bashrc）と `zeb` を実行できます。".to_string());
        }

    } 
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app|
        {
            let handle = app.handle().clone();
            let path = store_path(&handle)?;
            let initial = load_from_disk(&path).map(|mut state|
            {
                if state.settings.auto_delete_enabled
                    && prune_expired_todos(&mut state.todos, now_ms())
                {
                    let _ = save_to_disk(&path, &state);
                }

                state
            });

            app.manage(StoreState
            {
                path,
                data: Mutex::new(initial),
            });

            spawn_cleanup_task(handle);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_state,
            add_todo,
            toggle_todo,
            delete_todo,
            set_auto_delete,
            install_cli
        ])
        .run(tauri::generate_context!())
        .expect("Tauri アプリケーションの起動中にエラーが発生しました");
}
