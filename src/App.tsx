import { useState, FormEvent } from "react";
import "./App.css";

interface Todo
{
    id: number;
    text: string;
    completed: boolean;
}

function App()
{
    const [todos, setTodos] = useState<Todo[]>([]);
    const [input, setInput] = useState("");

    const handleAddTodo = (e: FormEvent) => {
        e.preventDefault();
        const trimmed = input.trim();
        if(!trimmed)
        {
            return;
        }

        const newTodo: Todo = {
            id: Date.now(),
            text: trimmed,
            completed: false,
        };

        setTodos((prev) => [...prev, newTodo]);
        setInput("");
    };

    const toggleTodo = (id: number) => {
        setTodos((prev) =>
            prev.map((todo) =>
                todo.id === id ? {...todo, completed: !todo.completed} : todo
            )
        );
    };

    const deleteTodo = (id: number) => {
        setTodos((prev) => prev.filter((todo) => todo.id !== id));
    };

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
                {todos.map((todo) => (
                    <li key={todo.id} className={todo.completed ? "completed" : ""}>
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
