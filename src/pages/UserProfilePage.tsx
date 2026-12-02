import { db } from "@/integrations/untypedClient";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  ImagePlus,
  Car,
  Clock3,
  Crown,
  Loader2,
  Flame,
  Home,
  Lock,
  Pencil,
  Rocket,
  Send,
  Shirt,
  Sparkles,
  Star,
  Sword,
  Target,
  Trophy,
  UserRoundPlus,
  Users,
  Zap,
} from "lucide-react";
import AvatarShowcase3D from "@/components/avatar/AvatarShowcase3D";
import BlockUserButton from "@/components/social/BlockUserButton";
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
  tierStyle,
  unfollowUser,
  type LeaderboardUser,
} from "@/lib/leaderboardApi";
import { getNextRankTier, getRankTierByLevel, getXpProgressInLevel, playRankUpTone } from "@/lib/rankSystem";
import { readPrefetchedProfile } from "@/lib/profilePrefetch";
import { getUserTier } from "@/lib/getUserTier";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Activity = { id: string; text: string; time: string; icon: "trophy" | "zap" | "spark" };
type Achievement = { id: string; name: string; icon: string; description: string; date: string; locked?: boolean };
type PrefetchedProfileBundle = {
  leaderboardRows?: LeaderboardUser[];
  followerCounts?: { followers: number; following: number };
  profile?: any;
  stats?: Record<string, any>;
};

