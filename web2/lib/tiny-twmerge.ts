// Lightweight tailwind-merge shim for ESP32 Flash < 88%
export function twMerge(...inputs: any[]): string {
  const out: string[] = [];
  for (const x of inputs) {
    if (!x) continue;
    if (typeof x === "string") out.push(x);
    else if (Array.isArray(x)) {
      const s = twMerge(...x);
      if (s) out.push(s);
    }
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}
export default twMerge;
