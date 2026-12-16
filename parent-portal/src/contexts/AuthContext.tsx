import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  getParentProfile,
  getStoredToken,
  loginParent,
  logoutParent,
  setStoredToken,
} from '../services/api';
import type { ChildSummary, ParentProfile } from '../types/parent';

interface AuthContextValue {
  profile: ParentProfile | null;
  selectedChild: ChildSummary | null;
  selectChild: (studentId: number) => void;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SELECTED_CHILD_KEY = 'school_parent_selected_child';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<ParentProfile | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(() => {
    const saved = localStorage.getItem(SELECTED_CHILD_KEY);
    return saved ? Number(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  const loadProfile = async () => {
    const token = getStoredToken();
    if (!token) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await getParentProfile();
      setProfile(data);
      if (data.children.length > 0) {
        setSelectedChildId(prev => {
          const valid = data.children.some(c => c.studentId === prev);
          const next = valid && prev ? prev : data.children[0].studentId;
          localStorage.setItem(SELECTED_CHILD_KEY, String(next));
          return next;
        });
      }
    } catch {
      setStoredToken(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const login = async (username: string, password: string) => {
    await loginParent(username, password);
    setLoading(true);
    await loadProfile();
  };

  const logout = async () => {
    await logoutParent();
    localStorage.removeItem(SELECTED_CHILD_KEY);
    setProfile(null);
    setSelectedChildId(null);
  };

  const selectChild = (studentId: number) => {
    setSelectedChildId(studentId);
    localStorage.setItem(SELECTED_CHILD_KEY, String(studentId));
  };

  const selectedChild =
    profile?.children.find(c => c.studentId === selectedChildId) || profile?.children[0] || null;

  return (
    <AuthContext.Provider
      value={{
        profile,
        selectedChild,
        selectChild,
        loading,
        login,
        logout,
        refreshProfile: loadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
