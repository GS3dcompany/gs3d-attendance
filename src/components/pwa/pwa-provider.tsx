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
    // --- Service worker registration -------------------------------
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .then((reg) => {
            // Listen for a new SW taking over and force a reload once
            // so users get the latest assets immediately.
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
            // Ask the waiting worker to skip waiting on controllerchange.
            navigator.serviceWorker.addEventListener("controllerchange", () => {
              if (!refreshing) {
                refreshing = true;
                window.location.reload();
              }
            });
            console.log("[pwa] service worker registered", reg.scope);
          })
          .catch((err) => {
            console.warn("[pwa] service worker registration failed", err);
          });
      });
    } else {
      console.info("[pwa] service workers not supported in this browser");
    }

    // --- Offline queue sync ---------------------------------------
    const handleOnline = () => {
      console.log("[pwa] back online — syncing offline queue");
      syncOfflineEvents()
        .then((r) => {
          console.log("[pwa] sync result", r);
        })
        .catch((err) => {
          console.warn("[pwa] sync failed", err);
        });
    };

    const handleOffline = () => {
      console.log("[pwa] offline — attendance events will be queued");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Attempt an initial sync on mount when already online.
    if (navigator.onLine) {
      syncOfflineEvents()
        .then((r) => {
          if (r.synced > 0 || r.failed > 0) {
            console.log("[pwa] initial sync result", r);
          }
        })
        .catch((err) => {
          console.warn("[pwa] initial sync failed", err);
        });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return null;
}
