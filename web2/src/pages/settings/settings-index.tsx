import * as React from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  NavItem,
  SidebarPillNav,
} from "@/components/ui/sidebar-pill-nav";
import { api, schemas } from "@/api";
import { useEffect, useState, useCallback, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { MQTTSettings } from "./section-mqtt";
import { HardwareSettings } from "./section-hardware";
import { NetworkSettings } from "./section-network";
import { SystemSettings } from "./section-system";
import { AboutHubSection } from "./section-about";
import { PacketMessageDisplay } from "../sniffer";
import { RadioSettings } from "./section-radio";
import { StateSettings } from "./section-state";
import { UDPSettings } from "./section-udp";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";

function RfDiagnosticsSection(_props: { navId: string }) {
  return <PacketMessageDisplay />;
}

function debounce<T extends (...args: any[]) => any>(fn: T, wait: number): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

type Settings = z.infer<typeof schemas.Settings>;

const VALID_TABS = ["about", "network", "hardware", "mqtt", "radio", "rf", "state", "udp", "system"] as const;
type SettingsTabId = (typeof VALID_TABS)[number];

function parseTabFromHash(): SettingsTabId {
  if (typeof window === "undefined") return "network";
  const raw = window.location.hash || "";
  const qi = raw.indexOf("?");
  if (qi < 0) return "network";
  const params = new URLSearchParams(raw.slice(qi + 1));
  const t = (params.get("tab") || "").toLowerCase();
  if ((VALID_TABS as readonly string[]).includes(t)) return t as SettingsTabId;
  return "network";
}

class SettingsErrorBoundary extends React.Component<
  { children: React.ReactNode; isZh: boolean },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; isZh: boolean }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unknown rendering error" };
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    const isZh = this.props.isZh;
    return (
      <div
        data-settings-error-boundary="1"
        className="rounded-2xl border border-amber-500/45 bg-white/90 dark:bg-slate-900/90 p-5 space-y-3 text-slate-900 dark:text-slate-100"
      >
        <h2 className="text-lg font-extrabold">
          {isZh ? "设置页面加载异常" : "Settings view hit an unexpected error"}
        </h2>
        <p className="text-sm font-mono text-slate-600 dark:text-slate-300 break-words">
          {this.state.message}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              window.location.hash = "#/settings?tab=about";
            }}
          >
            {isZh ? "打开关于与状态" : "Open About & Hub Health"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              window.location.hash = "#/dashboard";
            }}
          >
            {isZh ? "返回首页" : "Back to Lights"}
          </Button>
        </div>
      </div>
    );
  }
}

