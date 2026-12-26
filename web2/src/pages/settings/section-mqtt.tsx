import * as React from "react";
import { NavChildProps } from "@/components/ui/sidebar-pill-nav";
import { FieldSection, FieldSections } from "./form-components";
import { FieldValues, useFormContext, useWatch } from "react-hook-form";
import { useState, useEffect } from "react";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
} from "@/components/ui/form";
import SimpleSelect from "@/components/ui/select-box";
import { api, schemas } from "@/api";
import { z } from "zod";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

type Settings = z.infer<typeof schemas.Settings>;
type SettingsKey = keyof typeof schemas.Settings.shape;

const TOPIC_PRESETS: Record<string, Partial<Settings>> = {
  Default: {
    mqtt_topic_pattern: "milight/commands/:hex_device_id/:device_type/:group_id",
    mqtt_update_topic_pattern: "milight/updates/:hex_device_id/:device_type/:group_id",
    mqtt_state_topic_pattern: "milight/state/:hex_device_id/:device_type/:group_id",
    mqtt_client_status_topic: "milight/client_status",
    simple_mqtt_client_status: true,
  },
  Custom: {},
};

const GuidedBridgeWizardCard: React.FC = () => {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);
  const { about, reloadAbout, settings } = useSettings();
  const form = useFormContext();

  const [brokerIp, setBrokerIp] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [platform, setPlatform] = useState<"ha" | "hb" | "both">("both");
  const [studioUrl, setStudioUrl] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [studioProbe, setStudioProbe] = useState<string>("");

  useEffect(() => {
    const s = form.getValues() as any;
    if (s?.mqtt_server && !brokerIp) setBrokerIp(String(s.mqtt_server));
    else if (settings?.mqtt_server && !brokerIp) setBrokerIp(String(settings.mqtt_server));
    if (s?.mqtt_username && !username) setUsername(String(s.mqtt_username));
    if (s?.mqtt_password && !password) setPassword(String(s.mqtt_password));
  }, [settings]);

  const isConnected = Boolean(about?.mqtt?.connected);
  const isConfigured = Boolean(about?.mqtt?.configured);

  const handleSaveAndAutoTopics = async () => {
    const cleanServer = brokerIp.trim();
    setSaving(true);
    setStatusMsg("");
    try {
      const payload: Partial<Settings> = {
        mqtt_server: cleanServer,
        mqtt_username: username.trim(),
        mqtt_password: password,
        home_assistant_discovery_prefix: "homeassistant/",
        mqtt_topic_pattern: "milight/commands/:hex_device_id/:device_type/:group_id",
        mqtt_update_topic_pattern: "milight/updates/:hex_device_id/:device_type/:group_id",
        mqtt_state_topic_pattern: "milight/state/:hex_device_id/:device_type/:group_id",
        mqtt_client_status_topic: "milight/client_status",
        simple_mqtt_client_status: true,
      };
      await api.putSettings(payload);
      Object.entries(payload).forEach(([k, v]) => {
        form.setValue(k as SettingsKey, v as any, { shouldDirty: false });
      });
      setStatusMsg(
        cleanServer
          ? t("Saved! Standard HA / Homebridge topics auto-configured.", "已保存！已自动配置标准 HA / Homebridge 主题。")
          : t("MQTT broker cleared (standalone hub mode).", "已清空 MQTT 地址（独立主机模式）。")
      );
      setTimeout(() => { reloadAbout(); }, 900);
    } catch (e: any) {
      setStatusMsg(e?.message || t("Failed to save bridge settings.", "保存桥接设置失败。"));
    } finally {
      setSaving(false);
    }
  };

  const handleTestReachability = async () => {
    setTesting(true);
    setStudioProbe("");
    try {
      await reloadAbout();
      const target = studioUrl.trim();
      if (target) {
        const normalized = /^https?:\/\//i.test(target) ? target : `http://${target}`;
        const t0 = performance.now();
        try {
          await fetch(normalized, { mode: "no-cors" });
          const ms = Math.round(performance.now() - t0);
          setStudioProbe(t(`Studio reachable (${ms} ms)`, `Studio 可访问（${ms} ms）`));
        } catch {
          setStudioProbe(t("Could not reach Studio URL from this browser.", "当前浏览器无法访问该 Studio 地址。"));
        }
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      data-bridge-wizard="1"
      className="rounded-2xl border border-cyan-500/35 bg-white/90 dark:bg-slate-900/90 p-4 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
            {t("Guided HA / Homebridge Setup", "HA / Homebridge 零门槛桥接向导")}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {t(
              "Just enter your broker IP. Discovery & MQTT topics are configured automatically.",
              "只需填入 MQTT 地址，系统自动配置发现前缀与全部主题。"
            )}
          </p>
        </div>
        <span
          data-bridge-status-badge="1"
          className={`px-2.5 py-1 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 ${
            isConnected
              ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40"
              : isConfigured
              ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40"
              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-slate-700"
          }`}
        >
          <span>{isConnected ? "🟢" : isConfigured ? "🟠" : "⚪"}</span>
          <span>
            {isConnected
              ? t("Connected to Broker", "已连接 Broker")
              : isConfigured
              ? t("Not Connected", "未连接")
              : t("Not Configured", "未配置")}
          </span>
        </span>
      </div>

      {/* Step 1 */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-3">
        <div className="text-xs font-extrabold text-cyan-800 dark:text-cyan-200">
          {t("Step 1: Broker & Target Platform", "步骤 1：MQTT 地址与目标平台")}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ["ha", "Home Assistant"],
            ["hb", "Homebridge"],
            ["both", t("Both", "两者兼有")],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPlatform(id)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold border cursor-pointer transition ${
                platform === id
                  ? "bg-cyan-700 text-white border-cyan-700"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="space-y-1 text-xs sm:col-span-1">
            <span className="font-bold">{t("Broker IP / Host", "Broker IP / 主机名")}</span>
            <Input
              type="text"
              data-bridge-broker-ip="1"
              value={brokerIp}
              onChange={(e) => setBrokerIp(e.target.value)}
              placeholder="192.168.6.196:1883"
              className="min-h-[44px] text-base sm:text-xs font-mono"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold">{t("Username (Optional)", "用户名（可选）")}</span>
            <Input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="mqtt"
              className="min-h-[44px] text-base sm:text-xs"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold">{t("Password (Optional)", "密码（可选）")}</span>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] text-base sm:text-xs"
            />
          </label>
        </div>
        <Button
          type="button"
          data-bridge-save-btn="1"
          disabled={saving}
          onClick={handleSaveAndAutoTopics}
          className="w-full min-h-[44px] bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
        >
          {saving
            ? t("Saving & Configuring...", "正在保存并配置...")
            : t("Save & Auto-Configure Topics", "保存并自动配置标准主题")}
        </Button>
      </div>

      {/* Step 2 */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
        <div className="text-xs font-extrabold text-cyan-800 dark:text-cyan-200">
          {t("Step 2: Verify Connection & Studio Reachability", "步骤 2：测试连接与 Studio 可达性")}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 px-3 py-2">
          <span className="font-bold">{t("This Hub LAN IP:", "本机局域网 IP：")}</span>
          <code className="font-mono font-extrabold text-cyan-800 dark:text-cyan-200">
            {about?.ip_address ? `http://${about.ip_address}` : "—"}
          </code>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="text"
            value={studioUrl}
            onChange={(e) => setStudioUrl(e.target.value)}
            placeholder={
              platform === "hb"
                ? "http://192.168.6.196:8581"
                : "http://192.168.6.196:8123"
            }
            className="flex-1 min-h-[44px] text-base sm:text-xs font-mono"
          />
          <Button
            type="button"
            variant="outline"
            data-bridge-test-btn="1"
            disabled={testing}
            onClick={handleTestReachability}
            className="min-h-[44px] px-4 text-xs font-extrabold cursor-pointer"
          >
            {testing
              ? t("Testing...", "测试中...")
              : t("Test Connection & Studio", "测试连接与 Studio")}
          </Button>
        </div>
        {(statusMsg || studioProbe) && (
          <div className="text-xs font-bold space-y-1 text-emerald-800 dark:text-emerald-200">
            {statusMsg && <div>{statusMsg}</div>}
            {studioProbe && <div>{studioProbe}</div>}
          </div>
        )}
      </div>
    </div>
  );
};

const TopicFieldsSelector: React.FC<{}> = ({}) => {
  const form = useFormContext();
  const [selectedPreset, setSelectedPreset] = useState<string>("Custom");

  useEffect(() => {
    const currentFields = form.getValues();
    for (const [preset, fields] of Object.entries(TOPIC_PRESETS)) {
      if (isPresetEqual(currentFields, fields)) {
        setSelectedPreset(preset);
        break;
      }
    }
  }, []);

  const isPresetEqual = (a: FieldValues, b: Partial<Settings>) =>
    Object.keys(b).every((key) => a[key] === b[key]);

  const handlePresetChange = (value: string) => {
    setSelectedPreset(value);
    if (value !== "Custom") {
      const topicFields = TOPIC_PRESETS[value];
      for (const [key, val] of Object.entries(topicFields)) {
        form.setValue(key as SettingsKey, val as string, {
          shouldDirty: true,
          shouldValidate: true,
          shouldTouch: true,
        });
      }
      form.handleSubmit(() => {})();
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-4">
      <FormField
        control={form.control}
        name="topic_fields_preset"
        render={() => (
          <FormItem>
            <FormLabel>Preset</FormLabel>
            <FormControl>
              <SimpleSelect
                options={Object.keys(TOPIC_PRESETS).map((preset) => ({
                  label: preset,
                  value: preset,
                }))}
                value={{ label: selectedPreset, value: selectedPreset }}
                onChange={(option) =>
                  handlePresetChange(option?.value as string)
                }
              />
            </FormControl>
            <FormDescription>
              Customize the MQTT topic patterns. Use the "Default" preset for
              standard configurations.
            </FormDescription>
          </FormItem>
        )}
      />

      {selectedPreset !== "Custom" && (
        <div className="preview-fields">
          <h4 className="text-sm font-medium">Preview:</h4>
          <ul>
            {Object.entries(TOPIC_PRESETS[selectedPreset]).map(
              ([key, value]) => (
                <li key={key} className="mt-2">
                  <div>
                    <strong className="text-sm font-medium">
                      {key
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (char) => char.toUpperCase())}
                      :
                    </strong>
                  </div>
                  <div>
                    <code className="bg-muted text-sm rounded">
                      {(value as any).toString()}
                    </code>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {schemas.Settings.shape[key as SettingsKey]?.description || ""}
                  </div>
                </li>
              )
            )}
          </ul>
        </div>
      )}

      {selectedPreset === "Custom" && (
        <FieldSection
          fields={[
            "mqtt_topic_pattern",
            "mqtt_update_topic_pattern",
            "mqtt_state_topic_pattern",
            "mqtt_client_status_topic",
            "simple_mqtt_client_status",
          ]}
        />
      )}
    </div>
  );
};

export const MQTTConnectionSection: React.FC<{}> = () => {
  const { about, reloadAbout, isLoadingAbout } = useSettings();
  const [mqttServer, mqttUsername, mqttPassword] = useWatch({
    name: ["mqtt_server", "mqtt_username", "mqtt_password"],
  });
  const [hasChanged, setHasChanged] = useState(false);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    setHasChanged(true);

    const debouncedReload = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (mqttServer) {
          reloadAbout();
          setHasChanged(false);
        }
      }, 2000);
    };

    debouncedReload();

    return () => clearTimeout(timeoutId);
  }, [mqttServer, mqttUsername, mqttPassword]);

  const mqttStatus = about?.mqtt?.status ?? "Unknown";
  const isConnected = about?.mqtt?.connected;
  const isLoading = isLoadingAbout || hasChanged;

  return (
    <FieldSection
      title="MQTT Connection"
      fields={["mqtt_server", "mqtt_username", "mqtt_password"]}
      fieldTypes={{
        mqtt_password: "password",
      }}
    >
      {about?.mqtt?.configured && (
        <div className="mt-4 flex items-center">
          <span className="font-medium mr-2">MQTT Status:</span>{" "}
          {isLoading ? (
            <div className="flex items-center">
              <Spinner className="mr-2" />
              <Skeleton className="h-6 w-20 border-gray-400" />
            </div>
          ) : (
            <div className="flex items-center">
              <span className="mx-2">
                {isConnected ? (
                  <CheckCircle size={16} className="text-green-500" />
                ) : (
                  <XCircle size={16} className="text-red-500" />
                )}
              </span>
              <code>{mqttStatus}</code>
            </div>
          )}
        </div>
      )}
    </FieldSection>
  );
};

export const MQTTSettings: React.FC<NavChildProps<"mqtt">> = () => {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  return (
    <FieldSections>
      <GuidedBridgeWizardCard />
      <details
        data-advanced-mqtt-topics="1"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-3"
      >
        <summary className="min-h-[44px] flex items-center cursor-pointer text-sm font-extrabold text-slate-800 dark:text-slate-100">
          {isZh ? "高级自定义主题与频率设置" : "Advanced Custom Topics"}
        </summary>
        <div className="pt-3 space-y-4">
          <MQTTConnectionSection />
          <FieldSection title="MQTT Topics" fields={[]}>
            <TopicFieldsSelector />
          </FieldSection>
          <FieldSection
            title="Home Assistant MQTT Discovery"
            fields={["home_assistant_discovery_prefix"]}
          />
          <FieldSection
            title="Advanced"
            fields={["mqtt_state_rate_limit", "mqtt_debounce_delay", "mqtt_retain"]}
          />
        </div>
      </details>
    </FieldSections>
  );
};
