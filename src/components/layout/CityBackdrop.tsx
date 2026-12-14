"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CITY_SCENE_CHANGED_EVENT,
  loadCityScene,
  resolveCitySceneSrc,
} from "@/lib/cityScene";
import { LivingAtmosphereCanvas } from "@/components/layout/LivingAtmosphereCanvas";

/**
 * GPU-locked 100lvh global cityscape backdrop + living nocturnal bokeh/rain atmosphere.
 * Dynamically reflects the user's chosen city ambiance (Otomatis / Malam Kota / Senja Kota / Krakow)
 * across Snaapy while staying 100% glitch-free during 120Hz mobile scrolling.
 */
export function CityBackdrop() {
  const [imageSrc, setImageSrc] = useState<string>("/images/city-night-zen.jpg");

  const syncScene = useCallback(() => {
    const scene = loadCityScene();
    setImageSrc(resolveCitySceneSrc(scene));
  }, []);

  useEffect(() => {
    syncScene();
    const minuteTimer = window.setInterval(syncScene, 60_000);
    window.addEventListener(CITY_SCENE_CHANGED_EVENT, syncScene);
    window.addEventListener("snaapy:extras-restored", syncScene);
    return () => {
      window.clearInterval(minuteTimer);
      window.removeEventListener(CITY_SCENE_CHANGED_EVENT, syncScene);
      window.removeEventListener("snaapy:extras-restored", syncScene);
    };
  }, [syncScene]);

  return (
    <>
      <div
        aria-hidden="true"
        className="app-backdrop-layer"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 78% 72% at 50% 42%, rgba(18, 12, 8, 0.08) 0%, rgba(16, 10, 7, 0.36) 68%, rgba(10, 6, 4, 0.72) 100%),
            radial-gradient(circle at 92% 18%, rgba(16, 10, 7, 0.42) 0%, rgba(16, 10, 7, 0) 56%),
            linear-gradient(180deg, rgba(16, 11, 8, 0.28) 0%, rgba(20, 13, 9, 0.34) 50%, rgba(12, 8, 5, 0.64) 100%),
            url("${imageSrc}")
          `,
        }}
      />
      <LivingAtmosphereCanvas />
    </>
  );
}
