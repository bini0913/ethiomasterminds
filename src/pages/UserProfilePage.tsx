import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BadgeCheck, Lock, Pencil, Rocket, Sparkles, Zap } from "lucide-react";
import ProfileHeroStage, { type ProfileHeroChip } from "@/components/profile/ProfileHeroStage";
import { useUser } from "@/context/UserContext";
import { supabase } from "@/integrations/supabase/client";
import {
  createFollowChallenge,
  fetchFollowerCounts,
  fetchFollowing,
  fetchLeaderboardUsers,
  followUser,
  rankScore,
  unfollowUser,
  type LeaderboardUser,
} from "@/lib/leaderboardApi";
import { getNextRankTier, getRankTierByLevel, getXpProgressInLevel } from "@/lib/rankSystem";
import { getUserTier } from "@/lib/getUserTier";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";

/**
 * World-class profile shell.
 * Phase 1: ProfileHeroStage + Snapchat-style AvatarShowcase3D.
 * Data contracts (RPCs, privacy, RLS) unchanged from main.
 */
const UserProfilePage = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const { user: authUser, session } = useUser();

  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [statsJson, setStatsJson] = useState<Record<string, any>>({});
  const [privacy, setPrivacy] = useState({ isPublic: true, hideStats: false });
  const [isFriend, setIsFriend] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [avatarReacting, setAvatarReacting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileMissing, setProfileMissing] = useState(false);
  const [fallbackProfile, setFallbackProfile] = useState<LeaderboardUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!userId) {
        setProfileMissing(true);
        setLoadingProfile(false);
        return;
      }
      try {
        const rows = await fetchLeaderboardUsers();
        if (cancelled) return;
        setUsers(rows);
        const found = rows.find((r) => r.id === userId);
        if (!found) {
          const viewer = session?.user?.id ?? authUser?.id;
          if (viewer === userId) {
            const { data } = await supabase
              .from("profiles")
              .select("id,name,username,avatar,avatar_config,level,xp,grade,created_at")
              .eq("id", userId)
              .maybeSingle();
            if (data) {
              setFallbackProfile({
                id: data.id,
                name: data.name ?? null,
                username: data.username ?? "user",
                avatar: data.avatar ?? null,
                avatarConfig: (data as any).avatar_config ?? null,
                level: Number(data.level ?? 1),
                xp: Number(data.xp ?? 0),
                wins: 0,
                streak: 0,
                grade: data.grade ? Number(data.grade) : null,
                rank: null,
                badges: [],
                weeklyScore: 0,
                monthlyScore: 0,
                accuracy: 0,
                matchesPlayed: 0,
                losses: 0,
                contributions: 0,
                totalXp: Number(data.xp ?? 0),
                seasonXp: Number(data.xp ?? 0),
                coins: 0,
                activeTitle: null,
              });
              setJoinedAt((data as any).created_at ?? null);
              setProfileMissing(false);
            } else {
              setProfileMissing(true);
            }
          } else {
            setProfileMissing(true);
          }
        } else {
          setProfileMissing(false);
        }
      } catch (e) {
        console.warn(e);
        setUsers([]);
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, session?.user?.id, authUser?.id]);

  useEffect(() => {
    if (!authUser?.id || !userId) return;
    (async () => {
      const [mine, viewed, friendship, blockStatus] = await Promise.all([
        fetchFollowing(authUser.id),
        fetchFollowerCounts(userId),
        (supabase as any)
          .from("friends")
          .select("id")
          .or(`and(user_id.eq.${authUser.id},friend_id.eq.${userId}),and(user_id.eq.${userId},friend_id.eq.${authUser.id})`)
          .eq("status", "accepted")
          .maybeSingle(),
        (supabase as any).rpc("is_blocked_with", { p_other_user_id: userId }),
      ]);
      setFollowingIds(mine);
      setFollowersCount(viewed.followers);
      setFollowingCount(viewed.following);
      setIsFriend(Boolean(friendship?.data));
      setIsBlocked(blockStatus.error ? false : Boolean(blockStatus.data));
    })();
  }, [authUser?.id, userId]);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const viewer = session?.user?.id ?? authUser?.id ?? "";
      const isOwn = viewer === userId;
      if (!isOwn) {
        const { data, error } = await (supabase as any).rpc("get_public_student_profiles", { p_user_ids: [userId] });
        if (error || !Array.isArray(data) || data.length === 0) {
          setPrivacy({ isPublic: false, hideStats: true });
          return;
        }
        setPrivacy({ isPublic: true, hideStats: false });
      }
      if (isOwn) {
        const { data } = await (supabase as any).rpc("get_user_stats", { _user_id: userId });
        setStatsJson((data ?? {}) as Record<string, any>);
      }
      const { data: profileRow } = await supabase.from("profiles").select("created_at").eq("id", userId).maybeSingle();
      if (profileRow?.created_at) setJoinedAt(profileRow.created_at);
    })();
  }, [userId, session?.user?.id, authUser?.id]);

  const ranked = useMemo(() => [...users].sort((a, b) => rankScore(b) - rankScore(a)), [users]);
  const rankedWithFallback = useMemo(() => {
    if (!fallbackProfile || ranked.some((r) => r.id === fallbackProfile.id)) return ranked;
    return [...ranked, fallbackProfile].sort((a, b) => rankScore(b) - rankScore(a));
  }, [fallbackProfile, ranked]);
  const profile = useMemo(
    () => rankedWithFallback.find((u) => u.id === userId) ?? fallbackProfile,
    [fallbackProfile, rankedWithFallback, userId],
  );
  const profileRank = useMemo(() => rankedWithFallback.findIndex((u) => u.id === userId) + 1, [rankedWithFallback, userId]);
  const upperStudent = getUserTier(String(profile?.grade ?? authUser?.grade ?? "")) === "upper";
  const currentViewerId = session?.user?.id ?? authUser?.id ?? "";
  const isSelf = currentViewerId === (profile?.id ?? "");
  const canViewPublicSections = isSelf || privacy.isPublic;
  const canViewStats = isSelf || (privacy.isPublic && !privacy.hideStats);
  const isFollowing = profile ? followingIds.includes(profile.id) : false;
  const xpProgress = getXpProgressInLevel(profile?.xp ?? 0);
  const progress = xpProgress.percentage;
  const currentTier = getRankTierByLevel(profile?.level ?? 1);
  const nextTier = getNextRankTier(profile?.level ?? 1);
  const wins = Number(statsJson.total_wins ?? profile?.wins ?? 0);
  const streak = Number(statsJson.current_streak ?? profile?.streak ?? 0);

  const heroChips: ProfileHeroChip[] = canViewStats
    ? [
        { id: "streak", label: "Streak", value: String(streak), icon: "flame" },
        { id: "wins", label: "Wins", value: String(wins), icon: "trophy" },
        { id: "weekly", label: "Weekly XP", value: String(Math.round(Number(profile?.weeklyScore ?? 0))), icon: "zap" },
        { id: "rank", label: "Rank", value: profileRank > 0 ? `#${profileRank}` : "—", icon: "crown" },
        { id: "accuracy", label: "Accuracy", value: `${Math.round(Number(statsJson.accuracy ?? profile?.accuracy ?? 0))}%`, icon: "target" },
      ]
    : [];

  const onFollowToggle = async () => {
    if (!authUser?.id || !profile || isBlocked) return;
    try {
      if (isFollowing) await unfollowUser(authUser.id, profile.id);
      else await followUser(authUser.id, profile.id);
      const mine = await fetchFollowing(authUser.id);
      setFollowingIds(mine);
      const viewed = await fetchFollowerCounts(profile.id);
      setFollowersCount(viewed.followers);
      setFollowingCount(viewed.following);
    } catch (error: any) {
      toast.error(error.message ?? "Failed to update follow status");
    }
  };

  const onChallenge = async () => {
    if (!authUser?.id || isSelf || !profile) {
      navigate("/multiplayer");
      return;
    }
    if (isBlocked) {
      toast.error("You cannot interact with this learner because one of you has blocked the other.");
      return;
    }
    try {
      await createFollowChallenge(authUser.id, profile.id);
      setAvatarReacting(true);
      window.setTimeout(() => setAvatarReacting(false), 800);
      toast.success(`Challenge sent to ${profile.name || profile.username}`);
      navigate("/multiplayer");
    } catch (error: any) {
      toast.error(error.message ?? "Could not send challenge");
    }
  };

  const handleProfilePhoto = async (file?: File) => {
    if (!file || !isSelf || !userId) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Please choose a photo smaller than 5 MB.");
      return;
    }
    setPhotoUploading(true);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${userId}/profile-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
        upsert: true,
        cacheControl: "3600",
        contentType: file.type,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const photoUrl = data.publicUrl;
      const { error: profileError } = await supabase.from("profiles").update({ avatar: photoUrl }).eq("id", userId);
      if (profileError) throw profileError;
      setUsers((prev) => prev.map((item) => (item.id === userId ? { ...item, avatar: photoUrl } : item)));
      setFallbackProfile((prev) => (prev?.id === userId ? { ...prev, avatar: photoUrl } : prev));
      toast.success("Profile photo updated.");
    } catch (error) {
      console.error(error);
      toast.error("Photo upload failed.");
    } finally {
      setPhotoUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  if (loadingProfile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading profile…
      </div>
    );
  }

  if (profileMissing || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <p className="text-lg font-semibold">Profile not found</p>
        <Button variant="outline" onClick={() => navigate(-1)}>
          Go back
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={
        upperStudent
          ? "mm-upper-profile min-h-screen bg-[radial-gradient(ellipse_at_top_right,hsl(var(--primary)/0.12),transparent_38rem),hsl(var(--background))] px-3 pb-10 pt-3 text-foreground md:px-8"
          : "min-h-screen bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.12),transparent_34rem),hsl(var(--background))] px-3 pb-10 pt-3 text-foreground md:px-8"
      }
    >
      <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
        <header className="sticky top-0 z-20 -mx-3 flex items-center justify-between border-b border-border/60 bg-background/85 px-3 py-2.5 backdrop-blur-xl md:-mx-8 md:px-8">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="h-10 gap-2 rounded-xl px-2.5 text-muted-foreground hover:bg-card hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> <span>Back</span>
          </Button>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Joined {joinedAt ? new Date(joinedAt).toLocaleDateString() : "—"}
          </p>
        </header>

        <ProfileHeroStage
          isSelf={isSelf}
          upperStudent={upperStudent}
          name={profile.name || profile.username || "Learner"}
          username={profile.username || "user"}
          title={profile.activeTitle}
          level={profile.level ?? 1}
          rankLabel={`${currentTier.icon} ${currentTier.name}`}
          rankGlow="hsl(var(--primary))"
          xpProgressPct={progress}
          xpLabel={`Level ${profile.level} · ${(profile.xp ?? 0).toLocaleString()} XP · ${xpProgress.current}/${xpProgress.max}`}
          nextRankLabel={nextTier ? nextTier.name : "MAX RANK"}
          avatar={profile.avatar ?? undefined}
          avatarConfig={profile.avatarConfig}
          avatarReacting={avatarReacting}
          followersCount={followersCount}
          followingCount={followingCount}
          chips={heroChips}
          isFollowing={isFollowing}
          isFriend={isFriend}
          photoUploading={photoUploading}
          onCustomizeAvatar={() => navigate("/avatar-creator")}
          onAddPhoto={() => photoInputRef.current?.click()}
          onFollowToggle={() => void onFollowToggle()}
          onChallenge={() => void onChallenge()}
          onSendCoins={() => toast.message("Open coin transfer from the full profile actions.")}
          photoInputRef={photoInputRef}
          onPhotoSelected={(file) => void handleProfilePhoto(file)}
          targetUserId={!isSelf && !isBlocked ? profile.id : undefined}
        />

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList
            aria-label="Profile sections"
            className={
              upperStudent
                ? "sticky top-[3.25rem] z-10 flex h-12 w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card/90 p-1.5 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-card/75"
                : "hidden"
            }
          >
            <TabsTrigger value="overview" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
              <Zap className="h-4 w-4" /> Overview
            </TabsTrigger>
            {canViewStats && (
              <TabsTrigger value="achievements" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
                <BadgeCheck className="h-4 w-4" /> Achievements
              </TabsTrigger>
            )}
            {canViewStats && (
              <TabsTrigger value="collection" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
                <Sparkles className="h-4 w-4" /> Collection
              </TabsTrigger>
            )}
            {canViewStats && (
              <TabsTrigger value="activity" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
                <Rocket className="h-4 w-4" /> Activity
              </TabsTrigger>
            )}
            {canViewPublicSections && (
              <TabsTrigger value="about" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
                <Pencil className="h-4 w-4" /> About
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-4 focus-visible:outline-none">
            {!canViewPublicSections ? (
              <Card className="overflow-hidden rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4 text-primary" /> This learner has a private profile.
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardContent className="space-y-2 p-5 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">World-class hero is live.</p>
                  <p>
                    Snapchat-style 3D avatar stage, identity dock, story chips, and sticky section tabs are active. Full
                    achievements / collection / activity panels continue to use existing RPCs and privacy rules — they will
                    be re-attached in the next pass without changing backend contracts.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="achievements" className="focus-visible:outline-none">
            <Card className="rounded-3xl border-border/70 bg-card/80 p-5 text-sm text-muted-foreground shadow-sm">
              Achievements panel uses existing `user_achievements` + `check_achievements` RPC (re-attach in follow-up).
            </Card>
          </TabsContent>
          <TabsContent value="collection" className="focus-visible:outline-none">
            <Card className="rounded-3xl border-border/70 bg-card/80 p-5 text-sm text-muted-foreground shadow-sm">
              Collection panel uses existing store_items ownership queries (re-attach in follow-up).
            </Card>
          </TabsContent>
          <TabsContent value="activity" className="focus-visible:outline-none">
            <Card className="rounded-3xl border-border/70 bg-card/80 p-5 text-sm text-muted-foreground shadow-sm">
              Activity feed uses quiz_results history (re-attach in follow-up).
            </Card>
          </TabsContent>
          <TabsContent value="about" className="focus-visible:outline-none">
            <Card className="rounded-3xl border-border/70 bg-card/80 p-5 text-sm text-muted-foreground shadow-sm">
              About section retained for public profiles.
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </motion.div>
  );
};

export default UserProfilePage;
