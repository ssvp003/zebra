mod models;
mod store;

use models::{AppState, Todo};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use store::{load_from_disk, now_ms, prune_expired_todos, save_to_disk, store_path};
use tauri::{AppHandle, Emitter, Manager, State};
use uuid::Uuid;

const CLEANUP_INTERVAL: Duration = Duration::from_secs(60 * 60);

struct StoreState {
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

    if should_save {
        save_to_disk(&store.path, &working)?;
    }

    *state = working;

    Ok(result)
}

#[tauri::command]
fn load_state(store: State<'_, StoreState>) -> Result<AppState, String> {
    with_state_mut(&store, |state| {
        let changed = if state.settings.auto_delete_enabled {
            prune_expired_todos(&mut state.todos, now_ms())
        } else {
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())
                .expect("failed to initialize updater plugin");

            let handle = app.handle().clone();
            let path = store_path(&handle)?;
            let initial = load_from_disk(&path).map(|mut state| {
                if state.settings.auto_delete_enabled
                    && prune_expired_todos(&mut state.todos, now_ms())
                {
                    let _ = save_to_disk(&path, &state);
                }

                state
            });

            app.manage(StoreState {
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
            set_auto_delete
        ])
        .run(tauri::generate_context!())
        .expect("Tauri アプリケーションの起動中にエラーが発生しました");
}
