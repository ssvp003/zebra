use clap::{Parser, Subcommand};
use std::process;
use uuid::Uuid;
use zebra_lib::models::Todo;
use zebra_lib::store::{get_todos_path, load_from_disk, now_ms, prune_expired_todos, save_to_disk};

#[derive(Parser)]
#[command(
    name = "zeb",
    version = concat!("zebra: ", env!("CARGO_PKG_VERSION")),
    about = "zebra CLI todo manager",
    disable_version_flag = true
)]
struct Cli {
    // バージョン情報
    #[arg(short = 'v', long = "version", action = clap::ArgAction::Version)]
    version: (),

    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    // タスクを追加する
    Add {
        // タスクの内容
        text: String,
        
        // 期限日 (YYYY-MM-DD形式)
        #[arg(long, value_name = "YYYY-MM-DD")]
        by: Option<String>,
    },

    // タスク一覧を表示する
    Ls {
        // 完了済みタスクもすべて表示する
        #[arg(short = 'a', long = "all")]
        all: bool,
    },

    // タスクを完了にする（タスク内容の部分一致）
    Check {
        // 完了タスクを未完了に戻す
        #[arg(long)]
        undo: bool,

        // タスク内容（部分一致）
        query: String,
    },

    // 完了タスクを未完了に戻す（タスク内容の部分一致）
    Mv {
        // タスク内容（部分一致）
        query: String,
    },

    // タスクを削除する（タスク内容の部分一致）
    Rm {
        // タスク内容（部分一致）
        query: String,
    },
}

fn validate_due_date(date_str: &str) -> Result<String, String> {
    let trimmed = date_str.trim();
    let parts: Vec<&str> = trimmed.split('-').collect();
    if parts.len() != 3
        || parts[0].len() != 4
        || parts[1].len() != 2
        || parts[2].len() != 2
        || !parts.iter().all(|p| p.chars().all(|c| c.is_ascii_digit()))
    {
        return Err("期限日は YYYY-MM-DD 形式で指定してください（例: 2026-12-20）".to_string());
    }
    let month: u32 = parts[1].parse().unwrap_or(0);
    let day: u32 = parts[2].parse().unwrap_or(0);
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return Err("有効な日付を指定してください".to_string());
    }
    Ok(trimmed.to_string())
}

// タスク内容の部分一致から todos 配列内のインデックスを特定する
// target_completed: Some(false) = 未完了のみ対象, Some(true) = 完了済みのみ対象, None = すべて対象
fn resolve_by_text(
    todos: &[Todo],
    query: &str,
    target_completed: Option<bool>,
    ) -> Result<usize, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Err("検索するタスク内容を入力してください".to_string());
    }

    let matches: Vec<usize> = todos
        .iter()
        .enumerate()
        .filter(|(_, t)| {
            let status_ok = match target_completed {
                Some(expected) => t.completed == expected,
                None => true,
            };

            status_ok && t.text.contains(trimmed)
        })
        .map(|(i, _)| i)
        .collect();

    match matches.len() {
        0 => Err(format!("'{}' に一致するタスクが見つかりません", trimmed)),
        1 => Ok(matches[0]),
        _ => Err(format!("'{}' に複数のタスクが一致します。より具体的な文字列を指定してください", trimmed)),
    }
}

fn uncomplete_todo(todos: &mut [Todo], query: &str) -> Result<String, String> {
    let idx = resolve_by_text(todos, query, Some(true))?;
    let todo = &mut todos[idx];
    todo.completed = false;
    todo.completed_at = None;
    Ok(todo.text.clone())
}

fn run() -> Result<(), String> {
    let cli = Cli::parse();
    let path = get_todos_path()?;
    let mut state = load_from_disk(&path)?;

    // GUI と同様に、起動時に自動削除が有効なら1週間経過した完了タスクを掃除する
    if state.settings.auto_delete_enabled && prune_expired_todos(&mut state.todos, now_ms()) {
        save_to_disk(&path, &state)?;
    }

    match cli.command {
        Commands::Add { text, by } => {
            let trimmed = text.trim().to_string();
            if trimmed.is_empty() {
                return Err("タスク名を入力してください".to_string());
            }
            let due_date = match by {
                Some(d) => Some(validate_due_date(&d)?),
                None => None,
            };

            let due_label = due_date
                .as_deref()
                .map(|d| format!(" (期限: {})", d))
                .unwrap_or_default();

            state.todos.push(Todo {
                id: Uuid::new_v4().to_string(),
                text: trimmed.clone(),
                completed: false,
                completed_at: None,
                due_date,
            });
            save_to_disk(&path, &state)?;
            println!("追加しました: {}{}", trimmed, due_label);
        }

        Commands::Ls { all } => {
            let items: Vec<&Todo> = state
                .todos
                .iter()
                .filter(|t| all || !t.completed)
                .collect();

            if items.is_empty() {
                println!("表示するタスクはありません。");
                return Ok(());
            }

            println!("  No   Box   Due         Name");
            println!(" ---- ----- ----------- -----------");

            for (i, todo) in items.iter().enumerate() {
                let no = format!("{}.", i + 1);
                let box_mark = if todo.completed { "  ✓  " } else { "     " };
                let due = todo
                    .due_date
                    .as_deref()
                    .map(|d| d.replace('-', "/"))
                    .unwrap_or_default();

                println!(" {:>4} {}  {:<12} {}", no, box_mark, due, todo.text);
            }
        }

        Commands::Check { undo, query } => {
            if undo {
                let title = uncomplete_todo(&mut state.todos, &query)?;
                save_to_disk(&path, &state)?;
                println!("未完了に戻しました: {}", title);
            }
            else {
                let idx = resolve_by_text(&state.todos, &query, Some(false))?;
                let todo = &mut state.todos[idx];

                todo.completed = true;
                todo.completed_at = Some(now_ms());

                let title = todo.text.clone();

                save_to_disk(&path, &state)?;
                println!("完了にしました: {}", title);
            }
        }

        Commands::Mv { query } => {
            let title = uncomplete_todo(&mut state.todos, &query)?;
            save_to_disk(&path, &state)?;
            println!("未完了に戻しました: {}", title);
        }

        Commands::Rm { query } => {
            let idx = resolve_by_text(&state.todos, &query, None)?;
            let removed = state.todos.remove(idx);
            save_to_disk(&path, &state)?;
            println!("削除しました: {}", removed.text);
        }
    }

    Ok(())
}

fn main() {
    if let Err(err) = run() {
        eprintln!("エラー: {}", err);
        process::exit(1);
    }
}

