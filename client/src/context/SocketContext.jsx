import { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext({
  connected: false,
  onlineUserIds: [],
  latestActivity: null,
});

export function SocketProvider({ children }) {
  const { isAuthenticated, tenant, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [latestActivity, setLatestActivity] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !tenant?._id) {
      setConnected(false);
      setOnlineUserIds([]);
      setLatestActivity(null);
      return undefined;
    }

    const socket = io('/', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    const invalidateWorkspace = (campaignId) => {
      queryClient.invalidateQueries({ queryKey: ['workspace-summary'] });
      queryClient.invalidateQueries({ queryKey: ['records'] });
      queryClient.invalidateQueries({ queryKey: ['board-records'] });
      queryClient.invalidateQueries({ queryKey: ['my-work'] });
      queryClient.invalidateQueries({ queryKey: ['workspace-activity'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['reports-records'] });
      if (campaignId) {
        queryClient.invalidateQueries({ queryKey: ['record', tenant._id, campaignId] });
        queryClient.invalidateQueries({ queryKey: ['project-tasks', tenant._id, campaignId] });
        queryClient.invalidateQueries({ queryKey: ['project-comments', tenant._id, campaignId] });
        queryClient.invalidateQueries({ queryKey: ['project-activities', tenant._id, campaignId] });
      }
    };

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('presence:update', (payload) => {
      if (Array.isArray(payload?.onlineUserIds)) {
        setOnlineUserIds(payload.onlineUserIds);
      }
    });

    const handleLiveEvent = (eventName) => (payload) => {
      const campaignId = payload?.campaign?._id || payload?.campaignId;
      invalidateWorkspace(campaignId);
      if (payload?.message) {
        setLatestActivity({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          event: eventName,
          message: payload.message,
          actorName: payload.actorName || 'Teammate',
          channel: payload.campaign?.channel || 'Instagram',
          timestamp: payload.timestamp || new Date().toISOString(),
        });
        if (payload.actorName && payload.actorName !== user?.name) {
          showToast(payload.message);
        }
      }
    };

    const events = [
      'campaign:created',
      'campaign:updated',
      'campaign:status_changed',
      'campaign:archived',
      'campaign:restored',
      'deliverable:created',
      'deliverable:updated',
      'deliverable:deleted',
      'comment:added',
    ];

    events.forEach((ev) => socket.on(ev, handleLiveEvent(ev)));

    return () => {
      events.forEach((ev) => socket.off(ev));
      socket.disconnect();
    };
  }, [isAuthenticated, tenant?._id, user?.name, queryClient, showToast]);

  return (
    <SocketContext.Provider value={{ connected, onlineUserIds, latestActivity }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
