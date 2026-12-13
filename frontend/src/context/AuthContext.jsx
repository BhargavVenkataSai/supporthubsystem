import { createContext, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import client, { clearSession, revokeSession } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("access_token")));

  useEffect(() => {
    if (!localStorage.getItem("access_token")) return;
    const controller = new AbortController();
    client.get("/auth/me/", { signal: controller.signal })
      .then(({ data }) => setUser(data))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function login(username, password) {
    const { data } = await client.post("/auth/login/", { username, password });
    localStorage.setItem("access_token", data.access);
    localStorage.setItem("refresh_token", data.refresh);
    try {
      const { data: currentUser } = await client.get("/auth/me/");
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      clearSession();
      throw error;
    }
  }

  async function register(payload) {
    await client.post("/auth/register/", payload);
    return login(payload.username, payload.password);
  }

  function logout() {
    setUser(null);
    revokeSession().catch(() => toast.error("Signed out here. The server could not revoke the session."));
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
