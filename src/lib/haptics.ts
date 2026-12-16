export const HAPTICS_STORAGE_KEY = "snaapy-haptics-enabled-v1";

function isHapticsAllowed(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  if (typeof navigator.vibrate !== "function") {
    return false;
  }
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (raw === "false") return false;
  } catch {
    // Tetap aman jika storage dibatasi
  }
  return true;
}

function pulse(pattern: number | number[]): boolean {
  if (!isHapticsAllowed()) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

/** Getaran taktil super halus (10ms) saat mengetuk aksi penting di HP Android */
export function hapticTap(): boolean {
  return pulse(10);
}

/** Getaran konfirmasi ganda lembut saat menyimpan transaksi atau menuntaskan sesi */
export function hapticSuccess(): boolean {
  return pulse([12, 38, 18]);
}

/** Getaran selebrasi hangat saat Self-Reward / target 100% tercapai */
export function hapticCelebrate(): boolean {
  return pulse([14, 34, 18, 34, 26]);
}
