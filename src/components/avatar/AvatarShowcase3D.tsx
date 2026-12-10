import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AvatarConfig } from "@/context/UserContext";
import { AvatarSVG, DEFAULT_AVATAR_CONFIG, type FullAvatarConfig } from "./SVGAvatarParts";
import AvatarRenderer from "./AvatarRenderer";
import { cn } from "@/lib/utils";

interface AvatarShowcase3DProps {
  avatar?: string;
  avatarConfig?: AvatarConfig | FullAvatarConfig | null;
  size?: number;
  className?: string;
  autoRotate?: boolean;
  /** Soft rank-colored glow behind the avatar */
  rankGlow?: string;
  /** When true, tap triggers a brief reaction bounce */
  interactive?: boolean;
  /** External reaction pulse from parent (e.g. challenge win) */
  reacting?: boolean;
  showPlatform?: boolean;
  showHint?: boolean;
}

const AvatarShowcase3D: React.FC<AvatarShowcase3DProps> = ({
  avatar,
  avatarConfig,
  size = 240,
  className,
  autoRotate = true,
  rankGlow,
  interactive = true,
  reacting = false,
  showPlatform = true,
  showHint = true,
}) => {
  const [dragRotate, setDragRotate] = useState(0);
  const [tapReact, setTapReact] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const resolvedConfig = useMemo<FullAvatarConfig | null>(() => {
    if (!avatarConfig || typeof avatarConfig !== "object") return null;

    return {
      ...DEFAULT_AVATAR_CONFIG,
      skinTone: (avatarConfig as any).skinTone ?? DEFAULT_AVATAR_CONFIG.skinTone,
      faceShape: (avatarConfig as any).faceShape ?? DEFAULT_AVATAR_CONFIG.faceShape,
      hairStyle: (avatarConfig as any).hairStyle ?? DEFAULT_AVATAR_CONFIG.hairStyle,
      hairColor: (avatarConfig as any).hairColor ?? DEFAULT_AVATAR_CONFIG.hairColor,
      eyeType: (avatarConfig as any).eyeType ?? DEFAULT_AVATAR_CONFIG.eyeType,
      eyeColor: (avatarConfig as any).eyeColor ?? DEFAULT_AVATAR_CONFIG.eyeColor,
      eyebrowType: (avatarConfig as any).eyebrowType ?? DEFAULT_AVATAR_CONFIG.eyebrowType,
      noseType: (avatarConfig as any).noseType ?? DEFAULT_AVATAR_CONFIG.noseType,
      mouthType: (avatarConfig as any).mouthType ?? DEFAULT_AVATAR_CONFIG.mouthType,
      facialHair: (avatarConfig as any).facialHair ?? DEFAULT_AVATAR_CONFIG.facialHair,
      accessory: (avatarConfig as any).accessory ?? DEFAULT_AVATAR_CONFIG.accessory,
      outfit: (avatarConfig as any).outfit ?? DEFAULT_AVATAR_CONFIG.outfit,
      outfitColor: (avatarConfig as any).outfitColor ?? DEFAULT_AVATAR_CONFIG.outfitColor,
      background: (avatarConfig as any).background ?? DEFAULT_AVATAR_CONFIG.background,
    };
  }, [avatarConfig]);

  useEffect(() => {
    if (!reacting) return;
    setTapReact(true);
    const t = window.setTimeout(() => setTapReact(false), 700);
    return () => window.clearTimeout(t);
  }, [reacting]);

  const handleTap = () => {
    if (!interactive || isDragging) return;
    setTapReact(true);
    window.setTimeout(() => setTapReact(false), 650);
  };

  const glow = rankGlow || "hsl(var(--primary))";

  return (
    <div
      className={cn("relative flex flex-col items-center justify-center select-none", className)}
      style={{ perspective: 1400 }}
    >
      {/* Ambient rank glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[42%] h-[70%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-40"
        style={{
          background: `radial-gradient(circle, ${glow} 0%, transparent 68%)`,
        }}
      />

      {/* Soft stage backdrop orb */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] h-[58%] w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25"
        style={{
          background: `radial-gradient(circle at 50% 40%, hsl(var(--background)) 0%, transparent 70%)`,
        }}
      />

      <motion.div
        className="relative z-10 cursor-grab active:cursor-grabbing touch-pan-y"
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? "Avatar. Drag to rotate. Tap to react." : "Avatar"}
        onClick={handleTap}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleTap();
          }
        }}
        animate={{
          rotateY: autoRotate && !isDragging ? [dragRotate, dragRotate + 360] : dragRotate,
          y: tapReact ? [0, -14, 0] : [0, -4, 0],
          scale: tapReact ? [1, 1.08, 1] : 1,
        }}
        transition={{
          rotateY:
            autoRotate && !isDragging
              ? { duration: 22, ease: "linear", repeat: Infinity }
              : { type: "spring", stiffness: 120, damping: 18 },
          y: tapReact
            ? { duration: 0.55, ease: "easeOut" }
            : { duration: 3.2, ease: "easeInOut", repeat: Infinity, repeatType: "mirror" },
          scale: { duration: 0.55, ease: "easeOut" },
        }}
        drag="x"
        dragElastic={0.06}
        dragConstraints={{ left: 0, right: 0 }}
        onDragStart={() => setIsDragging(true)}
        onDrag={(_, info) => setDragRotate((prev) => prev + info.delta.x * 0.85)}
        onDragEnd={() => {
          setIsDragging(false);
        }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <motion.div
          style={{
            transform: "translateZ(36px)",
            filter: `drop-shadow(0 28px 32px rgba(0,0,0,0.35)) drop-shadow(0 0 28px ${glow}33)`,
          }}
        >
          {resolvedConfig ? (
            <AvatarSVG config={resolvedConfig} size={size} />
          ) : (
            <AvatarRenderer
              avatar={avatar}
              size="xl"
              className="h-56 w-56 text-8xl ring-4 ring-primary/25"
            />
          )}
        </motion.div>

        <AnimatePresence>
          {tapReact && (
            <motion.div
              key="spark"
              className="pointer-events-none absolute -right-2 top-4 text-2xl"
              initial={{ opacity: 0, scale: 0.4, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: -12 }}
              exit={{ opacity: 0, y: -28 }}
              transition={{ duration: 0.55 }}
            >
              ✨
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {showPlatform && (
        <div className="relative z-0 -mt-3 flex w-full flex-col items-center">
          <div
            className="h-3 w-[58%] max-w-[200px] rounded-[100%] opacity-70"
            style={{
              background: `radial-gradient(ellipse, ${glow}55 0%, transparent 70%)`,
              filter: "blur(2px)",
            }}
          />
          <div className="-mt-1 h-2.5 w-[52%] max-w-[180px] rounded-[100%] bg-black/25 blur-[1px]" />
        </div>
      )}

      {showHint && (
        <p className="mt-3 text-[11px] font-medium tracking-wide text-muted-foreground/80">
          Drag to orbit · Tap to react
        </p>
      )}
    </div>
  );
};

export default AvatarShowcase3D;
