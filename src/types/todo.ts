export interface Todo
{
  id: string;
  text: string;
  dueDate?: string; // 期限日(YYYY-MM-DD)
  completed: boolean;
  completedAt?: number; // 完了時刻(UNIXミリ秒タイムスタンプ)
}

export interface AppSettings
{
  autoDeleteEnabled: boolean;
}

export interface AppState
{
  todos: Todo[];
  settings: AppSettings;
}

export type FilterType = "active" | "completed";
