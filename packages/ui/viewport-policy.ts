type Viewport = { width: number | "device-width"; initialScale: number | undefined };
export type LayoutMode = "desktop" | "mobile";
export const DESKTOP_WIDTH = 1440;
export const VIEWPORT_CONTENT = {
  desktop: `width=${DESKTOP_WIDTH}`,
  mobile: "width=device-width, initial-scale=1",
} as const;

// Safari on iOS/iPadOS uses the macOS UA for desktop-class requests.
// Never use the UA for identity or authorization; this is presentation only.
export function isDesktopSafari(userAgent: string): boolean {
  return /Macintosh/i.test(userAgent)
    && /Version\/[\d.]+.*Safari\//i.test(userAgent)
    && !/Mobile\/|Chrome\/|Chromium\/|CriOS\/|Edg\//i.test(userAgent);
}

export function nativeLayout(userAgent: string): LayoutMode {
  return isDesktopSafari(userAgent) ? "desktop" : "mobile";
}

export function resolveLayout(
  userAgent: string,
  previous: string | null,
): LayoutMode {
  const native = nativeLayout(userAgent);
  // A change of Safari's native request invalidates a prior manual override.
  if (previous === native + ":desktop") return "desktop";
  if (previous === native + ":mobile") return "mobile";
  return native;
}

export function viewportForUserAgent(userAgent: string): Viewport {
  // Explicit undefined clears Vinext's default initial scale; Safari fits the PC page.
  return nativeLayout(userAgent) === "desktop"
    ? { width: DESKTOP_WIDTH, initialScale: undefined }
    : { width: "device-width", initialScale: 1 };
}
