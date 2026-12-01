/** What a ring push needs to know about a call. */
export interface RingTarget {
  callId: string;
  code: string;
  type: "audio" | "video";
  callerId: string;
  calleeId: string;
  /** When ringing gives up; a ring push is useless after this. */
  ringExpiresAt: Date;
}

/**
 * Rings and stops ringing the callee's phones. Implementations never reject: a failed push is
 * logged and the call goes on (open apps still see every change through Realtime).
 */
export interface Ringer {
  ring(call: RingTarget): Promise<void>;
  /** Stops ringing on the callee's devices, except the one that answered. */
  stop(call: RingTarget, options?: { exceptDevice?: string }): Promise<void>;
}

/** Until Apple and Google push are set up: open apps and browsers learn from Realtime only. */
export const realtimeOnlyRinger: Ringer = {
  ring: () => Promise.resolve(),
  stop: () => Promise.resolve(),
};
