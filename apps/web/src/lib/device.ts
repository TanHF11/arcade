const KEY = "arcade.device.id";

/** 稳定的设备 id，用于云存档冲突排查。 */
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(KEY);
    if (existing !== null && existing.length > 0) {
      return existing;
    }
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return "unknown";
  }
}
