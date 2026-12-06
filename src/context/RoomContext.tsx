import { db } from "@/integrations/untypedClient";
import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from './UserContext';
import { toast } from 'sonner';
import { useCommunityTerms } from '@/context/CommunityTermsContext';
import { useLocation } from 'react-router-dom';

export interface Room {
  id: string;
  name: string;
  host: string;
  hostName?: string;
  players: string[];
  maxPlayers: number;
  hasPassword: boolean;
  gameSettings: {
    subject: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    questionCount: number;
    timePerQuestion: number;
    gameMode: 'speed' | 'accuracy';
  };
  status: 'waiting' | 'starting' | 'playing' | 'finished';
  createdAt: Date;
}

interface RoomContextType {
  rooms: Room[];
  currentRoom: Room | null;
  loading: boolean;
  createRoom: (name: string, settings: Room['gameSettings'], maxPlayers: number, password?: string) => Promise<Room | null>;
  joinRoom: (roomId: string, playerName: string, password?: string) => Promise<boolean>;
  leaveRoom: (roomId: string, playerName: string) => Promise<void>;
  getRoomById: (roomId: string) => Room | undefined;
  getPublicRooms: () => Room[];
  refreshRooms: () => Promise<void>;
}

const RoomContext = createContext<RoomContextType | undefined>(undefined);

