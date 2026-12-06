"use client";

import { useEffect, useState } from "react";

interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  shape?: "circle" | "rounded";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[11px]",
  sm: "h-7 w-7 text-xs",
  md: "h-9 w-9 text-sm",
  lg: "h-12 w-12 text-lg",
  xl: "h-16 w-16 text-2xl",
};

export function UserAvatar({
  src,
  name,
  size = "md",
  shape = "circle",
  className = "",
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const initial = (name || "P").trim().charAt(0).toUpperCase() || "P";
  const shapeClass = shape === "circle" ? "rounded-full" : "rounded-2xl";
  const showImage = Boolean(src && !imgFailed);

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-amber-300/40 bg-gradient-to-br from-amber-400/30 via-amber-500/20 to-amber-700/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] flex items-center justify-center ${SIZE_CLASSES[size]} ${shapeClass} ${className}`}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={`Foto profil ${name}`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-display font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200 bg-clip-text text-transparent select-none leading-none">
          {initial}
        </span>
      )}
    </div>
  );
}
