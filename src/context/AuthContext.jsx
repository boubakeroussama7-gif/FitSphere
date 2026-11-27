import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authService } from "../services/authService.js";

const AuthContext = createContext(null);

/**
 * Holds the signed-in user for the whole app. The source of truth is the
 * backend session: on mount we call GET /auth/me, so a page refresh keeps the
 * user logged in as long as the session cookie is valid.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // A cancelled request (StrictMode re-running the effect, or unmount) must
    // not be mistaken for "not logged in", so results are ignored once stale.
    let cancelled = false;
    const controller = new AbortController();
    authService
      .me({ signal: controller.signal })
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((err) => {
        if (!cancelled && err?.name !== "AbortError") setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const result = await authService.login(email, password);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "ADMIN",
      isMember: user?.role === "MEMBER",
      login,
      logout,
      setUser,
    }),
    [user, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** Where a signed-in user lands. */
export function homeFor(user) {
  if (!user) return "/";
  return user.role === "ADMIN" ? "/admin" : "/member";
}
