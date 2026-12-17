import { useCallback, useEffect, useRef, useState } from "react";
import type { Update } from "@tauri-apps/plugin-updater";
import {
  checkForUpdates as checkForUpdatesApi,
  installUpdate as installUpdateApi,
  toUpdateDetails,
  type UpdateDetails,
  type UpdateProgress,
  type UpdateStage,
} from "../api/updateApi";

export type UpdaterStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "installing"
  | "error";

export function useUpdater() {
  const [status, setStatus] = useState<UpdaterStatus>("idle");
  const [updateInfo, setUpdateInfo] = useState<UpdateDetails | null>(null);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const updateRef = useRef<Update | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const update = updateRef.current;
      updateRef.current = null;
      if (update) void update.close().catch(console.error);
    };
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setStatus("checking");
    try {
      const update = await checkForUpdatesApi();
      if (!mountedRef.current) {
        if (update) await update.close();
        return;
      }
      const previous = updateRef.current;
      updateRef.current = update;
      if (previous) await previous.close();
      setUpdateInfo(update ? toUpdateDetails(update) : null);
      setProgress(null);
      setStatus(update ? "available" : "idle");
    } catch (cause) {
      if (mountedRef.current) {
        setError(cause instanceof Error ? cause.message : String(cause));
        setStatus("error");
      }
    } finally {
      busyRef.current = false;
    }
  }, []);

  const installUpdate = useCallback(async () => {
    const update = updateRef.current;
    if (!update || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setProgress(null);
    try {
      await installUpdateApi(
        update,
        (value) => { if (mountedRef.current) setProgress(value); },
        (stage: UpdateStage) => { if (mountedRef.current) setStatus(stage); },
      );
    } catch (cause) {
      if (mountedRef.current) {
        setError(cause instanceof Error ? cause.message : String(cause));
        setStatus("error");
      }
    } finally {
      busyRef.current = false;
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    if (busyRef.current) return;
    const update = updateRef.current;
    updateRef.current = null;
    if (update) void update.close().catch(console.error);
    setUpdateInfo(null);
    setProgress(null);
    setError(null);
    setStatus("idle");
  }, []);

  return { status, updateInfo, progress, error, checkForUpdates, installUpdate, dismissUpdate };
}
