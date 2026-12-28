import { useEffect, useRef } from "react";

export function useModalDismiss(
  open: boolean,
  onClose: () => void,
  opts?: { blockDismiss?: boolean }
) {
  const blocked = Boolean(opts?.blockDismiss);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const openHashRef = useRef<string>("");

  useEffect(() => {
    if (!open || blocked) return;
    openHashRef.current = typeof window !== "undefined" ? window.location.hash : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    const onRoute = () => {
      if (typeof window !== "undefined" && window.location.hash !== openHashRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("popstate", onRoute);
    };
  }, [open, blocked]);
}
