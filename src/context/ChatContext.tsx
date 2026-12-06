import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { db } from '@/integrations/untypedClient';
import { useUser } from './UserContext';
import { toast } from 'sonner';
import { useCommunityTerms } from '@/context/CommunityTermsContext';

export interface ChatGroup {
  id: string;
  name: string;
  description?: string;
  group_type: 'private' | 'class' | 'subject' | 'public';
  created_by: string;
  avatar_url?: string;
  created_at: string;
  member_count?: number;
  last_message?: GroupMessage;
  unread_count?: number;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  user_name?: string;
  user_avatar?: string;
  user_level?: number;
}

export interface GroupMessage {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'image' | 'system';
  attachment_url?: string;
  reply_to_id?: string;
  created_at: string;
  sender_name?: string;
  sender_avatar?: string;
}

interface ChatContextType {
  groups: ChatGroup[];
  currentGroup: ChatGroup | null;
  messages: GroupMessage[];
  members: GroupMember[];
  loading: boolean;
  loadingMessages: boolean;
  setCurrentGroup: (group: ChatGroup | null) => void;
  createGroup: (name: string, description?: string, type?: string) => Promise<ChatGroup | null>;
  joinGroup: (groupId: string) => Promise<void>;
  leaveGroup: (groupId: string) => Promise<void>;
  sendMessage: (content: string, replyToId?: string) => Promise<void>;
  addMember: (groupId: string, userId: string) => Promise<void>;
  fetchGroups: () => Promise<void>;
  searchGroups: (query: string) => Promise<ChatGroup[]>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const ChatProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useUser();
  const { runWithCommunityTerms } = useCommunityTerms();
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [currentGroup, setCurrentGroup] = useState<ChatGroup | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const groupFetchSequence = useRef(0);
  const messageFetchSequence = useRef(0);
  const memberFetchSequence = useRef(0);

  const fetchGroups = useCallback(async () => {
    const sequence = ++groupFetchSequence.current;
    const requestedUserId = user?.id;
    if (!requestedUserId) {
      setGroups([]);
      setCurrentGroup(null);
      setMessages([]);
      setMembers([]);
      setLoading(false);
      return;
    }

    try {
      // Get groups where user is a member
      const { data: memberData, error: memberError } = await (supabase.from('chat_group_members') as any)
        .select('group_id,last_read_at')
        .eq('user_id', user.id);

      if (memberError) throw memberError;
      if (sequence !== groupFetchSequence.current || user?.id !== requestedUserId) return;

      const groupIds = memberData?.map(m => m.group_id) || [];

      if (groupIds.length === 0) {
        if (sequence !== groupFetchSequence.current || user?.id !== requestedUserId) return;
        setGroups([]);
        setLoading(false);
        return;
      }

      const { data: groupsData, error: groupsError } = await supabase
        .from('chat_groups')
        .select('id, name, description, group_type, created_by, avatar_url, created_at, updated_at')
        .in('id', groupIds)
        .order('updated_at', { ascending: false });

      if (groupsError) throw groupsError;
      if (sequence !== groupFetchSequence.current || user?.id !== requestedUserId) return;

      // Get member counts
      const { data: countData } = await supabase
        .from('chat_group_members')
        .select('group_id')
        .in('group_id', groupIds);

      const countMap = new Map<string, number>();
      countData?.forEach(c => {
        countMap.set(c.group_id, (countMap.get(c.group_id) || 0) + 1);
      });

      const { data: unreadRows, error: unreadError } = await (supabase.rpc as any)('get_my_group_unread_counts');
      if (unreadError) throw unreadError;
      if (sequence !== groupFetchSequence.current || user?.id !== requestedUserId) return;
      const unreadMap = new Map<string, number>(
        (unreadRows || []).map((row: { group_id: string; unread_count: number | string }) => [
          row.group_id,
          Number(row.unread_count) || 0,
        ]),
      );

      const enrichedGroups: ChatGroup[] = (groupsData || []).map(g => ({
        ...g,
        group_type: g.group_type as ChatGroup['group_type'],
        member_count: countMap.get(g.id) || 0,
        unread_count: unreadMap.get(g.id) || 0,
      }));

      if (sequence === groupFetchSequence.current && user?.id === requestedUserId) setGroups(enrichedGroups);
    } catch (err) {
      if (sequence === groupFetchSequence.current) console.error('Error fetching groups:', err);
    } finally {
      if (sequence === groupFetchSequence.current) setLoading(false);
    }
  }, [user?.id]);

