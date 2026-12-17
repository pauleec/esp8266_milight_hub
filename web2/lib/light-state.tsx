import React, { createContext, useContext, useReducer, useEffect, ReactNode } from "react";
import { z } from "zod";
import { api, schemas } from "@/api";
import { reducer } from "@/components/light/state";

type LightState = z.infer<typeof schemas.GatewayListItem>;

const GATEWAYS_CACHE_KEY = "mlrs_gateways_cache_v1";

function readCachedLights(): LightState[] {
  try {
    const raw = localStorage.getItem(GATEWAYS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface LightContextType {
  lightStates: { lights: LightState[]; isLoading: boolean };
  dispatch: React.Dispatch<any>;
}

const LightContext = createContext<LightContextType | null>(null);

export const LightProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const cached = readCachedLights();
  const [lightStates, dispatch] = useReducer(reducer, {
    lights: cached,
    isLoading: cached.length === 0,
  });

  useEffect(() => {
    let alive = true;
    const loadInitialState = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await api.getGateways();
          if (!alive) return;
          if (Array.isArray(response)) {
            dispatch({ type: "SET_LIGHTS", lights: response });
            try {
              localStorage.setItem(GATEWAYS_CACHE_KEY, JSON.stringify(response));
            } catch {
              // ignore storage quota errors
            }
            return;
          }
        } catch {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        }
      }
    };
    loadInitialState();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (lightStates.lights && lightStates.lights.length > 0) {
      try {
        localStorage.setItem(GATEWAYS_CACHE_KEY, JSON.stringify(lightStates.lights));
      } catch {
        // ignore
      }
    }
  }, [lightStates.lights]);

  return (
    <LightContext.Provider value={{ lightStates, dispatch }}>
      {children}
    </LightContext.Provider>
  );
};

export const useLightState = () => {
  const context = useContext(LightContext);
  if (!context) {
    throw new Error("useLightState must be used within a LightProvider");
  }
  return context;
};
