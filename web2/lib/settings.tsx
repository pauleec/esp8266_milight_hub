import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import { z } from "zod";
import { api, schemas } from "@/api";
import { useLightState } from "./light-state";

type Settings = z.infer<typeof schemas.Settings>;
type About = z.infer<typeof schemas.About>;

interface SettingsContextType {
  isLoading: boolean;
  settings: Settings | null;

  about: About | null;
  isLoadingAbout: boolean;
  updateSettings: (newSettings: Partial<Settings>) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  reloadAbout: () => Promise<About | null>;
}

const SettingsContext = createContext<SettingsContextType | null>(null);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { lightStates } = useLightState();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [about, setAbout] = useState<About | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingAbout, setIsLoadingAbout] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const aboutReqRef = useRef<Promise<About | null> | null>(null);

  const reloadAbout = useCallback(async (): Promise<About | null> => {
    if (aboutReqRef.current) return aboutReqRef.current;
    setIsLoadingAbout(true);
    const p = api
      .getAbout()
      .then((data) => {
        if (data && typeof data === "object") setAbout(data);
        return data;
      })
      .catch(() => null)
      .finally(() => {
        aboutReqRef.current = null;
        setIsLoadingAbout(false);
      });
    aboutReqRef.current = p;
    return p;
  }, []);

  useEffect(() => {
    // Initialize theme from localStorage or system preference
    const savedTheme = localStorage.getItem("theme");
    const prefersDarkMode = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const initialTheme = savedTheme
      ? savedTheme
      : prefersDarkMode
      ? "dark"
      : "light";

    setTheme(initialTheme as "light" | "dark");
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [nextSettings] = await Promise.all([
          api.getSettings().catch(() => null),
          reloadAbout(),
        ]);
        if (nextSettings && typeof nextSettings === "object") {
          setSettings(nextSettings);
        }
      } catch {
        // Keep UI alive if initial fetch is aborted or transiently offline
      } finally {
        setIsLoading(false);
      }
    };

    // Force serial fetching of /gateways => /settings => /about
    if (!lightStates.isLoading && isLoading) {
      fetchData();
    }
  }, [lightStates.isLoading, isLoading, reloadAbout]);

  const updateSettings = (newSettings: Partial<Settings>) => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);
    api.putSettings(updatedSettings).catch(() => {});
  };

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
  };

  useEffect(() => {
    if (theme === "dark") {
      document.body.className = "dark";
    } else {
      document.body.className = "";
    }
  }, [theme]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        about,
        updateSettings,
        isLoading,
        isLoadingAbout,
        theme,
        toggleTheme,
        reloadAbout,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

// Create a custom hook to use the SettingsContext
export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
