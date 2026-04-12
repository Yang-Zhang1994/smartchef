import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, logoutUser as apiLogout } from "../api.js";

const AuthContext = createContext(null);

async function fetchCurrentUser() {
  try {
    const data = await apiFetch("/api/me");
    return data?.user ?? null;
  } catch (e) {
    if (e.status === 401) return null;
    throw e;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchCurrentUser();
      setUser(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const applySession = useCallback((sessionUser) => {
    if (sessionUser && typeof sessionUser === "object") {
      setUser({
        id: sessionUser.id,
        email: sessionUser.email,
        username: sessionUser.username,
        role: sessionUser.role,
      });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      /* expired or missing cookie — still clear UI */
    }
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      refreshUser,
      applySession,
      logout,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "admin",
    }),
    [user, loading, refreshUser, applySession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
