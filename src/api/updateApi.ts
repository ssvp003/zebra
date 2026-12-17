import { check, type DownloadEvent, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export type UpdateDetails = {
  version: string;
  currentVersion: string;
  notes?: string;
  date?: string;
};

export type UpdateProgress = {
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
};

export type UpdateStage = "downloading" | "installing";

export async function checkForUpdates(): Promise<Update | null> {
  return check();
}

export function toUpdateDetails(update: Update): UpdateDetails {
  return {
    version: update.version,
    currentVersion: update.currentVersion,
    notes: update.body,
    date: update.date,
  };
}

export async function installUpdate(
  update: Update,
  onProgress: (progress: UpdateProgress) => void,
  onStage: (stage: UpdateStage) => void,
): Promise<void> {
  let downloadedBytes = 0;
  let totalBytes: number | null = null;
  onStage("downloading");

  await update.downloadAndInstall((event: DownloadEvent) => {
    switch (event.event) {
      case "Started":
        downloadedBytes = 0;
        totalBytes = event.data.contentLength ?? null;
        break;
      case "Progress":
        downloadedBytes += event.data.chunkLength;
        break;
      case "Finished":
        onStage("installing");
        break;
    }

    if (event.event !== "Finished") {
      onProgress({
        downloadedBytes,
        totalBytes,
        percent: totalBytes && totalBytes > 0
          ? Math.min(100, Math.floor((downloadedBytes / totalBytes) * 100))
          : null,
      });
    }
  });

  // Windowsではインストーラー起動時にアプリが終了する場合がある。
  // macOS/Linuxでは新バージョンを使うため再起動が必要。
  await relaunch();
}
