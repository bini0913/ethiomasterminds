import React from "react";
import { motion } from "framer-motion";
import {
  Camera,
  Crown,
  Flame,
  ImagePlus,
  Loader2,
  Pencil,
  Send,
  Sparkles,
  Sword,
  Target,
  Trophy,
  UserRoundPlus,
  Users,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import AvatarShowcase3D from "@/components/avatar/AvatarShowcase3D";
import BlockUserButton from "@/components/social/BlockUserButton";
import { cn } from "@/lib/utils";

export type ProfileHeroChip = {
  id: string;
  label: string;
  value: string;
  icon: "flame" | "zap" | "trophy" | "target" | "users" | "sparkles" | "crown";
};

const chipIcon = {
  flame: Flame,
  zap: Zap,
  trophy: Trophy,
  target: Target,
  users: Users,
  sparkles: Sparkles,
  crown: Crown,
} as const;

export interface ProfileHeroStageProps {
  isSelf: boolean;
  upperStudent: boolean;
  name: string;
  username: string;
  title?: string | null;
  level: number;
  rankLabel: string;
  rankGlow?: string;
  xpProgressPct: number;
  xpLabel: string;
  nextRankLabel?: string;
  avatar?: string;
  avatarConfig?: unknown;
  avatarReacting?: boolean;
  followersCount: number;
  followingCount: number;
  chips: ProfileHeroChip[];
  isFollowing: boolean;
  isFriend: boolean;
  isBlocked: boolean;
  photoUploading?: boolean;
  onCustomizeAvatar?: () => void;
  onAddPhoto?: () => void;
  onFollowToggle?: () => void;
  onChallenge?: () => void;
  onSendCoins?: () => void;
  photoInputRef?: React.RefObject<HTMLInputElement | null>;
  onPhotoSelected?: (file?: File) => void;
  targetUserId?: string;
  className?: string;
}

const ProfileHeroStage: React.FC<ProfileHeroStageProps> = ({
  isSelf,
  upperStudent,
  name,
  username,
  title,
  level,
  rankLabel,
  rankGlow,
  xpProgressPct,
  xpLabel,
  nextRankLabel,
  avatar,
  avatarConfig,
  avatarReacting,
  followersCount,
  followingCount,
  chips,
  isFollowing,
  isFriend,
  isBlocked,
  photoUploading,
  onCustomizeAvatar,
  onAddPhoto,
  onFollowToggle,
  onChallenge,
  onSendCoins,
  photoInputRef,
  onPhotoSelected,
  targetUserId,
  className,
}) => {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[2rem] border shadow-xl",
        upperStudent
          ? "border-primary/15 bg-card shadow-primary/5"
          : "border-white/10 bg-[radial-gradient(ellipse_at_top,hsl(220_60%_22%)_0%,hsl(222_48%_12%)_55%,hsl(200_55%_10%)_100%)] shadow-primary/15",
        className,
      )}
    >
      {/* Atmospheric layers */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at 70% 0%, hsl(var(--primary) / 0.35) 0%, transparent 50%), radial-gradient(ellipse at 20% 100%, hsl(280 70% 40% / 0.2) 0%, transparent 45%)",
        }}
      />
      {!upperStudent && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        />
      )}

      <div className="relative grid gap-5 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-end md:gap-8 md:p-8">
        {/* Avatar stage column */}
        <div className="relative flex flex-col items-center justify-end pt-2 md:pt-4">
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="w-full"
          >
            <AvatarShowcase3D
              avatar={avatar}
              avatarConfig={avatarConfig as any}
              size={220}
              autoRotate
              interactive
              reacting={avatarReacting}
              rankGlow={rankGlow || "hsl(var(--primary))"}
              showPlatform
              showHint
              className="mx-auto"
            />
          </motion.div>

          {/* Level ring badge under stage */}
          <div className="mt-1 flex items-center gap-2">
            <Badge
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold tracking-wide",
                upperStudent
                  ? "border border-primary/25 bg-primary/10 text-primary"
                  : "border border-white/20 bg-white/10 text-white",
              )}
            >
              Lv {level}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold",
                upperStudent ? "border-border/80" : "border-white/20 text-white/90",
              )}
            >
              <Crown className="mr-1 h-3.5 w-3.5 text-amber-400" />
              {rankLabel}
            </Badge>
          </div>
        </div>

        {/* Identity dock */}
        <div className="flex flex-col gap-4 pb-1">
          <div className="space-y-1.5">
            {title ? (
              <p
                className={cn(
                  "text-[11px] font-semibold uppercase tracking-[0.16em]",
                  upperStudent ? "text-primary" : "text-cyan-300/90",
                )}
              >
                {title}
              </p>
            ) : null}
            <h1
              className={cn(
                "font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl",
                upperStudent ? "text-foreground" : "text-white",
              )}
            >
              {name}
            </h1>
            <p className={cn("text-sm", upperStudent ? "text-muted-foreground" : "text-white/70")}>
              @{username}
            </p>
          </div>

          {/* XP progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className={cn("font-medium", upperStudent ? "text-muted-foreground" : "text-white/75")}>
                {xpLabel}
              </span>
              {nextRankLabel ? (
                <span className={cn("font-semibold", upperStudent ? "text-primary" : "text-cyan-200")}>
                  Next: {nextRankLabel}
                </span>
              ) : null}
            </div>
            <Progress
              value={Math.max(0, Math.min(100, xpProgressPct))}
              className={cn("h-2.5 rounded-full", upperStudent ? "bg-muted" : "bg-white/15")}
            />
          </div>

          {/* Social counts */}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={cn("inline-flex items-center gap-1.5 font-semibold", upperStudent ? "text-foreground" : "text-white")}>
              <Users className="h-4 w-4 opacity-70" />
              {followersCount.toLocaleString()} <span className="font-normal opacity-70">followers</span>
            </span>
            <span className={upperStudent ? "text-muted-foreground" : "text-white/50"}>·</span>
            <span className={cn("inline-flex items-center gap-1.5 font-semibold", upperStudent ? "text-foreground" : "text-white")}>
              {followingCount.toLocaleString()} <span className="font-normal opacity-70">following</span>
            </span>
          </div>

          {/* Story chips */}
          {chips.length > 0 && (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {chips.map((chip, index) => {
                const Icon = chipIcon[chip.icon] || Sparkles;
                return (
                  <motion.div
                    key={chip.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * index, duration: 0.3 }}
                    className={cn(
                      "flex min-w-[6.5rem] shrink-0 flex-col gap-1 rounded-2xl border px-3 py-2.5",
                      upperStudent
                        ? "border-border/70 bg-background/80"
                        : "border-white/15 bg-white/10 backdrop-blur-md",
                    )}
                  >
                    <span className={cn("inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide", upperStudent ? "text-muted-foreground" : "text-white/65")}>
                      <Icon className="h-3 w-3" />
                      {chip.label}
                    </span>
                    <span className={cn("text-base font-bold tabular-nums", upperStudent ? "text-foreground" : "text-white")}>
                      {chip.value}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Primary actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {isSelf ? (
              <>
                <Button size="sm" onClick={onCustomizeAvatar} className="h-10 rounded-xl px-4 font-semibold">
                  <Pencil className="mr-1.5 h-4 w-4" /> Customize avatar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={photoUploading}
                  onClick={onAddPhoto}
                  className={cn(
                    "h-10 rounded-xl px-3",
                    upperStudent
                      ? "border-border bg-background/70"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white",
                  )}
                >
                  {photoUploading ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="mr-1.5 h-4 w-4" />
                  )}
                  {photoUploading ? "Uploading…" : "Add photo"}
                </Button>
                <input
                  ref={photoInputRef as React.RefObject<HTMLInputElement>}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => onPhotoSelected?.(e.target.files?.[0])}
                />
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant={isFollowing ? "secondary" : "default"}
                  onClick={onFollowToggle}
                  className="h-10 rounded-xl px-4 font-semibold"
                >
                  <UserRoundPlus className="mr-1.5 h-4 w-4" />
                  {isFollowing ? "Following" : "Follow"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onChallenge}
                  className={cn(
                    "h-10 rounded-xl px-3",
                    upperStudent
                      ? "border-border bg-background/70"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white",
                  )}
                >
                  <Sword className="mr-1.5 h-4 w-4" /> Challenge
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!isFriend}
                  onClick={onSendCoins}
                  className={cn(
                    "h-10 rounded-xl px-3",
                    upperStudent
                      ? "border-border bg-background/70"
                      : "border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white",
                  )}
                >
                  <Send className="mr-1.5 h-4 w-4" /> Send coins
                </Button>
                {targetUserId ? (
                  <div className="ml-auto">
                    <BlockUserButton userId={targetUserId} isBlocked={isBlocked} />
                  </div>
                ) : null}
              </>
            )}
          </div>

          {isSelf && (
            <p className={cn("text-[11px]", upperStudent ? "text-muted-foreground" : "text-white/55")}>
              <Camera className="mr-1 inline h-3 w-3" />
              JPG, PNG or WebP · up to 5 MB
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default ProfileHeroStage;
