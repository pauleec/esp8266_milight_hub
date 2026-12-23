// Lightweight fetch-backed @zodios/core shim for ESP32 Flash < 88%
export function makeApi(endpoints: any[]) {
  return endpoints || [];
}

export class Zodios {
  private baseUrl: string;
  constructor(baseUrlOrEndpoints: any, maybeEndpoints?: any, _options?: any) {
    const hasBase = typeof baseUrlOrEndpoints === "string";
    this.baseUrl = hasBase ? baseUrlOrEndpoints.replace(/\/+$/, "") : "";
    const endpoints: any[] = hasBase ? (maybeEndpoints || []) : (baseUrlOrEndpoints || []);
    for (const ep of endpoints) {
      if (!ep || !ep.alias) continue;
      (this as any)[ep.alias] = async (arg1?: any, arg2?: any) => {
        const method = String(ep.method || "get").toUpperCase();
        const isBodyMethod = method === "POST" || method === "PUT" || method === "PATCH";
        const bodyData = isBodyMethod ? arg1 : undefined;
        const cfg = (isBodyMethod ? arg2 : (arg2 !== undefined ? arg2 : arg1)) || {};
        let p = String(ep.path || "");
        if (cfg.params) {
          for (const [k, v] of Object.entries(cfg.params)) {
            p = p.replace(`:${k}`, encodeURIComponent(String(v)));
          }
        }
        let url = this.baseUrl + p;
        if (cfg.queries) {
          const qs = new URLSearchParams();
          for (const [k, v] of Object.entries(cfg.queries)) {
            if (v !== undefined && v !== null) qs.append(k, String(v));
          }
          const s = qs.toString();
          if (s) url += (url.includes("?") ? "&" : "?") + s;
        }
        const init: RequestInit = { method, headers: { ...(cfg.headers || {}) } };
        if (bodyData !== undefined && isBodyMethod) {
          if (ep.requestFormat === "form-data") {
            const fd = new FormData();
            if (bodyData && typeof bodyData === "object") {
              for (const [k, v] of Object.entries(bodyData)) {
                if (v !== undefined && v !== null) fd.append(k, v as any);
              }
            }
            init.body = fd;
          } else {
            (init.headers as Record<string, string>)["Content-Type"] = "application/json";
            init.body = JSON.stringify(bodyData);
          }
        }
        const res = await fetch(url, init);
        if (!res.ok) {
          const err: any = new Error(`HTTP ${res.status} ${url}`);
          err.response = { status: res.status };
          throw err;
        }
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) return res.json();
        const txt = await res.text();
        try { return txt ? JSON.parse(txt) : undefined; } catch { return txt; }
      };
    }
  }
}
export type ZodiosOptions = any;
