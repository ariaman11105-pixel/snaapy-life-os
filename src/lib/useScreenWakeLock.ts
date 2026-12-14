"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Keeps the phone/laptop screen awake using the standard Screen Wake Lock API
 * while `enabled` is true (e.g. Mode Zen desk clock). Safely degrades on unsupported browsers.
 */
export function useScreenWakeLock(enabled: boolean) {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  const releaseLock = useCallback(async () => {
    const current = sentinelRef.current;
    sentinelRef.current = null;
    setActive(false);
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Abaikan jika sudah dilepas oleh OS
      }
    }
  }, []);

  const acquireLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      setSupported(false);
      return;
    }
    setSupported(true);

    if (sentinelRef.current && !sentinelRef.current.released) {
      setActive(true);
      return;
    }

    try {
      const sentinel = await navigator.wakeLock.request("screen");
      sentinelRef.current = sentinel;
      setActive(true);
      sentinel.addEventListener("release", () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
          setActive(false);
        }
      });
    } catch {
      setActive(false);
    }
  }, []);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setSupported("wakeLock" in navigator);
    }

    if (!enabled) {
      void releaseLock();
      return;
    }

    void acquireLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && enabled) {
        void acquireLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      void releaseLock();
    };
  }, [enabled, acquireLock, releaseLock]);

  return { supported, active };
}
