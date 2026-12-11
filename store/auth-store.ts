import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User } from '../types/user';
import { UserRole } from '../constants/roles';
import { getAuthorizedWorkspaces } from '../lib/token';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  workspace: string | null;
  authorizedWorkspaces: string[];
  setUser: (user: User | null, token?: string) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  switchRole: (role: UserRole | string) => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      workspace: null,
      authorizedWorkspaces: [],

      setUser: (user, token) =>
        set((state) => ({
          user,
          token: token !== undefined ? token : state.token,
          isAuthenticated: !!user,
          workspace: user ? user.role : null,
          authorizedWorkspaces: user ? getAuthorizedWorkspaces(user.role, user.role === 'SELLER') : [],
        })),

      refreshSession: async () => {
        try {
          const res = await fetch('/api/auth/me', { credentials: 'include' });
          if (!res.ok) return;
          const data = await res.json();
          if (data.authenticated && data.user) {
            set({
              user: data.user,
              isAuthenticated: true,
              workspace: data.workspace || data.user.role,
              authorizedWorkspaces: data.authorizedWorkspaces || getAuthorizedWorkspaces(data.user.role),
            });
          } else {
            set({
              user: null,
              token: null,
              isAuthenticated: false,
              workspace: null,
              authorizedWorkspaces: [],
            });
          }
        } catch {
          // Keep current state on transient network failure
        }
      },

      logout: async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
        } catch {
          // Proceed with local state cleanup
        }
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          workspace: null,
          authorizedWorkspaces: [],
        });
      },

      switchRole: async (role: UserRole | string) => {
        try {
          const currentToken = get().token;
          const res = await fetch('/api/auth/switch-role', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
            },
            body: JSON.stringify({ targetRole: role }),
          });
          if (!res.ok) {
            return false;
          }
          const data = await res.json();
          if (data.user && data.token) {
            set({
              user: data.user,
              token: data.token,
              isAuthenticated: true,
              workspace: data.workspace || role,
              authorizedWorkspaces: data.authorizedWorkspaces || get().authorizedWorkspaces,
            });
            return true;
          }
          return false;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'zyvora-auth-storage',
    }
  )
);
