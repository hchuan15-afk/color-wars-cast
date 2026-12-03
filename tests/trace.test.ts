// @vitest-environment node
// traceLine() with a fake Langfuse: no keys, no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

type Body = Record<string, unknown>;
const sent: Body[] = [];
let attrs: Body = {};

vi.mock("@langfuse/tracing", async (original) => ({
  ...(await original<typeof import("@langfuse/tracing")>()),
  propagateAttributes: <T>(params: Body, fn: () => T): T => {
    const before = attrs;
    attrs = { ...attrs, ...params };
    try {
      return fn();
    } finally {
      attrs = before;
    }
  },
  startObservation: (name: string, body: Body, opts: Body) => {
    const record: Body = { name, ...body, ...opts, trace: { ...attrs } };
    sent.push(record);
    return { end: (at: Date) => void (record.endTime = at) };
  },
}));

const { traceLine } = await import("@/lib/cast/trace");

function line(broadcastId: string, n: number): TracedLine {
  return {
    broadcastId,
    gameId: "g7",
    line: n,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Ada and Bo.",
    transcript: "What a swing!",
    usage: {},
    sentAt: "2026-12-01T10:00:00.000Z",
    firstAudioAt: "2026-12-01T10:00:00.700Z",
    endedAt: "2026-12-01T10:00:05.000Z",
    latencyMs: 700,
    audioSeconds: 4.3,
    model: "gemini-3.8-live",
    voice: "Puck",
    persona: "Dash",
    tokens: {
      input: 500,
      output: 120,
      total: 620,
      input_text: 300,
      input_audio: 200,
      output_text: 0,
      output_audio: 120,
      thoughts: 0,
    },
    cost: { input: 0.001, output: 0.002, total: 0.003 },
  };
}

describe("traceLine", () => {
  beforeEach(() => {
    sent.length = 0;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing without Langfuse keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line("b1", 2));
    expect(sent).toHaveLength(0);
  });

  it("sends one generation per line, one trace and session per broadcast", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    await traceLine(line("b1", 2));
    await traceLine(line("b1", 3));
    await traceLine(line("b2", 2));
    expect(sent).toHaveLength(3);
    const g = sent[0];
    expect(g).toMatchObject({
      name: "commentary-line",
      asType: "generation",
      model: "gemini-3.8-live",
      input: "[HUGE MOMENT, go wild] Ada and Bo.",
      output: "What a swing!",
      usageDetails: { input: 500, output: 120, total: 620 },
      costDetails: { total: 0.003 },
      metadata: {
        gameId: "g7",
        line: 2,
        energy: "HUGE",
        persona: "Dash",
        voice: "Puck",
        latencyMs: 700,
        audioSeconds: 4.3,
      },
      trace: { sessionId: "b1", traceName: "broadcast" },
    });
    expect(
      (g.completionStartTime as Date).getTime() -
        (g.startTime as Date).getTime(),
    ).toBe(700);
    expect((g.endTime as Date).toISOString()).toBe("2026-12-01T10:00:05.000Z");
    const traceId = (b: Body) =>
      (b.parentSpanContext as { traceId: string }).traceId;
    expect(traceId(sent[1])).toBe(traceId(sent[0]));
    expect(traceId(sent[2])).not.toBe(traceId(sent[0]));
  });

  it("leaves out the first-audio time when no audio came", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    await traceLine({ ...line("b3", 2), firstAudioAt: null, latencyMs: null });
    expect(sent[0].completionStartTime).toBeUndefined();
  });
});
