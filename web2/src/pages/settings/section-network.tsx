import * as React from "react";
import { NavChildProps } from "@/components/ui/sidebar-pill-nav";
import { FieldSection, FieldSections } from "./form-components";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

export const NetworkSettings: React.FC<NavChildProps<"network">> = () => {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const { settings } = useSettings();
  const host = String(settings?.hostname || "miboxer-hub");
  return (
    <FieldSections>
      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.07] dark:bg-cyan-400/[0.08] p-3.5 space-y-2 text-xs">
        <div className="font-extrabold text-slate-900 dark:text-slate-50">
          {isZh ? "主机名称与安全访问" : "Hub Name & Admin Security"}
        </div>
        <p className="text-slate-600 dark:text-slate-300">
          {isZh
            ? `当前访问地址：http://${host}.local。使用引导卡片安全修改名称、管理员密码或静态 IP。`
            : `Current address: http://${host}.local. Use the guided card to safely rename your Hub, set an admin password, or assign a static IP.`}
        </p>
        <Button
          type="button"
          data-network-open-identity-wizard="1"
          onClick={() => window.dispatchEvent(new CustomEvent("mlrs-open-hub-identity"))}
          className="min-h-[44px] bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
        >
          {isZh ? "打开主机命名与安全向导" : "Launch Guided Hub Name & Security Setup"}
        </Button>
      </div>
      <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
        <summary className="min-h-[44px] flex items-center text-xs font-extrabold cursor-pointer text-slate-700 dark:text-slate-200">
          {isZh ? "高级网络与安全设置" : "Advanced Network & Security Settings"}
        </summary>
        <div className="pt-2 space-y-3">
          <FieldSection
            title="🔒 Security"
            fields={["admin_username", "admin_password"]}
            fieldTypes={{
              admin_password: "password",
            }}
          />
          <FieldSection
            title="📶 WiFi"
            fields={[
              "hostname",
              "wifi_static_ip",
              "wifi_static_ip_gateway",
              "wifi_static_ip_netmask",
              "wifi_mode",
            ]}
            fieldNames={{
              wifi_static_ip: "Static IP",
              wifi_static_ip_gateway: "Static IP Gateway",
              wifi_static_ip_netmask: "Static IP Netmask",
            }}
          />
        </div>
      </details>
    </FieldSections>
  );
};
