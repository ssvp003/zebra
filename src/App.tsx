import { useState, FormEvent, useEffect } from "react";
import { LazyStore } from "@tauri-apps/plugin-store";
import "./App.css";

interface Todo
{
  id: string;
  text: string;
  dueDate?: string; // 期限日(YYYY-MM-DD)
  completed: boolean;
  completedAt?: number; // 完了した時刻（ミリ秒タイムスタンプ）
}

interface AppSettings
{
  autoDeleteEnabled: boolean;
}

type FilterType = "active" | "completed";

// アプリデータディレクトリ内に todos.json を作成・管理
const store = new LazyStore("todos.json");
const TODOS_KEY = "todos";
const SETTINGS_KEY = "settings";

// 自動削除からの保管期間(１週間)
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// 完了から1週間以上経過したタスクを除外するヘルパー関数
const removeExpiredTodos = (list: Todo[]): Todo[] => {
  const now = Date.now();
  return list.filter((todo) => {
    if(!todo.completed || todo.completedAt === undefined)
    {
      return true;
    }

    return now - todo.completedAt < ONE_WEEK_MS;
  });
};

function App()
{
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState("");
  const [isLoaded, setIsLoaded] = useState(false); // 初回ロード完了前に空配列で上書き保存されるのを防ぐフラグ
  const [filter, setFilter] = useState<FilterType>("active"); // デフォルトは未完了
  const [dueDate, setDueDate] = useState(""); // 期限日の入力用ステート

  // 設定関連のステート
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [autoDeleteEnabled, setAutoDeleteEnabled] = useState(true);

  // タスク追加モーダルの開閉ステート
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // 1. === アプリ起動時 ===
  // アプリ起動時にタスクと設定を読み込む
  // ストアからデータを読み込み、期限切れを削除
  useEffect(() => {
    const loadData = async () => {
      try
      {
        const savedSettings = await store.get<AppSettings>(SETTINGS_KEY);
        const isAutoDelete = savedSettings?.autoDeleteEnabled ?? true;
        setAutoDeleteEnabled(isAutoDelete);

        const savedTodos = await store.get<Todo[]>(TODOS_KEY);
        if(savedTodos)
        {
          // 自動削除がオンの場合のみ期限切れを除外
          const initialTodos = isAutoDelete
            ? removeExpiredTodos(savedTodos)
            : savedTodos;
          setTodos(initialTodos);
        }
      }
      catch(error)
      {
        console.error("Todoの読み込みに失敗しました:", error);
      }
      finally
      {
        setIsLoaded(true);
      }
    };

    loadData();
  }, []);

  // 2. アプリを開きっぱなしにした場合でも1時間ごとに期限切れをチェック
  useEffect(() => {
    if(!autoDeleteEnabled)
    {
      return;
    }

    const interval = setInterval(() => {
      setTodos((prev) => {
        const validTodos = removeExpiredTodos(prev);
        return validTodos.length === prev.length ? prev : validTodos; // 件数に変化がなければ再レンダリング・再保存をスキップ
      });
    }, 60 * 60 * 1000); // 1時間ごと

    return () => clearInterval(interval);
  }, [autoDeleteEnabled]);

  // 3. todos が更新されるたびにストアへ保存する
  useEffect(() => {
    if(!isLoaded)
    {
      return;
    }

    const savedTodos = async () => {
      try
      {
        await store.set(TODOS_KEY, todos);
        await store.save();
      }
      catch(error)
      {
        console.error("Todoの保存に失敗しました:", error);
      }
    };

    savedTodos();
  }, [todos, isLoaded]);

  // 4. 設定が更新されるたびにストアへ保存
  useEffect(() => {
    if(!isLoaded)
    {
      return;
    }

    const savedSettings = async () => {
      try
      {
        await store.set(SETTINGS_KEY, { autoDeleteEnabled });
        await store.save();
      }
      catch(error)
      {
        console.error("設定の保存に失敗しました", error);
      }
    };

    savedSettings();
  }, [autoDeleteEnabled, isLoaded]);

  // 自動削除トグル切り替えハンドラ
  const handleToggleAutoDelete = (checked: boolean) => {
    setAutoDeleteEnabled(checked);
    // オンにした瞬間に期限切れタスクがあれば即時削除
    if(checked)
    {
      setTodos((prev) => removeExpiredTodos(prev));
    }
  };

  // タスクを作成
  const handleAddTodo = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if(!trimmed)
    {
      return;
    }

    const newTodo: Todo = {
      id: crypto.randomUUID(),
      text: trimmed,
      dueDate: dueDate || undefined, // 空文字なら undefined にする
      completed: false,
    };

    setTodos((prev) => [...prev, newTodo]);
    setInput("");
    setDueDate(""); // 期限入力欄をリセット
    setFilter("active"); // 完了済み画面で追加した際もすぐ確認できるよう未完了タブに戻す
    setIsAddModalOpen(false); // 追加後にモーダルを閉じる
  };

  // モーダルを閉じて入力内容をリセットするヘルパー
  const closeAddModal = () => {
    setIsAddModalOpen(false);
    setInput("");
    setDueDate("");
  };

  // === タスクの状態を切り替え ===
  // 完了時にタイムスタンプ付与、復元時に削除
  const toggleTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((todo) => {
        if(todo.id !== id)
        {
          return todo;
        }

        const nextCompleted = !todo.completed;
        
        return {
          ...todo,
          completed: nextCompleted,
          completedAt: nextCompleted ? Date.now() : undefined,
        };
      })
    );
  };

  // タスクを削除
  const deleteTodo = (id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  };

  // 期限切れかどうかを判定（未完了かつ今日より前の日付なら true）
  const isOverdue = (todo: Todo): boolean => {
    if(todo.completed || !todo.dueDate)
    {
      return false;
    }

    const today = new Date().toLocaleDateString("sv-SE"); // "YYYY-MM-DD" 形式でローカル日付を取得

    return todo.dueDate < today;
  }

  const activeCount = todos.filter((todo) => !todo.completed).length;   // 未完了のタスク件数
  const completedCount = todos.filter((todo) => todo.completed).length;

  // 表示用タスクリスト
  const filteredTodos = todos.filter((todo) =>
    filter === "active" ? !todo.completed : todo.completed
  );

  return (
    <main className="container">
      {/* ヘッダー（タイトル + 設定ボタン） */}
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
      
      {/* タスク追加ウィンドウ */}
      <div className="add-task-bar">
        <button
          type="button"
          className="btn-open-add-modal"
          onClick={() => setIsAddModalOpen(true)}
        >
          ＋ タスクを追加
        </button>
      </div>
      
      {/* 表示切り替えタブ */}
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

      {/* タスクリスト */}
      {filteredTodos.length > 0 ? (
        <ul className="todo-list">
          {filteredTodos.map((todo) => (
            <li key={todo.id} className={isOverdue(todo) ? "overdue" : ""}> {/* ← 変更: 期限切れクラス付与 */}
              <label>
                <input
                  type="checkbox"
                  checked={todo.completed}
                  onChange={() => toggleTodo(todo.id)}
                />

                {/* テキストと期限をまとめるラッパー */}
                <div className="todo-content">
                  <span>{todo.text}</span>
                  {todo.dueDate && (
                    <span className="todo-due-date">
                      期限: {todo.dueDate}
                    </span>
                  )}
                </div>
              </label>

              {filter === "active" ? (
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => deleteTodo(todo.id)}
                >
                  削除
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-restore"
                  onClick={() => toggleTodo(todo.id)}
                >
                  復元
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-message">
          {filter === "active"
            ? "未完了のタスクはありません"
            : "完了済みのタスクはありません"}
        </p>
      )}

      {/* 設定モーダルウィンドウ */}
      {isSettingsOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsSettingsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="settings-title">設定</h2>
              <button
                type="button"
                className="btn-close-icon"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="閉じる"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="setting-item">
                <div className="setting-info">
                  <span className="setting-label">完了済みタスクの自動削除</span>
                  <p className="setting-desc">
                    完了してから1週間以上復元されなかったタスクを自動的に削除します。
                  </p>
                </div>

                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={autoDeleteEnabled}
                    onChange={(e) => handleToggleAutoDelete(e.target.checked)}
                  />
                  <span className="toggle-slider" />
                </label>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-primary-close"
                onClick={() => setIsSettingsOpen(false)}
              >
                完了
              </button>
            </div>
          </div>
        </div>
      )}

      {/* タスク追加モーダルウィンドウ */}
      {isAddModalOpen && (
        <div
          className="modal-overlay"
          onClick={closeAddModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-todo-title"
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="add-todo-title">タスクを追加</h2>
              <button
                type="button"
                className="btn-close-icon"
                onClick={closeAddModal}
                aria-label="閉じる"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTodo}>
              <div className="modal-body modal-form-body">
                <div className="form-group">
                  <label htmlFor="todo-text-input">タスク名</label>
                  <input
                    id="todo-text-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="やるべきことを入力"
                    autoFocus
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="todo-date-input">期限日（任意）</label>
                  <input
                    id="todo-date-input"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary-cancel"
                  onClick={closeAddModal}
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="btn-primary-close"
                  disabled={!input.trim()}
                >
                  追加
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
