export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Timed out after ${String(ms)}ms`);
    this.name = "TimeoutError";
  }
}

/** Resolves like `promise`, or rejects with TimeoutError after `ms`. */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new TimeoutError(ms));
    }, ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
