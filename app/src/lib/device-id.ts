let device: string | undefined;

/**
 * This install's id (`[A-Za-z0-9._-]{1,64}`): sent when answering a call, so other phones stop
 * ringing, and when registering for push.
 */
export function deviceId(): string {
  if (device) return device;
  try {
    device = localStorage.getItem("samesay.device") ?? undefined;
  } catch {
    device = undefined;
  }
  if (!device) {
    device = `web-${crypto.randomUUID()}`;
    try {
      localStorage.setItem("samesay.device", device);
    } catch {
      // Private mode: a new id per launch is fine.
    }
  }
  return device;
}
