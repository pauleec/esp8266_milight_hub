// Lightweight fetch-backed axios shim for ESP32 Flash < 88%
async function req(method: string, url: string, data?: any, cfg: any = {}) {
  const init: RequestInit = { method, headers: { ...(cfg.headers || {}) } };
  if (data !== undefined) {
    if (typeof FormData !== "undefined" && data instanceof FormData) {
      init.body = data;
    } else {
      (init.headers as Record<string, string>)["Content-Type"] = "application/json";
      init.body = JSON.stringify(data);
    }
  }
  const res = await fetch((cfg.baseURL || "") + url, init);
  const ct = res.headers.get("content-type") || "";
  const out = ct.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const err: any = new Error(`Request failed with status ${res.status}`);
    err.isAxiosError = true;
    err.response = { status: res.status, data: out };
    throw err;
  }
  return { data: out, status: res.status, statusText: res.statusText, headers: res.headers, config: cfg };
}
const axios: any = (cfg: any) => req(String(cfg?.method || "GET").toUpperCase(), cfg?.url || "", cfg?.data, cfg);
axios.create = (defaults: any = {}) => {
  const inst: any = (cfg: any) => axios({ ...defaults, ...cfg });
  inst.get = (u: string, c?: any) => req("GET", u, undefined, { ...defaults, ...c });
  inst.post = (u: string, d?: any, c?: any) => req("POST", u, d, { ...defaults, ...c });
  inst.put = (u: string, d?: any, c?: any) => req("PUT", u, d, { ...defaults, ...c });
  inst.delete = (u: string, c?: any) => req("DELETE", u, undefined, { ...defaults, ...c });
  return inst;
};
axios.get = (u: string, c?: any) => req("GET", u, undefined, c);
axios.post = (u: string, d?: any, c?: any) => req("POST", u, d, c);
axios.put = (u: string, d?: any, c?: any) => req("PUT", u, d, c);
axios.delete = (u: string, c?: any) => req("DELETE", u, undefined, c);
axios.isAxiosError = (e: any) => Boolean(e && e.isAxiosError);
export default axios;
export const isAxiosError = axios.isAxiosError;
