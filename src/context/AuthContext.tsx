import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { API } from "../api/api";
import { logger } from "../utils/logger";
import { showToast } from "../utils/toastUtil";

type User = {
  id: number;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  pincode?: string;
} | null;

type AuthContextType = {
  user: User;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    password: string,
    name: string,
    mobile: string,
    email?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem("token");
        const userStr = await AsyncStorage.getItem("user");
        console.log("TOKEN:", token);
        console.log("USER:", userStr);
        logger.info("Loading user data", {
          hasToken: !!token,
          hasUser: !!userStr,
        });

        if (token && userStr) {
          setUser(JSON.parse(userStr));
        }
      } catch (error) {
        console.error("Error loading auth state:", error);
        logger.error("Error loading user data", error);

        // Clear corrupted data
        await AsyncStorage.multiRemove(["token", "user"]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      logger.info("Login attempt", { username });
      console.log("inside login of auth context");
      console.log("login called with:", username, password);
      const res = await API.post("/auth/login", { username, password });
      console.log("Login response:", res.data);
      logger.info("Login successful", { userId: res.data.user?.id });

      await AsyncStorage.setItem("user", JSON.stringify(res.data.user));
      await AsyncStorage.setItem("token", res.data.token); // Store as plain string, not JSON
      console.log(
        "Token stored successfully:",
        res.data.token?.substring(0, 20) + "...",
      );

      setUser(res.data.user);
      showToast({ type: "success", text1: "Login successful" });
    } catch (error) {
      console.error("Login error:", error);
      const errorMessage =
        error && typeof error === "object" && "message" in error
          ? (error as { message?: string }).message
          : "An unknown error occurred";
      showToast({ type: "error", text1: "Login failed", text2: errorMessage });
      logger.error("Login failed", {
        username,
        error: (error as any)?.message,
      });
      throw error;
    }
  };

  const register = async (
    name: string,
    mobile: string,
    password: string,
    email?: string,
  ) => {
    console.log("inside register of auth context");
    console.log("register called with:", name, mobile, password, email);
    const res = await API.post("/auth/register", {
      name,
      mobile,
      password,
      email,
    });
    console.log("register response:", res.data);
    // await AsyncStorage.setItem("token", res.data.token);
    // await AsyncStorage.setItem("user", JSON.stringify(res.data.user));
    // setUser(res.data.user);
    showToast({ type: "success", text1: "Registration successful" });
  };

  const logout = async () => {
    await AsyncStorage.removeItem("token");
    await AsyncStorage.removeItem("user");
    setUser(null);
    showToast({ type: "success", text1: "Logged out successfully" });
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
export async function getToken() {
  return AsyncStorage.getItem("token");
}
