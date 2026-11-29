import { db } from "@/integrations/untypedClient";
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Crown,
  Clock,
  MessageCircle,
  Send,
  LogOut,
  Loader2,
  CheckCircle,
  XCircle,
  Wifi,
  Volume2,
  VolumeX,
  UserPlus,
  Link,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import AvatarRenderer from '@/components/avatar/AvatarRenderer';
import { useFriends } from '@/context/FriendsContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ReportButton from '@/components/social/ReportButton';
import BlockUserButton from '@/components/social/BlockUserButton';

interface Player {
  id: string;
  name: string;
  avatar: string;
  score: number;
  isReady: boolean;
  isHost: boolean;
  level: number;
  isOnline: boolean;
}

interface ChatMessage {
  id: string;
  sender: string;
  senderId: string;
  content: string;
  timestamp: Date;
}

interface Question {
  id: string;
  question_text: string;
  options: string[];
  points: number;
}

interface RoomState {
  status: 'waiting' | 'ready' | 'countdown' | 'starting' | 'playing' | 'finished';
  question_index: number;
  current_question_id: string | null;
  question_started_at: string | null;
  question_ends_at: string | null;
}

export interface MatchPlayerResult {
  id: string;
  name: string;
  placement: number;
  score: number;
  correctAnswers: number;
  answeredQuestions: number;
  totalQuestions: number;
  accuracy: number;
  xpEarned: number;
  coinsEarned: number;
}

export interface MatchSummary {
  playerRank: number;
  playerCount: number;
  score: number;
  correctAnswers: number;
  answeredQuestions: number;
  totalQuestions: number;
  xpGained: number;
  coinsGained: number;
  rankChange: number;
  accuracy: number;
  avgResponseTime: number;
  streak: number;
  strongTopics: string[];
  weakTopics: string[];
  players: MatchPlayerResult[];
}

interface RealTimeRoomProps {
  roomId: string;
  roomName: string;
  initialMaxPlayers: number;
  currentUserId: string;
  currentUserName: string;
  onLeave: () => void;
  onGameEnd: (results: MatchSummary) => void;
}

const SAFE_CHAT = ['Good luck!', 'Nice move!', 'Ready to battle!', 'Well played!', 'Rematch?'];
const QUICK_EMOTES = ['🔥', '😎', '💡'];

