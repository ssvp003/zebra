import { useState, FormEvent, useEffect } from "react";
import { LazyStore } from "@tauri-apps/plugin-store";
import "./App.css";

interface Todo
{
  id: string;
  text: string;
  completed: boolean;
}

// アプリデータディレクトリ内に todos.json を作成・管理
const store = new LazyStore("todos.json");
const STORE_KEY = "todos";

function App()
{
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState("");
  const [isLoaded, setIsLoaded] = useState(false); // 初回ロード完了前に空配列で上書き保存されるのを防ぐフラグ
    
  // 1. アプリ起動時にストアからデータを読み込む
  useEffect(() => {
    const loadTodos = async () => {
      try
      {
        const savedTodos = await store.get<Todo[]>(STORE_KEY);
        if(savedTodos)
        {
          setTodos(savedTodos);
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

    loadTodos();
  }, []);

  // 2. todos が更新されるたびにストアへ保存する
  useEffect(() => {
    if(!isLoaded)
    {
      return;
    }

    const savedTodos = async () => {
      try
      {
        await store.set(STORE_KEY, todos);
        await store.save();
      }
      catch(error)
      {
        console.error("Todoの保存に失敗しました:", error);
      }
    };

    savedTodos();
  }, [todos, isLoaded]);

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
      completed: false,
    };

    setTodos((prev) => [...prev, newTodo]);
    setInput("");
  };

  // タスクを表示
  const toggleTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? {...todo, completed: !todo.completed} : todo
      )
    );
  };

  // タスクを削除
  const deleteTodo = (id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  };

  // 未完了のタスクのみを抽出
  const activeTodos = todos.filter((todo) => !todo.completed);

  return (
    <main className="container">
      <h1>Todo リスト</h1>
            
      <form onSubmit={handleAddTodo} className="todo-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="タスクを入力"
        />
        <button type="submit">追加</button>
      </form>

      <ul className="todo-list">
        {activeTodos.map((todo) => (
          <li key={todo.id}>
            <label>
              <input
                type="checkbox"
                checked={todo.completed}
                onChange={() => toggleTodo(todo.id)}
              />
              <span>{todo.text}</span>
            </label>
            <button type="button" onClick={() => deleteTodo(todo.id)}>削除</button>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default App;
