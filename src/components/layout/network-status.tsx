"use client";

import { useSyncExternalStore } from "react";

export function subscribeToNetworkStatus(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function NetworkStatus() {
  const online = useSyncExternalStore(
    subscribeToNetworkStatus,
    () => navigator.onLine,
    () => true,
  );

  return (
    <div role="status" aria-live="polite">
      {!online && (
        <p className="border-b border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
          You’re offline. Reconnect before retrying a save.
        </p>
      )}
    </div>
  );
}
