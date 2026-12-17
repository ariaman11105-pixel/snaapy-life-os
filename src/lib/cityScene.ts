import { KRAKOW_IMG_STORAGE_KEY } from "./localExtras";

export type CitySceneId = "auto" | "night" | "avenue" | "sunset" | "krakow";

export function isValidCitySceneId(value: unknown): value is CitySceneId {
  return (
    value === "auto" ||
    value === "night" ||
    value === "avenue" ||
    value === "sunset" ||
    value === "krakow"
  );
}

export const CITY_SCENE_STORAGE_KEY = "snaapy-zen-city-scene-v1";
export const CITY_SCENE_CHANGED_EVENT = "snaapy:city-scene-changed";

export const CITY_SCENE_META: {
  id: CitySceneId;
  label: string;
  shortLabel: string;
  defaultSrc: string;
}[] = [
  {
    id: "auto",
    label: "Otomatis",
    shortLabel: "Auto",
    defaultSrc: "/images/city-night-zen.jpg",
  },
  {
    id: "night",
    label: "Malam Kota",
    shortLabel: "Malam",
    defaultSrc: "/images/city-night-zen.jpg",
  },
  {
    id: "avenue",
    label: "Jalan Malam",
    shortLabel: "Jalan",
    defaultSrc: "/images/city-night-avenue.jpg",
  },
  {
    id: "sunset",
    label: "Senja Kota",
    shortLabel: "Senja",
    defaultSrc: "/images/golden-skyline.jpg",
  },
  {
    id: "krakow",
    label: "Krakow",
    shortLabel: "Krakow",
    defaultSrc: "/images/krakow-hd.jpg",
  },
];

export function loadCityScene(): CitySceneId {
  if (typeof window === "undefined") return "night";
  try {
    const saved = window.localStorage.getItem(CITY_SCENE_STORAGE_KEY);
    if (isValidCitySceneId(saved)) {
      return saved;
    }
  } catch {
    // Abaikan
  }
  return "night";
}

export function saveCityScene(scene: CitySceneId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CITY_SCENE_STORAGE_KEY, scene);
    window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
  } catch {
    // Abaikan
  }
}

export function resolveCitySceneSrc(
  scene: CitySceneId,
  now: Date = new Date()
): string {
  if (scene === "auto") {
    const mins = now.getHours() * 60 + now.getMinutes();
    // 05:30 – 18:14 -> Senja / Siang Kota; 18:15 – 05:29 -> Malam Kota
    return mins >= 5 * 60 + 30 && mins < 18 * 60 + 15
      ? "/images/golden-skyline.jpg"
      : "/images/city-night-zen.jpg";
  }
  if (scene === "krakow" && typeof window !== "undefined") {
    try {
      const custom = window.localStorage.getItem(KRAKOW_IMG_STORAGE_KEY);
      if (custom && custom.trim()) return custom.trim();
    } catch {
      // Abaikan
    }
  }
  return (
    CITY_SCENE_META.find((item) => item.id === scene)?.defaultSrc ??
    "/images/city-night-zen.jpg"
  );
}
