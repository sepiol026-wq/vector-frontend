export function telegramProfileUrl(username?: string | null, telegramId?: string | null): string | null {
  const handle = username?.trim().replace(/^@+/, "");
  if (handle && /^[A-Za-z0-9_]{3,64}$/.test(handle)) {
    return `https://t.me/${handle}`;
  }
  const id = telegramId?.trim();
  if (id && /^\d{1,20}$/.test(id)) {
    return `tg://user?id=${id}`;
  }
  return null;
}
