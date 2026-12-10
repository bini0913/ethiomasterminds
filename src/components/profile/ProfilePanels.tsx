import type { ReactNode } from "react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Clock3,
  Crown,
  Flame,
  Lock,
  Pencil,
  Sparkles,
  Star,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export type ProfileAchievement = {
  id: string;
  name: string;
  icon: string;
  description: string;
  date: string;
  locked?: boolean;
};

export type ProfileActivity = {
  id: string;
  text: string;
  time: string;
  icon: "trophy" | "zap" | "spark";
};

export type ProfileCollectionItem = {
  item_id: string;
  equipped: boolean;
  section: string;
  rarity: string;
  name: string;
  preview: string;
};

const fade = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
};

export function ProfileOverviewPanel({
  upperStudent,
  followersCount,
  followingCount,
  streak,
  wins,
  weeklyXp,
  accuracy,
  insights,
  isSelf,
  privacyManagedByGuardian,
  privacy,
  onPrivacyChange,
}: {
  upperStudent: boolean;
  followersCount: number;
  followingCount: number;
  streak: number;
  wins: number;
  weeklyXp: number;
  accuracy: number;
  insights: { strong: string[]; weak: string[]; recommended: string[] };
  isSelf: boolean;
  privacyManagedByGuardian: boolean;
  privacy: { isPublic: boolean; hideStats: boolean };
  onPrivacyChange?: (next: { isPublic: boolean; hideStats: boolean }) => void;
}) {
  const stats = [
    { label: "Followers", value: followersCount, icon: Users },
    { label: "Following", value: followingCount, icon: Users },
    { label: "Streak", value: streak, icon: Flame },
    { label: "Wins", value: wins, icon: Trophy },
  ];

  return (
    <div className="space-y-4">
      <motion.div {...fade} transition={{ duration: 0.35 }}>
        <Card className="overflow-hidden rounded-3xl border-border/70 bg-card/80 shadow-sm">
          <CardContent className="grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4 md:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-border/70 bg-background/70 p-3 text-center sm:p-4"
              >
                <stat.icon className="mx-auto mb-1 h-4 w-4 text-primary" />
                <p className="text-[11px] text-muted-foreground sm:text-xs">{stat.label}</p>
                <p className="text-lg font-extrabold tabular-nums sm:text-xl">{stat.value.toLocaleString()}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <motion.section
        {...fade}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
              <Target className="h-5 w-5 text-primary" /> Learning snapshot
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">This week’s pulse and focus areas.</p>
          </div>
          <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary sm:inline-flex">
            Live stats
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5">
            <p className="text-xs text-muted-foreground">XP this week</p>
            <p className="mt-1 text-2xl font-black tabular-nums">+{weeklyXp.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
            <p className="text-xs text-muted-foreground">Accuracy</p>
            <p className="mt-1 text-2xl font-black tabular-nums">{Math.round(accuracy)}%</p>
            <Progress value={Math.min(100, Math.max(0, accuracy))} className="mt-2 h-1.5" />
          </div>
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3.5">
            <p className="text-xs text-muted-foreground">Streak</p>
            <p className="mt-1 flex items-center gap-1.5 text-2xl font-black tabular-nums">
              <Flame className="h-5 w-5 text-orange-500" /> {streak}
            </p>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <InsightBlock title="Strong" items={insights.strong} tone="emerald" />
          <InsightBlock title="Needs work" items={insights.weak} tone="amber" />
          <InsightBlock title="Recommended" items={insights.recommended} tone="primary" />
        </div>
      </motion.section>

      {isSelf && (
        <motion.div {...fade} transition={{ duration: 0.35, delay: 0.1 }}>
          <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <Lock className="h-4 w-4 text-primary" /> Privacy
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {privacyManagedByGuardian
                    ? "Managed by your guardian for under-18 accounts."
                    : "Control what other learners can see."}
                </p>
              </div>
              {privacyManagedByGuardian ? (
                <p className="rounded-2xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-muted-foreground">
                  Public profile and stats visibility are locked for safety.
                </p>
              ) : (
                <div className="space-y-3">
                  <PrivacyRow
                    label="Public profile"
                    description="Allow others to open your profile page"
                    checked={privacy.isPublic}
                    onChange={(v) => onPrivacyChange?.({ ...privacy, isPublic: v })}
                  />
                  <PrivacyRow
                    label="Hide detailed stats"
                    description="Hide streak, wins, and accuracy from visitors"
                    checked={privacy.hideStats}
                    onChange={(v) => onPrivacyChange?.({ ...privacy, hideStats: v })}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}

function InsightBlock({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "emerald" | "amber" | "primary";
}) {
  const toneClass =
    tone === "emerald"
      ? "border-emerald-500/20 bg-emerald-500/5"
      : tone === "amber"
        ? "border-amber-500/20 bg-amber-500/5"
        : "border-primary/20 bg-primary/5";
  return (
    <div className={cn("rounded-2xl border p-3", toneClass)}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-sm font-medium leading-snug">
        {items.length ? items.join(" · ") : "Not enough data yet."}
      </p>
    </div>
  );
}

function PrivacyRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/70 px-3 py-2.5">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export function ProfileAchievementsPanel({
  achievements,
  onSelect,
}: {
  achievements: ProfileAchievement[];
  onSelect?: (a: ProfileAchievement) => void;
}) {
  if (!achievements.length) {
    return (
      <EmptyState
        icon={<BadgeCheck className="h-5 w-5 text-primary" />}
        title="No achievements yet"
        body="Complete quizzes, hit streaks, and climb ranks to unlock badges."
      />
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {achievements.map((a, i) => (
        <motion.button
          key={a.id}
          type="button"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.04 }}
          onClick={() => onSelect?.(a)}
          className={cn(
            "rounded-3xl border p-4 text-left shadow-sm transition hover:border-primary/40 hover:shadow-md",
            a.locked ? "border-border/50 bg-muted/30 opacity-70" : "border-border/70 bg-card/80",
          )}
        >
          <div className="flex items-start gap-3">
            <span className="text-2xl">{a.icon || "🏅"}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{a.name}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{a.description}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {a.locked ? "Locked" : a.date ? `Unlocked ${a.date}` : "Unlocked"}
              </p>
            </div>
          </div>
        </motion.button>
      ))}
    </div>
  );
}

export function ProfileCollectionPanel({
  items,
  totalItems,
}: {
  items: ProfileCollectionItem[];
  totalItems: number;
}) {
  const owned = items.length;
  const pct = totalItems > 0 ? Math.round((owned / totalItems) * 100) : 0;
  return (
    <div className="space-y-4">
      <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Sparkles className="h-5 w-5 text-primary" /> Collection
            </h2>
            <p className="text-xs text-muted-foreground">
              {owned} owned{totalItems > 0 ? ` · ${pct}% of catalog` : ""}
            </p>
          </div>
          {totalItems > 0 && (
            <div className="w-full max-w-[12rem]">
              <Progress value={pct} className="h-2" />
            </div>
          )}
        </CardContent>
      </Card>
      {!items.length ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5 text-primary" />}
          title="Collection is empty"
          body="Visit the shop to unlock outfits, titles, and flair."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((item, i) => (
            <motion.div
              key={item.item_id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.03 }}
              className={cn(
                "rounded-2xl border p-3 shadow-sm",
                item.equipped ? "border-primary/40 bg-primary/5" : "border-border/70 bg-card/80",
              )}
            >
              <div className="flex h-16 items-center justify-center rounded-xl bg-background/80 text-2xl">
                {item.preview || "✨"}
              </div>
              <p className="mt-2 truncate text-sm font-semibold">{item.name}</p>
              <div className="mt-1 flex items-center justify-between gap-1">
                <span className="text-[10px] uppercase text-muted-foreground">{item.section}</span>
                <Badge variant="outline" className="h-5 rounded-full px-1.5 text-[10px]">
                  {item.rarity}
                </Badge>
              </div>
              {item.equipped && (
                <p className="mt-1 text-[10px] font-semibold text-primary">Equipped</p>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileActivityPanel({ activities }: { activities: ProfileActivity[] }) {
  if (!activities.length) {
    return (
      <EmptyState
        icon={<Clock3 className="h-5 w-5 text-primary" />}
        title="No recent activity"
        body="Quiz completions and milestones will show up here."
      />
    );
  }
  const iconMap = {
    trophy: Trophy,
    zap: Zap,
    spark: Sparkles,
  } as const;
  return (
    <div className="space-y-2">
      {activities.map((a, i) => {
        const Icon = iconMap[a.icon] || Zap;
        return (
          <motion.div
            key={a.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.04 }}
            className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/80 px-3 py-3 shadow-sm sm:px-4"
          >
            <div className="mt-0.5 rounded-xl bg-primary/10 p-2 text-primary">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{a.text}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {a.time ? new Date(a.time).toLocaleString() : ""}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

export function ProfileAboutPanel({
  isSelf,
  aboutText,
  onSave,
  joinedAt,
  grade,
  rankLabel,
}: {
  isSelf: boolean;
  aboutText: string;
  onSave?: (text: string) => void;
  joinedAt?: string | null;
  grade?: number | string | null;
  rankLabel?: string;
}) {
  return (
    <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {grade != null && grade !== "" && (
            <Badge variant="outline" className="rounded-full">
              Grade {grade}
            </Badge>
          )}
          {rankLabel && (
            <Badge variant="outline" className="rounded-full">
              <Crown className="mr-1 h-3 w-3 text-amber-500" />
              {rankLabel}
            </Badge>
          )}
          {joinedAt && (
            <span className="text-xs text-muted-foreground">
              Joined {new Date(joinedAt).toLocaleDateString()}
            </span>
          )}
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Pencil className="h-4 w-4 text-primary" /> About
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {aboutText?.trim() || (isSelf ? "Add a short bio so classmates know you." : "This learner hasn’t added an about section yet.")}
          </p>
        </div>
        {isSelf && onSave && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              const next = window.prompt("Update your about section", aboutText || "");
              if (next != null) onSave(next.slice(0, 280));
            }}
          >
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit about
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({
  icon,
  title,
  body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
      <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
        <div className="rounded-2xl bg-primary/10 p-3">{icon}</div>
        <p className="font-semibold">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}
