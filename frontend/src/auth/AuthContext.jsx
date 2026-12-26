import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authApi } from "../api/authApi";
import {
  ApiError,
  getErrorMessage,
  registerSessionInvalidatedHandler,
  TransportError,
} from "../api/httpClient";
import { clearAccessToken, setAccessToken } from "./tokenStore";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // status: "bootstrapping" | "authenticated" | "unauthenticated" | "error"
  const [status, setStatus] = useState("bootstrapping");
  const [user, setUser] = useState(null);
  const [bootstrapError, setBootstrapError] = useState(null);

  const clearSessionState = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setBootstrapError(null);
    setStatus("unauthenticated");
  }, []);

  useEffect(() => {
    return registerSessionInvalidatedHandler(() => {
      setUser(null);
      setBootstrapError(null);
      setStatus("unauthenticated");
    });
  }, []);

  const restoreSession = useCallback(async (isActive = () => true) => {
    setStatus("bootstrapping");
    setBootstrapError(null);

    try {
      await authApi.refresh();
      const profileRes = await authApi.getProfile();
      if (!isActive()) return;

      setUser(profileRes?.user || null);
      setStatus(profileRes?.user ? "authenticated" : "unauthenticated");
    } catch (error) {
      if (!isActive()) return;

      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 404)
      ) {
        clearAccessToken();
        setUser(null);
        setStatus("unauthenticated");
        return;
      }

      if (error instanceof TransportError || (error instanceof ApiError && error.status >= 500)) {
        clearAccessToken();
        setUser(null);
        setBootstrapError(getErrorMessage(error));
        setStatus("error");
        return;
      }

      clearAccessToken();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    let active = true;
    restoreSession(() => active);
    return () => {
      active = false;
    };
  }, [restoreSession]);

  const login = useCallback(async ({ email, password }) => {
    const res = await authApi.login({ email, password });
    setAccessToken(res.accessToken);

    try {
      const profileRes = await authApi.getProfile();
      setUser(profileRes?.user || res.user);
    } catch {
      setUser(res.user);
    }

    setBootstrapError(null);
    setStatus("authenticated");
    return res;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    return authApi.register({ name, email, password });
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const logoutAll = useCallback(async () => {
    await authApi.logoutAll();
    clearSessionState();
  }, [clearSessionState]);

  const refreshProfile = useCallback(async () => {
    const profileRes = await authApi.getProfile();
    if (profileRes?.user) {
      setUser(profileRes.user);
    }
    return profileRes?.user || null;
  }, []);

  const updateUserProfileImage = useCallback((profileImage) => {
    setUser((prev) => (prev ? { ...prev, profileImage } : prev));
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      bootstrapError,
      isAuthenticated: status === "authenticated" && Boolean(user),
      retryBootstrap: () => restoreSession(() => true),
      login,
      register,
      logout,
      logoutAll,
      refreshProfile,
      updateUserProfileImage,
    }),
    [
      status,
      user,
      bootstrapError,
      restoreSession,
      login,
      register,
      logout,
      logoutAll,
      refreshProfile,
      updateUserProfileImage,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
