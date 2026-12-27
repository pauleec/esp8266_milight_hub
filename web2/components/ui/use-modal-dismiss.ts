import { useEffect } from "react";

export function useModalDismiss(
  open: boolean,
  onClose: () => void,
  opts?: { blockDismiss?: boolean }
) {
  const blocked = Boolean(opts?.blockDismiss);
  useEffect(() => {
    if (!open || blocked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    const onHash = () => {
      onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onHash);
    };
  }, [open, onClose, blocked]);
}
