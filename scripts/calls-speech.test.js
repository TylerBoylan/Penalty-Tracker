#!/usr/bin/env node
const assert = require("assert");
const { parseCallTranscript } = require("../gigs/calls-speech.js");

let failed = 0;
function test(name, fn) {
  try { fn(); console.log("ok  " + name); }
  catch (e) { failed++; console.error("FAIL " + name + "\n" + (e && e.stack || e)); }
}
function eq(phrase, expect) {
  const got = parseCallTranscript(phrase);
  ["period", "time", "type", "call", "note"].forEach(key => {
    assert.strictEqual(got[key] || "", expect[key] || "", phrase + " · " + key + " got " + JSON.stringify(got));
  });
}

test("period then time", () => {
  eq("first period 11:06 hooking red X", { period: "1", time: "11:06", type: "penalty", call: "x", note: "hooking" });
});
test("period word, spaced clock, shot, thumbs up", () => {
  eq("period two, 4 32, shot on goal, thumbs up", { period: "2", time: "04:32", type: "shot-on-goal", call: "up", note: "" });
});
test("third, seconds-style clock, fifty fifty yes, and a note", () => {
  eq("third 0:45 goal fifty fifty yes, note tipped in front", { period: "3", time: "00:45", type: "goal", call: "yes", note: "tipped in front" });
});
test("overtime takeaway and thumbs down is a red X", () => {
  eq("OT 2:10 takeaway thumbs down", { period: "OT", time: "02:10", type: "takeaway", call: "x", note: "" });
});
test("time first", () => {
  eq("12:46 period 1 hooking red X", { period: "1", time: "12:46", type: "penalty", call: "x", note: "hooking" });
});
test("digits-only clocks normalize to MM:SS", () => {
  eq("1136 period 1 hooking red X", { period: "1", time: "11:36", type: "penalty", call: "x", note: "hooking" });
  eq("936 first period goal thumbs up", { period: "1", time: "09:36", type: "goal", call: "up", note: "" });
  eq("red X 1136 period 1 hooking", { period: "1", time: "11:36", type: "penalty", call: "x", note: "hooking" });
});
test("call first", () => {
  eq("red X 12:46 period 1 hooking", { period: "1", time: "12:46", type: "penalty", call: "x", note: "hooking" });
  eq("thumbs up period two 4 32 shot on goal", { period: "2", time: "04:32", type: "shot-on-goal", call: "up", note: "" });
});
test("spoken clock and bare no", () => {
  eq("eleven oh six first period goal thumbs up", { period: "1", time: "11:06", type: "goal", call: "up", note: "" });
  eq("no period 1 11:06 tripping", { period: "1", time: "11:06", type: "penalty", call: "x", note: "tripping" });
});
test("seconds does not become period two, and 50/50 no stays a 50/50", () => {
  eq("45 seconds second period hit thumbs up", { period: "2", time: "00:45", type: "hit", call: "up", note: "" });
  eq("50/50 no 1:00 period 3 penalty", { period: "3", time: "01:00", type: "penalty", call: "no", note: "" });
});
test("synonyms and leftovers", () => {
  eq("shootout five seconds goal thumbs up", { period: "SO", time: "00:05", type: "goal", call: "up", note: "" });
  eq("blocked shot period 2 8:01 x", { period: "2", time: "08:01", type: "blocked-shot", call: "x", note: "" });
  eq("missed shot 3:15 third period thumbs down", { period: "3", time: "03:15", type: "missed-shot", call: "x", note: "" });
  eq("faceoff 1:20 period 2 thumbs up", { period: "2", time: "01:20", type: "faceoff", call: "up", note: "" });
  eq("giveaway 4:10 first period x", { period: "1", time: "04:10", type: "giveaway", call: "x", note: "" });
  eq("hello there", { period: "", time: "", type: "", call: "", note: "hello there" });
  eq("", { period: "", time: "", type: "", call: "", note: "" });
});
test("role abbreviations normalize to SAV and SAH", () => {
  eq("SA-V", { note: "SAV" });
  eq("SAV", { note: "SAV" });
  eq("S A V", { note: "SAV" });
  eq("shot attempts visitor", { note: "SAV" });
  eq("SA-H", { note: "SAH" });
  eq("shot attempts home", { note: "SAH" });
  eq("11:06 SA-V hooking red X", { period: "", time: "11:06", type: "penalty", call: "x", note: "hooking SAV" });
  assert.strictEqual(parseCallTranscript("shot attempts visitor").position, "SAV");
  assert.strictEqual(parseCallTranscript("SA-H").position, "SAH");
});
test("note can lead, fields still parse", () => {
  eq("note tipped in front, third 0:45 goal fifty fifty yes", { period: "3", time: "00:45", type: "goal", call: "yes", note: "tipped in front" });
});
test("jersey tags fill my player and requested player", () => {
  const dual = parseCallTranscript("period 2 13:25 81V missed shot auditor requested 49V missed shot red X");
  assert.strictEqual(dual.period, "2");
  assert.strictEqual(dual.time, "13:25");
  assert.strictEqual(dual.type, "missed-shot");
  assert.strictEqual(dual.call, "x");
  assert.strictEqual(dual.player, "81V");
  assert.strictEqual(dual.auditorPlayer, "49V");
  assert.strictEqual(dual.auditorType, "missed-shot");
  assert.strictEqual(dual.note, "");
  const spoken = parseCallTranscript("81 visitor missed shot 49 home missed shot red X period 2 13:25");
  assert.strictEqual(spoken.player, "81V");
  assert.strictEqual(spoken.auditorPlayer, "49H");
  assert.strictEqual(spoken.type, "missed-shot");
  assert.strictEqual(spoken.auditorType, "missed-shot");
  const words = parseCallTranscript("eighty one visitor missed shot forty nine visitor missed shot thumbs up");
  assert.strictEqual(words.player, "81V");
  assert.strictEqual(words.auditorPlayer, "49V");
  const fifty = parseCallTranscript("81V missed shot fifty fifty yes period 2 13:25");
  assert.strictEqual(fifty.player, "81V");
  assert.strictEqual(fifty.auditorPlayer, null);
  assert.strictEqual(fifty.call, "yes");
  const plain = parseCallTranscript("missed shot 3:15 third period thumbs down");
  assert.strictEqual(plain.player, null);
  assert.strictEqual(plain.auditorPlayer, null);
  assert.strictEqual(plain.auditorType, null);
  assert.strictEqual(plain.type, "missed-shot");
});
test("tip-in phrases parse as the tip-in event type", () => {
  eq("period 2 13:25 tip in thumbs up", { period: "2", time: "13:25", type: "tip-in", call: "up", note: "" });
  eq("tip-in 81V red X period 2 13:25", { period: "2", time: "13:25", type: "tip-in", call: "x", note: "" });
  eq("tip 4:32 second period fifty fifty yes", { period: "2", time: "04:32", type: "tip-in", call: "yes", note: "" });
  const dual = parseCallTranscript("81V tip in auditor's player 49V missed shot red X period 2 13:25");
  assert.strictEqual(dual.type, "tip-in");
  assert.strictEqual(dual.auditorType, "missed-shot");
  assert.strictEqual(dual.player, "81V");
  assert.strictEqual(dual.auditorPlayer, "49V");
  const tippedNote = parseCallTranscript("third 0:45 goal fifty fifty yes, note tipped in front");
  assert.strictEqual(tippedNote.type, "goal");
  assert.strictEqual(tippedNote.note, "tipped in front");
});
test("no event phrases parse as the no-event type", () => {
  eq("period 2 13:25 nothing red X", { period: "2", time: "13:25", type: "no-event", call: "x", note: "" });
  eq("no event 4:32 second period fifty fifty yes", { period: "2", time: "04:32", type: "no-event", call: "yes", note: "" });
  eq("no call period 1 11:06 thumbs up", { period: "1", time: "11:06", type: "no-event", call: "up", note: "" });
  const dual = parseCallTranscript("nothing auditor requested 49V shot on goal red X period 2 13:25");
  assert.strictEqual(dual.type, "no-event");
  assert.strictEqual(dual.auditorType, "shot-on-goal");
  assert.strictEqual(dual.player, null);
  assert.strictEqual(dual.auditorPlayer, "49V");
  assert.strictEqual(dual.call, "x");
  const requested = parseCallTranscript("81V shot on goal auditor requested nothing thumbs up period 2 13:25");
  assert.strictEqual(requested.type, "shot-on-goal");
  assert.strictEqual(requested.auditorType, "no-event");
  assert.strictEqual(requested.player, "81V");
  assert.strictEqual(requested.call, "up");
  eq("no period 1 11:06 tripping", { period: "1", time: "11:06", type: "penalty", call: "x", note: "tripping" });
});

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
