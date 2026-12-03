// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const opening = (s: string) =>
  s
    .replace(/^\[[^\]]*\]\s*/, "")
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");
const SPOILER = /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i;

/** Every update the app would send for a game, one every `step` turns. */
function broadcast(step: number) {
  const game = sampleGameData();
  const last = game.turns.length - 1;
  const out = [describeUpdate(pregameUpdate(game), stateAt(game, 0))];
  let from = 0;
  let line = 2;
  for (let to = 0; to < last; to += step) {
    out.push(
      describeUpdate(summarizeSince(game, from, to, line), stateAt(game, to)),
    );
    from = to;
    line++;
  }
  out.push(
    describeUpdate(summarizeSince(game, from, last, line), stateAt(game, last)),
  );
  out.push(describeUpdate(postgameUpdate(game, line + 1), stateAt(game, last)));
  return { game, out };
}

describe("describeUpdate", () => {
  it("follows the rules on every line of a real game", () => {
    const { game, out } = broadcast(70);
    const tags = Object.values(ENERGY_TAGS);
    out.forEach((text, i) => {
      expect(tags.some((t) => text.startsWith(t + " "))).toBe(true);
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
      expect(text).toContain(game.red);
      expect(text).toContain(game.blue);
      if (i > 0) expect(opening(text)).not.toBe(opening(out[i - 1]));
      if (i < out.length - 2) expect(text).not.toMatch(SPOILER);
    });
  });

  it("gives the records before the game, and no score", () => {
    const game = fakeGame([[5, 5]]);
    game.stakes = {
      red: { rank: 2, points: 30, w: 10, d: 0, l: 3 },
      blue: { rank: 7, points: 12, w: 4, d: 0, l: 9 },
    };
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("10-0-3");
    expect(text).toContain("4-0-9");
    expect(text).toContain("higher seed");
  });

  it("names the winner in the final and the wrap-up", () => {
    const game = fakeGame(
      Array.from({ length: 60 }, (_, i) => [5 + i, 5]),
      { winner: "red" },
    );
    const final = describeUpdate(
      summarizeSince(game, 50, 59, 6),
      stateAt(game, 59),
    );
    expect(final).toMatch(/Ada (wins|beats)/);
    expect(final).toContain("64");
    const wrap = describeUpdate(postgameUpdate(game, 7), stateAt(game, 59));
    expect(wrap).toMatch(/Ada (won|beats)/);
  });

  it("tells a story from the running stats when nothing is new", () => {
    const game = fakeGame(Array.from({ length: 101 }, (_, i) => [5 + i, 5]));
    const update = summarizeSince(game, 99, 99, 4);
    const text = describeUpdate(update, stateAt(game, 99));
    expect(text.startsWith(ENERGY_TAGS.CALM)).toBe(true);
    expect(text).toMatch(
      /has not added|momentum|Longest lead|painted|lead has changed/,
    );
    expect(text).not.toMatch(/adds 0/);
  });
});
