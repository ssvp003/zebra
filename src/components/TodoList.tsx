import type { FilterType, Todo } from "../types/todo";

interface TodoListProps
{
  todos: Todo[];
  filter: FilterType;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const isOverdue = (todo: Todo): boolean => {
  if (todo.completed || !todo.dueDate) {
    return false;
  }
  const today = new Date().toLocaleDateString("sv-SE");
  return todo.dueDate < today;
};

export function TodoList({ todos, filter, onToggle, onDelete }: TodoListProps) {
  if (todos.length === 0) {
    return (
      <p className="empty-message">
        {filter === "active"
          ? "未完了のタスクはありません"
          : "完了済みのタスクはありません"}
      </p>
    );
  }

  return (
    <ul className="todo-list">
      {todos.map((todo) => (
        <li key={todo.id} className={isOverdue(todo) ? "overdue" : ""}>
          <label>
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => onToggle(todo.id)}
            />
            <div className="todo-content">
              <span>{todo.text}</span>
              {todo.dueDate && (
                <span className="todo-due-date">期限: {todo.dueDate}</span>
              )}
            </div>
          </label>
          {filter === "active" ? (
            <button
              type="button"
              className="btn-delete"
              onClick={() => onDelete(todo.id)}
            >
              削除
            </button>
          ) : (
            <button
              type="button"
              className="btn-restore"
              onClick={() => onToggle(todo.id)}
            >
              復元
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
