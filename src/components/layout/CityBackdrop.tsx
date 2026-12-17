"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CITY_SCENE_CHANGED_EVENT,
  loadCityScene,
  resolveCitySceneSrc,
} from "@/lib/cityScene";
import { LivingAtmosphereCanvas } from "@/components/layout/LivingAtmosphereCanvas";

const BACKDROP_SCRIM = `
  radial-gradient(ellipse 78% 72% at 50% 42%, rgba(18, 12, 8, 0.08) 0%, rgba(16, 10, 7, 0.36) 68%, rgba(10, 6, 4, 0.72) 100%),
  radial-gradient(circle at 92% 18%, rgba(16, 10, 7, 0.42) 0%, rgba(16, 10, 7, 0) 56%),
  linear-gradient(180deg, rgba(16, 11, 8, 0.28) 0%, rgba(20, 13, 9, 0.34) 50%, rgba(12, 8, 5, 0.64) 100%)
`;

/**
 * GPU-locked 100lvh global cityscape backdrop + 2-layer cinematic crossfade + living nocturnal bokeh/rain.
 * Dynamically reflects the user's chosen city ambiance (Otomatis / Malam Kota / Jalan Malam / Senja Kota / Krakow)
 * across Snaapy while staying 100% glitch-free during 120Hz mobile scrolling.
 */
export function CityBackdrop() {
  const [layerState, setLayerState] = useState<{
    currentSrc: string;
    prevSrc: string | null;
    rev: number;
  }>({
    currentSrc: "/images/city-night-zen.jpg",
    prevSrc: null,
    rev: 0,
  });
  const clearTimerRef = useRef<number | null>(null);

  const syncScene = useCallback(() => {
    const nextSrc = resolveCitySceneSrc(loadCityScene());
    setLayerState((prev) => {
      if (prev.currentSrc === nextSrc) return prev;
      return {
        currentSrc: nextSrc,
        prevSrc: prev.currentSrc,
        rev: prev.rev + 1,
      };
    });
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

  useEffect(() => {
    if (!layerState.prevSrc) return;
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    clearTimerRef.current = window.setTimeout(() => {
      setLayerState((prev) => ({ ...prev, prevSrc: null }));
    }, 740);
    return () => {
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    };
  }, [layerState.prevSrc, layerState.rev]);

  return (
    <>
      {layerState.prevSrc && (
        <div
          aria-hidden="true"
          className="app-backdrop-layer"
          style={{
            backgroundImage: `${BACKDROP_SCRIM}, url("${layerState.prevSrc}")`,
          }}
        />
      )}
      <div
        key={layerState.rev}
        aria-hidden="true"
        className={`app-backdrop-layer ${
          layerState.prevSrc ? "animate-backdrop-reveal" : ""
        }`}
        style={{
          backgroundImage: `${BACKDROP_SCRIM}, url("${layerState.currentSrc}")`,
        }}
      />
      <LivingAtmosphereCanvas />
    </>
  );
}
