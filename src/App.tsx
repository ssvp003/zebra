import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { AddTodoModal } from "./components/AddTodoModal";
import { SettingsModal } from "./components/SettingsModal";
import { TodoList } from "./components/TodoList";
import { UpdateModal } from "./components/UpdateModal";
import { useTodos } from "./hooks/useTodos";
import { useUpdater } from "./hooks/useUpdater";
import type { FilterType } from "./types/todo";

function App() {
  const {
    todos,
    settings,
    isLoading,
    error,
    reload,
    addTodo,
    toggleTodo,
    deleteTodo,
    setAutoDeleteEnabled,
  } = useTodos();

  const updater = useUpdater();
  const { checkForUpdates } = updater;

  useEffect(() => {
    void checkForUpdates();
  }, [checkForUpdates]);

  const [filter, setFilter] = useState<FilterType>("active");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const activeCount = useMemo(
    () => todos.filter((todo) => !todo.completed).length,
    [todos]
  );
  const completedCount = todos.length - activeCount;

  const filteredTodos = useMemo(
    () =>
      todos.filter((todo) =>
        filter === "active" ? !todo.completed : todo.completed
      ),
    [todos, filter]
  );

  const handleAddTodo = async (text: string, dueDate?: string) => {
    const ok = await addTodo(text, dueDate);
    if (ok) setFilter("active");
    return ok;
  };

  return (
    <main className="container">
      <header className="app-header">
        <h1>Todo リスト</h1>
        <button
          type="button"
          className="btn-settings"
          onClick={() => setIsSettingsOpen(true)}
          aria-label="設定を開く"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>設定</span>
        </button>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void reload()}>
            再読み込み
          </button>
        </div>
      )}

      <div className="add-task-bar">
        <button
          type="button"
          className="btn-open-add-modal"
          onClick={() => setIsAddModalOpen(true)}
        >
          ＋ タスクを追加
        </button>
      </div>

      <div className="filter-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "active"}
          className={`filter-tab ${filter === "active" ? "active" : ""}`}
          onClick={() => setFilter("active")}
        >
          未完了 <span className="badge">{activeCount}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "completed"}
          className={`filter-tab ${filter === "completed" ? "active" : ""}`}
          onClick={() => setFilter("completed")}
        >
          完了 <span className="badge">{completedCount}</span>
        </button>
      </div>

      {isLoading ? (
        <p className="empty-message">読み込み中...</p>
      ) : (
        <TodoList
          todos={filteredTodos}
          filter={filter}
          onToggle={toggleTodo}
          onDelete={deleteTodo}
        />
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        autoDeleteEnabled={settings.autoDeleteEnabled}
        onToggleAutoDelete={setAutoDeleteEnabled}
        onClose={() => setIsSettingsOpen(false)}
      />

      <AddTodoModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddTodo}
      />

      <UpdateModal
        status={updater.status}
        updateInfo={updater.updateInfo}
        progress={updater.progress}
        error={updater.error}
        onInstall={updater.installUpdate}
        onClose={updater.dismissUpdate}
      />
    </main>
  );
}

export default App;
