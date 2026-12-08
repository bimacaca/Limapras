import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { RealtimePayload, User } from '../types';

export interface LiveToast {
  id: string;
  title: string;
  message: string;
  module: string;
  timestamp: string;
  action?: string;
}

interface RealtimeContextType {
  isConnected: boolean;
  activeClients: number;
  lastEvent: RealtimePayload | null;
  subscribe: (
    moduleOrCallback: string | 'all' | ((event: RealtimePayload) => void),
    callback?: (event: RealtimePayload) => void
  ) => () => void;
  liveToasts: LiveToast[];
  dismissToast: (id: string) => void;
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider: React.FC<{ children: React.ReactNode; currentUser: User | null }> = ({
  children,
  currentUser
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [activeClients, setActiveClients] = useState(1);
  const [lastEvent, setLastEvent] = useState<RealtimePayload | null>(null);
  const [liveToasts, setLiveToasts] = useState<LiveToast[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const subscribersRef = useRef<Map<string, Set<(event: RealtimePayload) => void>>>(new Map());
  const reconnectTimeoutRef = useRef<any>(null);
  const retryCountRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    setLiveToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const connect = useCallback(() => {
    if (typeof window === 'undefined') return;

    try {
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        retryCountRef.current = 0;
        // Authenticate with server
        if (currentUser) {
          ws.send(JSON.stringify({
            type: 'auth',
            user: {
              id: currentUser.id,
              username: currentUser.username,
              role_name: currentUser.role_name
            }
          }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'connected') {
            if (typeof data.activeClients === 'number') {
              setActiveClients(data.activeClients);
            }
            return;
          }

          if (data.type === 'pong') {
            return;
          }

          if (data.type === 'auth_success') {
            return;
          }

          // It's a real-time event broadcast
          const rtEvent = data as RealtimePayload;
          setLastEvent(rtEvent);

          // Notify module subscribers silently (sync data in background)
          const moduleSubs = subscribersRef.current.get(rtEvent.module);
          if (moduleSubs) {
            moduleSubs.forEach(cb => cb(rtEvent));
          }

          // Notify 'all' subscribers
          const allSubs = subscribersRef.current.get('all');
          if (allSubs) {
            allSubs.forEach(cb => cb(rtEvent));
          }
        } catch {
          // Ignore parse errors
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        wsRef.current = null;
        // Exponential backoff reconnect
        const delay = Math.min(1000 * Math.pow(1.5, retryCountRef.current), 15000);
        retryCountRef.current++;
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // ignore
        }
      };
    } catch (err) {
      console.warn('WebSocket connection error:', err);
    }
  }, [currentUser]);

  useEffect(() => {
    connect();

    // Ping every 30s to keep connection warm
    const pingInterval = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 30000);

    return () => {
      clearInterval(pingInterval);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  // Re-auth when currentUser changes
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && currentUser) {
      wsRef.current.send(JSON.stringify({
        type: 'auth',
        user: {
          id: currentUser.id,
          username: currentUser.username,
          role_name: currentUser.role_name
        }
      }));
    }
  }, [currentUser]);

  const subscribe = useCallback((
    moduleOrCallback: string | 'all' | ((event: RealtimePayload) => void),
    callback?: (event: RealtimePayload) => void
  ) => {
    let mod: string | 'all' = 'all';
    let cb: (event: RealtimePayload) => void;

    if (typeof moduleOrCallback === 'function') {
      mod = 'all';
      cb = moduleOrCallback;
    } else {
      mod = moduleOrCallback;
      cb = callback || (() => {});
    }

    if (!subscribersRef.current.has(mod)) {
      subscribersRef.current.set(mod, new Set());
    }
    subscribersRef.current.get(mod)!.add(cb);

    return () => {
      const subs = subscribersRef.current.get(mod);
      if (subs) {
        subs.delete(cb);
        if (subs.size === 0) {
          subscribersRef.current.delete(mod);
        }
      }
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        isConnected,
        activeClients,
        lastEvent,
        subscribe,
        liveToasts,
        dismissToast
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return context;
};
