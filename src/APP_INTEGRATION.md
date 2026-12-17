# App.tsx の組み込み

以下は既存の App.tsx を削除せず追加する変更です。

## 1. import を追加

```tsx
import { useEffect, useMemo, useState } from "react";
import { UpdateModal } from "./components/UpdateModal";
import { useUpdater } from "./hooks/useUpdater";
```

もとの `import { useMemo, useState } from "react";` は置き換えてください。

## 2. `function App()` 内で `useTodos()` の直後に追加

```tsx
  const updater = useUpdater();

  useEffect(() => {
    // タスク管理の初期ロードとは独立して更新確認する。
    // 更新サーバーが未完成でも Todo UI を妨げない。
    void updater.checkForUpdates();
  // checkForUpdates は useCallback でメモ化されている。
  }, [updater.checkForUpdates]);
```

## 3. `</main>` の直前に追加

```tsx
      <UpdateModal
        status={updater.status}
        updateInfo={updater.updateInfo}
        progress={updater.progress}
        error={updater.error}
        onInstall={updater.installUpdate}
        onClose={updater.dismissUpdate}
      />
```

## 4. 既存の設定モーダル・Todo リストは変更しない

既存の `useTodos()` と各コンポーネント呼び出しは維持します。
