// src/utils/syncQueue.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API } from "@/src/api/api";

const QUEUE_KEY = "OFFLINE_SYNC_QUEUE";

export interface QueuedRequest {
  id: string;
  method: "POST" | "PUT" | "DELETE";
  url: string;
  body?: any;
  createdAt: number;
}

/* -------------------- */
/* Queue helpers */
/* -------------------- */

export async function getQueue(): Promise<QueuedRequest[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function addToQueue(item: QueuedRequest) {
  const queue = await getQueue();
  queue.push(item);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function clearQueue() {
  await AsyncStorage.removeItem(QUEUE_KEY);
}

/* -------------------- */
/* Background sync */
/* -------------------- */

export async function processQueue(): Promise<void> {
  const queue = await getQueue();
  if (queue.length === 0) return;

  const remaining: QueuedRequest[] = [];

  for (const item of queue) {
    try {
      await API.request({
        method: item.method,
        url: item.url,
        data: item.body,
      });
    } catch (err) {
      // Stop processing on first failure
      remaining.push(item);
      break;
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
}
