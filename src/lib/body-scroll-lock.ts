let activeScrollLocks = 0;
let originalBodyOverflow = "";

/**
 * Reference-counted document.body scroll lock safe for nested overlays
 * (e.g. GlassModal opened inside the Fullscreen Sandbox Simulator).
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }

  if (activeScrollLocks === 0) {
    originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  activeScrollLocks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeScrollLocks = Math.max(0, activeScrollLocks - 1);
    if (activeScrollLocks === 0) {
      document.body.style.overflow = originalBodyOverflow;
    }
  };
}
