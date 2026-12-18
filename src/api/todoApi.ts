import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppState, Todo } from "../types/todo";

export const todoApi = {
  loadState: (): Promise<AppState> =>
    invoke<AppState>("load_state"),

  addTodo: (text: string, dueDate?: string): Promise<Todo[]> =>
    invoke<Todo[]>("add_todo", { text, dueDate: dueDate ?? null }),

  toggleTodo: (id: string): Promise<Todo[]> =>
    invoke<Todo[]>("toggle_todo", { id }),

  deleteTodo: (id: string): Promise<Todo[]> =>
    invoke<Todo[]>("delete_todo", { id }),

  setAutoDelete: (enabled: boolean): Promise<AppState> =>
    invoke<AppState>("set_auto_delete", { enabled }),

  onTodosUpdated: (callback: (todos: Todo[]) => void): Promise<UnlistenFn> =>
    listen<Todo[]>("todos-updated", (event) => {
      callback(event.payload);
    }
  ),
};

export async function installCli(): Promise<string> {
  return invoke<string>("install_cli");
}
