import type { UpdateDetails, UpdateProgress } from "../api/updateApi";
import type { UpdaterStatus } from "../hooks/useUpdater";
import "./UpdateModal.css";

type Props = {
  status: UpdaterStatus;
  updateInfo: UpdateDetails | null;
  progress: UpdateProgress | null;
  error: string | null;
  onInstall: () => void | Promise<void>;
  onClose: () => void;
};

export function UpdateModal({ status, updateInfo, progress, error, onInstall, onClose }: Props) {
  const busy = status === "downloading" || status === "installing";
  if (!updateInfo) return null;

  return (
    <div className="modal-overlay update-overlay">
      <section className="modal-content update-dialog" role="dialog" aria-modal="true"
        aria-labelledby="update-title" aria-describedby="update-description">
        <div className="modal-header">
          <h2 id="update-title">zebraの更新</h2>
          {!busy && <button type="button" className="btn-close-icon" aria-label="閉じる" onClick={onClose}>×</button>}
        </div>
        <div className="modal-body update-body">
          <p id="update-description">
            バージョン {updateInfo.currentVersion} から {updateInfo.version} に更新できます。
          </p>
          {updateInfo.notes && (
            <div className="update-notes">
              <strong>変更内容</strong>
              <p>{updateInfo.notes}</p>
            </div>
          )}
          {status === "downloading" && (
            <div className="update-progress" aria-live="polite">
              <p>ダウンロード中{progress?.percent != null ? ` ${progress.percent}%` : "…"}</p>
              {progress?.percent != null && <progress max={100} value={progress.percent} />}
            </div>
          )}
          {status === "installing" && <p role="status">インストール中です。アプリが再起動する場合があります。</p>}
          {error && <p className="update-error" role="alert">更新に失敗しました: {error}</p>}
        </div>
        <div className="modal-footer">
          {!busy && (
            <>
              <button type="button" className="btn-secondary-cancel" onClick={onClose}>あとで</button>
              <button type="button" className="btn-primary-close" onClick={() => void onInstall()}>更新する</button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
