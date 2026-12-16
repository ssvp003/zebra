// 既存の todos.json（todos と settings キー）をそのまま読み書きできる型定義
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Todo {
    pub id: String,
    pub text: String,
    pub completed: bool,

    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub completed_at: Option<u64>,

    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub due_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default = "default_auto_delete")]
    pub auto_delete_enabled: bool,
}

fn default_auto_delete() -> bool {
    true
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            auto_delete_enabled: true,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    #[serde(default)]
    pub todos: Vec<Todo>,

    #[serde(default)]
    pub settings: AppSettings,
}
