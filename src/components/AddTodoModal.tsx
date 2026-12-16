import { useState, type FormEvent } from "react";

interface AddTodoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (text: string, dueDate?: string) => Promise<boolean>;
}

export function AddTodoModal({ isOpen, onClose, onAdd }: AddTodoModalProps) {
  const [text, setText] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) {
    return null;
  }

  const handleClose = () => {
    setText("");
    setDueDate("");
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    const ok = await onAdd(trimmed, dueDate || undefined);
    setIsSubmitting(false);

    if (ok) {
      handleClose();
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-todo-title"
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="add-todo-title">タスクを追加</h2>
          <button
            type="button"
            className="btn-close-icon"
            onClick={handleClose}
            aria-label="閉じる"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body modal-form-body">
            <div className="form-group">
              <label htmlFor="todo-text-input">タスク名</label>
              <input
                id="todo-text-input"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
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
              onClick={handleClose}
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="btn-primary-close"
              disabled={!text.trim() || isSubmitting}
            >
              追加
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

