// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// The rules are in specs/module-6/spec.md, section 1. Each update:
// - starts with ENERGY_TAGS[update.energy], then a space, and has no other
//   square brackets and no JSON;
// - is at most 60 words and names both players;
// - gives the score only when update.showScore is true;
// - tells the best one or two things that happened since the last update,
//   or a story from the running stats when nothing is new;
// - rotates its wording with update.line, so two lines in a row start
//   differently;
// - uses only `update` and `state`, and says who won only in the final and
//   the wrap-up.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** The most words an update may have, the tag included. */
const MAX_WORDS = 60;
/** Fewer flipped squares than this is not worth a line of its own. */
const FLIP_WORTH_SAYING = 5;

type Sentence = string;

const otherSide = (side: Side): Side => (side === "red" ? "blue" : "red");

/** One of `options`, rotated by the line number. */
function pick<T>(line: number, options: T[]): T {
  const n = options.length;
  return options[((line % n) + n) % n];
}

const plural = (n: number, word: string) =>
  `${n} ${word}${Math.abs(n) === 1 ? "" : "s"}`;

const countWords = (text: string) =>
  text.trim().split(/\s+/).filter(Boolean).length;

/** Removes square brackets and braces, so only the tag has them. */
const clean = (text: string) => text.replace(/[[\]{}]/g, "");

/** Helpers bound to this game's names. */
function names(state: LiveState) {
  const name = (side: Side) => (side === "red" ? state.red : state.blue);
  const gap = (g: number) =>
    g > 0
      ? `${state.red} up ${g}`
      : g < 0
        ? `${state.blue} up ${-g}`
        : "dead level";
  return { name, gap };
}

// ---------------------------------------------------------------------------
// Pre-game, start, final and wrap-up
// ---------------------------------------------------------------------------

function seed(name: string, color: Side, s: Standing | null): string {
  return s
    ? `${name} on ${color}, ranked number ${s.rank} at ${s.w}-${s.d}-${s.l} with ${s.points} points`
    : `${name} on ${color}`;
}

function pregame(update: LiveUpdate, state: LiveState): Sentence[] {
  const { red, blue } = state;
  const r = state.stakes.red;
  const b = state.stakes.blue;
  const intro = pick(update.line, [
    `Welcome in! ${seed(red, "red", r)}, against ${seed(blue, "blue", b)}.`,
    `Tonight it is ${seed(red, "red", r)}, facing ${seed(blue, "blue", b)}.`,
  ]);
  if (!r || !b) return [intro, `${red} and ${blue} are ready to paint.`];
  const [top, under] = r.rank < b.rank ? [red, blue] : [blue, red];
  const pointsGap = Math.abs(r.points - b.points);
  const stakes =
    pointsGap <= 3
      ? `Only ${plural(pointsGap, "point")} apart in the standings, so this one matters.`
      : `${top} is the higher seed, and ${under} wants the upset.`;
  return [intro, stakes];
}

function start(update: LiveUpdate, state: LiveState): Sentence[] {
  const { red, blue } = state;
  const toGo = state.lastTurn - state.turn;
  return [
    pick(update.line, [
      `And we are underway! ${red} paints red, ${blue} paints blue.`,
      `The board is live, ${red} on red and ${blue} on blue.`,
    ]),
    `${toGo} turns to play.`,
  ];
}

function final(update: LiveUpdate, state: LiveState): Sentence[] {
  const { name } = names(state);
  const winner = state.result?.winner;
  const { red: sr, blue: sb } = state.score;
  if (winner === "red" || winner === "blue") {
    const loser = otherSide(winner);
    return [
      pick(update.line, [
        `It is over! ${name(winner)} wins it against ${name(loser)}.`,
        `That is the final turn, and ${name(winner)} beats ${name(loser)}!`,
      ]),
    ];
  }
  if (winner === "draw")
    return [
      `It is over, and ${state.red} and ${state.blue} cannot be split: a draw at ${sr} to ${sb}.`,
    ];
  return [`That is the final turn for ${state.red} and ${state.blue}.`];
}