export const RoomProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useUser();
  const { runWithCommunityTerms } = useCommunityTerms();
  const location = useLocation();
  const isRoomRoute = location.pathname === '/multiplayer' || location.pathname === '/lobby';
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchRooms = useCallback(async () => {
    try {
      const { data, error } = await db
        .from('multiplayer_rooms')
        .select('id, name, host_id, max_players, subject, difficulty, question_count, game_mode, status, created_at, current_question, started_at, finished_at, has_password')
        .in('status', ['waiting', 'countdown'])
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;

      const roomIds = (data || []).map((r) => r.id);
      if (!roomIds.length) {
        setRooms([]);
        return;
      }

      const [{ data: playerData }, { data: hostProfiles }] = await Promise.all([
        db.from('room_players').select('room_id, user_id').in('room_id', roomIds),
        db.from('profiles').select('id, name').in('id', [...new Set((data || []).map((r) => r.host_id))]),
      ]);

      const playerMap = new Map<string, string[]>();
      (playerData || []).forEach((p) => {
        const players = playerMap.get(p.room_id) || [];
        playerMap.set(p.room_id, [...players, p.user_id]);
      });
      const hostNameMap = new Map((hostProfiles || []).map((h) => [h.id, h.name]));

      setRooms((data || []).map((r) => ({
        id: r.id,
        name: r.name,
        host: r.host_id,
        hostName: hostNameMap.get(r.host_id) || 'Unknown',
        players: playerMap.get(r.id) || [],
        maxPlayers: r.max_players,
        hasPassword: Boolean(r.has_password),
        gameSettings: {
          subject: r.subject || 'Mixed',
          difficulty: (r.difficulty || 'Medium') as Room['gameSettings']['difficulty'],
          questionCount: r.question_count || 10,
          timePerQuestion: 30,
          gameMode: r.game_mode === 'speed' ? 'speed' : 'accuracy',
        },
        status: r.status as Room['status'],
        createdAt: new Date(r.created_at),
      })));
    } catch (err) {
      console.error('Error fetching rooms:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // The room directory is only needed on multiplayer and lobby screens.
    // Keep its database reads and Realtime subscriptions off every other app route.
    if (!user?.id || !isRoomRoute) {
      setRooms([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    void fetchRooms();

    // Coalesce bursts of room/player changes into one directory refresh.
    let refreshTimer: number | undefined;
    const scheduleRefresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        void fetchRooms();
      }, 250);
    };

    const channels = [supabase
      .channel(`rooms-realtime-${currentRoom?.id ?? 'directory'}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'multiplayer_rooms',
        filter: 'status=in.(waiting,countdown)',
      }, scheduleRefresh)
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Rooms realtime:', status);
        }
      }), ...(currentRoom?.id ? [supabase
        .channel(`room-members-${currentRoom.id}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'room_players',
          filter: `room_id=eq.${currentRoom.id}`,
        }, scheduleRefresh)
        .subscribe()] : [])];

    const fallbackRefresh = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fetchRooms();
    }, 60_000);

    return () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer);
      window.clearInterval(fallbackRefresh);
      channels.forEach((subscription) => void supabase.removeChannel(subscription));
    };
  }, [currentRoom?.id, fetchRooms, isRoomRoute, user?.id]);

  const createRoom = async (name: string, settings: Room['gameSettings'], maxPlayers: number, password?: string): Promise<Room | null> => {
    if (!user?.id) return null;
    let createdRoom: Room | null = null;
    await runWithCommunityTerms(async () => {
      try {
        const { data, error } = await db.rpc('multiplayer_create_room', {
          p_name: name,
          p_subject: settings.subject,
          p_difficulty: settings.difficulty,
          p_question_count: settings.questionCount,
          p_max_players: maxPlayers,
          p_password: password || null,
        });
        if (error) throw error;

        const { error: settingsError } = await db.rpc('multiplayer_update_room', {
          p_room_id: data.id,
          p_subject: settings.subject,
          p_difficulty: settings.difficulty,
          p_game_mode: settings.gameMode,
          p_question_count: settings.questionCount,
          p_max_players: maxPlayers,
        });
        if (settingsError) {
          const { error: cleanupError } = await db.rpc("multiplayer_leave_room", { p_room_id: data.id });
          if (cleanupError) console.error("Could not roll back the incomplete multiplayer room:", cleanupError);
          throw settingsError;
        }

        createdRoom = {
          id: data.id,
          name: data.name,
          host: data.host_id,
          hostName: user.name,
          players: [user.id],
          maxPlayers: data.max_players,
          hasPassword: Boolean(password?.trim()),
          gameSettings: settings,
          status: data.status as Room['status'],
          createdAt: new Date(data.created_at),
        };
        setCurrentRoom(createdRoom);
        toast.success('Room created!');
        await fetchRooms();
      } catch (err: any) {
        console.error('Error creating room:', err);
        toast.error(err?.message || 'Failed to create room');
      }
    }, 'multiplayer');
    return createdRoom;
  };

  const joinRoom = async (roomId: string, playerName: string, password?: string): Promise<boolean> => {
    if (!user?.id) return false;
    let joined = false;
    await runWithCommunityTerms(async () => {
      try {
        const { data: existingRow } = await supabase
          .from('room_players')
          .select('user_id')
          .eq('room_id', roomId)
          .eq('user_id', user.id)
          .maybeSingle();
        const existingMembership = Boolean(existingRow);

        const { error: joinError } = await db.rpc('multiplayer_join_room', {
          p_room_id: roomId,
          p_password: password || null,
        });
        if (joinError) throw joinError;

        const { data: roomData, error: roomError } = await db
          .from('multiplayer_rooms')
          .select('id, name, host_id, max_players, subject, difficulty, question_count, game_mode, status, created_at, current_question, started_at, finished_at, has_password')
          .eq('id', roomId)
          .in('status', ['waiting', 'countdown', 'playing'])
          .single();
        if (roomError || !roomData) throw roomError || new Error('Room is no longer available');

        const room: Room = {
          id: roomData.id,
          name: roomData.name,
          host: roomData.host_id,
          hostName: undefined,
          players: [],
          maxPlayers: roomData.max_players,
          hasPassword: Boolean(roomData.has_password),
          gameSettings: {
            subject: roomData.subject || 'Mixed',
            difficulty: (roomData.difficulty || 'Medium') as Room['gameSettings']['difficulty'],
            questionCount: roomData.question_count || 10,
            timePerQuestion: 30,
            gameMode: roomData.game_mode === 'speed' ? 'speed' : 'accuracy',
          },
          status: roomData.status as Room['status'],
          createdAt: new Date(roomData.created_at),
        };
        setCurrentRoom(room);
        toast.success(existingMembership ? `Rejoined ${roomData.name}!` : `Joined ${roomData.name}!`);
        await fetchRooms();
        joined = true;
      } catch (err: any) {
        console.error('Error joining room:', err);
        toast.error(err?.message || 'Failed to join room');
      }
    }, 'multiplayer');
    return joined;
  };

  const leaveRoom = useCallback(async (roomId: string, _playerName: string) => {
    if (!user?.id) return;
    try {
      const { error } = await db.rpc('multiplayer_leave_room', { p_room_id: roomId });
      if (error) throw error;
      setCurrentRoom(null);
      toast.info('Left the room');
      await fetchRooms();
    } catch (err) {
      console.error('Error leaving room:', err);
      toast.error(err instanceof Error ? err.message : 'Failed to leave room');
    }
  }, [fetchRooms, user?.id]);

  return (
    <RoomContext.Provider value={{
      rooms,
      currentRoom,
      loading,
      createRoom,
      joinRoom,
      leaveRoom,
      getRoomById: (roomId) => rooms.find((room) => room.id === roomId),
      getPublicRooms: () => rooms.filter((room) => !room.hasPassword && room.status === 'waiting'),
      refreshRooms: fetchRooms,
    }}>
      {children}
    </RoomContext.Provider>
  );
};

export const useRoom = () => {
  const context = useContext(RoomContext);
  if (!context) throw new Error('useRoom must be used within a RoomProvider');
  return context;
};
