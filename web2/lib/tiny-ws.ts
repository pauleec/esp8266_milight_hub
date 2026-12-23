// Lightweight native WebSocket hook shim replacing react-use-websocket for ESP32 Flash < 88%
import { useEffect, useRef, useState } from "react";

export enum ReadyState {
  UNINSTANTIATED = -1,
  CONNECTING = 0,
  OPEN = 1,
  CLOSING = 2,
  CLOSED = 3,
}

export default function useWebSocket(url: string | null, opts: any = {}) {
  const [lastJsonMessage, setLastJsonMessage] = useState<any>(null);
  const [readyState, setReadyState] = useState<ReadyState>(ReadyState.CLOSED);
  const wsRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<any>(null);
  const aliveRef = useRef<boolean>(true);
  const interval = Number(opts?.reconnectInterval || 2000);

  useEffect(() => {
    aliveRef.current = true;
    if (!url || typeof WebSocket === "undefined") return;
    const connect = () => {
      if (!aliveRef.current) return;
      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;
        setReadyState(ReadyState.CONNECTING);
        ws.onopen = () => { if (aliveRef.current) setReadyState(ReadyState.OPEN); };
        ws.onmessage = (ev) => {
          if (!aliveRef.current) return;
          try { setLastJsonMessage(JSON.parse(ev.data)); } catch { /* ignore non-JSON */ }
        };
        ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
        ws.onclose = () => {
          if (!aliveRef.current) return;
          setReadyState(ReadyState.CLOSED);
          if (opts?.shouldReconnect ? opts.shouldReconnect() : true) {
            timerRef.current = setTimeout(connect, interval);
          }
        };
      } catch {
        timerRef.current = setTimeout(connect, interval);
      }
    };
    connect();
    return () => {
      aliveRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (wsRef.current) { try { wsRef.current.close(); } catch { /* ignore */ } wsRef.current = null; }
    };
  }, [url]);

  return { lastJsonMessage, readyState };
}
