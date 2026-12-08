import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types';
import { api } from '../api/client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  unreadNotifications: number;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permissionCode: string) => boolean;
  hasAnyRole: (roles: UserRole[]) => boolean;
  hasRole: (roles: UserRole[]) => boolean;
  switchQuickRole: (roleName: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('limapras_token'));
  const [loading, setLoading] = useState<boolean>(true);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem('limapras_token');
    if (!currentToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await api.get<{ user: User; unreadNotifications: number }>('/auth/me');
      setUser(response.user);
      setUnreadNotifications(response.unreadNotifications || 0);
    } catch (err) {
      console.warn('Session expired or invalid, logging out.');
      localStorage.removeItem('limapras_token');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (username: string, password: string) => {
    const res = await api.post<{ token: string; user: User }>('/auth/login', { username, password });
    localStorage.setItem('limapras_token', res.token);
    setToken(res.token);
    setUser(res.user);
    await refreshUser();
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // ignore
    }
    localStorage.removeItem('limapras_token');
    setToken(null);
    setUser(null);
  };

  const hasPermission = (permissionCode: string): boolean => {
    if (!user) return false;
    if (user.role_name === 'ADMIN') return true;
    return user.permissions?.includes(permissionCode) || false;
  };

  const hasAnyRole = (roles: UserRole[]): boolean => {
    if (!user) return false;
    return roles.includes(user.role_name);
  };

  // Switch demo account quickly
  const switchQuickRole = async (roleName: UserRole) => {
    const roleToUserMap: Record<UserRole, string> = {
      ADMIN: 'admin',
      OPERATOR: 'operator',
      GURU: 'guru_budi',
      KEPALA_SEKOLAH: 'kepsek',
      WAKIL_KEPALA_SEKOLAH: 'wakasek',
      TENAGA_TEKNIS_TU: 'teknisi',
      OUTSOURCING: 'outsourcing'
    };
    const username = roleToUserMap[roleName] || 'admin';
    await login(username, 'password123');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadNotifications,
        login,
        logout,
        refreshUser,
        hasPermission,
        hasAnyRole,
        hasRole: hasAnyRole,
        switchQuickRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