export default function SettingsPage() {
  const { settings, about, isLoading, updateSettings } = useSettings();
  const { lang } = useI18n();
  const { toast } = useToast();
  const isZh = lang === "zh-CN";
  const [activeTabFromHash, setActiveTabFromHash] = useState<SettingsTabId>(() => parseTabFromHash());
  const [savingExplicit, setSavingExplicit] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const lastSentRef = React.useRef<Record<string, any>>({});

  const settingsNavItems: NavItem[] = useMemo(
    () => [
      { title: isZh ? "关于与状态" : "About", id: "about" },
      { title: isZh ? "网络" : "Network", id: "network" },
      { title: isZh ? "硬件引脚" : "Hardware", id: "hardware" },
      { title: "MQTT", id: "mqtt" },
      { title: isZh ? "射频参数" : "Radio", id: "radio" },
      { title: isZh ? "射频诊断" : "RF Diagnostics", id: "rf" },
      { title: isZh ? "状态缓存" : "State", id: "state" },
      { title: "UDP", id: "udp" },
      { title: isZh ? "系统与备份" : "System", id: "system" },
    ],
    [isZh]
  );

  useEffect(() => {
    const onHash = () => setActiveTabFromHash(parseTabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const handleTabChange = useCallback((id: string) => {
    const next = (VALID_TABS as readonly string[]).includes(id) ? (id as SettingsTabId) : "network";
    setActiveTabFromHash(next);
    const targetHash = `#/settings?tab=${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  const form = useForm<Settings>({
    resolver: zodResolver(schemas.Settings),
    defaultValues: {} as Settings,
    mode: "onBlur",
  });

  const debouncedOnSubmit = useCallback(
    debounce(() => {
      const vals: any = form.getValues();
      const update: Partial<Settings> = {};
      for (const field of Object.keys(schemas.Settings.shape) as (keyof Settings)[]) {
        if (JSON.stringify(vals[field]) !== JSON.stringify(lastSentRef.current[field])) {
          (update as any)[field] = vals[field];
        }
      }
      if (Object.keys(update).length > 0) {
        lastSentRef.current = { ...lastSentRef.current, ...update };
        api.putSettings(update).then(() => {
          updateSettings(update);
        }).catch(() => {});
      }
    }, 300),
    [form, updateSettings]
  );

  useEffect(() => {
    const subscription = form.watch((_value, { name }) => {
      if (!name || !(name in schemas.Settings.shape)) return;
      debouncedOnSubmit();
    });
    return () => subscription.unsubscribe();
  }, [form, debouncedOnSubmit]);

  useEffect(() => {
    if (settings) {
      const a: any = about || {};
      const next: any = { ...settings };
      if (a.pan211) {
        if (next.pan211_csn_pin === undefined) next.pan211_csn_pin = a.pan211.csn_pin ?? 5;
        if (next.pan211_sck_pin === undefined) next.pan211_sck_pin = a.pan211.sck_pin ?? 18;
        if (next.pan211_data_pin === undefined) next.pan211_data_pin = a.pan211.data_pin ?? 23;
      }
      if (a.pan211_r2) {
        if (next.pan211_r2_csn_pin === undefined) next.pan211_r2_csn_pin = a.pan211_r2.csn_pin ?? 27;
        if (next.pan211_r2_sck_pin === undefined) next.pan211_r2_sck_pin = a.pan211_r2.sck_pin ?? 14;
        if (next.pan211_r2_data_pin === undefined) next.pan211_r2_data_pin = a.pan211_r2.data_pin ?? 13;
      }
      const differsFromSent = Object.keys(next).some(
        (k) => JSON.stringify(next[k]) !== JSON.stringify(lastSentRef.current[k])
      );
      if (Object.keys(lastSentRef.current).length === 0 || differsFromSent) {
        lastSentRef.current = { ...next };
        form.reset(next);
      }
    }
  }, [settings, form]);

  const SAVE_TABS = new Set<SettingsTabId>(["network", "hardware", "mqtt", "radio", "state", "udp"]);
  const handleExplicitSave = async () => {
    setSavingExplicit(true);
    try {
      const vals: any = form.getValues();
      const dirty: Partial<Settings> = {};
      for (const field of Object.keys(schemas.Settings.shape) as (keyof Settings)[]) {
        if (JSON.stringify(vals[field]) !== JSON.stringify(lastSentRef.current[field])) {
          (dirty as any)[field] = vals[field];
        }
      }
      const payload = Object.keys(dirty).length > 0 ? dirty : vals;
      await api.putSettings(payload);
      lastSentRef.current = { ...vals };
      updateSettings(payload);
      form.reset(vals);
      setSavedFlash(true);
      toast({ title: isZh ? "已保存 ✓" : "Saved ✓", description: isZh ? "设置已写入设备。" : "Settings saved to hub." });
      window.setTimeout(() => setSavedFlash(false), 2200);
    } catch {
      toast({ title: isZh ? "保存失败" : "Save failed", variant: "destructive" });
    } finally {
      setSavingExplicit(false);
    }
  };

  return (
    <SettingsErrorBoundary isZh={isZh}>
      <div className="w-full rounded-[22px] border border-white/65 dark:border-cyan-400/22 bg-white/82 dark:bg-slate-950/78 backdrop-blur-xl p-3 sm:p-5 shadow-sm overflow-x-hidden">
        {isLoading ? (
          <div className="flex flex-col lg:flex-row gap-4 min-h-[320px]">
            <div className="w-full lg:w-52 shrink-0">
              <Skeleton className="w-full h-12 lg:h-72 rounded-xl" />
            </div>
            <div className="flex-1 flex flex-col space-y-4">
              <Skeleton className="w-full h-10 rounded-xl" />
              <Skeleton className="w-full h-24 rounded-xl" />
              <Skeleton className="w-full h-24 rounded-xl" />
            </div>
          </div>
        ) : (
          <FormProvider {...form}>
            <form
              onBlur={debouncedOnSubmit}
              onSubmit={(e) => {
                e.preventDefault();
                handleExplicitSave();
              }}
            >
              <SidebarPillNav
                items={settingsNavItems}
                defaultActiveId={activeTabFromHash}
                onTabChange={handleTabChange}
              >
                <AboutHubSection navId="about" />
                <NetworkSettings navId="network" />
                <HardwareSettings navId="hardware" />
                <MQTTSettings navId="mqtt" />
                <RadioSettings navId="radio" />
                <RfDiagnosticsSection navId="rf" />
                <StateSettings navId="state" />
                <UDPSettings navId="udp" />
                <SystemSettings navId="system" />
              </SidebarPillNav>
              {SAVE_TABS.has(activeTabFromHash) && (
                <div className="sticky bottom-0 z-20 mt-5 -mx-3 sm:-mx-5 px-3 sm:px-5 py-3 border-t border-cyan-500/20 bg-white/92 dark:bg-slate-950/92 backdrop-blur-md flex items-center justify-end gap-2.5">
                  {savedFlash && (
                    <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                      {isZh ? "已保存 ✓" : "Saved ✓"}
                    </span>
                  )}
                  <Button
                    type="button"
                    data-settings-save-btn="1"
                    disabled={savingExplicit}
                    onClick={handleExplicitSave}
                    className="min-h-[42px] px-5 rounded-xl !bg-cyan-700 hover:!bg-cyan-800 !text-white font-extrabold cursor-pointer"
                  >
                    {savingExplicit ? (isZh ? "保存中..." : "Saving...") : (isZh ? "保存更改" : "Save Changes")}
                  </Button>
                </div>
              )}
            </form>
          </FormProvider>
        )}
      </div>
    </SettingsErrorBoundary>
  );
}
