import { useCallback, useEffect, useState } from "react";
import { todoApi } from "../api/todoApi";
import type { AppSettings, Todo } from "../types/todo";

const DEFAULT_SETTINGS: AppSettings = {
  autoDeleteEnabled: true,
};

const formatError = (err: unknown): string =>
  typeof err === "string"
    ? err
    : err instanceof Error
      ? err.message
      : "予期しないエラーが発生しました";

export function useTodos() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const state = await todoApi.loadState();
      setTodos(state.todos);
      setSettings(state.settings);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let active = true;

    todoApi
      .onTodosUpdated((updatedTodos) => {
        if (active) {
          setTodos(updatedTodos);
        }
      })
      .then((fn) => {
        if (active) {
          unlisten = fn;
        } else {
          fn();
        }
      })
      .catch((err) => {
        console.error("todos-updated イベントの購読に失敗しました:", err);
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const addTodo = useCallback(async (text: string, dueDate?: string) => {
    setError(null);
    try {
      const updated = await todoApi.addTodo(text, dueDate);
      setTodos(updated);
      return true;
    } catch (err) {
      setError(formatError(err));
      return false;
    }
  }, []);

  const toggleTodo = useCallback(async (id: string) => {
    setError(null);
    try {
      const updated = await todoApi.toggleTodo(id);
      setTodos(updated);
    } catch (err) {
      setError(formatError(err));
    }
  }, []);

  const deleteTodo = useCallback(async (id: string) => {
    setError(null);
    try {
      const updated = await todoApi.deleteTodo(id);
      setTodos(updated);
    } catch (err) {
      setError(formatError(err));
    }
  }, []);

  const setAutoDeleteEnabled = useCallback(async (enabled: boolean) => {
    setError(null);
    try {
      const state = await todoApi.setAutoDelete(enabled);
      setTodos(state.todos);
      setSettings(state.settings);
    } catch (err) {
      setError(formatError(err));
    }
  }, []);

  return {
    todos,
    settings,
    isLoading,
    error,
    reload,
    addTodo,
    toggleTodo,
    deleteTodo,
    setAutoDeleteEnabled,
  };
}