  const fetchMessages = useCallback(async (groupId: string) => {
    const sequence = ++messageFetchSequence.current;
    const requestedUserId = user?.id;
    if (!requestedUserId) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }
    setLoadingMessages(true);
    try {
      const { data, error } = await supabase
        .from('group_messages')
        .select('id, group_id, sender_id, content, message_type, attachment_url, reply_to_id, created_at')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      if (sequence !== messageFetchSequence.current || user?.id !== requestedUserId) return;

      // Get sender profiles
      const latestFirstMessages = [...(data || [])].reverse();
      const senderIds = [...new Set(latestFirstMessages.map(m => m.sender_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, name, avatar')
        .in('id', senderIds);

      if (sequence !== messageFetchSequence.current || user?.id !== requestedUserId) return;
      const profileMap = new Map((profiles || []).map(p => [p.id, p]));

      const enrichedMessages: GroupMessage[] = latestFirstMessages.map(m => ({
        ...m,
        message_type: m.message_type as GroupMessage['message_type'],
        sender_name: profileMap.get(m.sender_id)?.name || 'Unknown',
        sender_avatar: profileMap.get(m.sender_id)?.avatar
      }));

      if (sequence !== messageFetchSequence.current || user?.id !== requestedUserId) return;
      setMessages(enrichedMessages);
      if (user?.id === requestedUserId) {
        const readAt = new Date().toISOString();
        const { error: cursorError } = await (supabase.from('chat_group_members') as any)
          .update({ last_read_at: readAt })
          .eq('group_id', groupId)
          .eq('user_id', user.id);
        if (sequence !== messageFetchSequence.current || user?.id !== requestedUserId) return;
        if (cursorError) {
          console.warn('Could not update group read cursor:', cursorError);
        } else {
          setGroups((current) => current.map((group) =>
            group.id === groupId ? { ...group, unread_count: 0 } : group
          ));
        }
      }
    } catch (err) {
      if (sequence === messageFetchSequence.current) console.error('Error fetching messages:', err);
    } finally {
      if (sequence === messageFetchSequence.current) setLoadingMessages(false);
    }
  }, [user?.id]);

  const fetchMembers = useCallback(async (groupId: string) => {
    const sequence = ++memberFetchSequence.current;
    try {
      const { data, error } = await supabase
        .from('chat_group_members')
        .select('id, group_id, user_id, role, joined_at')
        .eq('group_id', groupId);

      if (error) throw error;
      if (sequence !== memberFetchSequence.current) return;

      const userIds = (data || []).map(m => m.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, name, avatar, level')
        .in('id', userIds);

      if (sequence !== memberFetchSequence.current) return;
      const profileMap = new Map((profiles || []).map(p => [p.id, p]));

      const enrichedMembers: GroupMember[] = (data || []).map(m => ({
        ...m,
        role: m.role as GroupMember['role'],
        user_name: profileMap.get(m.user_id)?.name,
        user_avatar: profileMap.get(m.user_id)?.avatar,
        user_level: profileMap.get(m.user_id)?.level
      }));

      if (sequence === memberFetchSequence.current) setMembers(enrichedMembers);
    } catch (err) {
      if (sequence === memberFetchSequence.current) console.error('Error fetching members:', err);
    }
  }, []);

  // Fetch groups on mount and user change
  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // Refresh unread badges for groups that are not currently open.
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`group-unread-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'group_messages',
      }, (payload) => {
        const message = payload.new as { group_id?: string; sender_id?: string };
        if (!message.group_id || message.sender_id === user.id || message.group_id === currentGroup?.id) return;
        void fetchGroups();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Group unread realtime subscription:', status);
        }
      });
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, currentGroup?.id, fetchGroups]);

  // Fetch messages when current group changes
  useEffect(() => {
    if (currentGroup) {
      fetchMessages(currentGroup.id);
      fetchMembers(currentGroup.id);

      // Set up realtime subscription
      const channel = supabase
        .channel(`group-${currentGroup.id}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'group_messages',
          filter: `group_id=eq.${currentGroup.id}`
        }, async (payload) => {
          const newMsg = payload.new as any;
          
          // Fetch sender profile
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, name, avatar')
            .eq('id', newMsg.sender_id)
            .single();

          const enrichedMsg: GroupMessage = {
            ...newMsg,
            message_type: newMsg.message_type as GroupMessage['message_type'],
            sender_name: profile?.name || 'Unknown',
            sender_avatar: profile?.avatar
          };

          setMessages(prev => {
            if (prev.some(m => m.id === enrichedMsg.id)) return prev;
            return [...prev, enrichedMsg];
          });
        })
        .subscribe();

      return () => {
        ++messageFetchSequence.current;
        ++memberFetchSequence.current;
        void supabase.removeChannel(channel);
      };
    }
    ++messageFetchSequence.current;
    ++memberFetchSequence.current;
    setMessages([]);
    setMembers([]);
    setLoadingMessages(false);
  }, [currentGroup, fetchMessages, fetchMembers]);

  const createGroup = async (name: string, description?: string, type: string = 'private'): Promise<ChatGroup | null> => {
    if (!user?.id) return null;
    let createdGroup: ChatGroup | null = null;
    await runWithCommunityTerms(async () => {
      try {
        const { data, error } = await db.rpc('create_chat_group', {
          p_name: name,
          p_description: description,
          p_group_type: type,
        });
        if (error) throw error;
        createdGroup = {
          ...(data as unknown as ChatGroup),
          group_type: (data as unknown as ChatGroup).group_type,
          member_count: 1
        };
        setGroups(prev => [createdGroup as ChatGroup, ...prev]);
        toast.success('Group created!');
      } catch (err) {
        console.error('Error creating group:', err);
        toast.error('Failed to create group');
      }
    }, 'social');
    return createdGroup;
  };

  const joinGroup = async (groupId: string) => {
    if (!user?.id) return;
    await runWithCommunityTerms(async () => {
      try {
        const { error } = await db.rpc('join_chat_group', { p_group_id: groupId });
        if (error) throw error;
        await fetchGroups();
        toast.success('Joined group!');
      } catch (err: any) {
        if (err.code === '23505') toast.info('You are already a member of this group');
        else {
          console.error('Error joining group:', err);
          toast.error(err?.message || 'Failed to join group');
        }
      }
    }, 'social');
  };

  const leaveGroup = async (groupId: string) => {
    if (!user?.id) return;

    try {
      const { error } = await db.rpc('leave_chat_group', {
        p_group_id: groupId,
      });

      if (error) throw error;

      if (currentGroup?.id === groupId) {
        setCurrentGroup(null);
      }

      setGroups(prev => prev.filter(g => g.id !== groupId));
      toast.info('Left group');
    } catch (err) {
      console.error('Error leaving group:', err);
      toast.error('Failed to leave group');
    }
  };

  const sendMessage = async (content: string, replyToId?: string) => {
    if (!user?.id || !currentGroup || !content.trim()) return;
    await runWithCommunityTerms(async () => {
      try {
        const { data: message, error } = await db.rpc('send_group_message', {
          p_group_id: currentGroup.id,
          p_content: content.trim(),
          p_message_type: 'text',
          p_reply_to_id: replyToId || null,
        });
        if (error) throw error;
        if (message?.id) {
          void supabase.functions.invoke("send-push-notification", {
            body: { kind: "group_message", event_id: message.id },
          }).then(({ error: pushError }) => {
            if (pushError) console.warn("Group message push could not be confirmed:", pushError.message);
          }).catch((pushError) => {
            console.warn("Group message push request failed:", pushError);
          });
        }
      } catch (err: any) {
        console.error('Error sending message:', err);
        toast.error(err?.message || 'Failed to send message');
      }
    }, 'direct_messages');
  };

  const addMember = async (groupId: string, userId: string) => {
    if (!user?.id) return;
    await runWithCommunityTerms(async () => {
      try {
        const { error } = await db.rpc('add_chat_group_member', {
          p_group_id: groupId,
          p_user_id: userId,
        });
        if (error) throw error;
        if (currentGroup?.id === groupId) await fetchMembers(groupId);
        toast.success('Member added!');
      } catch (err: any) {
        if (err.code === '23505') toast.info('User is already a member');
        else {
          console.error('Error adding member:', err);
          toast.error(err?.message || 'Failed to add member');
        }
      }
    }, 'social');
  };

  const searchGroups = async (query: string): Promise<ChatGroup[]> => {
    if (!query.trim()) return [];

    try {
      const { data, error } = await supabase
        .from('chat_groups')
        .select('id, name, description, group_type, created_by, avatar_url, created_at, updated_at')
        .or(`group_type.eq.public,group_type.eq.class`)
        .ilike('name', `%${query}%`)
        .limit(20);

      if (error) throw error;

      return (data || []).map(g => ({
        ...g,
        group_type: g.group_type as ChatGroup['group_type']
      }));
    } catch (err) {
      console.error('Error searching groups:', err);
      return [];
    }
  };

  return (
    <ChatContext.Provider
      value={{
        groups,
        currentGroup,
        messages,
        members,
        loading,
        loadingMessages,
        setCurrentGroup,
        createGroup,
        joinGroup,
        leaveGroup,
        sendMessage,
        addMember,
        fetchGroups,
        searchGroups
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
