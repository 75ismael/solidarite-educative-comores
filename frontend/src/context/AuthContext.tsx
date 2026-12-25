import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import { apiClient } from '../api/client';
import {
  AuthSessionPayload,
  broadcastAuthEvent,
  clearAuthSession,
  createAuthChannel,
  getAccessToken,
  getUserData,
  saveAuthSession,
  updateStoredUser,
} from '../utils/authStorage';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: AuthSessionPayload<User>, rememberMeOverride?: boolean) => void;
  logout: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
    broadcastAuthEvent({ type: 'logout', reason: 'manual' });
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      const token = getAccessToken();
      const savedUser = getUserData<User>();

      if (token && savedUser) {
        try {
          setUser(savedUser);
          // Vérifier auprès du serveur
          const res = await apiClient.get<User>('/auth/me/');
          setUser(res.data);
          updateStoredUser(res.data);
        } catch (err) {
          console.error('Session expirée ou invalide', err);
          clearAuthSession();
          setUser(null);
        }
      }
      setIsLoading(false);
    };

    void initAuth();
  }, []);

  useEffect(() => {
    const channel = createAuthChannel();
    if (!channel) return;
    channel.onmessage = (event) => {
      if (event.data?.type === 'logout') {
        clearAuthSession();
        setUser(null);
      } else if (event.data?.type === 'login') {
        const syncedUser = getUserData<User>();
        if (syncedUser) setUser(syncedUser);
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  const login = useCallback((data: AuthSessionPayload<User>, rememberMeOverride?: boolean) => {
    if (!data?.access || !data?.user) {
      return;
    }
    saveAuthSession(data, rememberMeOverride);
    setUser(data.user);
    broadcastAuthEvent({ type: 'login' });
  }, []);

  const updateUser = useCallback((updatedUser: User) => {
    setUser(updatedUser);
    updateStoredUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        updateUser,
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
