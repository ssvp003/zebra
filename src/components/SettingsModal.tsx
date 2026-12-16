interface SettingsModalProps {
  isOpen: boolean;
  autoDeleteEnabled: boolean;
  onToggleAutoDelete: (enabled: boolean) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  autoDeleteEnabled,
  onToggleAutoDelete,
  onClose,
}: SettingsModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-title">設定</h2>
          <button
            type="button"
            className="btn-close-icon"
            onClick={onClose}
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
                onChange={(e) => onToggleAutoDelete(e.target.checked)}
              />
              <span className="toggle-slider" />
            </label>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-primary-close"
            onClick={onClose}
          >
            完了
          </button>
        </div>
      </div>
    </div>
  );
}

