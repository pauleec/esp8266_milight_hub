import { schemas } from "@/api";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from "react";
import useWebSocket, { ReadyState } from "react-use-websocket";
import { z } from "zod";

export type WebSocketMessage = z.infer<typeof schemas.WebSocketMessage>;

export interface CapturedRfFrame {
  seq: number;
  ts: number;
  deltaMs: number;
  msg: WebSocketMessage;
}

interface WebSocketContextType {
  lastMessage: WebSocketMessage;
  allMessages: WebSocketMessage[];
  capturedFrames: CapturedRfFrame[];
  paused: boolean;
  setPaused: (v: boolean) => void;
  maxFrames: number;
  setMaxFrames: (n: number) => void;
  clearCapture: () => void;
  importCapturedFrames: (frames: CapturedRfFrame[]) => void;
  wsConnected: boolean;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export const WebSocketProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { lastJsonMessage, readyState } = useWebSocket(
    `ws://${window.location.hostname}:81`,
    {
      share: true,
      shouldReconnect: () => true,
      reconnectAttempts: 9999,
      reconnectInterval: 2000,
    }
  );

  const [capturedFrames, setCapturedFrames] = useState<CapturedRfFrame[]>([]);
  const [paused, setPaused] = useState<boolean>(false);
  const [maxFrames, setMaxFrames] = useState<number>(500);
  const seqRef = useRef<number>(1);
  const lastTsRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);
  const maxRef = useRef<number>(500);

  pausedRef.current = paused;
  maxRef.current = maxFrames;

  useEffect(() => {
    if (lastJsonMessage !== null && !pausedRef.current) {
      const now = Date.now();
      const prevTs = lastTsRef.current;
      const deltaMs = prevTs > 0 ? Math.max(0, now - prevTs) : 0;
      lastTsRef.current = now;
      const entry: CapturedRfFrame = {
        seq: seqRef.current++,
        ts: now,
        deltaMs,
        msg: lastJsonMessage as WebSocketMessage,
      };
      setCapturedFrames((prev) => {
        const cap = Math.max(50, maxRef.current || 500);
        const next = prev.length >= cap ? prev.slice(prev.length - cap + 1) : prev;
        return [...next, entry];
      });
    }
  }, [lastJsonMessage]);

  const clearCapture = useCallback(() => {
    lastTsRef.current = 0;
    setCapturedFrames([]);
  }, []);

  const importCapturedFrames = useCallback((frames: CapturedRfFrame[]) => {
    if (!Array.isArray(frames) || frames.length === 0) return;
    seqRef.current = Math.max(...frames.map((f) => f.seq || 0), 0) + 1;
    lastTsRef.current = frames[frames.length - 1]?.ts || 0;
    setCapturedFrames(frames);
  }, []);

  const allMessages = capturedFrames.map((f) => f.msg);
  const lastMessage = allMessages[allMessages.length - 1];

  return (
    <WebSocketContext.Provider
      value={{
        lastMessage,
        allMessages,
        capturedFrames,
        paused,
        setPaused,
        maxFrames,
        setMaxFrames,
        clearCapture,
        importCapturedFrames,
        wsConnected: readyState === ReadyState.OPEN,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocketContext = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error(
      "useWebSocketContext must be used within a WebSocketProvider"
    );
  }
  return context;
};
