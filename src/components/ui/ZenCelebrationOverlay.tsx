"use client";

import { useEffect, useRef } from "react";
import { hapticCelebrate } from "@/lib/haptics";

export const ZEN_CELEBRATE_EVENT = "snaapy:celebrate";

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
  spin: number;
}

const SPARK_COLORS = [
  "#FEF3C7", // Champagne pearl
  "#FDE68A", // Soft gold
  "#F59E0B", // Luxury amber
  "#34D399", // Zen emerald
  "#FFFFFF", // Starlight white
];

/**
 * Lightweight golden stardust burst for milestone moments
 * (e.g., completing a Pomodoro session or unlocking today's Self-Reward).
 * Idle at 0% CPU when not celebrating.
 */
export function ZenCelebrationOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    let rafId = 0;
    const particles: SparkParticle[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const tick = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14; // Gentle gravity
        p.vx *= 0.985;
        p.rotation += p.spin;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > height + 20) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        // Draw delicate 4-point star diamond
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const launchBurst = () => {
      hapticCelebrate();
      resize();
      const originX = window.innerWidth / 2;
      const originY = Math.min(window.innerHeight * 0.28, 220);

      for (let i = 0; i < 46; i++) {
        const angle = -Math.PI + Math.random() * Math.PI * 2;
        const speed = 2.2 + Math.random() * 5.8;
        particles.push({
          x: originX + (Math.random() - 0.5) * 80,
          y: originY + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.4,
          size: 3 + Math.random() * 4.5,
          alpha: 0.95,
          decay: 0.01 + Math.random() * 0.01,
          color: SPARK_COLORS[i % SPARK_COLORS.length],
          rotation: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.12,
        });
      }

      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener(ZEN_CELEBRATE_EVENT, launchBurst);
    return () => {
      window.removeEventListener(ZEN_CELEBRATE_EVENT, launchBurst);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
