import { I18nProvider } from "@/lib/i18n";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MainNav } from "@/components/ui/main-nav";
import "./index.css";
import { Dashboard } from "./pages/dashboard";
import { NotFound } from "./pages/not-found";
import SettingsPage from "./pages/settings/settings-index";
import { Toaster } from "@/components/ui/toaster";
import { WebSocketProvider } from "@/lib/websocket";
import SnifferPage from "./pages/sniffer";
import RemotesPage from "./pages/remotes";
import { SettingsProvider } from "@/lib/settings";
import { LightProvider } from "@/lib/light-state";

const PAGES = {
  "/dashboard": Dashboard,
  "/not-found": NotFound,
  "/settings": SettingsPage,
  "/sniffer": SnifferPage,
  "/remotes": RemotesPage,
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<keyof typeof PAGES | null>(
    null
  );

  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash.slice(1);
      if (rawHash === "/sniffer") {
        window.location.hash = "#/settings?tab=rf";
        return;
      }
      const hash = rawHash.split("?")[0];
      setCurrentPage(hash as keyof typeof PAGES);
    };

    window.addEventListener("hashchange", handleHashChange);
    handleHashChange(); // Handle initial hash

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const PageComponent = currentPage
    ? PAGES[currentPage] || PAGES["/not-found"]
    : PAGES["/dashboard"];

  return (
    <I18nProvider>
    <LightProvider>
      <SettingsProvider>
        <WebSocketProvider>
          <div className="bg-background text-foreground flex flex-col items-center justify-start">
            <div className="w-full max-w-[1680px] mx-auto px-2 sm:px-4 pb-safe-dock md:pb-6">
              <MainNav />
              <main className="flex flex-col pt-1 sm:pt-2.5">
                {PageComponent && <PageComponent />}
              </main>
              <Toaster />
            </div>
          </div>
        </WebSocketProvider>
      </SettingsProvider>
    </LightProvider>
    </I18nProvider>
  );
}

const rootElement = document.getElementById("page");
if (rootElement) {
  rootElement.innerHTML = ""; // Clear existing contents
  const root = createRoot(rootElement);
  root.render(<App />);
} else {
  console.error("Could not find element with id 'page'");
}
