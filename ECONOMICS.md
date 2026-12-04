# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: Langfuse project `My Project` (US cloud), session (broadcast) ids `2733da46-7c1c-4d12-8986-4d9037e9b74e` (Puck) and `0568a4f5-544f-4e9b-9b53-1bda88486ff8` (Fenrir).
Game: `r01-s26` (red `Bot 8` vs blue `Bot 10`, Bot 8 wins 187-184). Voice: `Puck`. Persona: `Max`.

These are the numbers for the voice I ship (Puck), from one full broadcast at 1x, pre-game show to wrap-up, on 2026-12-04.
A second full Puck broadcast of the same game, in my new Langfuse project for this module (`cmx9ers4i040pad0jbt1j1z5m`, trace `650d10e1e36fd0c9ac4b993e95c5ae5e`), came out close: 17 lines, $0.1718, 902 ms average latency, 144.2 s of audio. So the cost of one game is stable at about $0.17 to $0.18.

| Number                                   | Value    | Where I found it                                                              |
| ---------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Lines in the broadcast                   | 18       | Langfuse: generations in the trace                                            |
| Cost per line (average)                  | $0.0101  | Langfuse: trace cost / lines ($0.1815 / 18)                                   |
| Cost per game (one 2-minute broadcast)   | $0.1815  | Langfuse: the trace's total cost                                              |
| Latency (update to first audio, average) | 1,004 ms | Langfuse: the generations' latency                                            |
| Audio seconds per game                   | 148.0 s  | Langfuse metadata `audioSeconds`                                              |
| Cost per viewer-hour                     | $4.21    | $0.1815 x (60 / 2.59 min). The broadcast ran 2.59 minutes, first line to last |

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Audio in costs the most: $0.106 of the $0.182 (58%), because the model hears its own past lines again on every line. Then audio out $0.046 (25%), text in $0.019 (10%) and thinking $0.011 (6%).

## 2. Two voices or two personas

I compared: two voices, Puck and Fenrir, with the same persona (Max), on the same game (`r01-s26`).

|                               | Option A: Puck                                                                   | Option B: Fenrir                                             |
| ----------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Cost per game                 | $0.1815                                                                          | $0.1151                                                      |
| Cost per line                 | $0.0101                                                                          | $0.0077                                                      |
| Audio seconds per game        | 148.0                                                                            | 98.3                                                         |
| Latency (average)             | 1,004 ms                                                                         | 895 ms                                                       |
| Which sounded better, and why | Puck. It sounds lively and fun, and it talks more, so there are fewer quiet gaps | Fenrir. Excited, but it says less, so the game feels emptier |

Which is cheaper? Which is better? Is the better one worth its cost?
Fenrir is cheaper: $0.115 a game, 37% less than Puck. Puck sounded better to me, and it costs $0.066 more per game because it talks longer (148 s of audio against 98 s). It is worth it: at my price Puck still keeps a 63% margin, and the extra 7 cents buys a show people want to keep watching.

## 3. My price

Model (pick one): **per viewer** (pay per game).

|                                       | Value                                            |
| ------------------------------------- | ------------------------------------------------ |
| Price                                 | $0.49 per game watched with the live commentator |
| Cost to serve that unit               | $0.18 (one Puck broadcast: $0.1815)              |
| Gross margin = (price - cost) / price | 63% = ($0.49 - $0.1815) / $0.49                  |

How I worked out the cost of one unit:
One unit is one viewer watching one game. Each viewer opens their own live session, so the cost of a unit is the cost of one broadcast trace in Langfuse: $0.1815 with Puck. (With Fenrir it would be $0.1151 and a 77% margin.)

Why a customer would pay this price:
For less than 50 cents, a player gets a live, excited voice that tells them who is winning and when the big swings happen, so a 1,160-turn replay is fun to follow instead of hard to read. They only pay for the games they care about, like their own bot's matches.

What the viewer sees on the pricing page:
**Watch any game with Max, our live AI commentator, for $0.49. Pay only for the games you want; the silent replay is always free.**

## 4. One residual risk

The cost per line grows during a game, because the model hears all its past audio again as input. In my Puck run, the first line cost $0.0052 and the last $0.0159, three times more. A longer game, a chattier voice, or a viewer who pauses and jumps around makes more lines, and the cost grows faster than the game length. A long enough broadcast could cost more than $0.49 and lose money. What I would do: watch the cost per broadcast in Langfuse every week, cap a broadcast at a set number of lines (or start a fresh session halfway through to reset the audio history), and raise the price for long games if needed. Also, Google's live price can change, and card fees on a $0.49 charge are high, so I would sell games in packs (for example 5 for $2.45).
