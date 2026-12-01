import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { createLiveListener } from "./elevenlabs-listen.js";

class FakeSocket extends EventEmitter {
  sent: Record<string, unknown>[] = [];
  closed = false;
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.closed = true;
    this.emit("close");
  }
  reply(message: unknown) {
    this.emit("message", Buffer.from(JSON.stringify(message)));
  }
}

function setup() {
  let clock = 0;
  const sockets: { socket: FakeSocket; url: string; headers: Record<string, string> }[] = [];
  const sentences: string[] = [];
  const errors: string[] = [];
  const listener = createLiveListener({
    apiKey: "your-api-key",
    language: "uz",
    onSentence: (t) => sentences.push(t),
    onError: (e) => errors.push(e.message),
    open: (url, headers) => {
      const socket = new FakeSocket();
      sockets.push({ socket, url, headers });
      return socket;
    },
    now: () => clock,
  });
  return {
    listener,
    sockets,
    sentences,
    errors,
    wait: (ms: number) => {
      clock += ms;
    },
  };
}

const tenMs = () => new Int16Array(160).fill(100);

describe("live listener (ElevenLabs Scribe)", () => {
  it("opens one socket for the speaker's language, with the key in a header", () => {
    const { listener, sockets } = setup();
    for (let i = 0; i < 10; i++) listener.push(tenMs());
    expect(sockets).toHaveLength(1);
    const url = new URL(sockets[0]?.url ?? "");
    expect(url.searchParams.get("language_code")).toBe("uz");
    expect(url.searchParams.get("commit_strategy")).toBe("manual");
    expect(sockets[0]?.headers).toEqual({ "xi-api-key": "your-api-key" });
  });

  it("queues audio until the socket is open, then sends 100 ms pieces and the sentence end", () => {
    const { listener, sockets } = setup();
    for (let i = 0; i < 10; i++) listener.push(tenMs());
    const socket = sockets[0]?.socket;
    expect(socket?.sent).toEqual([]);
    socket?.emit("open");
    expect(socket?.sent).toHaveLength(1);
    expect(socket?.sent[0]).toMatchObject({
      message_type: "input_audio_chunk",
      sample_rate: 16000,
    });
    listener.push(tenMs());
    listener.endSentence();
    expect(socket?.sent.at(-1)).toMatchObject({ commit: true });
  });

  it("hands over each finished sentence and ignores partials", () => {
    const { listener, sockets, sentences } = setup();
    listener.endSentence();
    const socket = sockets[0]?.socket;
    socket?.reply({ message_type: "partial_transcript", text: "Sal" });
    socket?.reply({ message_type: "committed_transcript", text: " Salom, qalaysiz? " });
    socket?.reply({ message_type: "committed_transcript", text: "  " });
    expect(sentences).toEqual(["Salom, qalaysiz?"]);
  });

  it("reports errors and reconnects after a drop, backing off while it keeps failing", () => {
    const { listener, sockets, errors, wait } = setup();
    listener.endSentence();
    sockets[0]?.socket.reply({ message_type: "auth_error" });
    expect(errors).toEqual(["Listening failed: auth_error"]);
    sockets[0]?.socket.emit("close");
    listener.endSentence();
    expect(sockets).toHaveLength(1); // waits 1 s before trying again
    wait(1000);
    listener.endSentence();
    expect(sockets).toHaveLength(2);
    sockets[1]?.socket.emit("close");
    wait(1000);
    listener.endSentence();
    expect(sockets).toHaveLength(2); // now 2 s
    wait(1000);
    listener.endSentence();
    expect(sockets).toHaveLength(3);
  });

  it("a message that isn't JSON is reported, never thrown", () => {
    const { listener, sockets, errors } = setup();
    listener.endSentence();
    expect(() => sockets[0]?.socket.emit("message", Buffer.from("<html>"))).not.toThrow();
    expect(errors).toEqual(["Listening sent a message that isn't JSON"]);
  });

  it("while the socket is down, only the last ~3 seconds of audio are kept", () => {
    const { listener, sockets } = setup();
    for (let i = 0; i < 50; i++) listener.endSentence();
    sockets[0]?.socket.emit("open");
    expect(sockets[0]?.socket.sent).toHaveLength(30);
  });
});
