import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ArrowLeft, BadgeCheck, Lock, Pencil, Rocket, Sparkles, Star, Crown, Zap } from "lucide-react";
import ProfileHeroStage, { type ProfileHeroChip } from "@/components/profile/ProfileHeroStage";
import {
  ProfileAboutPanel,
  ProfileAchievementsPanel,
  ProfileActivityPanel,
  ProfileCollectionPanel,
  ProfileOverviewPanel,
  type ProfileAchievement,
  type ProfileActivity,
  type ProfileCollectionItem,
} from "@/components/profile/ProfilePanels";
import { useUser } from "@/context/UserContext";
import { useCurrency } from "@/context/CurrencyContext";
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

const UserProfilePage = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const { user: authUser, session } = useUser();
  const privacyManagedByGuardian =
    getUserTier(authUser?.grade) === "early" || (authUser?.age != null && authUser.age < 18);
  const { coins, transferCoins, refreshCurrency } = useCurrency();

  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [statsJson, setStatsJson] = useState<Record<string, any>>({});
  const [insights, setInsights] = useState<{ strong: string[]; weak: string[]; recommended: string[] }>({
    strong: [],
    weak: [],
    recommended: [],
  });
  const [activities, setActivities] = useState<ProfileActivity[]>([]);
  const [achievements, setAchievements] = useState<ProfileAchievement[]>([]);
  const [collections, setCollections] = useState<ProfileCollectionItem[]>([]);
  const [totalCollectionItems, setTotalCollectionItems] = useState(0);
  const [privacy, setPrivacy] = useState({ isPublic: true, hideStats: false });
  const [isFriend, setIsFriend] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [aboutText, setAboutText] = useState("");
  const [avatarReacting, setAvatarReacting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileMissing, setProfileMissing] = useState(false);
  const [fallbackProfile, setFallbackProfile] = useState<LeaderboardUser | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<ProfileAchievement | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState("10");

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
            } else setProfileMissing(true);
          } else setProfileMissing(true);
        } else setProfileMissing(false);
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
          .or(
            `and(user_id.eq.${authUser.id},friend_id.eq.${userId}),and(user_id.eq.${userId},friend_id.eq.${authUser.id})`,
          )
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
        const { data, error } = await (supabase as any).rpc("get_public_student_profiles", {
          p_user_ids: [userId],
        });
        if (error || !Array.isArray(data) || data.length === 0) {
          setPrivacy({ isPublic: false, hideStats: true });
          setStatsJson({});
          setInsights({ strong: [], weak: [], recommended: [] });
          setActivities([]);
          setAchievements([]);
          setCollections([]);
          return;
        }
        setPrivacy({ isPublic: true, hideStats: false });
      }

      if (isOwn) {
        try {
          await (supabase as any).rpc("check_achievements", { p_user_id: userId });
        } catch {
          /* optional */
        }
      }

      const [
        statsRes,
        analyticsRes,
        recentResultsRes,
        userAchievementsRes,
        privacyRes,
        profileRes,
        ownedRes,
        storeRes,
      ] = await Promise.all([
        isOwn
          ? (supabase as any).rpc("get_user_stats", { _user_id: userId })
          : Promise.resolve({ data: null }),
        supabase.from("analytics").select("strong_topics,weak_topics").eq("user_id", userId),
        supabase
          .from("quiz_results")
          .select("id,score,xp_earned,completed_at")
          .eq("student_id", userId)
          .order("completed_at", { ascending: false })
          .limit(10),
        supabase
          .from("user_achievements")
          .select("id,achievement_id,unlocked_at")
          .eq("user_id", userId)
          .eq("completed", true)
          .order("unlocked_at", { ascending: false })
          .limit(12),
        isOwn
          ? supabase
              .from("profile_privacy_settings" as never)
              .select("is_public,hide_stats")
              .eq("user_id", userId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("profiles").select("created_at,about").eq("id", userId).maybeSingle(),
        (supabase as any)
          .from("user_inventory")
          .select("item_id,equipped,store_items(section,rarity,name,preview)")
          .eq("user_id", userId)
          .limit(48),
        (supabase as any).from("store_items").select("id").eq("is_active", true),
      ]);

      if (statsRes?.data) setStatsJson(statsRes.data as Record<string, any>);

      const strong = (analyticsRes.data ?? []).flatMap((item: any) =>
        Array.isArray(item.strong_topics) ? item.strong_topics : [],
      );
      const weak = (analyticsRes.data ?? []).flatMap((item: any) =>
        Array.isArray(item.weak_topics) ? item.weak_topics : [],
      );
      setInsights({
        strong: strong.slice(0, 3),
        weak: weak.slice(0, 3),
        recommended: [...new Set(weak)].slice(0, 3),
      });

      setActivities(
        (recentResultsRes.data ?? []).map((row: any) => ({
          id: row.id,
          text: `Quiz completed · ${
            Number.isFinite(Number(row.score)) ? `${Math.round(Number(row.score))}% score` : "score recorded"
          }${Number(row.xp_earned ?? 0) > 0 ? ` · +${Number(row.xp_earned)} XP` : ""}`,
          time: row.completed_at ? new Date(row.completed_at).toISOString() : new Date().toISOString(),
          icon: "zap" as const,
        })),
      );

      const achievementIds = (userAchievementsRes.data ?? []).map((x: any) => x.achievement_id);
      const { data: defs } = achievementIds.length
        ? await supabase.from("achievements").select("id,name,icon,description").in("id", achievementIds)
        : { data: [] as any[] };
      const byId = new Map((defs ?? []).map((d: any) => [d.id, d]));
      setAchievements(
        (userAchievementsRes.data ?? []).map((row: any) => {
          const def = byId.get(row.achievement_id);
          return {
            id: row.id,
            name: def?.name ?? "Achievement",
            icon: def?.icon ?? "🏅",
            description: def?.description ?? "",
            date: row.unlocked_at ? new Date(row.unlocked_at).toLocaleDateString() : "",
            locked: false,
          };
        }),
      );

      if (privacyRes?.data) {
        setPrivacy({
          isPublic: Boolean((privacyRes.data as any).is_public ?? true),
          hideStats: Boolean((privacyRes.data as any).hide_stats ?? false),
        });
      }
      if (profileRes?.data) {
        setJoinedAt((profileRes.data as any).created_at ?? null);
        setAboutText(String((profileRes.data as any).about ?? ""));
      }

      const owned = (ownedRes?.data ?? []).map((row: any) => ({
        item_id: row.item_id,
        equipped: Boolean(row.equipped),
        section: row.store_items?.section ?? "item",
        rarity: row.store_items?.rarity ?? "common",
        name: row.store_items?.name ?? "Item",
        preview: row.store_items?.preview ?? "✨",
      }));
      setCollections(owned);
      setTotalCollectionItems(Array.isArray(storeRes?.data) ? storeRes.data.length : owned.length);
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
  const profileRank = useMemo(
    () => rankedWithFallback.findIndex((u) => u.id === userId) + 1,
    [rankedWithFallback, userId],
  );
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
  const weeklyXp = Math.round(Number(profile?.weeklyScore ?? statsJson.weekly_xp ?? 0));
  const accuracy = Number(statsJson.accuracy ?? profile?.accuracy ?? 0);

  const heroChips: ProfileHeroChip[] = canViewStats
    ? [
        { id: "streak", label: "Streak", value: String(streak), icon: "flame" },
        { id: "wins", label: "Wins", value: String(wins), icon: "trophy" },
        { id: "weekly", label: "Weekly XP", value: String(weeklyXp), icon: "zap" },
        { id: "rank", label: "Rank", value: profileRank > 0 ? `#${profileRank}` : "—", icon: "crown" },
        { id: "accuracy", label: "Accuracy", value: `${Math.round(accuracy)}%`, icon: "target" },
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

  const onTransferCoins = async () => {
    const amount = Number(transferAmount);
    if (!profile || isBlocked) return;
    if (!Number.isFinite(amount) || amount < 10) {
      toast.error("Minimum transfer is 10 coins.");
      return;
    }
    const success = await transferCoins(profile.id, amount);
    if (!success) {
      toast.error("Transfer failed. Check balance, friendship status, and daily limit.");
      return;
    }
    toast.success(`Sent ${amount} coins to ${profile.name || profile.username}.`);
    setTransferOpen(false);
    setTransferAmount("10");
    await refreshCurrency();
  };

  const updatePrivacy = async (next: { isPublic: boolean; hideStats: boolean }) => {
    if (!authUser?.id || privacyManagedByGuardian) return;
    const previous = privacy;
    setPrivacy(next);
    const { error } = await supabase.from("profile_privacy_settings" as never).upsert({
      user_id: authUser.id,
      is_public: next.isPublic,
      hide_stats: next.hideStats,
    } as never);
    if (error) {
      setPrivacy(previous);
      toast.error("Could not update privacy settings.");
    }
  };

  const saveAbout = async (text: string) => {
    if (!authUser?.id || !isSelf) return;
    setAboutText(text);
    const { error } = await supabase.from("profiles").update({ about: text } as any).eq("id", authUser.id);
    if (error) toast.error("Could not save about text.");
    else toast.success("About updated.");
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
          onSendCoins={() => setTransferOpen(true)}
          photoInputRef={photoInputRef}
          onPhotoSelected={(file) => void handleProfilePhoto(file)}
          targetUserId={!isSelf && !isBlocked ? profile.id : undefined}
        />

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList
            aria-label="Profile sections"
            className="sticky top-[3.25rem] z-10 flex h-12 w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card/90 p-1.5 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-card/75"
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
            ) : canViewStats ? (
              <ProfileOverviewPanel
                upperStudent={upperStudent}
                followersCount={followersCount}
                followingCount={followingCount}
                streak={streak}
                wins={wins}
                weeklyXp={weeklyXp}
                accuracy={accuracy}
                insights={insights}
                isSelf={isSelf}
                privacyManagedByGuardian={privacyManagedByGuardian}
                privacy={privacy}
                onPrivacyChange={(next) => void updatePrivacy(next)}
              />
            ) : (
              <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardContent className="p-5 text-sm text-muted-foreground">
                  Detailed stats are hidden on this profile.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="achievements" className="focus-visible:outline-none">
            <ProfileAchievementsPanel achievements={achievements} onSelect={setSelectedAchievement} />
          </TabsContent>
          <TabsContent value="collection" className="focus-visible:outline-none">
            <ProfileCollectionPanel items={collections} totalItems={totalCollectionItems} />
          </TabsContent>
          <TabsContent value="activity" className="focus-visible:outline-none">
            <ProfileActivityPanel activities={activities} />
          </TabsContent>
          <TabsContent value="about" className="focus-visible:outline-none">
            <ProfileAboutPanel
              isSelf={isSelf}
              aboutText={aboutText}
              onSave={(t) => void saveAbout(t)}
              joinedAt={joinedAt}
              grade={profile.grade}
              rankLabel={`${currentTier.icon} ${currentTier.name}`}
            />
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={Boolean(selectedAchievement)} onOpenChange={(open) => !open && setSelectedAchievement(null)}>
        <DialogContent className="border-border bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <span className="text-2xl">{selectedAchievement?.icon}</span>
              {selectedAchievement?.name}
            </DialogTitle>
            <DialogDescription>{selectedAchievement?.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-xl border border-border bg-background/70 p-3 text-sm">
            <p className="inline-flex items-center gap-2">
              <Star className="h-4 w-4 text-cyan-500" /> Status: {selectedAchievement?.locked ? "Locked" : "Unlocked"}
            </p>
            <p className="inline-flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" /> Earn date: {selectedAchievement?.date || "Not yet earned"}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send coins</DialogTitle>
            <DialogDescription>
              Transfer coins to {profile.name || profile.username}. Minimum 10 coins, friends only.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Your balance: <strong>{coins.toLocaleString()}</strong> coins
            </p>
            <Input
              type="number"
              min={10}
              step={10}
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              placeholder="Enter amount"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void onTransferCoins()}>Confirm transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default UserProfilePage;
