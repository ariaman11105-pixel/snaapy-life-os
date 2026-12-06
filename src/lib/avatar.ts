export const MAX_AVATAR_FILE_BYTES = 10 * 1024 * 1024; // 10 MB raw upload limit
export const AVATAR_OUTPUT_SIZE = 256; // 256x256 square thumbnail
export const BANNER_MAX_WIDTH = 1600; // HD landscape max width (~150-240 KB WebP)
export const MAX_BANNER_DATA_URL_LENGTH = 1_500_000; // Safe ceiling for localStorage

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/** Validates that a stored/imported avatar URL is a safe image Data URL or HTTP(S) URL. */
export function isValidAvatarSrc(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 350_000) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Center-crops and resizes an uploaded image file to a lightweight 256x256 square Data URL
 * suitable for instant offline display, LocalStorage, and JSON backups.
 */
export async function processAvatarFile(
  file: File
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return {
      ok: false,
      error: "Format gambar harus JPG, PNG, WebP, atau GIF.",
    };
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    return {
      ok: false,
      error: "Ukuran file terlalu besar (maksimal 10 MB).",
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat gambar"));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (!side || side <= 0) {
      return { ok: false, error: "Dimensi gambar tidak valid." };
    }

    const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2);

    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_OUTPUT_SIZE;
    canvas.height = AVATAR_OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { ok: false, error: "Browser tidak mendukung pemrosesan gambar." };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      sx,
      sy,
      side,
      side,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    );

    let dataUrl = canvas.toDataURL("image/webp", 0.84);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    }

    if (!isValidAvatarSrc(dataUrl)) {
      return { ok: false, error: "Hasil kompresi gambar terlalu besar. Coba gambar lain." };
    }

    return { ok: true, dataUrl };
  } catch {
    return { ok: false, error: "Gagal memproses file gambar. Pastikan file tidak rusak." };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Resizes and compresses a motivation banner photo to HD (max 1600px width) WebP/JPEG
 * while preserving aspect ratio, preventing LocalStorage quota overflows on phone photos.
 */
export async function processBannerImageFile(
  file: File
): Promise<{ ok: true; dataUrl: string } | { ok: false; error: string }> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return {
      ok: false,
      error: "Format gambar harus JPG, PNG, WebP, atau GIF.",
    };
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    return {
      ok: false,
      error: "Ukuran file terlalu besar (maksimal 10 MB).",
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat gambar"));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return { ok: false, error: "Dimensi gambar tidak valid." };
    }

    const scale = srcW > BANNER_MAX_WIDTH ? BANNER_MAX_WIDTH / srcW : 1;
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { ok: false, error: "Browser tidak mendukung pemrosesan gambar." };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, outW, outH);

    let dataUrl = canvas.toDataURL("image/webp", 0.82);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    }

    if (dataUrl.length > MAX_BANNER_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    }
    if (dataUrl.length > MAX_BANNER_DATA_URL_LENGTH) {
      return {
        ok: false,
        error: "Hasil kompresi foto masih terlalu besar. Pilih foto yang lebih ringan.",
      };
    }

    return { ok: true, dataUrl };
  } catch {
    return { ok: false, error: "Gagal memproses foto. Pastikan file gambar valid." };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
