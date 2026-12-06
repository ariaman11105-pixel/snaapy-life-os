"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class DashboardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Terjadi kesalahan tampilan yang tidak terduga.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("[Snaapy ErrorBoundary]", error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh flex items-center justify-center p-4">
        <div className="w-full max-w-md night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-6 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-[#F59E0B] flex items-center justify-center">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent">
              Terjadi Gangguan Sementara
            </h1>
            <p className="text-xs text-stone-300 leading-relaxed">
              Tenang, data kamu di LocalStorage / Supabase tetap aman. Muat ulang halaman untuk melanjutkan.
            </p>
            {this.state.errorMessage && (
              <p className="text-[11px] text-stone-400 bg-black/30 border border-white/10 rounded-xl px-3 py-2 mt-2 font-mono break-words">
                {this.state.errorMessage}
              </p>
            )}
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
              className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 px-4 py-2 text-xs font-semibold text-stone-200 transition-all duration-150 active:scale-[0.97]"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-4 py-2 text-xs font-bold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
