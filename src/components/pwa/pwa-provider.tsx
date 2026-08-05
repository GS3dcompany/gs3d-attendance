"use client";

/**
 * PwaProvider — invisible client-side provider that:
 *  - registers /sw.js (scope "/") on mount in both dev and prod
 *  - listens for online/offline events and resyncs the offline queue
 *  - kicks off an initial sync attempt on mount when online
 *
 * Renders null (no UI). Import this once near the top of the app
 * tree (e.g. inside layout.tsx) — it does not affect rendering.
 */

import { useEffect } from "react";
import { syncOfflineEvents } from "@/lib/offline-queue";

export default function PwaProvider() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // --- Service worker registration -------------------------------
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .then((reg) => {
            let refreshing = false;
            reg.addEventListener("updatefound", () => {
              const newWorker = reg.installing;
              if (!newWorker) return;
              newWorker.addEventListener("statechange", () => {
                if (
                  newWorker.state === "activated" &&
                  navigator.serviceWorker.controller &&
                  !refreshing
                ) {
                  refreshing = true;
                  window.location.reload();
                }
              });
            });
            navigator.serviceWorker.addEventListener("controllerchange", () => {
              if (!refreshing) {
                refreshing = true;
                window.location.reload();
              }
            });
          })
          .catch(() => {
            // SW registration failed — non-critical, app still works
          });
      });
    }

    // --- Offline queue sync ---------------------------------------
    const handleOnline = () => {
      syncOfflineEvents().catch(() => {});
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", () => {});

    // Attempt an initial sync on mount when already online.
    if (navigator.onLine) {
      syncOfflineEvents().catch(() => {});
    }

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return null;
}
