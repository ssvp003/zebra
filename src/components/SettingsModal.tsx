import { useState } from "react";
import { installCli } from "../api/todoApi";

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
  const [installingCli, setInstallingCli] = useState(false);
  const [cliMessage, setCliMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  if (!isOpen) {
    return null;
  }

  const handleInstallCli = async () => {
    setInstallingCli(true);
    setCliMessage(null);

    try {
      const message = await installCli();
      setCliMessage({ type: "success", text: message });
    } catch(err) {
      setCliMessage({ type: "error", text: String(err) });
    } finally {
      setInstallingCli(false);
    }
  };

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

          <div
            className="setting-item"
            style={{
              marginTop: "16px",
              paddingTop: "16px",
              borderTop: "1px solid rgba(128, 128, 128, 0.2)",
              flexWrap: "wrap",
            }}
          >
            <div className="setting-info">
              <span className="setting-label">CLIコマンド (zeb)</span>
              <p className="setting-desc">
                ターミナルから<code>zeb add</code>や<code>zeb ls</code>を使えるようにPATHを設定します。
              </p>
            </div>
            <button
              type="button"
              className="btn-primary-close"
              onClick={handleInstallCli}
              disabled={installingCli}
              style={{ flexShrink: 0 }}
            >
              {installingCli ? "設定中..." : "zebコマンドを有効化"}
            </button>

            {cliMessage && (
              <p
                className="setting-desc"
                style={{
                  width: "100%",
                  marginTop: "8px",
                  color: cliMessage.type === "success" ? "#16a24a" : "#dc2626",
                }}
              >
                {cliMessage.text}
              </p>
            )}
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