const RealTimeRoom: React.FC<RealTimeRoomProps> = ({
  roomId,
  roomName,
  initialMaxPlayers,
  currentUserId,
  currentUserName,
  onLeave,
  onGameEnd,
}) => {
  const [players, setPlayers] = useState<Player[]>([]);
  const [roomMaxPlayers, setRoomMaxPlayers] = useState(initialMaxPlayers);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [roomState, setRoomState] = useState<RoomState>({
    status: 'waiting',
    question_index: 0,
    current_question_id: null,
    question_started_at: null,
    question_ends_at: null,
  });
  const [readyActionPending, setReadyActionPending] = useState(false);
  const [startActionPending, setStartActionPending] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answerResult, setAnswerResult] = useState<{ correct: boolean; points: number } | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(30);
  const [matchStartedAt, setMatchStartedAt] = useState<string | null>(null);
  const [questionStartedAt, setQuestionStartedAt] = useState<number | null>(null);
  const [playerQuestionNumber, setPlayerQuestionNumber] = useState(1);
  const [showChat, setShowChat] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [questionLoadError, setQuestionLoadError] = useState<string | null>(null);
  const [questionAdvanceError, setQuestionAdvanceError] = useState<string | null>(null);
  const [resultsLoadError, setResultsLoadError] = useState<string | null>(null);
  const [retryingResults, setRetryingResults] = useState(false);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [isHost, setIsHost] = useState(false);
  const [countdownValue, setCountdownValue] = useState(5);
  const [countdownEndsAt, setCountdownEndsAt] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [floatingPoints, setFloatingPoints] = useState<number | null>(null);
  const [playerFinished, setPlayerFinished] = useState(false);
  const [answerShake, setAnswerShake] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [sendingInviteTo, setSendingInviteTo] = useState<string | null>(null);
  const [roomConfig, setRoomConfig] = useState({
    subject: 'Math',
    difficulty: 'Medium',
    gameMode: 'speed',
    questionCount: 10,
    maxPlayers: initialMaxPlayers,
  });

  const advancingQuestionRef = useRef(false);
  const prevPlayersRef = useRef<Player[]>([]);
  const readyToggleInFlightRef = useRef(false);
  const startRequestInFlightRef = useRef(false);
  const finishRequestedRef = useRef(false);
  const resultsHandledRef = useRef(false);
  const roomLoadInFlightRef = useRef(false);
  const resultsLoadInFlightRef = useRef(false);
  const { onlineFriends } = useFriends();

  useEffect(() => {
    void loadRoomData();
    const cleanup = setupRealtimeSubscriptions();
    return cleanup;
  }, [roomId, currentUserId, onLeave]);

  useEffect(() => {
    if (roomState.status !== 'playing') return;

    const tick = () => {
      if (roomConfig.gameMode === 'speed') {
        const start = matchStartedAt ? new Date(matchStartedAt).getTime() : Date.now();
        setTimeRemaining(Math.max(0, Math.ceil(60 - (Date.now() - start) / 1000)));
      } else {
        const start = questionStartedAt ?? Date.now();
        setTimeRemaining(Math.max(0, Math.ceil(30 - (Date.now() - start) / 1000)));
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [roomState.status, roomConfig.gameMode, matchStartedAt, questionStartedAt]);

  useEffect(() => {
    if (roomState.status !== 'playing' || roomConfig.gameMode !== 'speed' || timeRemaining > 0) return;
    if (finishRequestedRef.current) return;
    finishRequestedRef.current = true;
    void db.rpc('multiplayer_finish_game' as any, { p_room_id: roomId } as any);
  }, [roomState.status, roomConfig.gameMode, timeRemaining, roomId]);

  useEffect(() => {
    if (roomState.status !== 'countdown' && roomState.status !== 'starting') return;
    const remaining = countdownEndsAt
      ? Math.max(0, Math.ceil((new Date(countdownEndsAt).getTime() - Date.now()) / 1000))
      : countdownValue;
    setCountdownValue(remaining);

    if (remaining <= 0) {
      if (isHost) void startGame();
      return;
    }

    const tick = setTimeout(() => {
      if (isHost) playTone(420, 0.06);
      setCountdownValue((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(tick);
  }, [roomState.status, countdownEndsAt, countdownValue, isHost]);

  const readyCount = players.filter((p) => p.isReady).length;
  const everyoneReady = players.length >= 2 && players.every((player) => player.isReady);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      toast.error('Connection lost… reconnecting');
    };
    const handleOnline = () => {
      setIsOffline(false);
      toast.success('Reconnected to room');
      void loadRoomData();
    };
    const handleResume = () => {
      if (document.visibilityState === 'visible') void loadRoomData();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('pageshow', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pageshow', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, []);

  const playTone = (frequency: number, duration: number) => {
    if (!soundEnabled || typeof window === 'undefined') return;
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(context.destination);
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gainNode.gain.setValueAtTime(0.04, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  };

  const loadRoomData = async () => {
    if (roomLoadInFlightRef.current) return;
    roomLoadInFlightRef.current = true;
    setLoadError(null);
    try {
      const { error: membershipError } = await db.rpc('multiplayer_assert_room_member', { p_room_id: roomId });
      if (membershipError) throw membershipError;

      const { data: room, error: roomError } = await supabase
        .from('multiplayer_rooms')
        .select('host_id, question_count, subject, difficulty, max_players, game_mode, status, started_at')
        .eq('id', roomId)
        .single();

      if (roomError) throw roomError;
      if (!room) throw new Error('Room not found');

      setIsHost(room.host_id === currentUserId);
      setRoomMaxPlayers(room.max_players || initialMaxPlayers);
      setTotalQuestions(room.question_count || 10);
      setRoomConfig({
        subject: room.subject || 'Math',
        difficulty: room.difficulty || 'Medium',
        gameMode: room.game_mode || 'speed',
        questionCount: room.question_count || 10,
        maxPlayers: room.max_players || initialMaxPlayers,
      });

      await fetchPlayers();

      const { data: state } = await db.from('room_state').select('*').eq('room_id', roomId).single();

      if (room.started_at) setMatchStartedAt(room.started_at);
      if (state) {
        setRoomState(state as RoomState);
        if (state.status === 'countdown' || state.status === 'starting') {
          setCountdownEndsAt(state.question_ends_at);
        }
      } else {
        setRoomState((previous) => ({
          ...previous,
          status: room.status === 'playing' || room.status === 'finished' ? room.status : 'waiting',
        }));
      }
      if (room.status === 'playing') {
        finishRequestedRef.current = false;
        resultsHandledRef.current = false;
        setPlayerFinished(false);
        await loadPlayerQuestion();
      } else if (room.status === 'finished') {
        await loadMatchResults();
      }

      await fetchChatMessages();
    } catch (err) {
      console.error('Error loading room data:', err);
      const message = err instanceof Error ? err.message : 'A network or permission error occurred.';
      setLoadError(message);
      toast.error('Could not load this multiplayer room');
    } finally {
      roomLoadInFlightRef.current = false;
      setLoading(false);
    }
  };

  const fetchPlayers = async (): Promise<Player[]> => {
    const { data: roomData } = await db.from('multiplayer_rooms').select('host_id').eq('id', roomId).single();

    const { data: playersData } = await db.from('room_players').select('user_id, score, is_ready').eq('room_id', roomId);

    if (playersData) {
      const userIds = playersData.map((p) => p.user_id);
      const [{ data: profiles }, { data: presenceRows }] = await Promise.all([
        db.rpc('get_public_student_profiles', { p_user_ids: userIds }),
        supabase
          .from('user_presence')
          .select('user_id, status, last_seen')
          .in('user_id', userIds),
      ]);
      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
      const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
      const presenceMap = new Map(
        (presenceRows || []).map((p: any) => [
          p.user_id,
          p.status === 'online' && new Date(p.last_seen).getTime() >= fiveMinutesAgo,
        ]),
      );

      const mappedPlayers: Player[] = playersData.map((p) => {
        const profile = profileMap.get(p.user_id) as any;
        return {
          id: p.user_id,
          name: profile?.name || profile?.username || `Player ${p.user_id.slice(0, 6)}`,
          avatar: profile?.avatar || 'avatar-1',
          score: p.score || 0,
          isReady: p.is_ready || false,
          isHost: p.user_id === roomData?.host_id,
          level: profile?.level || 1,
          isOnline: presenceMap.get(p.user_id) ?? false,
        };
      });

      const previousIds = new Set(prevPlayersRef.current.map((p) => p.id));
      const nextIds = new Set(mappedPlayers.map((p) => p.id));

      mappedPlayers.forEach((p) => {
        if (!previousIds.has(p.id)) {
          toast.success(`✨ ${p.name} joined the lobby`);
        }
      });
      prevPlayersRef.current.forEach((p) => {
        if (!nextIds.has(p.id)) {
          toast.info(`👋 ${p.name} left the lobby`);
        }
      });

      prevPlayersRef.current = mappedPlayers;
      setPlayers(mappedPlayers);
      return mappedPlayers;
    }

    return [];
  };

  useEffect(() => {
    if (roomState.status === 'playing') return;
    const interval = setInterval(() => {
      void fetchPlayers();
    }, 30000);
    return () => clearInterval(interval);
  }, [roomId, roomState.status]);

  useEffect(() => {
    if (!playerFinished || roomState.status === 'finished') return;

    let cancelled = false;
    let attempts = 0;

    const poll = async () => {
      if (cancelled) return;
      attempts += 1;
      const { data: room } = await supabase
        .from('multiplayer_rooms')
        .select('status')
        .eq('id', roomId)
        .single();

      if (room?.status === 'finished') {
        setRoomState((prev) => ({ ...prev, status: 'finished' }));
        await loadMatchResults();
        return;
      }

      if (attempts >= 5) {
        await db.rpc('multiplayer_finish_game', { p_room_id: roomId });
        attempts = 0;
      }
      window.setTimeout(poll, 1000);
    };

    void poll();
    return () => { cancelled = true; };
  }, [playerFinished, roomState.status, roomId]);

  const loadMatchResults = async () => {
    if (resultsLoadInFlightRef.current || resultsHandledRef.current) return;
    resultsLoadInFlightRef.current = true;
    setResultsLoadError(null);
    try {
      let results: any[] | null = null;
      let error: any = null;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const response = await (supabase as any)
          .from('multiplayer_match_results')
          .select('user_id, placement, player_count, score, correct_answers, answered_questions, total_questions, accuracy, xp_earned, coins_earned')
          .eq('room_id', roomId)
          .order('placement', { ascending: true });
        results = response.data;
        error = response.error;
        if (error || (results && results.length > 0)) break;
        await new Promise((resolve) => window.setTimeout(resolve, 500));
      }

      if (error) {
        console.error('Error loading multiplayer results:', error);
        setResultsLoadError('We could not retrieve the final match results. Check your connection and try again.');
        toast.error('Could not load the final match results');
        return;
      }

      if (!results?.length) {
        setResultsLoadError('Final results are still processing. You can safely retry in a moment.');
        return;
      }

      const finalPlayers = await fetchPlayers();
      const names = new Map(finalPlayers.map((p) => [p.id, p.name]));
      const mapped = results.map((result: any): MatchPlayerResult => ({
        id: result.user_id,
        name: names.get(result.user_id) || 'Player ' + result.user_id.slice(0, 6),
        placement: result.placement,
        score: result.score || 0,
        correctAnswers: result.correct_answers || 0,
        answeredQuestions: result.answered_questions || 0,
        totalQuestions: result.total_questions || 0,
        accuracy: Number(result.accuracy || 0),
        xpEarned: result.xp_earned || 0,
        coinsEarned: result.coins_earned || 0,
      }));

      const me = mapped.find((player) => player.id === currentUserId);
      if (!me) return;

      resultsHandledRef.current = true;
      onGameEnd({
        playerRank: me.placement,
        playerCount: results.length,
        score: me.score,
        correctAnswers: me.correctAnswers,
        answeredQuestions: me.answeredQuestions,
        totalQuestions: me.totalQuestions,
        xpGained: me.xpEarned,
        coinsGained: me.coinsEarned,
        rankChange: me.placement === 1 ? 18 : me.placement <= 3 ? 6 : -4,
        accuracy: me.accuracy,
        avgResponseTime: Number((me.answeredQuestions > 0 ? 60 / me.answeredQuestions : 0).toFixed(2)),
        streak: Math.max(bestStreak, consecutiveCorrect),
        strongTopics: [],
        weakTopics: [],
        players: mapped,
      });
    } finally {
      resultsLoadInFlightRef.current = false;
    }
  };
  const loadPlayerQuestion = async () => {
    setQuestionLoadError(null);
    try {
      const { data, error } = await db.rpc('multiplayer_get_current_question', { p_room_id: roomId });
      if (error) throw error;
      if (data?.done) {
        setCurrentQuestion(null);
        return;
      }
      if (!data?.id || !data?.question_text) {
        throw new Error('The next question is not available yet. Please try again.');
      }
      setQuestionAdvanceError(null);
      setCurrentQuestion({
        id: data.id,
        question_text: data.question_text,
        options: Array.isArray(data.options) ? data.options : [],
        points: data.points || 100,
      });
      setTotalQuestions(data.total || totalQuestions);
      setQuestionStartedAt(data.question_started_at ? new Date(data.question_started_at).getTime() : Date.now());
      setPlayerQuestionNumber((data.index ?? 0) + 1);
      setSelectedAnswer(null);
      setAnswerResult(null);
    } catch (err) {
      console.error('Error loading multiplayer question:', err);
      const message = err instanceof Error ? err.message : 'Check your connection and retry.';
      setQuestionLoadError(message);
      toast.error('Could not load the question');
    }
  };

  const fetchChatMessages = async () => {
    const { data } = await supabase
      .from('room_chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(50);

    if (data) {
      const userIds = [...new Set(data.map((m) => m.user_id))];
      const { data: profiles } = await db.from('profiles').select('id, name').in('id', userIds);
      const profileMap = new Map((profiles || []).map((p) => [p.id, p.name]));

      const mappedMessages: ChatMessage[] = data.map((m) => ({
        id: m.id,
        sender: profileMap.get(m.user_id) || 'Unknown',
        senderId: m.user_id,
        content: m.content,
        timestamp: new Date(m.created_at),
      }));

      setMessages(mappedMessages);
    }
  };

  const setupRealtimeSubscriptions = () => {
    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'multiplayer_rooms',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const nextRoom = payload.new as any;
          if (!nextRoom) return;
          setIsHost(nextRoom.host_id === currentUserId);
          setRoomMaxPlayers(nextRoom.max_players || roomMaxPlayers);
          setRoomConfig((prev) => ({
            ...prev,
            subject: nextRoom.subject || prev.subject,
            difficulty: nextRoom.difficulty || prev.difficulty,
            gameMode: nextRoom.game_mode || prev.gameMode,
            questionCount: nextRoom.question_count || prev.questionCount,
            maxPlayers: nextRoom.max_players || prev.maxPlayers,
          }));
          setTotalQuestions(nextRoom.question_count || 10);
          if (nextRoom.started_at) setMatchStartedAt(nextRoom.started_at);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_players',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          // Room-player rows also carry live score and readiness changes.
          // Refresh in every phase so opponents see updates during a match.
          void fetchPlayers();
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_state',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          const newState = payload.new as RoomState | null;
          if (!newState) return;
          setRoomState(newState);
          if (newState.status === 'countdown' || newState.status === 'starting') {
            setCountdownEndsAt(newState.question_ends_at);
          } else {
            setCountdownEndsAt(null);
          }

          if (newState.status === 'playing' && newState.current_question_id === null) {
            void loadPlayerQuestion();
          }

          if (newState.status === 'finished') {
            await loadMatchResults();
            playTone(760, 0.2);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          const newMsg = payload.new as any;
          const { data: profile } = await db.from('profiles').select('name').eq('id', newMsg.user_id).single();

          setMessages((prev) => [
            ...prev,
            {
              id: newMsg.id,
              sender: profile?.name || 'Unknown',
              senderId: newMsg.user_id,
              content: newMsg.content,
              timestamp: new Date(newMsg.created_at),
            },
          ]);
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Multiplayer realtime subscription:', status);
          toast.error('Realtime connection degraded — reconnecting…');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const toggleReady = async () => {
    const currentPlayer = players.find((p) => p.id === currentUserId);
    if (!currentPlayer || readyToggleInFlightRef.current || roomState.status !== 'waiting') return;

    readyToggleInFlightRef.current = true;
    setReadyActionPending(true);
    try {
      const { error } = await db.rpc('multiplayer_toggle_ready', { p_room_id: roomId });
      if (error) throw error;
      playTone(520, 0.08);
      await fetchPlayers();
    } catch (error) {
      console.error('Could not update ready state:', error);
      toast.error(error instanceof Error ? error.message : 'Could not update ready state');
    } finally {
      readyToggleInFlightRef.current = false;
      setReadyActionPending(false);
    }
  };

  const startGame = async () => {
    if (!isHost) return;
    if (players.length < 2) {
      toast.error('At least 2 players are required to start');
      return;
    }

    try {
      const { error } = await db.rpc('multiplayer_start_game', {
        p_room_id: roomId,
      });

      if (error) throw error;
      await loadPlayerQuestion();
      playTone(660, 0.12);
    } catch (err: any) {
      console.error('Error starting game:', err);
      toast.error(err?.message || 'Failed to start game');
    }
  };

  const handleAnswer = async (answerIndex: number) => {
    if (selectedAnswer !== null || !currentQuestion) return;

    setSelectedAnswer(answerIndex);
    const timeUsed = Math.max(0, Math.round((Date.now() - (questionStartedAt ?? Date.now())) / 1000));

    try {
      const { data, error } = await db.rpc('multiplayer_submit_answer', {
        p_room_id: roomId,
        p_question_id: currentQuestion.id,
        p_answer: currentQuestion.options[answerIndex],
        p_time_used: timeUsed,
      });

      if (error) throw error;

      const result = data as {
        is_correct: boolean;
        points: number;
        score?: number;
        finished?: boolean;
        timed_out?: boolean;
      };

      setAnswerResult({
        correct: result.is_correct,
        points: result.points,
      });

      if (result.timed_out) {
        toast.warning('Time is up — that answer counts as incorrect.');
      }

      if (result.is_correct) {
        setConsecutiveCorrect((prev) => {
          const next = prev + 1;
          setBestStreak((current) => Math.max(current, next));
          return next;
        });
        setFloatingPoints(result.points);
        window.setTimeout(() => setFloatingPoints(null), 700);
        playTone(820, 0.08);
      } else {
        setConsecutiveCorrect(0);
        setAnswerShake(true);
        window.setTimeout(() => setAnswerShake(false), 250);
        playTone(220, 0.08);
      }

      if (result.finished) {
        setPlayerFinished(true);
        return;
      }

      if (roomConfig.gameMode === 'speed') {
        window.setTimeout(() => { void loadPlayerQuestion(); }, 550);
      }
    } catch (err) {
      console.error('Error submitting answer:', err);
      // The answer was not confirmed by the server. Let the student retry
      // instead of leaving the selected option permanently locked.
      setSelectedAnswer(null);
      const message = err instanceof Error ? err.message : 'Please check your connection and try again.';
      toast.error('Answer was not submitted', { description: message });
    }
  };

  const nextQuestion = async () => {
    if (advancingQuestionRef.current || roomConfig.gameMode !== 'accuracy') return;
    setQuestionAdvanceError(null);
    try {
      advancingQuestionRef.current = true;
      const { data, error } = await db.rpc('multiplayer_advance_player', { p_room_id: roomId });
      if (error) throw error;
      if (data?.done) {
        setQuestionAdvanceError(null);
        setCurrentQuestion(null);
        setPlayerFinished(true);
        void db.rpc('multiplayer_finish_game', { p_room_id: roomId });
        return;
      }
      setCurrentQuestion({
        id: data.id,
        question_text: data.question_text,
        options: Array.isArray(data.options) ? data.options : [],
        points: data.points || 100,
      });
      setTotalQuestions(data.total || totalQuestions);
      setQuestionStartedAt(data.question_started_at ? new Date(data.question_started_at).getTime() : Date.now());
      setPlayerQuestionNumber((data.index ?? 0) + 1);
      setSelectedAnswer(null);
      setAnswerResult(null);
    } catch (err: any) {
      console.error('Error advancing question:', err);
      const message = err instanceof Error ? err.message : 'Check your connection and try again.';
      setQuestionAdvanceError(message);
      toast.error('Could not load the next question', { description: message });
    } finally {
      advancingQuestionRef.current = false;
    }
  };

  const sendChatMessage = async (message?: string) => {
    const content = (message || chatInput.trim()).slice(0, 80);
    if (!content) return;

    try {
      const { error } = await db.rpc('multiplayer_send_room_message', {
        p_room_id: roomId,
        p_content: content,
      });
      if (error) throw error;
      if (!message) setChatInput('');
    } catch (error) {
      console.error('Could not send room message:', error);
      toast.error(error instanceof Error ? error.message : 'Could not send message');
    }
  };

  const updateRoomConfig = async (nextConfig: Partial<typeof roomConfig>) => {
    if (!isHost) return;
    const previous = roomConfig;
    const merged = { ...previous, ...nextConfig };
    setRoomConfig(merged);
    setRoomMaxPlayers(merged.maxPlayers);
    try {
      const { error } = await db.rpc('multiplayer_update_room', {
        p_room_id: roomId,
        p_subject: merged.subject,
        p_difficulty: merged.difficulty,
        p_game_mode: merged.gameMode,
        p_question_count: merged.questionCount,
        p_max_players: merged.maxPlayers,
      });
      if (error) throw error;
      toast.success('Room settings updated');
    } catch (error) {
      setRoomConfig(previous);
      setRoomMaxPlayers(previous.maxPlayers);
      console.error('Could not update room settings:', error);
      toast.error(error instanceof Error ? error.message : 'Could not update room settings');
    }
  };

  const triggerCountdown = async () => {
    if (!isHost || startRequestInFlightRef.current || roomState.status !== 'waiting') return;
    if (players.length < 2) {
      toast.error('Invite at least one player before starting');
      return;
    }
    if (!everyoneReady) {
      toast.error('Every player must be ready before you start');
      return;
    }

    startRequestInFlightRef.current = true;
    setStartActionPending(true);
    try {
      const { data, error } = await db.rpc('multiplayer_set_countdown', { p_room_id: roomId });
      if (error) throw error;
      if (data) setCountdownEndsAt(new Date(data).toISOString());
      await loadRoomData();
    } catch (error) {
      console.error('Could not start multiplayer countdown:', error);
      toast.error(error instanceof Error ? error.message : 'Could not start the countdown');
    } finally {
      startRequestInFlightRef.current = false;
      setStartActionPending(false);
    }
  };

  const kickPlayer = async (playerId: string, playerName: string) => {
    if (!isHost || playerId === currentUserId) return;
    const { error } = await db.rpc('multiplayer_kick_player', { p_room_id: roomId, p_player_id: playerId });
    if (error) throw error;
    toast.info(`${playerName} was removed from the room`);
  };

  const inviteableFriends = onlineFriends.filter((friend) => !players.some((player) => player.id === friend.id));

  const inviteFriendToRoom = async (friendId: string, friendName: string) => {
    if (!isHost) {
      toast.error('Only the host can invite players to this room');
      return;
    }

    setSendingInviteTo(friendId);
    try {
      const { data: inviteId, error } = await db.rpc('create_multiplayer_invite', {
        _receiver_id: friendId,
        _room_id: roomId,
      });

      if (error) {
        throw error;
      }
      if (!inviteId) throw new Error("The server did not return the invitation ID.");

      const { data: pushResult, error: pushError } = await supabase.functions.invoke("send-push-notification", {
        body: { kind: "multiplayer_invite", event_id: inviteId },
      });
      if (pushError) {
        console.warn("Multiplayer invite push could not be confirmed:", pushError.message);
        toast.info(`Invite created for ${friendName}. Push delivery could not be confirmed; the invite remains available in Multiplayer.`);
      } else if (Number(pushResult?.sent ?? 0) > 0) {
        toast.success(`Invite created for ${friendName}; FCM accepted the push.`);
      } else if (pushResult?.event_recorded === true) {
        toast.success(`Invite saved for ${friendName}. No push-enabled device was available or recipient preferences paused push.`);
      } else {
        toast.success(`Invite created for ${friendName}.`);
      }
      setInviteDialogOpen(false);
    } catch (err: any) {
      toast.error(err?.message || `Could not invite ${friendName}`);
    } finally {
      setSendingInviteTo(null);
    }
  };

  const currentPlayer = players.find((p) => p.id === currentUserId);
  const strongestOpponent = players
    .filter((p) => p.id !== currentUserId)
    .sort((a, b) => b.level - a.level)[0];

  const readyPlayers = players.filter((p) => p.isReady).length;
  const canHostStart = players.length >= 2 && readyPlayers === players.length;
  const modeLabel = roomConfig.gameMode === 'speed' ? '1 Minute Speed' : 'Accuracy';
  const roomPhaseLabel =
    roomState.status === 'countdown' || roomState.status === 'starting'
      ? 'starting'
      : roomState.status === 'playing'
      ? 'playing'
      : roomState.status === 'finished'
      ? 'finished'
      : canHostStart
      ? 'ready'
      : 'waiting';

  const highlightKeywords = (text: string) => {
    const words = text.split(' ');
    return words.map((word, index) => {
      const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
      const isKeyword = ['most', 'least', 'not', 'always', 'first', 'best', 'main'].includes(cleaned);
      return (
        <span key={`${word}-${index}`} className={isKeyword ? 'text-emerald-300 font-semibold' : ''}>
          {word}{' '}
        </span>
      );
    });
  };

  if (loading) {
    return (
      <div className="multiplayer-arena min-h-screen bg-background flex items-center justify-center gap-3 text-foreground" role="status" aria-live="polite">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span>Connecting to multiplayer room…</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="multiplayer-arena min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-6 space-y-4">
          <h2 className="text-xl font-semibold">Could not connect to this room</h2>
          <p className="text-sm text-muted-foreground">Your match has not been removed. Check your connection and try again.</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button className="flex-1" onClick={() => { setLoading(true); void loadRoomData(); }}>
              <Wifi className="h-4 w-4 mr-2" /> Retry connection
            </Button>
            <Button className="flex-1" variant="outline" onClick={onLeave}>
              <LogOut className="h-4 w-4 mr-2" /> Leave room
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="multiplayer-arena min-h-[100dvh] w-full min-w-0 bg-[#06140f] overflow-x-hidden p-2 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white relative sm:p-4">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(52,211,153,.16),transparent_32rem),radial-gradient(circle_at_90%_12%,rgba(251,191,36,.18),transparent_30rem)]" />

      <div className="relative z-10 mx-auto w-full min-w-0 max-w-[1500px]">
        {isOffline && (
          <Card className="mb-4 p-3 border-amber-300/30 bg-amber-500/10 text-amber-100">
            Connection lost… your room membership is preserved while we reconnect.
          </Card>
        )}

        <div className="sticky top-0 z-30 -mx-2 mb-5 flex min-w-0 flex-col gap-3 border-b border-white/10 bg-[#06140f]/90 px-2 py-3 backdrop-blur-xl sm:-mx-4 sm:px-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl">{roomName}</h1>
            <p className="truncate text-[11px] uppercase tracking-[0.12em] text-white/45">Room ID: {roomId.slice(0, 8)}... · Subject: {roomConfig.subject} · Mode: {modeLabel}</p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <Button className="min-h-10" variant="outline" size="sm" onClick={() => setSoundEnabled((prev) => !prev)}>
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </Button>
            <Button className="min-h-10" variant="outline" size="sm" onClick={() => setShowChat(!showChat)}>
              <MessageCircle className="h-4 w-4 mr-2" />
              Chat
            </Button>
            <Button className="min-h-10" variant="outline" size="sm" onClick={() => setInviteDialogOpen(true)} disabled={!isHost}>
              <UserPlus className="h-4 w-4 mr-2" />
              Invite Friend
            </Button>
            <Button className="min-h-10" variant="outline" size="sm" onClick={async () => {
              const roomCode = roomId.slice(0, 8).toUpperCase();
              try {
                if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable');
                await navigator.clipboard.writeText(roomCode);
                toast.success('Room code copied');
              } catch {
                toast.error('Could not copy the room code. Share it manually: ' + roomCode);
              }
            }}>
              <Link className="h-4 w-4 mr-2" /> Join via Code
            </Button>
            <Button className="min-h-10" variant="destructive" size="sm" onClick={onLeave}>
              <LogOut className="h-4 w-4 mr-2" />
              Leave
            </Button>
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-3">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            {roomState.status === 'waiting' && (
              <Card className="overflow-hidden border-white/10 bg-white/[0.045] p-4 shadow-2xl shadow-emerald-950/20 backdrop-blur-sm sm:p-6">
                <div className="text-center space-y-4">
                  <div className="mx-auto max-w-2xl space-y-2">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">Pre-match</p>
                    <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Ready check</h2>
                    <p className="text-sm text-emerald-50/70">The host starts the countdown after every player is ready.</p>
                  </div>
                  <p className="text-emerald-50/80">{players.length}/{roomMaxPlayers} players in the arena</p>
                  <Progress value={(players.length / roomMaxPlayers) * 100} className="h-2" />

                  <div className="rounded-xl border border-emerald-300/20 bg-emerald-500/10 px-4 py-3 text-sm">
                    {players.length < 2
                      ? 'Waiting for one more player to join.'
                      : everyoneReady
                      ? 'Everyone is ready. The host can start the match.'
                      : `${readyCount}/${players.length} players ready. Waiting for everyone to check in.`}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                    <div className="rounded-lg border border-white/15 p-2">Questions: {roomConfig.questionCount}</div>
                    <div className="rounded-lg border border-white/15 p-2">Topic: {roomConfig.subject}</div>
                    <div className="rounded-lg border border-white/15 p-2">Ready: {readyPlayers}/{players.length || 1}</div>
                    <div className="rounded-lg border border-white/15 p-2">Mode: {roomConfig.gameMode === 'speed' ? 'Speed run' : 'Accuracy'}</div>
                    <div className="rounded-lg border border-white/15 p-2">Players: {roomMaxPlayers}</div>
                  </div>

                  {isHost && (
                    <details className="rounded-xl border border-white/10 bg-black/15 p-3 text-left">
                      <summary className="cursor-pointer text-sm font-semibold text-emerald-50">Host controls <span className="ml-1 text-xs font-normal text-emerald-50/55">· match settings</span></summary>
                      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-5">
                      <Select value={roomConfig.subject} onValueChange={(value) => void updateRoomConfig({ subject: value })}>
                        <SelectTrigger><SelectValue placeholder="Subject" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Math">Math</SelectItem>
                          <SelectItem value="Science">Science</SelectItem>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="GK">GK</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={roomConfig.difficulty} onValueChange={(value) => void updateRoomConfig({ difficulty: value })}>
                        <SelectTrigger><SelectValue placeholder="Difficulty" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Easy">Easy</SelectItem>
                          <SelectItem value="Medium">Medium</SelectItem>
                          <SelectItem value="Hard">Hard</SelectItem>
                          <SelectItem value="Mixed">Mixed</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={String(roomConfig.questionCount)} onValueChange={(value) => void updateRoomConfig({ questionCount: Number(value) })}>
                        <SelectTrigger><SelectValue placeholder="Questions" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5 Questions</SelectItem>
                          <SelectItem value="10">10 Questions</SelectItem>
                          <SelectItem value="20">20 Questions</SelectItem>
                          <SelectItem value="30">30 Questions</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={String(roomConfig.maxPlayers)} onValueChange={(value) => void updateRoomConfig({ maxPlayers: Number(value) })}>
                        <SelectTrigger><SelectValue placeholder="Players" /></SelectTrigger>
                        <SelectContent>
                          {[2,3,4,5,6,7,8].map((count) => (
                            <SelectItem key={count} value={String(count)}>{count} Players</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={roomConfig.gameMode} onValueChange={(value) => void updateRoomConfig({ gameMode: value as 'speed' | 'accuracy' })}>
                        <SelectTrigger><SelectValue placeholder="Mode" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="accuracy">🎯 Accuracy — fixed questions</SelectItem>
                          <SelectItem value="speed">⚡ 1 Minute Speed — most questions</SelectItem>
                        </SelectContent>
                      </Select>
                      </div>
                    </details>
                  )}

                  <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
                    <Button size="lg" className="min-h-12 px-6" variant={currentPlayer?.isReady ? 'default' : 'outline'} onClick={toggleReady} disabled={readyActionPending || !currentPlayer}>
                      {readyActionPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : currentPlayer?.isReady ? <CheckCircle className="mr-2 h-4 w-4" /> : null}
                      {readyActionPending ? 'Updating…' : currentPlayer?.isReady ? 'You’re ready · Change' : 'Mark me ready'}
                    </Button>
                    {isHost ? (
                      <Button size="lg" className="min-h-12 min-w-52 bg-amber-400 px-6 font-bold text-[#172016] hover:bg-amber-300" onClick={() => void triggerCountdown()} disabled={!canHostStart || startActionPending}>
                        {startActionPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Crown className="mr-2 h-4 w-4" />}
                        {startActionPending ? 'Preparing match…' : canHostStart ? 'Start match' : players.length < 2 ? 'Waiting for players' : 'Waiting for readiness'}
                      </Button>
                    ) : (
                      <p className="text-center text-sm text-emerald-50/60">The host will start when everyone is ready.</p>
                    )}
                  </div>

                  <div className="flex justify-center gap-2">
                    {QUICK_EMOTES.map((emote) => (
                      <button
                        key={emote}
                        className="text-xl rounded-full w-10 h-10 bg-white/10 hover:bg-white/20"
                        onClick={() => sendChatMessage(emote)}
                      >
                        {emote}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            {(roomState.status === 'countdown' || roomState.status === 'starting') && (
              <Card className="overflow-hidden border-emerald-300/15 bg-gradient-to-br from-emerald-500/10 via-white/[0.04] to-amber-500/10 p-6 text-center shadow-2xl shadow-emerald-950/20 sm:p-12">
                <motion.div key={countdownValue} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-7xl font-display font-bold text-emerald-300 sm:text-8xl">
                  {countdownValue}
                </motion.div>
                <p className="mt-4 text-base text-emerald-50/80 sm:text-xl">Get ready — your match is about to begin.</p>
              </Card>
            )}

            {roomState.status === 'finished' && resultsLoadError && (
              <Card className="space-y-3 bg-white/5 p-4 text-center border-white/10 sm:p-6" role="status" aria-live="polite">
                <h2 className="text-lg font-semibold">Match finished — results not ready</h2>
                <p className="text-sm text-white/70">{resultsLoadError}</p>
                <Button disabled={retryingResults} onClick={async () => {
                  setRetryingResults(true);
                  try {
                    await loadMatchResults();
                  } finally {
                    setRetryingResults(false);
                  }
                }}>
                  {retryingResults ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wifi className="h-4 w-4 mr-2" />}
                  {retryingResults ? 'Checking results…' : 'Retry match results'}
                </Button>
              </Card>
            )}

            {roomState.status === 'playing' && !currentQuestion && !playerFinished && (
              <Card className="p-6 bg-white/5 border-white/10 text-center space-y-3" role="status" aria-live="polite">
                <h2 className="text-lg font-semibold">Reconnecting to your question</h2>
                <p className="text-sm text-white/70">
                  {questionLoadError || 'Your question is loading. If your connection was interrupted, try again.'}
                </p>
                <Button onClick={() => { void loadPlayerQuestion(); }}>
                  <Wifi className="h-4 w-4 mr-2" /> Retry question
                </Button>
              </Card>
            )}

            {roomState.status === 'playing' && currentQuestion && (
              <Card className={cn('overflow-hidden border-white/10 bg-white/[0.055] p-3 shadow-2xl shadow-emerald-950/25 backdrop-blur-sm transition-all duration-200 sm:p-6', answerShake && 'animate-pulse')}>
                <div className="space-y-4">
                  <div className="flex justify-between items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{roomConfig.gameMode === 'accuracy' ? `Question ${playerQuestionNumber}/${totalQuestions}` : `Question ${playerQuestionNumber} • as many as possible`}</Badge>
                    <div className="flex items-center gap-2">
                      <Clock className={cn('h-4 w-4', timeRemaining <= 5 && 'text-amber-300 animate-pulse')} />
                      <span className={cn('font-mono font-bold', timeRemaining <= 5 ? 'text-amber-300 animate-pulse' : 'text-white')}>
                        {timeRemaining}s
                      </span>
                    </div>
                  </div>

                  {floatingPoints !== null && (
                    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: -6 }} className="text-center text-emerald-300 font-bold text-lg">
                      +{floatingPoints} POINTS
                    </motion.div>
                  )}

                  <Progress value={(timeRemaining / (roomConfig.gameMode === 'speed' ? 60 : 30)) * 100} className="h-2" />

                  <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-center text-sm text-emerald-50/75">
                    <span className="font-semibold text-emerald-200">Points decide the match.</span> XP is a reward after the battle.
                  </div>

                  {strongestOpponent && strongestOpponent.level >= (currentPlayer?.level || 1) + 3 && (
                    <div className="rounded-lg border border-amber-300/35 bg-amber-500/10 p-2 text-sm text-amber-100">
                      ⚡ Strong Opponent Detected: {strongestOpponent.name}
                    </div>
                  )}

                  <h3 className="mx-auto max-w-3xl py-5 text-center text-2xl font-black leading-tight tracking-tight break-words sm:py-8 sm:text-4xl">
                    {highlightKeywords(currentQuestion.question_text)}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuestion.options.map((option, index) => {
                      let buttonClass = 'border-white/15 hover:border-emerald-300/70 bg-white/5';

                      if (selectedAnswer !== null) {
                        if (selectedAnswer === index && answerResult?.correct) {
                          buttonClass = 'border-green-500 bg-green-500/20 shadow-sm';
                        } else if (selectedAnswer === index && !answerResult?.correct) {
                          buttonClass = 'border-red-400 bg-red-500/20';
                        } else {
                          buttonClass = 'border-white/10 bg-white/5 opacity-60';
                        }
                      }

                      return (
                        <motion.button
                          key={index}
                          whileHover={{ scale: selectedAnswer === null ? 1.02 : 1 }}
                          whileTap={{ scale: selectedAnswer === null ? 0.98 : 1 }}
                          onClick={() => handleAnswer(index)}
                          disabled={selectedAnswer !== null || timeRemaining <= 0}
                          className={cn('min-h-16 rounded-2xl border-2 p-4 text-left text-base transition-all duration-200 relative overflow-hidden sm:min-h-20 sm:p-5', buttonClass)}
                        >
                          <span className="absolute inset-0 pointer-events-none bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 hover:opacity-100 transition-opacity" />
                          <span className="font-medium relative z-10">
                            {String.fromCharCode(65 + index)}. {option}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {answerResult && selectedAnswer !== null && (
                    <div className={cn(
                      'rounded-xl border p-3 text-center',
                      answerResult.correct
                        ? 'border-emerald-400/40 bg-emerald-500/10'
                        : 'border-red-400/40 bg-red-500/10'
                    )}>
                      <p className="font-bold text-base">
                        {answerResult.correct ? 'Correct! 🎉' : 'Not quite'}
                        {answerResult.points > 0 ? ` +${answerResult.points} points` : ' +0 points'}
                      </p>
                    </div>
                  )}

                  {selectedAnswer !== null && roomConfig.gameMode === 'accuracy' && timeRemaining > 0 && (
                    <div className="p-3 rounded-lg text-center bg-white/5 text-emerald-50/80">
                      Answer locked. Continue when you're ready.
                    </div>
                  )}

                  {consecutiveCorrect >= 3 && (
                    <div className="rounded-lg bg-primary/20 p-2 text-center text-sm">
                      {consecutiveCorrect >= 10 ? 'OVERDRIVE MODE 🔥' : consecutiveCorrect >= 5 ? 'Flame Streak Active 🔥' : 'Streak Glow Activated ✨'}
                    </div>
                  )}

                  {roomConfig.gameMode === 'accuracy' && (selectedAnswer !== null || timeRemaining <= 0) && (
                    <div className="text-center space-y-2">
                      {questionAdvanceError && (
                        <p className="text-sm text-red-200" role="alert">
                          Could not advance to the next question: {questionAdvanceError}
                        </p>
                      )}
                      <Button onClick={nextQuestion} className="bg-emerald-500 hover:bg-emerald-600 min-h-11 px-6" disabled={advancingQuestionRef.current}>
                        {questionAdvanceError ? 'Retry Next Question' : 'Next Question →'}
                      </Button>
                    </div>
                  )}
                  {roomConfig.gameMode === 'speed' && (
                    <div className="text-center text-sm text-emerald-50/70">
                      Answer as many as you can before the 1:00 timer ends.
                    </div>
                  )}
                </div>
              </Card>
            )}

            {roomState.status === 'playing' && playerFinished && (
              <Card className="p-6 bg-white/5 border-emerald-300/20 text-center">
                <div className="space-y-3">
                  <CheckCircle className="h-10 w-10 mx-auto text-emerald-400" />
                  <h2 className="text-2xl font-bold">You finished!</h2>
                  <p className="text-emerald-50/80">
                    Your final score is locked in. Waiting briefly for the other players to finish so we can calculate the final standings.
                  </p>
                  <div className="text-3xl font-black text-emerald-300">{currentPlayer?.score ?? 0} POINTS</div>
                  <Button variant="outline" onClick={() => void db.rpc('multiplayer_finish_game', { p_room_id: roomId })}>
                    Refresh Result
                  </Button>
                </div>
              </Card>
            )}

            <Card className="border-white/10 bg-white/[0.045] p-4 shadow-xl backdrop-blur-sm">
              <h3 className="font-bold mb-3 flex items-center gap-2">
                <Users className="h-4 w-4" /> Players ({players.length}/{roomMaxPlayers})
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {players.map((player) => (
                  <motion.div key={player.id} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn('rounded-2xl border p-3 text-center transition-colors', player.isReady ? 'border-green-400/50 bg-green-500/10' : 'border-white/15 bg-white/5')}>
                    <AvatarRenderer avatar={player.avatar} size="md" className="mx-auto mb-1" />
                    <div className="text-[11px] uppercase tracking-wide text-emerald-50/70">Player {players.findIndex((p) => p.id === player.id) + 1}</div>
                    <div className="text-sm font-medium truncate">{player.name}</div>
                    <div className="flex items-center justify-center gap-1 mt-1 text-xs">
                      <span className={cn('h-2 w-2 rounded-full', player.isOnline ? 'bg-emerald-400' : 'bg-slate-500')} />
                      <span className={player.isOnline ? 'text-emerald-300' : 'text-slate-400'}>
                        {player.isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-1 mt-1 text-xs text-emerald-50/75">
                      {player.isHost && <Crown className="h-3 w-3 text-yellow-400" />} Lv.{player.level}
                    </div>
                    <div className="mt-1 text-xs">{player.isReady ? 'Ready ✅' : 'Waiting ⏳'}</div>
                    <div className="text-sm font-bold text-emerald-300 mt-1">{player.score} pts</div>
                    {isHost && player.id !== currentUserId && roomState.status === 'waiting' && (
                      <Button size="sm" variant="outline" className="mt-2 h-7 text-xs" onClick={() => void kickPlayer(player.id, player.name)}>
                        Kick
                      </Button>
                    )}
                  </motion.div>
                ))}
              </div>
            </Card>
          </div>

          <AnimatePresence>
            {showChat && (
              <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
                <Card className="flex h-[min(72dvh,620px)] min-h-[360px] flex-col border-white/10 bg-white/[0.045] shadow-2xl shadow-amber-950/20 backdrop-blur-sm">
                  <div className="p-3 border-b border-white/10">
                    <h3 className="font-bold flex items-center gap-2">
                      <MessageCircle className="h-4 w-4" />
                      Social Lobby Chat
                    </h3>
                  </div>

                  <div className="p-2 border-b border-white/10 flex flex-wrap gap-1">
                    {SAFE_CHAT.map((message) => (
                      <button key={message} className="text-xs px-2 py-1 rounded-full bg-white/10 hover:bg-white/20" onClick={() => sendChatMessage(message)}>
                        {message}
                      </button>
                    ))}
                  </div>

                  <ScrollArea className="flex-1 p-3">
                    <div className="space-y-2">
                      {messages.map((msg) => (
                        <div key={msg.id} className={cn('p-2 rounded-lg text-sm', msg.senderId === currentUserId ? 'bg-emerald-500/15' : 'bg-white/10')}>
                          <div className="flex items-center gap-1 mb-1">
                            <span className="font-medium text-xs">{msg.sender}</span>
                            {msg.senderId !== currentUserId && (
                              <div className="ml-auto flex items-center">
                                <ReportButton reportedType="room_message" reportedId={msg.id} size="icon" />
                                <BlockUserButton
                                  userId={msg.senderId}
                                  displayName={msg.sender}
                                  onBlocked={() => setMessages((current) => current.filter((item) => item.senderId !== msg.senderId))}
                                />
                              </div>
                            )}
                          </div>
                          <p>{msg.content}</p>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  <div className="p-3 border-t border-white/10">
                    <div className="flex gap-2">
                      <Input
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Type as ${currentUserName}...`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void sendChatMessage();
                          }
                        }}
                        className="flex-1"
                      />
                      <Button size="icon" onClick={() => void sendChatMessage()}>
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="text-xs text-emerald-50/70 mt-2 flex items-center gap-1"><Wifi className="h-3 w-3" /> Instant lobby updates enabled</div>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite a friend to this match</DialogTitle>
            <DialogDescription>
              Invited players can join this exact room and continue the live quiz battle.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 max-h-72 overflow-y-auto">
            {inviteableFriends.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No online friends available to invite right now.
              </p>
            ) : (
              inviteableFriends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between rounded-lg border border-border/60 bg-background/80 p-3"
                >
                  <div className="flex items-center gap-2">
                    <AvatarRenderer avatar={friend.avatar || 'avatar-1'} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{friend.name}</p>
                      <p className="text-xs text-muted-foreground">Level {friend.level || 1}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => inviteFriendToRoom(friend.id, friend.name || 'Player')}
                    disabled={sendingInviteTo !== null}
                  >
                    {sendingInviteTo === friend.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Invite'}
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RealTimeRoom;