function postgame(update: LiveUpdate, state: LiveState): Sentence[] {
  const { name } = names(state);
  const winner = state.result?.winner;
  const result =
    winner === "red" || winner === "blue"
      ? pick(update.line, [
          `What a game. ${name(winner)} won it over ${name(otherSide(winner))}.`,
          `So ${name(winner)} beats ${name(otherSide(winner))} today.`,
        ])
      : winner === "draw"
        ? `A draw between ${state.red} and ${state.blue}, nobody won today.`
        : `That is the game for ${state.red} and ${state.blue}.`;

  const facts: Sentence[] = [];
  if (state.biggestSwing)
    facts.push(
      `The biggest swing was ${state.biggestSwing.amount} squares, by ${name(state.biggestSwing.side)}.`,
    );
  if (state.leadChanges > 0)
    facts.push(`The lead changed hands ${plural(state.leadChanges, "time")}.`);
  if (state.longestLead)
    facts.push(
      `${name(state.longestLead.side)} led for ${state.longestLead.turns} turns in a row.`,
    );
  facts.push(`${state.painted}% of the board ended up painted.`);
  return [result, pick(update.line, facts)];
}

// ---------------------------------------------------------------------------
// In play: what happened since the last update
// ---------------------------------------------------------------------------

/** The best one or two new facts, in order of importance. */
function newFacts(update: LiveUpdate, state: LiveState): Sentence[] {
  const { name, gap } = names(state);
  const v = update.line;
  const facts: Sentence[] = [];

  if (update.comeback) {
    const c = update.comeback;
    facts.push(
      pick(v, [
        `What a comeback! ${name(c.side)} was ${c.behind} squares behind ${name(otherSide(c.side))} and now leads.`,
        `${name(c.side)} climbs out of a ${c.behind}-square hole and goes in front of ${name(otherSide(c.side))}!`,
      ]),
    );
  } else if (update.leadChanges.length > 0) {
    const now = update.leadChanges[update.leadChanges.length - 1].side;
    const times = update.leadChanges.length;
    facts.push(
      times > 1
        ? pick(v, [
            `The lead flips ${plural(times, "time")}, and ${name(now)} has it now over ${name(otherSide(now))}.`,
            `Back and forth: ${plural(times, "lead change")}, ending with ${name(now)} ahead of ${name(otherSide(now))}.`,
          ])
        : pick(v, [
            `${name(now)} takes the lead from ${name(otherSide(now))}!`,
            `New leader! ${name(otherSide(now))} drops behind ${name(now)}.`,
          ]),
    );
  }

  if (update.swing) {
    const s = update.swing;
    const gapNow = state.score.red - state.score.blue;
    facts.push(
      pick(v, [
        `${name(s.side)} moves the gap ${s.amount} squares in a few turns.`,
        `A ${s.amount}-square swing for ${name(s.side)}: it was ${gap(update.gapThen)}, now ${gap(gapNow)}.`,
      ]),
    );
  }

  const bombs = update.bombs;
  const flips = update.flipped >= FLIP_WORTH_SAYING ? update.flipped : 0;
  if (bombs > 0 && flips > 0)
    facts.push(
      pick(v, [
        `Boom! ${plural(bombs, "bomb")} and ${plural(flips, "square")} flipped to the other color.`,
        `Chaos on the board: ${plural(flips, "square")} change color and ${plural(bombs, "bomb")} go off.`,
      ]),
    );
  else if (bombs > 0)
    facts.push(
      pick(v, [
        `Boom! ${bombs === 1 ? "A bomb goes" : `${bombs} bombs go`} off.`,
        `The bombs are flying, ${bombs} of them since we last looked.`,
      ]),
    );
  else if (flips > 0)
    facts.push(
      pick(v, [
        `${flips} squares change color.`,
        `Squares are turning: ${flips} flipped since we last looked.`,
      ]),
    );
  return facts.slice(0, 2);
}

/** What each side gained, and how the gap moved. */
function gains(update: LiveUpdate, state: LiveState): Sentence {
  const { gap } = names(state);
  const { red, blue } = state;
  const gr = update.gained.red;
  const gb = update.gained.blue;
  const gapNow = state.score.red - state.score.blue;
  const add = (n: number) => (n >= 0 ? `adds ${n}` : `loses ${-n}`);
  return pick(update.line, [
    `${red} ${add(gr)}, ${blue} ${add(gb)}, so it goes from ${gap(update.gapThen)} to ${gap(gapNow)}.`,
    `Since we last checked, ${blue} ${add(gb)} and ${red} ${add(gr)}.`,
    `The gap was ${gap(update.gapThen)}, now ${gap(gapNow)}, with ${red} plus ${gr} and ${blue} plus ${gb}.`,
  ]);
}

