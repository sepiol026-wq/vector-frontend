// Only return names from this fixed list. A QR preview must never reflect raw headers.
export function parseAgent(ua: string | null) {
  const text = ua ?? "";
  const device = /iPhone/i.test(text) ? "iPhone" : /iPad/i.test(text) ? "iPad"
    : /Android/i.test(text) ? "Android" : /Macintosh|Mac OS/i.test(text) ? "Mac"
    : /Windows/i.test(text) ? "Windows" : /Linux/i.test(text) ? "Linux" : "";
  const browser = /Telegram/i.test(text) ? "Telegram" : /Edg(?:A|iOS)?\//i.test(text) ? "Edge"
    : /OPR\//i.test(text) ? "Opera" : /SamsungBrowser/i.test(text) ? "Samsung Internet"
    : /(?:Chrome|CriOS)\//i.test(text) ? "Chrome" : /(?:Firefox|FxiOS)\//i.test(text) ? "Firefox"
    : /Safari\//i.test(text) ? "Safari" : "";
  return { device, browser, small: !device && !browser };
}
