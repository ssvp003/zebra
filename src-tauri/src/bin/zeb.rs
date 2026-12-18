use clap::{Parser, Subcommand};
use std::process;
use uuid::Uuid;
use zebra_lib::models::Todo;
use zebra_lib::store::{get_todos_path, load_from_disk, now_ms, prune_expired_todos, save_to_disk};

#[derive(Parser)]
#[command(name = "zeb", version, about = "zebra CLI todo manager")]
struct Cli {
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
        #[arg(short, long)]
        all: bool,
    },

    // タスクを削除する（番号 または ID前方一致）
    Rm {
        // ls で表示される番号 または タスクID
        target: String,
    },

    // タスクの完了/未完了を切り替える（番号 または ID前方一致）
    Comp {
        // ls で表示される番号 または タスクID
        target: String,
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

// 1始まりの番号 または UUIDの前方一致から、todos 配列内のインデックスを特定する
fn resolve_index(todos: &[Todo], target: &str) -> Result<usize, String> {
    let target = target.trim();
    if let Ok(num) = target.parse::<usize>() {
        if num >= 1 && num <= todos.len() {
            return Ok(num - 1);
        }
        return Err(format!("番号 {} に該当するタスクがありません", num));
    }

    let matches: Vec<usize> = todos
        .iter()
        .enumerate()
        .filter(|(_, t)| t.id.starts_with(target))
        .map(|(i, _)| i)
        .collect();

    match matches.len() {
        0 => Err(format!("'{}' に一致するタスクが見つかりません", target)),
        1 => Ok(matches[0]),
        _ => Err(format!("'{}' に複数のタスクが一致します。もう少し長く指定してください", target)),
    }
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
            let items: Vec<(usize, &Todo)> = state
                .todos
                .iter()
                .enumerate()
                .filter(|(_, t)| all || !t.completed)
                .collect();

            if items.is_empty() {
                println!("表示するタスクはありません。");
                return Ok(());
            }

            for (idx, todo) in items {
                let mark = if todo.completed { "x" } else { " " };
                let short_id = &todo.id[..8.min(todo.id.len())];
                let due = todo
                    .due_date
                    .as_deref()
                    .map(|d| format!(" [期限: {}]", d))
                    .unwrap_or_default();
                println!("{:>2}. [{}] {} ({}){}", idx + 1, mark, todo.text, short_id, due);
            }
        }

        Commands::Rm { target } => {
            let idx = resolve_index(&state.todos, &target)?;
            let removed = state.todos.remove(idx);
            save_to_disk(&path, &state)?;
            println!("削除しました: {}", removed.text);
        }

        Commands::Comp { target } => {
            let idx = resolve_index(&state.todos, &target)?;
            let todo = &mut state.todos[idx];
            todo.completed = !todo.completed;
            todo.completed_at = if todo.completed { Some(now_ms()) } else { None };
            let status = if todo.completed { "完了" } else { "未完了" };
            let title = todo.text.clone();
            save_to_disk(&path, &state)?;
            println!("{}にしました: {}", status, title);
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

