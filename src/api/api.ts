import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";

//const BASE = "http://192.192.16.200:4000/api";
const BASE = "http://10.175.78.145:4000/api";
//const BASE = "https://edmilk.com/app/api";
console.log("connect to backend");
export const API = axios.create({ baseURL: BASE });

// request interceptor to add token
API.interceptors.request.use(async (config) => {
  let token = await AsyncStorage.getItem("token");
  // console.log("Raw token from storage:", token);

  if (token && config.headers) {
    // Clean token: remove JSON quotes if present (for backward compatibility)
    if (token.startsWith('"') && token.endsWith('"')) {
      token = JSON.parse(token);
    }
    //console.log("Cleaned token to send:", token?.substring(0, 20) + "...");
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    console.warn("No token available in AsyncStorage");
  }
  return config;
});
async function send(data: {
  endpoint: string;
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  payload: any;
}) {
  const { endpoint, payload, method = "POST" } = data;

  if (!endpoint) {
    throw new Error("API.send: endpoint is required");
  }
  try {
    const response = await API.request({
      url: endpoint,
      method,
      data: payload,
    });

    return response.data;
  } catch (error) {
    console.log("API.send error:", endpoint, (error as Error)?.message);
    throw error;
  }
}
export default {
  send,
};
