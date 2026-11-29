// Fire-and-forget toasts: toast("Saved") / toast("Failed", "err")
export function toast(message, kind = "ok") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("stocklens:toast", { detail: { message, kind } }));
}