/** A story from the running stats, for a stretch with nothing new. */
function story(update: LiveUpdate, state: LiveState): Sentence {
  const { name } = names(state);
  const toGo = state.lastTurn - state.turn;
  const stories: Sentence[] = [];
  if (state.stalled)
    stories.push(
      `${name(state.stalled.side)} has not added a square in ${state.stalled.turns} turns.`,
    );
  const m = state.momentum;
  if (m.red !== m.blue) {
    const hot: Side = m.red > m.blue ? "red" : "blue";
    stories.push(
      `${name(hot)} has the momentum, ${Math.max(m.red, m.blue)} to ${Math.min(m.red, m.blue)} lately.`,
    );
  }
  if (state.longestLead && state.longestLead.turns >= 20)
    stories.push(
      `Longest lead so far: ${state.longestLead.turns} turns for ${name(state.longestLead.side)}.`,
    );
  if (state.biggestSwing)
    stories.push(
      `Biggest swing so far is ${state.biggestSwing.amount} squares, by ${name(state.biggestSwing.side)}.`,
    );
  if (state.leadChanges > 0)
    stories.push(
      `The lead has changed ${plural(state.leadChanges, "time")} already.`,
    );
  stories.push(
    `${state.painted}% of the board is painted, ${toGo} turns to go.`,
  );
  return pick(update.line, stories);
}

function play(update: LiveUpdate, state: LiveState): Sentence[] {
  const facts = newFacts(update, state);
  const moved = update.gained.red !== 0 || update.gained.blue !== 0;
  if (facts.length === 0) {
    const first = story(update, state);
    const second = moved
      ? gains(update, state)
      : story({ ...update, line: update.line + 1 }, state);
    return second === first ? [first] : [first, second];
  }
  if (facts.length === 1) facts.push(gains(update, state));
  return facts;
}

// ---------------------------------------------------------------------------

function scoreSentence(update: LiveUpdate, state: LiveState): Sentence {
  const { red, blue } = state;
  const { red: r, blue: b } = state.score;
  return pick(update.line, [
    `The count: ${red} ${r}, ${blue} ${b}.`,
    `On the board, ${red} has ${r} squares and ${blue} has ${b}.`,
    `${r} for ${red}, ${b} for ${blue}.`,
  ]);
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  const body: Sentence[] =
    update.kind === "pregame"
      ? pregame(update, state)
      : update.kind === "start"
        ? start(update, state)
        : update.kind === "final"
          ? final(update, state)
          : update.kind === "postgame"
            ? postgame(update, state)
            : play(update, state);

  // The score goes last, so the opening still rotates with the line.
  const score =
    update.showScore && update.kind !== "pregame"
      ? scoreSentence(update, state)
      : null;

  // Both players are always named.
  let text = body.map(clean).join(" ");
  if (score) text += ` ${clean(score)}`;
  const missing = [state.red, state.blue].filter((n) => !text.includes(n));
  if (missing.length === 2) text += ` ${state.red} against ${state.blue}.`;
  else if (missing.length === 1) text += ` ${missing[0]} has to answer.`;

  // Too long: drop the least important sentence, but keep the first one,
  // the swing and the score.
  let parts = body.map(clean);
  while (countWords(`${tag} ${text}`) > MAX_WORDS && parts.length > 1) {
    const keepSwing = update.swing ? String(update.swing.amount) : null;
    const dropAt = parts.findLastIndex(
      (p, i) => i > 0 && !(keepSwing && p.includes(keepSwing)),
    );
    if (dropAt < 0) break;
    parts = parts.filter((_, i) => i !== dropAt);
    text = parts.join(" ");
    if (score) text += ` ${clean(score)}`;
    const gone = [state.red, state.blue].filter((n) => !text.includes(n));
    if (gone.length === 2) text += ` ${state.red} against ${state.blue}.`;
    else if (gone.length === 1) text += ` ${gone[0]} has to answer.`;
  }
  return `${tag} ${text}`;
}