const UserProfilePage = () => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const { user: authUser, session } = useUser();
  const privacyManagedByGuardian = getUserTier(authUser?.grade) === "early" || (authUser?.age != null && authUser.age < 18);
  const { coins, transferCoins, refreshCurrency } = useCurrency();

  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [statsJson, setStatsJson] = useState<Record<string, any>>({});
  const [insights, setInsights] = useState<{ strong: string[]; weak: string[]; recommended: string[] }>({ strong: [], weak: [], recommended: [] });
  const [activities, setActivities] = useState<Activity[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [privacy, setPrivacy] = useState({ isPublic: true, hideStats: false });
  const previousLevelRef = useRef<number | null>(null);
  const previousRankRef = useRef<string | null>(null);
  const aboutHydratedRef = useRef(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState("10");
  const [isFriend, setIsFriend] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [equippedAvatar, setEquippedAvatar] = useState<string | null>(null);
  const [collections, setCollections] = useState<Array<{ item_id: string; equipped: boolean; acquired_at: string; section: string; rarity: string; name: string; preview: string; price: number }>>([]);
  const [allCollectionItems, setAllCollectionItems] = useState<Array<{ item_id: string; section: string; rarity: string; name: string; preview: string; price: number }>>([]);
  const [totalCollectionItems, setTotalCollectionItems] = useState(0);
  const [joinedAt, setJoinedAt] = useState<string | null>(null);
  const [aboutText, setAboutText] = useState("");
  const [avatarReacting, setAvatarReacting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileMissing, setProfileMissing] = useState(false);
  const [fallbackProfile, setFallbackProfile] = useState<LeaderboardUser | null>(null);
  const unlockedAchievementIdsRef = useRef<Set<string>>(new Set());

  const refreshCore = async () => {
    if (!userId) {
      setProfileMissing(true);
      setFallbackProfile(null);
      return;
    }
    // The profile route must remain usable even if leaderboard aggregation
    // is temporarily unavailable. Resolve the requested profile independently.
    try {
      const rows = await fetchLeaderboardUsers();
      setUsers(rows);
      const found = rows.find((row) => row.id === userId);
      if (found) {
        setFallbackProfile(null);
        setProfileMissing(false);
        return;
      }
    } catch (error) {
      console.warn("Leaderboard data unavailable while resolving profile", error);
      setUsers([]);
    }

    const currentViewerId = session?.user?.id ?? authUser?.id;
    if (currentViewerId !== userId) {
      setProfileMissing(true);
      setFallbackProfile(null);
      return;
    }

    const { data: fallback, error: fallbackError } = await supabase
      .from("profiles")
      .select("id,name,username,avatar,avatar_config,level,xp,grade")
      .eq("id", userId)
      .maybeSingle();

    let resolvedFallback = fallback;

    if (!resolvedFallback && currentViewerId === userId) {
      const fallbackName = authUser.name?.trim() || authUser.username?.trim() || "Student";
      const fallbackUsername = (authUser.username?.trim() || authUser.name?.trim() || `user-${userId.slice(0, 6)}`).toLowerCase();

      const { error: upsertError } = await (supabase as any).from("profiles").upsert({
        id: userId,
        name: fallbackName,
        username: fallbackUsername,
        avatar: "avatar-1",
        level: 1,
        xp: 0,
      });

      if (!upsertError) {
        const { data: retryProfile } = await supabase
          .from("profiles")
          .select("id,name,username,avatar,avatar_config,level,xp,grade")
          .eq("id", userId)
          .maybeSingle();
        resolvedFallback = retryProfile;
      }
    }

    if (!resolvedFallback) {
      if (fallbackError && fallbackError.code !== "PGRST116") {
        console.error("Failed to load profile fallback", fallbackError);
      }
      setProfileMissing(true);
      setFallbackProfile(null);
      return;
    }

    setProfileMissing(false);
    setFallbackProfile({
      id: resolvedFallback.id,
      name: resolvedFallback.name ?? null,
      username: resolvedFallback.username ?? "user",
      avatar: resolvedFallback.avatar ?? null,
      avatarConfig: (resolvedFallback as any).avatar_config ?? null,
      level: Number(resolvedFallback.level ?? 1),
      xp: Number(resolvedFallback.xp ?? 0),
      wins: 0,
      streak: 0,
      grade: resolvedFallback.grade ? Number(resolvedFallback.grade) : null,
      rank: null,
      badges: [],
      weeklyScore: 0,
      monthlyScore: 0,
      accuracy: 0,
      matchesPlayed: 0,
      losses: 0,
      contributions: 0,
      totalXp: Number(resolvedFallback.xp ?? 0),
      seasonXp: Number(resolvedFallback.xp ?? 0),
      coins: 0,
      activeTitle: null,
    });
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
      setUsers((previous) => previous.map((item) => item.id === userId ? { ...item, avatar: photoUrl } : item));
      setFallbackProfile((previous) => previous?.id === userId ? { ...previous, avatar: photoUrl } : previous);
      toast.success("Profile photo updated.");
    } catch (error) {
      console.error("Profile photo upload failed", error);
      toast.error("Photo upload failed. Check that the Supabase 'avatars' storage bucket exists and allows your account to upload.");
    } finally {
      setPhotoUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const syncMilestoneAchievements = async (stats: Record<string, any>) => {
    if (!authUser?.id || authUser.id !== userId) return;
    const totalQuizzes = Number(stats.total_quizzes ?? stats.quizzes_completed ?? 0);
    const currentStreak = Number(stats.current_streak ?? 0);
    const level = Number(stats.level ?? 0);
    const tournamentWins = Number(stats.tournament_wins ?? 0);

    const rules = [
      { name: "First Quiz Completed", met: totalQuizzes >= 1, progress: Math.min(totalQuizzes, 1) },
      { name: "5 Win Streak", met: currentStreak >= 5, progress: Math.min(currentStreak, 5) },
      { name: "Level 5 Reached", met: level >= 5, progress: Math.min(level, 5) },
      { name: "First Tournament Win", met: tournamentWins >= 1, progress: Math.min(tournamentWins, 1) },
    ];

    const { data: defs } = await supabase.from("achievements").select("id,name").in("name", rules.map((rule) => rule.name));
    if (!defs?.length) return;
    const idsByName = new Map(defs.map((item) => [item.name, item.id]));

    const achievementIds = Array.from(idsByName.values());
    const { data: existing } = await supabase
      .from("user_achievements")
      .select("achievement_id,completed,unlocked_at")
      .eq("user_id", authUser.id)
      .in("achievement_id", achievementIds);
    const existingMap = new Map((existing ?? []).map((row) => [row.achievement_id, row]));

    const payload = rules
      .filter((rule) => idsByName.has(rule.name))
      .map((rule) => {
        const achievementId = idsByName.get(rule.name)!;
        const existingRow = existingMap.get(achievementId);
        const unlockedAt = existingRow?.unlocked_at ?? (rule.met ? new Date().toISOString() : null);
        return {
          user_id: authUser.id,
          achievement_id: achievementId,
          progress: rule.progress,
          completed: rule.met || Boolean(existingRow?.completed),
          unlocked_at: rule.met || existingRow?.completed ? unlockedAt : null,
        };
      });

    if (payload.length) {
      await (supabase as any).from("user_achievements").upsert(payload, { onConflict: "user_id,achievement_id" });
    }
  };

  const refreshSocial = async () => {
    if (!authUser?.id || !userId) return;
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
    if (blockStatus.error) {
      console.warn("Could not resolve profile block status", blockStatus.error);
      setIsBlocked(false);
    } else {
      setIsBlocked(Boolean(blockStatus.data));
    }
  };

  const refreshProfileDetails = async () => {
    if (!userId) return;

    try {
      const currentViewerId = session?.user?.id ?? authUser?.id ?? "";
      const isOwnProfile = currentViewerId === userId;
      if (!isOwnProfile) {
        const { data: visibleProfiles, error: visibilityError } = await (supabase as any).rpc("get_public_student_profiles", {
          p_user_ids: [userId],
        });
        if (visibilityError || !Array.isArray(visibleProfiles) || visibleProfiles.length === 0) {
          setPrivacy({ isPublic: false, hideStats: true });
          setStatsJson({});
          setInsights({ strong: [], weak: [], recommended: [] });
          setActivities([]);
          setAchievements([]);
          return;
        }
        setPrivacy({ isPublic: true, hideStats: false });
      }

      // Auto-unlock achievements that the user has met (own profile only)
      if (authUser?.id && authUser.id === userId) {
        try {
          await (supabase as any).rpc("check_achievements", { p_user_id: userId });
        } catch (achError) {
          console.warn("check_achievements failed", achError);
        }
      }

      const [statsRes, analyticsRes, recentResultsRes, userAchievementsRes, achievementHistoryRes, seasonResultsRes, userTitlesRes, privacyRes, allStoreItemsRes, profileRes] = await Promise.all([
        isOwnProfile
          ? db.rpc("get_user_stats", { _user_id: userId })
          : Promise.resolve({ data: null, error: null }),
        supabase.from("analytics").select("strong_topics,weak_topics").eq("user_id", userId),
        supabase
          .from("quiz_results")
          .select("id,score,xp_earned,completed_at")
          .eq("student_id", userId)
          .order("completed_at", { ascending: false })
          .limit(8),
        supabase
          .from("user_achievements")
          .select("id,achievement_id,unlocked_at")
          .eq("user_id", userId)
          .eq("completed", true)
          .order("unlocked_at", { ascending: false })
          .limit(9),
        (supabase as any)
          .from("profile_achievement_history")
          .select("id,title,description,achievement_type,achieved_at,metadata")
          .eq("user_id", userId)
          .order("achieved_at", { ascending: false })
          .limit(12),
        (supabase as any)
          .from("season_results")
          .select("id,season,rank_position,xp_earned,title_awarded,created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(8),
        (supabase as any)
          .from("user_titles")
          .select("id,title_name,season,is_active,created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(12),
        isOwnProfile
          ? supabase.from("profile_privacy_settings" as never).select("is_public,hide_stats").eq("user_id", userId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        (supabase as any).from("store_items").select("id,name,section,rarity,preview,price").eq("is_active", true),
        supabase.from("profiles").select("created_at").eq("id", userId).maybeSingle(),
      ]);

      setStatsJson((statsRes.data ?? {}) as Record<string, any>);
      await syncMilestoneAchievements((statsRes.data ?? {}) as Record<string, any>);

      const strong = (analyticsRes.data ?? []).flatMap((item: any) => (Array.isArray(item.strong_topics) ? item.strong_topics : []));
      const weak = (analyticsRes.data ?? []).flatMap((item: any) => (Array.isArray(item.weak_topics) ? item.weak_topics : []));
      setInsights({ strong: strong.slice(0, 3), weak: weak.slice(0, 3), recommended: [...new Set(weak)].slice(0, 3) });

      setActivities(
        (recentResultsRes.data ?? []).map((row) => ({
          id: row.id,
          text: `Quiz completed · ${Number.isFinite(Number(row.score)) ? `${Math.round(Number(row.score))}% score` : "score recorded"}${Number(row.xp_earned ?? 0) > 0 ? ` · +${Number(row.xp_earned)} XP` : ""}`,
          time: row.completed_at ? new Date(row.completed_at).toISOString() : new Date().toISOString(),
          icon: "zap",
        })),
      );

      const achievementIds = (userAchievementsRes.data ?? []).map((x) => x.achievement_id);
      const { data: defs } = achievementIds.length
        ? await supabase.from("achievements").select("id,name,icon,description").in("id", achievementIds)
        : { data: [] as Array<{ id: string; name: string; icon: string; description?: string }> };

      const byId = new Map<string, { id: string; name: string; icon: string; description?: string }>((defs as any[] ?? []).map((d: any) => [d.id, d]));

      const unlockedAchievements: Achievement[] = (userAchievementsRes.data ?? []).map((row, index) => {
        const def = byId.get(row.achievement_id);
        return {
          id: row.id,
          name: def?.name ?? `Achievement ${index + 1}`,
          icon: def?.icon ?? "🏅",
          description: def?.description ?? "A high-impact milestone unlocked through learning consistency.",
          date: row.unlocked_at ? new Date(row.unlocked_at).toLocaleDateString() : "",
        };
      });

      const resetHistoryAchievements: Achievement[] = ((achievementHistoryRes as any).data ?? []).map((entry: any, index: number) => {
        const xpBeforeReset = Number(entry?.metadata?.xp_before_reset ?? 0);
        const rankBeforeReset = String(entry?.metadata?.rank_before_reset ?? "UNRANKED");
        const coinsCredited = Number(entry?.metadata?.coins_credited ?? 0);
        const icon = entry?.achievement_type === "leaderboard_reset_snapshot" ? "🏆" : "📘";

        return {
          id: `history-${entry.id}`,
          name: entry.title ?? `History Milestone ${index + 1}`,
          icon,
          description:
            entry.description ??
            `Season finish: ${rankBeforeReset} rank with ${xpBeforeReset} XP. ${coinsCredited} coins moved to wallet.`,
          date: entry.achieved_at ? new Date(entry.achieved_at).toLocaleDateString() : "",
        };
      });

      const seasonalAchievements: Achievement[] = ((seasonResultsRes as any).data ?? []).map((row: any) => ({
        id: `season-${row.id}`,
        name: row.title_awarded ?? `${row.season} Rank #${row.rank_position}`,
        icon: row.rank_position === 1 ? "🥇" : row.rank_position === 2 ? "🥈" : row.rank_position === 3 ? "🥉" : "🏁",
        description: `${row.season} finish: #${row.rank_position} with ${Number(row.xp_earned ?? 0).toLocaleString()} season XP`,
        date: row.created_at ? new Date(row.created_at).toLocaleDateString() : "",
      }));

      const titleCollection: Achievement[] = ((userTitlesRes as any).data ?? []).map((row: any) => ({
        id: `title-${row.id}`,
        name: row.is_active ? `👑 ${row.title_name}` : row.title_name,
        icon: row.is_active ? "👑" : "🎖️",
        description: row.season ? `Title earned in ${row.season}` : "Permanent title reward",
        date: row.created_at ? new Date(row.created_at).toLocaleDateString() : "",
      }));

      setAchievements([...titleCollection, ...seasonalAchievements, ...resetHistoryAchievements, ...unlockedAchievements].slice(0, 18));
      const nextUnlockedIds = new Set<string>((userAchievementsRes.data ?? []).map((row) => row.achievement_id));
      if (unlockedAchievementIdsRef.current.size) {
        for (const unlockedId of nextUnlockedIds) {
          if (!unlockedAchievementIdsRef.current.has(unlockedId)) {
            const unlockedDef = byId.get(unlockedId);
            toast.success("🏆 Achievement Unlocked!", {
              description: unlockedDef?.name ?? "New achievement earned",
            });
          }
        }
      }
      unlockedAchievementIdsRef.current = nextUnlockedIds;

      if ((privacyRes as any)?.data) {
        const p = (privacyRes as any).data as { is_public: boolean; hide_stats: boolean };
        setPrivacy({ isPublic: p.is_public, hideStats: p.hide_stats });
      }

      const viewedItemsRes = await (supabase as any)
        .from("user_items")
        .select("item_id,equipped,acquired_at,store_items(section,rarity,name,preview,price)")
        .eq("user_id", userId)
        .order("acquired_at", { ascending: false });

      const viewedItems = (viewedItemsRes.data ?? []).map((item: any) => ({
        item_id: item.item_id,
        equipped: Boolean(item.equipped),
        acquired_at: item.acquired_at,
        section: item.store_items?.section ?? "customization",
        rarity: item.store_items?.rarity ?? "common",
        name: item.store_items?.name ?? "Unknown Item",
        preview: item.store_items?.preview ?? "🎁",
        price: item.store_items?.price ?? 0,
      }));

      setCollections(viewedItems);
      const allStore = ((allStoreItemsRes as any).data ?? []).map((item: any) => ({
        item_id: item.id,
        section: item.section ?? "customization",
        rarity: item.rarity ?? "common",
        name: item.name ?? "Unknown Item",
        preview: item.preview ?? "🎁",
        price: item.price ?? 0,
      }));
      setAllCollectionItems(allStore);
      setTotalCollectionItems(allStore.length);
      setEquippedAvatar(viewedItems.find((item) => item.equipped && item.section === "avatars")?.name ?? null);
      setJoinedAt((profileRes.data as any)?.created_at ?? null);
    } catch (error) {
      console.error("Failed to load full profile details. Falling back to basic profile.", error);
      setStatsJson({});
      setInsights({ strong: [], weak: [], recommended: [] });
      setActivities([]);
      setAchievements([]);
      setEquippedAvatar(null);
      setCollections([]);
      setAllCollectionItems([]);
      setTotalCollectionItems(0);
      setJoinedAt(null);
    }
  };

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      if (!userId) return;
      setLoadingProfile(true);
      setProfileMissing(false);

      const prefetched = readPrefetchedProfile<PrefetchedProfileBundle>(userId);
      if (prefetched?.leaderboardRows?.length && active) {
        setUsers(prefetched.leaderboardRows);
      }
      if (prefetched?.followerCounts && active) {
        setFollowersCount(prefetched.followerCounts.followers ?? 0);
        setFollowingCount(prefetched.followerCounts.following ?? 0);
      }
      if (prefetched?.stats && active) {
        setStatsJson(prefetched.stats);
      }

      try {
        await Promise.all([refreshCore(), refreshSocial(), refreshProfileDetails()]);
      } finally {
        if (active) {
          setLoadingProfile(false);
        }
      }
    };
    hydrate();

    const channel = supabase
      .channel(`profile-live-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, refreshCore)
      .on("postgres_changes", { event: "*", schema: "public", table: "followers", filter: `followee_id=eq.${userId}` }, refreshSocial)
      .on("postgres_changes", { event: "*", schema: "public", table: "quiz_results", filter: `student_id=eq.${userId}` }, refreshProfileDetails)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_achievements", filter: `user_id=eq.${userId}` }, refreshProfileDetails)
       .on("postgres_changes", { event: "*", schema: "public", table: "user_items", filter: `user_id=eq.${userId}` }, refreshProfileDetails)
      .on("postgres_changes", { event: "*", schema: "public", table: "profile_achievement_history", filter: `user_id=eq.${userId}` }, refreshProfileDetails)
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [authUser?.id, userId]);

  const ranked = useMemo(() => [...users].sort((a, b) => rankScore(b) - rankScore(a)), [users]);
  const rankedWithFallback = useMemo(() => {
    if (!fallbackProfile || ranked.some((row) => row.id === fallbackProfile.id)) return ranked;
    return [...ranked, fallbackProfile].sort((a, b) => rankScore(b) - rankScore(a));
  }, [fallbackProfile, ranked]);
  const profile = useMemo(() => rankedWithFallback.find((u) => u.id === userId) ?? fallbackProfile, [fallbackProfile, rankedWithFallback, userId]);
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
  const profileWeeklyXp = Number(profile?.weeklyScore);
  const weeklyXp = statsJson.weekly_xp !== null && statsJson.weekly_xp !== undefined && Number.isFinite(Number(statsJson.weekly_xp))
    ? Number(statsJson.weekly_xp)
    : Number.isFinite(profileWeeklyXp) ? profileWeeklyXp : null;

  const collectionCatalog = useMemo(() => {
    const categorize = (section: string, name: string) => {
      const normalizedSection = section.toLowerCase();
      const normalizedName = name.toLowerCase();
      if (normalizedSection.includes("title")) return "titles";
      if (normalizedSection.includes("avatar") || normalizedSection.includes("cloth") || normalizedSection.includes("outfit") || normalizedSection.includes("wearable")) return "outfit";
      if (normalizedSection.includes("house") || normalizedName.includes("house") || normalizedName.includes("home") || normalizedName.includes("theme")) return "lifestyle";
      if (normalizedSection.includes("car") || normalizedName.includes("car")) return "garage";
      return "outfit";
    };

    const ownedById = new Map<string, (typeof collections)[number]>(collections.map((item) => [item.item_id, item]));
    const catalog = {
      outfit: [] as Array<{ item_id: string; name: string; preview: string; rarity: string; owned: boolean; equipped: boolean; price: number; sourceSection: string }>,
      garage: [] as Array<{ item_id: string; name: string; preview: string; rarity: string; owned: boolean; equipped: boolean; price: number; sourceSection: string }>,
      lifestyle: [] as Array<{ item_id: string; name: string; preview: string; rarity: string; owned: boolean; equipped: boolean; price: number; sourceSection: string }>,
      titles: [] as Array<{ item_id: string; name: string; preview: string; rarity: string; owned: boolean; equipped: boolean; price: number; sourceSection: string }>,
    };

    for (const item of allCollectionItems) {
      const owned = ownedById.get(item.item_id);
      const bucket = categorize(item.section, item.name) as keyof typeof catalog;
      catalog[bucket].push({
        item_id: item.item_id,
        name: item.name,
        preview: item.preview,
        rarity: item.rarity,
        owned: Boolean(owned),
        equipped: Boolean(owned?.equipped),
        price: item.price,
        sourceSection: item.section,
      });
    }

    return catalog;
  }, [allCollectionItems, collections]);

  const featuredItems = useMemo(() => collections.filter((item) => item.rarity === "legendary" || item.rarity === "epic" || item.equipped).slice(0, 4), [collections]);

  // Only show achievements actually returned for this profile.
  const displayedAchievements = achievements;

  useEffect(() => {
    if (!userId) return;
    setAboutText(localStorage.getItem(`profile-bio:${userId}`) ?? "");
    aboutHydratedRef.current = true;
  }, [userId]);

  useEffect(() => {
    if (!isSelf || !userId || !aboutHydratedRef.current) return;
    const timeoutId = window.setTimeout(() => {
      localStorage.setItem(`profile-bio:${userId}`, aboutText.trim());
    }, 500);
    return () => window.clearTimeout(timeoutId);
  }, [aboutText, isSelf, userId]);

  useEffect(() => {
    if (!isSelf || !profile) return;
    if (previousLevelRef.current === null) {
      previousLevelRef.current = profile.level;
      previousRankRef.current = currentTier.name;
      return;
    }

    const leveledUp = profile.level > (previousLevelRef.current ?? profile.level);
    const rankChanged = previousRankRef.current !== currentTier.name;

    if (leveledUp) toast.success(`⬆️ Level up! You are now level ${profile.level}.`);
    if (rankChanged) {
      toast.success(`🎉 You reached ${currentTier.name} rank!`);
      playRankUpTone();
    }

    previousLevelRef.current = profile.level;
    previousRankRef.current = currentTier.name;
  }, [currentTier.name, isSelf, profile?.level]);

  const onFollowToggle = async () => {
    if (!authUser?.id || !profile || isBlocked) return;
    try {
      if (isFollowing) {
        await unfollowUser(authUser.id, profile.id);
      } else {
        await followUser(authUser.id, profile.id);
      }
      await refreshSocial();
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
      const { data, error } = await (supabase as any).rpc("multiplayer_create_room", {
        p_name: `${authUser.name || "Player"}'s Challenge`,
        p_subject: "Mixed",
        p_difficulty: "Medium",
        p_question_count: 10,
        p_max_players: 2,
        p_password: null,
      });
      if (error) throw error;
      const roomId = data?.room_id || data?.id;
      if (!roomId) throw new Error("Challenge room could not be created");
      const { error: inviteError } = await (supabase as any).rpc("create_multiplayer_invite", {
        _room_id: roomId,
        _receiver_id: profile.id,
      });
      if (inviteError) throw inviteError;
      navigate(`/multiplayer?room=${roomId}`);
      toast.success(`Challenge sent to ${profile.name || profile.username}`);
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
      toast.error("Profile privacy could not be saved. Please try again.");
      return;
    }
    toast.success("Profile privacy saved.");
  };

  const onEquipCollectionItem = async (itemId: string, section: string) => {
    if (!authUser?.id || !isSelf) return;
    try {
      const sameSectionOwnedIds = collections.filter((item) => item.section === section).map((item) => item.item_id);
      if (sameSectionOwnedIds.length) {
        await (supabase as any).from("user_items").update({ equipped: false }).eq("user_id", authUser.id).in("item_id", sameSectionOwnedIds);
      }

      await (supabase as any).from("user_items").update({ equipped: true }).eq("user_id", authUser.id).eq("item_id", itemId);
      toast.success("Item equipped.");
      await refreshProfileDetails();
    } catch (error: any) {
      toast.error(error.message ?? "Could not equip item");
    }
  };

  const relativeTime = (value: string) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Time unavailable";
    const diff = Date.now() - parsed.getTime();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;
    if (diff < hour) return `${Math.max(1, Math.floor(diff / (60 * 1000)))}m ago`;
    if (diff < day) return `${Math.floor(diff / hour)}h ago`;
    return `${Math.floor(diff / day)}d ago`;
  };

  if (loadingProfile) {
    return (
      <div className="min-h-screen bg-background px-3 pb-14 pt-4 md:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="rounded-3xl border border-border bg-card/50 p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <Skeleton className="h-40 w-40 rounded-full" />
              <div className="w-full space-y-3">
                <Skeleton className="h-8 w-56" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-2.5 w-full" />
                <Skeleton className="h-4 w-64" />
              </div>
            </div>
          </div>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading profile…
          </div>
        </div>
      </div>
    );
  }

  if (profileMissing || !profile) return <div className="p-8">Profile not found.</div>;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={upperStudent
        ? "mm-upper-profile min-h-screen bg-[radial-gradient(ellipse_at_top_right,hsl(var(--primary)/0.12),transparent_38rem),hsl(var(--background))] px-3 pb-10 pt-3 text-foreground md:px-8"
        : "min-h-screen bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.12),transparent_34rem),hsl(var(--background))] px-3 pb-10 pt-3 text-foreground md:px-8"}
    >
      <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
        <header className="sticky top-0 z-20 -mx-3 flex items-center justify-between border-b border-border/60 bg-background/85 px-3 py-2.5 backdrop-blur-xl md:-mx-8 md:px-8">
          <Button variant="ghost" onClick={() => navigate(-1)} className="h-10 gap-2 rounded-xl px-2.5 text-muted-foreground hover:bg-card hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> <span>Back</span>
          </Button>
          <div className="flex items-center gap-2 text-right">
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">{isSelf ? "Your learning profile" : "Learner profile"}</span>
            <span className="hidden h-1 w-1 rounded-full bg-primary sm:block" />
            <p className="text-[11px] text-muted-foreground sm:text-xs">Joined {joinedAt ? new Date(joinedAt).toLocaleDateString() : "Date unavailable"}</p>
          </div>
        </header>

        <section className={upperStudent
          ? "relative overflow-hidden rounded-[1.75rem] border border-primary/15 bg-card shadow-lg shadow-primary/5"
          : "relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[linear-gradient(120deg,#101a33_0%,#182b52_48%,#0d5264_100%)] shadow-xl shadow-primary/10"}
        >
          {!upperStudent && <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />}
          <div className="relative space-y-4 p-4 sm:p-6 md:p-7">
            <div className="flex items-center justify-between gap-3">
              <div className={upperStudent
                ? "inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary"
                : "inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/80"}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Learner profile
              </div>
              <div className="flex items-center gap-2">
                <span className={upperStudent ? "hidden text-xs text-muted-foreground sm:inline" : "hidden text-xs text-white/60 sm:inline"}>Rank #{profileRank > 0 ? profileRank : "—"}</span>
                {!isSelf && !isBlocked && (
                  <BlockUserButton
                    userId={profile.id}
                    displayName={profile.name || profile.username || "this learner"}
                    onBlocked={() => setIsBlocked(true)}
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[104px_minmax(0,1fr)] sm:gap-5">
              <motion.button
                type="button"
                onClick={() => {
                  setAvatarReacting(true);
                  setTimeout(() => setAvatarReacting(false), 420);
                }}
                whileTap={{ scale: 0.96 }}
                animate={avatarReacting ? { scale: [1, 1.04, 1], y: [0, -4, 0] } : { y: 0 }}
                transition={{ duration: 0.2 }}
                aria-label={`${profile.name || profile.username}'s avatar`}
                className="relative mx-auto flex h-[76px] w-[76px] items-center justify-center rounded-full bg-primary/10 ring-2 ring-primary/25 sm:h-[104px] sm:w-[104px]"
              >
                {profile.avatar && /^https?:\/\//i.test(profile.avatar) ? (
                  <img src={profile.avatar} alt={`${profile.name || profile.username}'s profile`} className="h-full w-full rounded-full border-2 border-background object-cover" />
                ) : (
                  <AvatarShowcase3D avatar={profile.avatar ?? undefined} avatarConfig={profile.avatarConfig as any} size={92} autoRotate={false} className="scale-[0.72] sm:scale-90 [&>p]:hidden" />
                )}
                {isSelf && (
                  <>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="hidden"
                      onChange={(event) => void handleProfilePhoto(event.target.files?.[0])}
                      aria-label="Choose or take a profile photo"
                    />
                    <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm">
                      {photoUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                    </span>
                  </>
                )}
              </motion.button>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className={upperStudent ? "break-words text-2xl font-black tracking-tight sm:text-3xl" : "break-words text-2xl font-black tracking-tight text-white sm:text-3xl"}>{profile.name || profile.username}</h1>
                  <Badge className={upperStudent ? "border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] text-primary" : `bg-gradient-to-r ${tierStyle(profile.level)} px-2.5 py-1 text-[11px] shadow-sm`}>
                    {currentTier.icon} {currentTier.name}
                  </Badge>
                </div>
                <p className={upperStudent ? "text-xs text-muted-foreground sm:text-sm" : "text-xs text-white/65 sm:text-sm"}>@{profile.username} <span className="mx-1">·</span> Grade {profile.grade ?? "Not set"}</p>
                <div className="max-w-2xl space-y-1.5 pt-1">
                  <div className={upperStudent ? "flex items-center justify-between text-[11px] text-muted-foreground sm:text-xs" : "flex items-center justify-between text-[11px] text-white/75 sm:text-xs"}>
                    <span>Level {profile.level} <span className="mx-1">·</span> {(profile.xp ?? 0).toLocaleString()} XP</span>
                    <span>{xpProgress.current}/220 XP</span>
                  </div>
                  <Progress value={progress} className={upperStudent ? "h-2 bg-muted" : "h-2 bg-white/20"} />
                  <p className={upperStudent ? "text-[10px] text-muted-foreground sm:text-[11px]" : "text-[10px] text-white/65 sm:text-[11px]"}>Next tier: {nextTier ? nextTier.name : "MAX RANK"} <span className="mx-1">·</span> Overall rank #{profileRank > 0 ? profileRank : "—"}</p>
                </div>
              </div>
            </div>

            {canViewPublicSections && (
              <div className={upperStudent ? "flex flex-wrap gap-2 border-t border-border/70 pt-3" : "flex flex-wrap gap-2 border-t border-white/15 pt-3"}>
                {!isSelf ? (
                  isBlocked ? (
                    <p className={upperStudent ? "w-full text-xs text-muted-foreground" : "w-full text-xs text-white/70"}>Interactions are unavailable because one of you has blocked the other.</p>
                  ) : (
                    <>
                      <Button size="sm" variant={isFollowing ? "secondary" : "default"} onClick={onFollowToggle} className="h-9 rounded-xl px-3">
                        <UserRoundPlus className="mr-1.5 h-4 w-4" /> {isFollowing ? "Following" : "Follow"}
                      </Button>
                      <Button size="sm" variant="outline" onClick={onChallenge} className={upperStudent ? "h-9 rounded-xl border-border bg-background/70 px-3" : "h-9 rounded-xl border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"}>
                        <Sword className="mr-1.5 h-4 w-4" /> Challenge
                      </Button>
                      <Button size="sm" variant="outline" disabled={!isFriend} onClick={() => setTransferOpen(true)} className={upperStudent ? "h-9 rounded-xl border-border bg-background/70 px-3" : "h-9 rounded-xl border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"}>
                        <Send className="mr-1.5 h-4 w-4" /> Send coins
                      </Button>
                    </>
                  )
                ) : (
                  <>
                    <Button size="sm" onClick={() => navigate("/avatar-creator")} className="h-9 rounded-xl px-3">
                      <Pencil className="mr-1.5 h-4 w-4" /> Customize avatar
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={photoUploading} onClick={() => photoInputRef.current?.click()} className={upperStudent ? "h-9 rounded-xl border-border bg-background/70 px-3" : "h-9 rounded-xl border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"}>
                      {photoUploading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-1.5 h-4 w-4" />}
                      {photoUploading ? "Uploading…" : "Add photo"}
                    </Button>
                    <p className={upperStudent ? "basis-full text-[11px] text-muted-foreground" : "basis-full text-[11px] text-white/65"}>JPG, PNG or WebP · up to 5 MB</p>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList aria-label="Profile sections" className={upperStudent ? "flex h-12 w-full justify-start gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card/80 p-1.5 shadow-sm" : "hidden"}>
            <TabsTrigger value="overview" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm"><Zap className="h-4 w-4" />Overview</TabsTrigger>
            {canViewStats && <TabsTrigger value="achievements" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm"><BadgeCheck className="h-4 w-4" />Achievements</TabsTrigger>}
            {canViewStats && <TabsTrigger value="collection" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm"><Sparkles className="h-4 w-4" />Collection</TabsTrigger>}
            {canViewStats && <TabsTrigger value="activity" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm"><Rocket className="h-4 w-4" />Activity</TabsTrigger>}
            {canViewPublicSections && <TabsTrigger value="about" className="h-full shrink-0 gap-2 rounded-xl px-3 text-xs sm:px-4 sm:text-sm"><Pencil className="h-4 w-4" />About</TabsTrigger>}
          </TabsList>

          <TabsContent forceMount={upperStudent ? undefined : true} value="overview" id="overview" role={upperStudent ? undefined : "region"} aria-label={upperStudent ? undefined : "Profile overview"} className="space-y-4 focus-visible:outline-none">
            {!canViewPublicSections ? (
              <Card className="overflow-hidden rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4 text-primary" /> This learner has a private profile.
                </CardContent>
              </Card>
            ) : canViewStats ? (
              <>
                <Card className="overflow-hidden rounded-3xl border-border/70 bg-card/80 shadow-sm">
                  <CardContent className="grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4 md:grid-cols-4">
                    {[{ label: "Followers", value: followersCount, icon: Users }, { label: "Following", value: followingCount, icon: UserRoundPlus }, { label: "Streak", value: streak, icon: Flame }, { label: "Wins", value: wins, icon: Trophy }].map((stat) => (
                      <div key={stat.label} className="rounded-2xl border border-border/70 bg-background/70 p-3 text-center sm:p-4">
                        <stat.icon className="mx-auto mb-1 h-4 w-4 text-primary" />
                        <p className="text-[11px] text-muted-foreground sm:text-xs">{stat.label}</p>
                        <p className="text-lg font-extrabold tabular-nums sm:text-xl">{stat.value.toLocaleString()}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <section className="rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg"><Target className="h-5 w-5 text-primary" />Learning progress</h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">A quick read on this week and your strongest topics.</p>
                    </div>
                    <span className="hidden rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary sm:inline-flex">Your learning snapshot</span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5">
                      <p className="text-xs text-muted-foreground">XP this week</p>
                      <p className="mt-1 text-2xl font-black tabular-nums">{weeklyXp === null ? "—" : `+${weeklyXp.toLocaleString()}`}</p>
                    </div>
                    <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                      <p className="text-xs text-muted-foreground">Strong subjects</p>
                      <p className="mt-1 text-sm font-semibold">{insights.strong.length ? insights.strong.join(" · ") : "Not enough recorded data yet."}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3.5">
                      <p className="text-xs text-muted-foreground">Room to grow</p>
                      <p className="mt-1 text-sm font-semibold">{insights.weak.length ? insights.weak.join(" · ") : "Not enough recorded data yet."}</p>
                    </div>
                  </div>
                </section>
              </>
            ) : (
              <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4 text-primary" /> Learning stats are hidden for this profile.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {canViewStats && (
            <TabsContent forceMount={upperStudent ? undefined : true} value="achievements" id="achievements" role={upperStudent ? undefined : "region"} aria-label={upperStudent ? undefined : "Profile achievements"} className="focus-visible:outline-none">
              <section className="space-y-3 rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="inline-flex items-center gap-2 text-base font-bold sm:text-lg"><BadgeCheck className="h-5 w-5 text-primary" />Achievements</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">Milestones earned through learning and competition.</p>
                  </div>
                  <p className="hidden text-xs text-muted-foreground sm:block">Tap a badge for details</p>
                </div>
                <div className="flex snap-x gap-3 overflow-x-auto pb-2">
                  {displayedAchievements.length === 0 ? (
                    <p className="w-full rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No achievements have been recorded for this profile yet.</p>
                  ) : displayedAchievements.map((achievement) => (
                    <motion.button
                      key={achievement.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setSelectedAchievement(achievement)}
                      className={`min-w-40 snap-start rounded-2xl border p-4 text-left transition ${achievement.locked ? "border-border bg-card opacity-55" : "border-primary/25 bg-primary/5 shadow-sm"}`}
                    >
                      <p className="text-4xl">{achievement.icon}</p>
                      <p className="mt-2 text-sm font-semibold">{achievement.name}</p>
                      <p className="text-xs text-muted-foreground">{achievement.locked ? "Locked" : `Unlocked ${achievement.date || "Date unavailable"}`}</p>
                    </motion.button>
                  ))}
                </div>
              </section>
            </TabsContent>
          )}

          {canViewStats && (
            <TabsContent forceMount={upperStudent ? undefined : true} value="collection" id="collection" role={upperStudent ? undefined : "region"} aria-label={upperStudent ? undefined : "Profile collection"} className="focus-visible:outline-none">
              <section className="space-y-4 rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="inline-flex items-center gap-2 text-base font-bold sm:text-lg"><Sparkles className="h-5 w-5 text-primary" />Collection showroom</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">A few things you’ve earned and made your own.</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">{collections.length}/{totalCollectionItems || 0} owned</Badge>
                </div>

                <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-cyan-500/5 to-transparent p-3.5 sm:p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-primary/80">Featured loadout</p>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {featuredItems.length ? featuredItems.map((item) => (
                      <div key={item.item_id} className="rounded-xl border border-border/70 bg-card/90 p-3 text-center">
                        <p className="text-3xl">{item.preview}</p>
                        <p className="truncate text-xs font-semibold">{item.name}</p>
                        <p className="text-[10px] uppercase text-muted-foreground">{item.section}</p>
                      </div>
                    )) : <p className="col-span-full text-sm text-muted-foreground">No featured items yet.</p>}
                  </div>
                </div>

                <Tabs defaultValue="outfit" className="space-y-4">
                  <TabsList className="grid h-auto grid-cols-2 gap-1.5 bg-transparent sm:grid-cols-4">
                    <TabsTrigger value="outfit" className="gap-1.5 rounded-xl border border-border/70 bg-background/60 py-2.5 text-xs data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10"><Shirt className="h-4 w-4" />Clothes</TabsTrigger>
                    <TabsTrigger value="garage" className="gap-1.5 rounded-xl border border-border/70 bg-background/60 py-2.5 text-xs data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10"><Car className="h-4 w-4" />Cars</TabsTrigger>
                    <TabsTrigger value="lifestyle" className="gap-1.5 rounded-xl border border-border/70 bg-background/60 py-2.5 text-xs data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10"><Home className="h-4 w-4" />Houses</TabsTrigger>
                    <TabsTrigger value="titles" className="gap-1.5 rounded-xl border border-border/70 bg-background/60 py-2.5 text-xs data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10"><Trophy className="h-4 w-4" />Titles</TabsTrigger>
                  </TabsList>

                  {(Object.keys(collectionCatalog) as Array<keyof typeof collectionCatalog>).map((category) => (
                    <TabsContent key={category} value={category}>
                      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
                        {collectionCatalog[category].map((item) => (
                          <div key={item.item_id} className={`rounded-2xl border p-3 text-center transition ${item.owned ? "border-border/70 bg-card" : "border-border/50 opacity-45 grayscale"} ${item.rarity === "legendary" ? "border-amber-400/60 shadow-sm" : ""}`}>
                            <p className="text-3xl sm:text-4xl">{item.preview}</p>
                            <p className="mt-2 truncate text-xs font-semibold sm:text-sm">{item.name}</p>
                            <p className="text-[11px] text-muted-foreground">{item.owned ? "Owned" : `Locked · ${item.price} coins`}</p>
                            {item.owned && item.equipped ? <Badge className="mt-2">Equipped</Badge> : null}
                            {item.owned && isSelf && !item.equipped ? (
                              <Button size="sm" variant="outline" className="mt-2 h-8 w-full rounded-lg text-xs" onClick={() => onEquipCollectionItem(item.item_id, item.sourceSection)}>Equip</Button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </section>
            </TabsContent>
          )}

          {canViewStats && (
            <TabsContent forceMount={upperStudent ? undefined : true} value="activity" id="activity" role={upperStudent ? undefined : "region"} aria-label={upperStudent ? undefined : "Profile activity"} className="focus-visible:outline-none">
              <section className="space-y-3 rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-base font-bold sm:text-lg"><Rocket className="h-5 w-5 text-primary" />Learning activity</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">Recent quiz results, shown as recorded.</p>
                </div>
                {activities.length ? activities.map((activity, index) => (
                  <motion.div key={activity.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * 0.04, 0.24) }} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 p-3.5 sm:p-4">
                    <span className="rounded-xl border border-primary/15 bg-primary/5 p-2"><Zap className="h-4 w-4 text-primary" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight">{activity.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{relativeTime(activity.time)}</p>
                    </div>
                    <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </motion.div>
                )) : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">No recent activity has been recorded yet.</p>}
              </section>
            </TabsContent>
          )}

          {canViewPublicSections && <TabsContent forceMount={upperStudent ? undefined : true} value="about" id="about" role={upperStudent ? undefined : "region"} aria-label={upperStudent ? undefined : "About this learner"} className="space-y-4 focus-visible:outline-none">
            <section className="rounded-3xl border border-border/70 bg-card/80 p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold sm:text-lg">About</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">A little more about this learner.</p>
                </div>
                {isSelf ? <span className="shrink-0 text-[11px] text-muted-foreground">Saved on this device</span> : null}
              </div>
              {isSelf ? (
                <textarea
                  value={aboutText}
                  onChange={(event) => setAboutText(event.target.value)}
                  placeholder="What are you learning or working toward?"
                  className="min-h-24 w-full resize-y rounded-2xl border border-border bg-background/70 p-3.5 text-sm leading-relaxed text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">{aboutText || "This learner hasn’t added an about section yet."}</p>
              )}
              {equippedAvatar ? <p className="mt-3 text-xs text-primary">Equipped avatar item: {equippedAvatar}</p> : null}
            </section>

            {isSelf && (
              <Card className="rounded-3xl border-border/70 bg-card/80 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base"><Lock className="h-4 w-4 text-primary" />Profile privacy</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {privacyManagedByGuardian ? (
                    <p role="status" className="text-sm text-muted-foreground">Profile visibility and social privacy are managed through the parent or guardian controls for this account.</p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-background/60 px-3.5 py-3">
                        <span className="text-sm">Public profile</span>
                        <Switch checked={privacy.isPublic} onCheckedChange={(value) => void updatePrivacy({ ...privacy, isPublic: value })} />
                      </div>
                      <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-background/60 px-3.5 py-3">
                        <span className="text-sm">Hide learning stats</span>
                        <Switch checked={privacy.hideStats} onCheckedChange={(value) => void updatePrivacy({ ...privacy, hideStats: value })} />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>}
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
            <p className="inline-flex items-center gap-2"><Star className="h-4 w-4 text-cyan-500" />Status: {selectedAchievement?.locked ? "Locked" : "Unlocked"}</p>
            <p className="inline-flex items-center gap-2"><Crown className="h-4 w-4 text-amber-500" />Earn date: {selectedAchievement?.date || "Not yet earned"}</p>
            <p className="inline-flex items-center gap-2"><Lock className="h-4 w-4 text-primary" />Rarity: {selectedAchievement?.locked ? "Hidden" : "Profile highlight"}</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send coins</DialogTitle>
            <DialogDescription>Transfer coins to {profile.name || profile.username}. Minimum 10 coins, max 500/day, friends only.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Your balance: <strong>{coins.toLocaleString()}</strong> coins</p>
            <Input type="number" min={10} step={10} value={transferAmount} onChange={(event) => setTransferAmount(event.target.value)} placeholder="Enter amount" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button onClick={onTransferCoins}>Confirm transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default UserProfilePage;
