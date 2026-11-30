import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWebSpeechRecognizer, type WSEvent, type WSRecognition } from "@/lib/speech";

/** Fake browser engine. Like Chrome, onend arrives asynchronously after abort()/stop(). */
class FakeRecognition implements WSRecognition {
  static instances: FakeRecognition[] = [];
  static starts = 0;
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onresult: ((e: WSEvent) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  running = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    if (this.running) throw new Error("InvalidStateError: already started");
    this.running = true;
    FakeRecognition.starts++;
    this.onstart?.();
  }
  private end() {
    setTimeout(() => {
      this.running = false;
      this.onend?.();
    }, 50);
  }
  stop() {
    this.end();
  }
  abort() {
    this.onerror?.({ error: "aborted" });
    this.end();
  }
  /** Emit results; `finals` marks which indexes are final. */
  emit(texts: string[], finals: boolean[]) {
    const results = texts.map((t, i) => Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: finals[i] }));
    this.onresult?.({ resultIndex: 0, results } as unknown as WSEvent);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognition.instances = [];
  FakeRecognition.starts = 0;
  (globalThis as unknown as { window: unknown }).window = { webkitSpeechRecognition: FakeRecognition };
});
afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe("speech recognizer sessions (multi-turn bug fix)", () => {
  it("reuses one native instance and delivers each turn's final text exactly once", async () => {
    const r = createWebSpeechRecognizer();
    const got: string[] = [];
    for (const words of ["first turn", "second turn", "third turn"]) {
      r.start("en-IN", { onFinal: (t) => got.push(t) });
      const n = FakeRecognition.instances[0];
      n.emit([words], [true]);
      n.emit([words], [true]); // Android-style duplicate final result
      n.stop();
      await vi.advanceTimersByTimeAsync(60);
    }
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(got).toEqual(["first turn", "second turn", "third turn"]);
  });

  it("a late onend from an aborted turn never leaks into the next turn", async () => {
    const r = createWebSpeechRecognizer();
    const first = { onFinal: vi.fn(), onEnd: vi.fn() };
    const second = { onFinal: vi.fn(), onEnd: vi.fn() };
    r.start("en-IN", first);
    FakeRecognition.instances[0].emit(["stale words"], [true]);
    r.start("en-IN", second); // restart while the first session is still open
    // Never two sessions at once: the second waits for the first to really end.
    expect(FakeRecognition.starts).toBe(1);
    await vi.advanceTimersByTimeAsync(60);
    expect(FakeRecognition.starts).toBe(2);
    expect(first.onFinal).not.toHaveBeenCalled(); // aborted turn is discarded
    expect(first.onEnd).toHaveBeenCalledTimes(1);
    expect(second.onEnd).not.toHaveBeenCalled(); // still listening

    FakeRecognition.instances[0].emit(["fresh answer"], [true]);
    FakeRecognition.instances[0].stop();
    await vi.advanceTimersByTimeAsync(60);
    expect(second.onFinal).toHaveBeenCalledExactlyOnceWith("fresh answer", 0.9);
  });

  it("an empty session reports empty text (so the UI can re-prompt), not an error", async () => {
    const r = createWebSpeechRecognizer();
    const h = { onFinal: vi.fn(), onError: vi.fn() };
    r.start("kn-IN", h);
    FakeRecognition.instances[0].onerror?.({ error: "no-speech" });
    FakeRecognition.instances[0].stop();
    await vi.advanceTimersByTimeAsync(60);
    expect(h.onError).not.toHaveBeenCalled();
    expect(h.onFinal).toHaveBeenCalledWith("", null);
  });

  it("permission denial is reported once and nothing is delivered", async () => {
    const r = createWebSpeechRecognizer();
    const h = { onFinal: vi.fn(), onError: vi.fn() };
    r.start("hi-IN", h);
    FakeRecognition.instances[0].onerror?.({ error: "not-allowed" });
    FakeRecognition.instances[0].stop();
    await vi.advanceTimersByTimeAsync(60);
    expect(h.onError).toHaveBeenCalledExactlyOnceWith("not-allowed");
    expect(h.onFinal).not.toHaveBeenCalled();
  });

  it("unsupported browser reports 'unsupported'", () => {
    (globalThis as unknown as { window: unknown }).window = {};
    const h = { onFinal: vi.fn(), onError: vi.fn() };
    createWebSpeechRecognizer().start("en-IN", h);
    expect(h.onError).toHaveBeenCalledWith("unsupported");
  });
});
