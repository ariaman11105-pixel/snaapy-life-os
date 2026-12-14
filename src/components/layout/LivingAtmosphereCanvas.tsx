"use client";

import { useEffect, useRef, useState } from "react";

export type AtmosphereMode = "bokeh" | "rain" | "wind";

export const AMBIENT_ATMOSPHERE_EVENT = "snaapy:ambient-changed";

interface LivingAtmosphereCanvasProps {
  /** Override mode (e.g. inside Mode Zen). Omit to auto-sync with Pomodoro soundscape. */
  mode?: AtmosphereMode;
  className?: string;
}

interface BokehMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  maxAlpha: number;
  warm: boolean;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  width: number;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  phase: number;
}

export function LivingAtmosphereCanvas({
  mode: explicitMode,
  className = "pointer-events-none fixed inset-0 z-0 h-[100lvh] w-full",
}: LivingAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [syncedMode, setSyncedMode] = useState<AtmosphereMode>("bokeh");

  useEffect(() => {
    if (explicitMode) return;
    const onAmbientChanged = (e: Event) => {
      const detail = (
        e as CustomEvent<{ playing?: boolean; preset?: string }>
      ).detail;
      if (!detail || !detail.playing) {
        setSyncedMode("bokeh");
        return;
      }
      if (detail.preset === "rain") {
        setSyncedMode("rain");
      } else if (detail.preset === "wind") {
        setSyncedMode("wind");
      } else {
        setSyncedMode("bokeh");
      }
    };
    window.addEventListener(AMBIENT_ATMOSPHERE_EVENT, onAmbientChanged);
    return () => {
      window.removeEventListener(AMBIENT_ATMOSPHERE_EVENT, onAmbientChanged);
    };
  }, [explicitMode]);

  const activeMode: AtmosphereMode = explicitMode ?? syncedMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let paused = document.hidden;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Initialize particles tailored to viewport size (lightweight for mobile 120Hz AMOLED)
    const isMobile = width < 768;
    const bokehCount = isMobile ? 22 : 34;
    const rainCount = isMobile ? 52 : 84;
    const windCount = isMobile ? 16 : 26;

    const bokehMotes: BokehMote[] = Array.from({ length: bokehCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(0.12 + Math.random() * 0.26),
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.015,
      maxAlpha: 0.16 + Math.random() * 0.28,
      warm: Math.random() > 0.22,
    }));

    const rainDrops: RainDrop[] = Array.from({ length: rainCount }, () => ({
      x: Math.random() * (width + 120) - 60,
      y: Math.random() * height,
      len: 14 + Math.random() * 22,
      speed: 7.5 + Math.random() * 6.5,
      alpha: 0.12 + Math.random() * 0.24,
      width: 0.7 + Math.random() * 0.65,
    }));

    const windStreaks: WindStreak[] = Array.from({ length: windCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 42 + Math.random() * 88,
      speed: 0.9 + Math.random() * 1.4,
      alpha: 0.06 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
    }));

    let lastTime = performance.now();

    const draw = (now: number) => {
      if (paused) return;
      const dt = Math.min(32, now - lastTime) / 16.6667; // Normalized to 60fps step
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      if (activeMode === "rain") {
        // Serene diagonal nocturnal city rain streaks
        ctx.lineCap = "round";
        for (let i = 0; i < rainDrops.length; i++) {
          const d = rainDrops[i];
          d.y += d.speed * dt;
          d.x -= d.speed * 0.16 * dt;

          if (d.y > height + 30) {
            d.y = -d.len - Math.random() * 60;
            d.x = Math.random() * (width + 140) - 40;
          }

          ctx.strokeStyle = `rgba(254, 243, 199, ${d.alpha})`;
          ctx.lineWidth = d.width;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.16, d.y + d.len);
          ctx.stroke();
        }
      } else if (activeMode === "wind") {
        // Calm horizontal night breeze light-ribbons
        ctx.lineCap = "round";
        for (let i = 0; i < windStreaks.length; i++) {
          const w = windStreaks[i];
          w.x += w.speed * dt;
          w.phase += 0.015 * dt;
          const sway = Math.sin(w.phase) * 4;

          if (w.x - w.len > width + 40) {
            w.x = -w.len - Math.random() * 80;
            w.y = Math.random() * height;
          }

          const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.len, w.y);
          grad.addColorStop(0, "rgba(253, 230, 138, 0)");
          grad.addColorStop(0.5, `rgba(253, 230, 138, ${w.alpha})`);
          grad.addColorStop(1, "rgba(253, 230, 138, 0)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(w.x, w.y + sway);
          ctx.quadraticCurveTo(
            w.x + w.len * 0.5,
            w.y - sway,
            w.x + w.len,
            w.y + sway * 0.5
          );
          ctx.stroke();
        }
      }

      // Always keep gentle nocturnal champagne bokeh motes (subtler during rain)
      const bokehScale = activeMode === "rain" ? 0.55 : 1;
      for (let i = 0; i < bokehMotes.length; i++) {
        const m = bokehMotes[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.phase += m.speed * dt;

        if (m.y < -12) {
          m.y = height + 12;
          m.x = Math.random() * width;
        }
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;

        const twinkle = 0.45 + 0.55 * Math.sin(m.phase);
        const alpha = m.maxAlpha * twinkle * bokehScale;

        const glow = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.2);
        if (m.warm) {
          glow.addColorStop(0, `rgba(254, 243, 199, ${alpha})`);
          glow.addColorStop(0.45, `rgba(245, 158, 11, ${alpha * 0.48})`);
          glow.addColorStop(1, "rgba(245, 158, 11, 0)");
        } else {
          glow.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.85})`);
          glow.addColorStop(1, "rgba(255, 255, 255, 0)");
        }

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(draw);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!paused) {
      rafId = window.requestAnimationFrame(draw);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeMode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        transform: "translate3d(0,0,0)",
        backfaceVisibility: "hidden",
      }}
    />
  );
}
