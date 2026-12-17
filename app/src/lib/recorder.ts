/** One recording in progress: stop gives the audio, cancel throws it away. */
export type RecordingSession = { stop: () => Promise<Blob>; cancel: () => void };

/** Records from the microphone. start() asks for permission and rejects if it's refused. */
export type Recorder = { start: () => Promise<RecordingSession> };

/** The browser said no to the microphone (or it's blocked for this page). */
export function isMicDenied(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "NotAllowedError" || error.name === "SecurityError")
  );
}

/** The real microphone via MediaRecorder (iPhone WebView, Android WebView, browsers). */
export function createBrowserRecorder(): Recorder {
  return {
    start: async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      media.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      const release = () => {
        for (const track of stream.getTracks()) track.stop();
      };
      media.start(1000);
      return {
        stop: () =>
          new Promise<Blob>((resolve) => {
            media.addEventListener(
              "stop",
              () => {
                release();
                resolve(new Blob(chunks, { type: media.mimeType || "audio/webm" }));
              },
              { once: true },
            );
            media.stop();
          }),
        cancel: () => {
          if (media.state !== "inactive") media.stop();
          release();
        },
      };
    },
  };
}

/** For tests and the mock app: a 2 KB "recording", or a refused microphone. */
export function createFakeRecorder({ denied = false }: { denied?: boolean } = {}): Recorder {
  return {
    start: () =>
      denied
        ? Promise.reject(new DOMException("Microphone refused", "NotAllowedError"))
        : Promise.resolve({
            stop: () => Promise.resolve(new Blob([new Uint8Array(2048)], { type: "audio/webm" })),
            cancel: () => undefined,
          }),
  };
}
