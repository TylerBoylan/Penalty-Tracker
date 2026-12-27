#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const Audit = require("../gigs/audit.js");

let failed = 0;
function test(name, fn) {
  try { fn(); console.log("ok  " + name); }
  catch (e) { failed++; console.error("FAIL " + name + "\n" + (e && e.stack || e)); }
}

test("the overnight list uses the workflow role patterns", () => {
  const patterns = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/config.json"), "utf8")).trackedRolePatterns;
  const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/schedule.json"), "utf8"));
  const spotter = { id: "sav-in-window", date: "2026-12-12", away: "PIT", home: "TBL", role: "Spotter & Video (SAV)" };
  const other = { id: "pa-announcer", date: "2026-12-12", away: "NYR", home: "PHI", role: "Public address" };
  const shot = schedule.games.find(g => g.id === "nhl-2026-12-12-516");
  const analyst = schedule.games.find(g => g.id === "nhl-2026-12-11-511");
  assert.strictEqual(shot.role, "Central Scorer - Shot Attempts - Visitor");
  assert.strictEqual(Audit.roleTracked(spotter.role, patterns), false);
  assert.strictEqual(Audit.roleTracked(shot.role, patterns), true);
  assert.strictEqual(Audit.roleTracked(analyst.role, patterns), true);
  const rows = Audit.overnightScheduleGames([spotter, other, shot, analyst], patterns, "2026-12-11", 2, 1);
  assert.deepStrictEqual(rows.map(g => g.id), [shot.id, analyst.id]);
  assert.strictEqual(Audit.roleTracked("Spotter & Video (SAV)", patterns), false);
});

test("the sample game stays out of the list unless asked for", () => {
  const sample = { gameId: 2026020499, sample: true, away: "EDM", home: "BUF" };
  const real = { gameId: 2026020511, sample: false, away: "CGY", home: "PHI" };
  assert.strictEqual(Audit.listedGame(sample, false), false);
  assert.strictEqual(Audit.listedGame({ gameId: 2026020499, sample: false }, false), false);
  assert.strictEqual(Audit.listedGame(sample, true), true);
  assert.strictEqual(Audit.listedGame(real, false), true);
});

test("tracked roles include scoring and skip spotter", () => {
  const patterns = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/config.json"), "utf8")).trackedRolePatterns;
  const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/schedule.json"), "utf8"));
  const nov5 = schedule.games.find(g => g.id === "nhl-2026-11-05-ANA-EDM");
  assert.strictEqual(nov5.role, "Central Scorer - Shot Attempts - Visitor");
  assert.strictEqual(Audit.roleTracked(nov5.role, patterns), true);
  assert.strictEqual(Audit.roleTracked("Spotter & Video (SAV)", patterns), false);
  const tracked = schedule.games.filter(g => Audit.roleTracked(g.role, patterns));
  assert.ok(tracked.length >= 10);
  tracked.forEach(g => assert.ok(!/spotter|\(SAV\)/i.test(g.role), g.role));
  assert.strictEqual(Audit.positionTracked("EA"), true);
  assert.strictEqual(Audit.positionTracked("SAV"), true);
  assert.strictEqual(Audit.positionTracked("SAH"), true);
  assert.strictEqual(Audit.positionTracked("SA-V"), true);
});

test("short game numbers become NHL ids", () => {
  assert.strictEqual(Audit.nhlGameId(2026020230, "2026-11-01"), 2026020230);
  assert.strictEqual(Audit.nhlGameId(511, "2026-12-11"), 2026020511);
  assert.strictEqual(Audit.nhlGameId(310, "2026-11-13"), 2026020310);
  assert.strictEqual(Audit.nhlGameId(12, "2027-03-02"), 2026020012);
  assert.strictEqual(Audit.nhlGameId(null, "2026-12-11"), null);
});

test("baseline window ends at 6:00 AM ET the next day", () => {
  const night = { date: "2026-12-11", hour: 5, minute: 59 };
  const morning = { date: "2026-12-11", hour: 6, minute: 0 };
  assert.strictEqual(Audit.phaseFor("2026-12-10", night), "night");
  assert.strictEqual(Audit.phaseFor("2026-12-10", morning), "morning");
  assert.strictEqual(Audit.phaseFor("2026-12-10", { date: "2026-12-10", hour: 23, minute: 10 }), "night");
  assert.strictEqual(Audit.phaseFor("2026-12-10", { date: "2026-12-12", hour: 8, minute: 0 }), "late");
  const base = { gameDate: "2026-12-10", final: true, hasBaseline: false, hasMorning: false, mode: "auto" };
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: night })).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: night, final: false })).action, "wait");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: morning })).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: { date: "2026-12-12", hour: 8, minute: 0 } })).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: morning, hasBaseline: true })).action, "morning");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: morning, hasBaseline: true, hasMorning: true })).action, "done");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: morning, hasBaseline: true, hasMorning: true, morningSample: true })).action, "morning");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: morning, hasBaseline: true, baselineLate: true })).action, "done");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { now: { date: "2026-12-12", hour: 9, minute: 0 }, hasBaseline: true })).action, "morning");
});

function ev(partial) {
  return Object.assign({
    eventId: 1, period: 1, periodType: "REG", time: "01:00", type: "shot-on-goal", team: "BUF",
    players: [{ role: "shooter", id: 10, name: "Dahlin", number: 26, team: "BUF" }],
    shotType: "snap", coords: { x: 40, y: 10 }, zone: "O", reason: null, penalty: null, strength: "5 on 5"
  }, partial);
}

test("diff keys on eventId and falls back when the id changes", () => {
  const before = [
    ev({ eventId: 1, time: "01:00" }),
    ev({ eventId: 2, time: "02:00", type: "hit", shotType: null, players: [{ role: "hitter", id: 3, name: "Ekholm", number: 14, team: "EDM" }] }),
    ev({ eventId: 3, time: "03:00", type: "penalty", shotType: null, penalty: { desc: "hooking", duration: 2, severity: "MIN" }, players: [{ role: "took", id: 97, name: "McDavid", number: 97, team: "EDM" }] })
  ];
  const after = [
    ev({ eventId: 1, shotType: "wrist", coords: { x: 55, y: 4 } }),
    ev({ eventId: 200, time: "02:00", type: "hit", shotType: null, players: [{ role: "hitter", id: 3, name: "Ekholm", number: 14, team: "EDM" }] }),
    ev({ eventId: 4, time: "04:00", type: "goal", shotType: "wrist", players: [{ role: "scorer", id: 97, name: "McDavid", number: 97, team: "EDM" }] })
  ];
  const changes = Audit.diffEvents(before, after);
  const kinds = changes.map(c => c.kind + ":" + c.type);
  assert.deepStrictEqual(kinds.sort(), ["added:goal", "changed:shot-on-goal", "removed:penalty"].sort());
  const shot = changes.find(c => c.eventId === 1);
  assert.ok(shot.fields.some(f => f.field === "shotType" && f.before === "Snap" && f.after === "Wrist"));
  assert.ok(shot.fields.some(f => f.field === "coords"));
  assert.ok(!changes.some(c => c.eventId === 2 || c.eventId === 200));
  assert.ok(changes[0].importance >= changes[changes.length - 1].importance);
  assert.strictEqual(changes[0].kind, "removed");
});

test("ambiguous fallback stays an add and a remove", () => {
  const player = { role: "shooter", id: 10, name: "Dahlin", number: 26, team: "BUF" };
  const before = [ev({ eventId: 1, time: "01:00", shotType: "snap" }), ev({ eventId: 2, time: "01:00", shotType: "wrist" })];
  const after = [ev({ eventId: 8, time: "01:00", shotType: "slap", players: [player] }), ev({ eventId: 9, time: "01:00", shotType: "snap", players: [player] })];
  const changes = Audit.diffEvents(before, after);
  assert.strictEqual(changes.filter(c => c.kind === "removed").length, 2);
  assert.strictEqual(changes.filter(c => c.kind === "added").length, 2);
});

test("type change at the same time and player pairs without a shared eventId", () => {
  const before = [ev({ eventId: 5, type: "shot-on-goal" })];
  const after = [ev({ eventId: 9, type: "missed-shot", shotType: "wrist" })];
  const changes = Audit.diffEvents(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, "changed");
  assert.ok(changes[0].title.indexOf("Type changed") === 0);
  assert.strictEqual(changes[0].title, "Type changed · Shot on goal → Missed shot");
  assert.strictEqual(Audit.displayTitle(changes[0]), "Type changed · Shot on goal → Missed shot");
});

test("changed events name the event type in the title", () => {
  const faceoffBefore = ev({
    eventId: 393, type: "faceoff", team: "VAN", time: "17:00", shotType: null,
    players: [
      { role: "won", id: 1, name: "Mueller", number: 39, team: "VAN" },
      { role: "lost", id: 2, name: "Wennberg", number: 21, team: "SJS" }
    ],
    coords: { x: 69, y: 22 }, zone: "D", strength: "5 on 4"
  });
  const faceoffAfter = ev({
    eventId: 393, type: "faceoff", team: "VAN", time: "17:00", shotType: null,
    players: [
      { role: "won", id: 1, name: "Mueller", number: 39, team: "VAN" },
      { role: "lost", id: 3, name: "Celebrini", number: 71, team: "SJS" }
    ],
    coords: { x: 69, y: 22 }, zone: "D", strength: "5 on 4"
  });
  const faceoff = Audit.diffEvents([faceoffBefore], [faceoffAfter]);
  assert.strictEqual(faceoff.length, 1);
  assert.strictEqual(faceoff[0].title, "Changed · Faceoff (Lost)");
  assert.strictEqual(Audit.displayTitle(faceoff[0]), "Changed · Faceoff (Lost)");
  assert.ok(faceoff[0].title.indexOf("Faceoff") >= 0);

  const shot = Audit.diffEvents(
    [ev({ eventId: 1, shotType: "snap", coords: { x: 40, y: 10 } })],
    [ev({ eventId: 1, shotType: "wrist", coords: { x: 55, y: 4 } })]
  );
  assert.strictEqual(shot[0].title, "Changed · Shot on goal (Shot type, Coordinates)");

  const added = Audit.diffEvents([], [ev({ eventId: 4, type: "goal", shotType: "wrist" })]);
  assert.strictEqual(added[0].title, "Added · Goal");
  const removed = Audit.diffEvents([ev({ eventId: 3, type: "penalty", shotType: null, penalty: { desc: "hooking", duration: 2, severity: "MIN" }, players: [{ role: "took", id: 97, name: "McDavid", number: 97, team: "EDM" }] })], []);
  assert.strictEqual(removed[0].title, "Removed · Penalty · Hooking");
});

test("saved diffs rebuild changed titles from before and after", () => {
  const savedFaceoff = {
    kind: "changed",
    type: "faceoff",
    title: "Changed · Lost",
    fields: [{ field: "player:lost", label: "Lost", before: "#21 Wennberg (SJS)", after: "#71 Celebrini (SJS)" }],
    before: { type: "faceoff", players: [{ role: "lost", name: "Wennberg", number: 21, team: "SJS" }] },
    after: { type: "faceoff", players: [{ role: "lost", name: "Celebrini", number: 71, team: "SJS" }] }
  };
  assert.strictEqual(savedFaceoff.title, "Changed · Lost");
  assert.strictEqual(Audit.displayTitle(savedFaceoff), "Changed · Faceoff (Lost)");
  assert.strictEqual(Audit.headline([savedFaceoff]), "Changed · Faceoff (Lost)");

  const savedShot = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/2026020565/diff.json"), "utf8"));
  assert.strictEqual(savedShot.changes[0].title, "Changed · Shot type");
  assert.strictEqual(Audit.displayTitle(savedShot.changes[0]), "Changed · Goal (Shot type)");
  assert.strictEqual(Audit.headline(savedShot.changes), "Changed · Goal (Shot type)");

  const savedMulti = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/2026020556/diff.json"), "utf8"));
  assert.strictEqual(savedMulti.changes[0].title, "Changed · Shot type, Coordinates, Shooter");
  assert.strictEqual(Audit.displayTitle(savedMulti.changes[0]), "Changed · Shot on goal (Shot type, Coordinates, Shooter)");

  const savedPenalty = {
    kind: "changed",
    type: "penalty",
    title: "Changed · Penalty",
    fields: [{ field: "penalty", label: "Penalty", before: "Unsportsmanlike Conduct · 2 min · MIN", after: "Abuse of Officials · 2 min · MIN" }],
    before: { type: "penalty", penalty: { desc: "unsportsmanlike-conduct", duration: 2, severity: "MIN" } },
    after: { type: "penalty", penalty: { desc: "abuse-of-officials", duration: 2, severity: "MIN" } }
  };
  assert.strictEqual(Audit.displayTitle(savedPenalty), "Changed · Penalty");

  const savedType = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/2026020499/diff.json"), "utf8"));
  const typeChange = savedType.changes.find(c => c.fields && c.fields.some(f => f.field === "type"));
  assert.ok(typeChange);
  assert.strictEqual(typeChange.title, "Type changed · Shot on goal → Missed shot");
  assert.strictEqual(Audit.displayTitle(typeChange), "Type changed · Shot on goal → Missed shot");
  const added = savedType.changes.find(c => c.kind === "added");
  const removed = savedType.changes.find(c => c.kind === "removed");
  assert.strictEqual(Audit.displayTitle(added), added.title);
  assert.strictEqual(Audit.displayTitle(removed), removed.title);
  assert.ok(Audit.displayTitle(added).indexOf("Added · ") === 0);
  assert.ok(/Added · (Goal|Penalty|Shot on goal|Missed shot|Blocked shot|Faceoff)/.test(Audit.displayTitle(added)));
  assert.ok(Audit.displayTitle(removed).indexOf("Removed · ") === 0);

  const workerFaceoff = {
    gameId: 2026020575,
    headline: "Changed · Lost",
    changes: [savedFaceoff]
  };
  assert.strictEqual(Audit.headline(workerFaceoff.changes), "Changed · Faceoff (Lost)");
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    assert.ok(html.includes("Audit.displayTitle"), file);
    assert.ok(html.includes("Audit.displayTitle(ch)"), file);
  }
});

test("calls match period and time, and red X sorts first", () => {
  const change = { period: 1, periodType: "REG", periodLabel: "P1", time: "11:06", type: "penalty", importance: 370, before: { type: "penalty", time: "11:06" }, after: null };
  const calls = [
    { id: "a", period: "1", time: "12:00", type: "penalty", call: "x" },
    { id: "b", period: "1", time: "11:08", type: "", call: "x" },
    { id: "c", period: "OT", time: "11:06", type: "", call: "yes" },
    { id: "d", period: "1", time: "11:06", type: "shot-on-goal", call: "up" }
  ];
  const hits = Audit.matchCalls(change, calls);
  assert.deepStrictEqual(hits.map(c => c.id), ["b"]);
  const up = Object.assign({}, change, { type: "shot-on-goal" });
  assert.ok(Audit.viewRank(up, [{ period: "1", time: "11:06", type: "", call: "up" }]) < Audit.viewRank(change, calls));
  assert.ok(Audit.viewRank(change, calls) > change.importance);
});

test("auditor request calls match either the original or requested type", () => {
  const flipped = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "missed-shot", importance: 200, before: { type: "shot-on-goal", time: "07:30" }, after: { type: "missed-shot", time: "07:30" } };
  const missed = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "missed-shot", before: { type: "missed-shot", time: "07:30" }, after: null };
  const shot = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "shot-on-goal", before: { type: "shot-on-goal", time: "07:30" }, after: null };
  const hit = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "hit", before: { type: "hit", time: "07:30" }, after: null };
  const auditor = { id: "aud", period: "2", time: "07:30", type: "shot-on-goal", auditorType: "missed-shot", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(flipped, [auditor]).map(c => c.id), ["aud"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [auditor]).map(c => c.id), ["aud"]);
  assert.deepStrictEqual(Audit.matchCalls(shot, [auditor]).map(c => c.id), ["aud"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [auditor]).map(c => c.id), []);
  const anyMine = { id: "any-mine", period: "2", time: "07:30", type: "", auditorType: "missed-shot", call: "up" };
  const anyReq = { id: "any-req", period: "2", time: "07:30", type: "shot-on-goal", auditorType: "", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(hit, [anyMine]).map(c => c.id), ["any-mine"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [anyReq]).map(c => c.id), ["any-req"]);
  const alias = { id: "alias", period: "2", time: "07:30", myCall: "shot-on-goal", requestedType: "missed-shot", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(missed, [alias]).map(c => c.id), ["alias"]);
  const legacy = { id: "legacy", period: "2", time: "07:30", type: "shot-on-goal", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [legacy]).map(c => c.id), ["legacy"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [legacy]).map(c => c.id), []);
  const fifty = { id: "fifty", period: "2", time: "07:30", type: "blocked-shot", call: "no" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [fifty]).map(c => c.id), []);
  const legacyAny = { id: "legacy-any", period: "2", time: "07:30", type: "", call: "up" };
  assert.deepStrictEqual(Audit.matchCalls(hit, [legacyAny]).map(c => c.id), ["legacy-any"]);
  const tagged = { id: "tagged", period: "2", time: "07:30", type: "missed-shot", auditorType: "missed-shot", player: "81V", auditorPlayer: "49V", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(missed, [tagged]).map(c => c.id), ["tagged"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [tagged]).map(c => c.id), []);
});

test("tip-in calls match shot, goal, missed-shot, and tip-in overnight changes", () => {
  assert.strictEqual(Audit.typeLabel("tip-in"), "Tip-in");
  const shot = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "shot-on-goal", before: { type: "shot-on-goal", time: "07:30", shotType: "wrist" }, after: { type: "shot-on-goal", time: "07:30", shotType: "wrist" } };
  const missed = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "missed-shot", before: { type: "missed-shot", time: "07:30" }, after: null };
  const goal = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "goal", before: { type: "goal", time: "07:30", shotType: "tip-in" }, after: { type: "goal", time: "07:30", shotType: "tip-in" } };
  const named = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "tip-in", before: { type: "tip-in", time: "07:30" }, after: null };
  const tippedShot = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "blocked-shot", before: { type: "blocked-shot", time: "07:30", shotType: "tip-in" }, after: { type: "blocked-shot", time: "07:30", shotType: "tip-in" } };
  const hit = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "hit", before: { type: "hit", time: "07:30" }, after: null };
  const tip = { id: "tip", period: "2", time: "07:30", type: "tip-in", call: "yes", player: "81V" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [tip]).map(c => c.id), ["tip"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [tip]).map(c => c.id), ["tip"]);
  assert.deepStrictEqual(Audit.matchCalls(goal, [tip]).map(c => c.id), ["tip"]);
  assert.deepStrictEqual(Audit.matchCalls(named, [tip]).map(c => c.id), ["tip"]);
  assert.deepStrictEqual(Audit.matchCalls(tippedShot, [tip]).map(c => c.id), ["tip"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [tip]).map(c => c.id), []);
  const auditor = { id: "aud-tip", period: "2", time: "07:30", type: "tip-in", auditorType: "missed-shot", player: "81V", auditorPlayer: "49V", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [auditor]).map(c => c.id), ["aud-tip"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [auditor]).map(c => c.id), ["aud-tip"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [auditor]).map(c => c.id), []);
  const wrist = { id: "wrist", period: "2", time: "07:30", type: "shot-on-goal", call: "up", player: "81V" };
  assert.deepStrictEqual(Audit.matchCalls(named, [wrist]).map(c => c.id), []);
});

test("no-event calls match overnight rows using the other side's type", () => {
  assert.strictEqual(Audit.typeLabel("no-event"), "No event");
  const shot = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "shot-on-goal", before: { type: "shot-on-goal", time: "07:30" }, after: null };
  const missed = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "missed-shot", before: { type: "missed-shot", time: "07:30" }, after: null };
  const tip = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "goal", before: { type: "goal", time: "07:30", shotType: "tip-in" }, after: { type: "goal", time: "07:30", shotType: "tip-in" } };
  const hit = { period: 2, periodType: "REG", periodLabel: "P2", time: "07:30", type: "hit", before: { type: "hit", time: "07:30" }, after: null };
  const scoredNothing = { id: "none-shot", period: "2", time: "07:30", type: "no-event", auditorType: "shot-on-goal", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [scoredNothing]).map(c => c.id), ["none-shot"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [scoredNothing]).map(c => c.id), []);
  assert.deepStrictEqual(Audit.matchCalls(hit, [scoredNothing]).map(c => c.id), []);
  const requestedNothing = { id: "shot-none", period: "2", time: "07:30", type: "shot-on-goal", auditorType: "no-event", player: "81V", call: "up" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [requestedNothing]).map(c => c.id), ["shot-none"]);
  assert.deepStrictEqual(Audit.matchCalls(missed, [requestedNothing]).map(c => c.id), []);
  const requestedTip = { id: "none-tip", period: "2", time: "07:30", myCall: "no-event", requestedType: "tip-in", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(tip, [requestedTip]).map(c => c.id), ["none-tip"]);
  assert.deepStrictEqual(Audit.matchCalls(hit, [requestedTip]).map(c => c.id), []);
  const bothNone = { id: "both-none", period: "2", time: "07:30", type: "no-event", auditorType: "no-event", call: "x" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [bothNone]).map(c => c.id), []);
  const fiftyNone = { id: "fifty-none", period: "2", time: "07:30", type: "no-event", call: "yes" };
  assert.deepStrictEqual(Audit.matchCalls(shot, [fiftyNone]).map(c => c.id), []);
});

test("Overnight call forms separate 50/50 calls from auditor requests", () => {
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    assert.ok(html.includes("My 50/50 calls"), file);
    assert.ok(html.includes("Auditor requests"), file);
    assert.ok(html.includes("Auditor requested"), file);
    assert.ok(html.includes('id="a-auditor-type"'), file);
    assert.ok(html.includes('id="a-player"'), file);
    assert.ok(html.includes("My player"), file);
    assert.ok(!html.includes("My player (optional)"), file);
    assert.ok(html.includes('id="a-auditor-player"'), file);
    assert.ok(html.includes("Auditor's player"), file);
    assert.ok(!html.includes("Requested player"), file);
    assert.ok(!html.includes("Auditor's player (optional)"), file);
    assert.ok(html.includes('id="a-player-row"'), file);
    assert.ok(html.includes('placeholder="81V"'), file);
    assert.ok(html.includes('placeholder="49V"'), file);
    assert.ok(html.includes('["tip-in","Tip-in"]'), file);
    assert.ok(html.includes('["no-event","No event"]'), file);
    assert.ok(html.includes('["","Any type"],["no-event","No event"]'), file);
    assert.ok(html.includes("Enter my player, like 81V"), file);
    assert.ok(html.includes("Enter the auditor's player, like 49V"), file);
    const wrap = html.slice(html.indexOf('id="a-auditor-wrap"'), html.indexOf('id="a-player-row"'));
    assert.ok(!wrap.includes('id="a-auditor-player"'), file);
    assert.ok(!wrap.includes('id="a-player"'), file);
    assert.ok(html.includes("My call"), file);
    assert.ok(html.includes("auditorType"), file);
    assert.ok(html.includes('id="a-type"'), file);
    assert.ok(html.includes("paintCallPick"), file);
    assert.ok(!html.includes('class="callgrid" style="margin-top:12px"'), file);
    assert.ok(!html.includes("function callKindLabel"), file);
    assert.ok(!html.includes('class="callkind"'), file);
    assert.ok(!html.includes("function callTypeText"), file);
    assert.ok(html.includes("My call:"), file);
    assert.ok(html.includes("Auditor requested:"), file);
    assert.ok(html.includes('hits.length?" matched":""'), file);
    assert.ok(!html.includes('hits.length?" match":""'), file);
    assert.ok(html.includes(".chg.matched{"), file);
  }
});

test("saved auditor rows label my call and the auditor request", () => {
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const src = html.slice(html.indexOf("const CALL_LABEL="), html.indexOf("function callTypeOptions"));
    const context = {
      window: { Audit },
      Audit,
      esc: v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
    };
    vm.createContext(context);
    vm.runInContext(src + "\nthis.callAuditorMeta = callAuditorMeta;\nthis.callMatchHtml = callMatchHtml;", context);
    const dual = context.callAuditorMeta({ call: "x", type: "shot-on-goal", auditorType: "missed-shot" });
    assert.ok(dual.includes("My call:"), file);
    assert.ok(dual.includes("Shot on goal"), file);
    assert.ok(dual.includes("Auditor requested:"), file);
    assert.ok(dual.includes("Missed shot"), file);
    assert.ok(!dual.includes("→"), file);
    assert.ok(!dual.includes(">Auditor request<"), file);
    const legacy = context.callAuditorMeta({ call: "x", type: "shot-on-goal" });
    assert.ok(legacy.includes("My call:"), file);
    assert.ok(legacy.includes("Shot on goal"), file);
    assert.ok(!legacy.includes("Auditor requested:"), file);
    const requestedOnly = context.callAuditorMeta({ call: "up", type: "", auditorType: "missed-shot" });
    assert.ok(!requestedOnly.includes("My call:"), file);
    assert.ok(requestedOnly.includes("Auditor requested:"), file);
    assert.ok(requestedOnly.includes("Missed shot"), file);
    assert.strictEqual(context.callAuditorMeta({ call: "x", type: "", auditorType: "" }), "", file);
    const match = context.callMatchHtml({ call: "x", type: "shot-on-goal", auditorType: "missed-shot" });
    assert.ok(match.includes("Red X"), file);
    assert.ok(match.includes("My call:"), file);
    assert.ok(match.includes("Auditor requested:"), file);
    assert.ok(!match.includes(">Auditor request<"), file);
    assert.ok(!match.includes("→"), file);
    const fifty = context.callMatchHtml({ call: "yes", type: "penalty" });
    assert.ok(fifty.includes("50/50 yes"), file);
    assert.ok(fifty.includes("Penalty"), file);
    assert.ok(!fifty.includes("My 50/50"), file);
    const tagged = context.callAuditorMeta({ call: "x", type: "missed-shot", auditorType: "missed-shot", player: "81V", auditorPlayer: "49V" });
    assert.ok(tagged.includes("My call:"), file);
    assert.ok(tagged.includes("81V Missed shot"), file);
    assert.ok(tagged.includes("Auditor requested:"), file);
    assert.ok(tagged.includes("49V Missed shot"), file);
    const untagged = context.callAuditorMeta({ call: "x", type: "missed-shot", auditorType: "missed-shot" });
    assert.ok(untagged.includes("Missed shot"), file);
    assert.ok(!untagged.includes("81V"), file);
    const fiftyTagged = context.callMatchHtml({ call: "yes", type: "missed-shot", player: "81V" });
    assert.ok(fiftyTagged.includes("81V Missed shot"), file);
    const alias = context.callAuditorMeta({ call: "x", myCall: "missed-shot", requestedType: "missed-shot", myPlayer: "81V", requestedPlayer: "49V" });
    assert.ok(alias.includes("81V Missed shot"), file);
    assert.ok(alias.includes("49V Missed shot"), file);
    const tip = context.callAuditorMeta({ call: "x", type: "tip-in", auditorType: "missed-shot", player: "81V", auditorPlayer: "49V" });
    assert.ok(tip.includes("81V Tip-in"), file);
    assert.ok(tip.includes("49V Missed shot"), file);
    const none = context.callAuditorMeta({ call: "x", type: "no-event", auditorType: "shot-on-goal", auditorPlayer: "49V" });
    assert.ok(none.includes("My call:"), file);
    assert.ok(none.includes("No event"), file);
    assert.ok(none.includes("Auditor requested:"), file);
    assert.ok(none.includes("49V Shot on goal"), file);
    const requestedNone = context.callAuditorMeta({ call: "up", type: "shot-on-goal", auditorType: "no-event", player: "81V" });
    assert.ok(requestedNone.includes("81V Shot on goal"), file);
    assert.ok(requestedNone.includes("No event"), file);
    const fiftyNone = context.callMatchHtml({ call: "yes", type: "no-event" });
    assert.ok(fiftyNone.includes("No event"), file);
  }
});

test("No event makes the matching player field optional on save", () => {
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const helpers = html.slice(html.indexOf("const CALL_LABEL="), html.indexOf("function callKeys"));
    const saveFns = html.slice(html.indexOf("function callPlayerNeeded"), html.indexOf("function applyTalk"));
    const src = helpers + "\n" + saveFns;
    function saveWith(fields, call) {
      const alerts = [];
      const nodes = {
        "#a-time": { value: fields.time || "07:30" },
        "#a-period": { value: fields.period || "2" },
        "#a-type": { value: fields.type || "" },
        "#a-note": { value: fields.note || "" },
        "#a-player": { value: fields.player || "", placeholder: "81V" },
        "#a-auditor-type": { value: fields.auditorType || "" },
        "#a-auditor-player": { value: fields.auditorPlayer || "", placeholder: "49V" }
      };
      const context = {
        window: { Audit },
        Audit,
        Date,
        alert: msg => alerts.push(msg),
        $: sel => nodes[sel] || null,
        $$: () => [],
        pendingCall: "",
        esc: v => String(v == null ? "" : v)
      };
      vm.createContext(context);
      vm.runInContext(src + "\nthis.buildCallRecord = buildCallRecord;\nthis.paintPlayerNeed = paintPlayerNeed;\nthis.callTypeOptions = callTypeOptions;", context);
      context.paintPlayerNeed();
      return { rec: context.buildCallRecord(call), alerts, nodes, options: context.callTypeOptions() };
    }
    const rendered = saveWith({ type: "shot-on-goal", player: "81V" }, "yes");
    assert.ok(rendered.options.includes('value="no-event"'), file);
    assert.ok(rendered.options.includes(">No event<"), file);
    const mineNone = saveWith({ type: "no-event", player: "", auditorType: "shot-on-goal", auditorPlayer: "49V" }, "x");
    assert.ok(mineNone.rec, file + " my call no-event");
    assert.strictEqual(mineNone.rec.type, "no-event", file);
    assert.strictEqual(mineNone.rec.player, "", file);
    assert.strictEqual(mineNone.rec.auditorType, "shot-on-goal", file);
    assert.strictEqual(mineNone.rec.auditorPlayer, "49V", file);
    assert.deepStrictEqual(mineNone.alerts, [], file);
    assert.strictEqual(mineNone.nodes["#a-player"].placeholder, "Optional", file);
    const reqNone = saveWith({ type: "shot-on-goal", player: "81V", auditorType: "no-event", auditorPlayer: "" }, "up");
    assert.ok(reqNone.rec, file + " auditor requested no-event");
    assert.strictEqual(reqNone.rec.auditorType, "no-event", file);
    assert.strictEqual(reqNone.rec.auditorPlayer, "", file);
    assert.deepStrictEqual(reqNone.alerts, [], file);
    assert.strictEqual(reqNone.nodes["#a-auditor-player"].placeholder, "Optional", file);
    const bothNone = saveWith({ type: "no-event", player: "", auditorType: "no-event", auditorPlayer: "" }, "x");
    assert.ok(bothNone.rec, file + " both no-event");
    assert.deepStrictEqual(bothNone.alerts, [], file);
    const missingMine = saveWith({ type: "shot-on-goal", player: "", auditorType: "missed-shot", auditorPlayer: "49V" }, "x");
    assert.strictEqual(missingMine.rec, null, file);
    assert.deepStrictEqual(missingMine.alerts, ["Enter my player, like 81V"], file);
    const missingAud = saveWith({ type: "shot-on-goal", player: "81V", auditorType: "missed-shot", auditorPlayer: "" }, "x");
    assert.strictEqual(missingAud.rec, null, file);
    assert.deepStrictEqual(missingAud.alerts, ["Enter the auditor's player, like 49V"], file);
    const fiftyMissing = saveWith({ type: "missed-shot", player: "" }, "yes");
    assert.strictEqual(fiftyMissing.rec, null, file);
    assert.deepStrictEqual(fiftyMissing.alerts, ["Enter my player, like 81V"], file);
    const fiftyNone = saveWith({ type: "no-event", player: "" }, "yes");
    assert.ok(fiftyNone.rec, file + " 50/50 no-event");
    assert.strictEqual(fiftyNone.rec.player, "", file);
    assert.deepStrictEqual(fiftyNone.alerts, [], file);
  }
});

test("sample morning edits a real-shaped event list", () => {
  const events = [
    ev({ eventId: 10, type: "penalty", time: "11:06", shotType: null, penalty: { desc: "hooking", duration: 2, severity: "MIN" }, players: [{ role: "took", id: 97, name: "McDavid", number: 97, team: "EDM" }] }),
    ev({ eventId: 11, time: "02:12" }),
    ev({ eventId: 12, time: "05:00", coords: { x: 10, y: 2 } })
  ];
  const morning = Audit.buildSampleEvents(events);
  const changes = Audit.diffEvents(events, morning);
  assert.ok(changes.some(c => c.kind === "removed" && c.type === "penalty"));
  assert.ok(changes.some(c => c.kind === "added"));
  assert.ok(changes.some(c => c.kind === "changed" && c.fields.some(f => f.field === "type")));
  assert.strictEqual(changes[0].kind, "removed");
});

test("normalize keeps the fields the diff compares", () => {
  const roster = Audit.rosterIndex([
    { teamId: 7, playerId: 26, lastName: { default: "Dahlin" }, sweaterNumber: 26 }
  ], { 7: "BUF" });
  const play = {
    eventId: 83,
    periodDescriptor: { number: 1, periodType: "REG" },
    timeInPeriod: "02:12",
    situationCode: "1551",
    typeDescKey: "shot-on-goal",
    details: { xCoord: 47, yCoord: 20, zoneCode: "O", shotType: "snap", shootingPlayerId: 26, eventOwnerTeamId: 7 }
  };
  const evn = Audit.normalizePlay(play, roster, { 7: "BUF" });
  assert.strictEqual(evn.team, "BUF");
  assert.strictEqual(evn.players[0].name, "Dahlin");
  assert.strictEqual(evn.strength, "5 on 5");
  assert.strictEqual(Audit.normalizePlay({ typeDescKey: "period-start", periodDescriptor: { number: 1 }, timeInPeriod: "00:00" }, roster, {}), null);
});

test("clock typing inserts the colon and digits-only times match", () => {
  const type = digits => digits.split("").reduce((prev, ch) => Audit.formatClockTyping(prev + ch, prev), "");
  assert.strictEqual(type("1"), "1");
  assert.strictEqual(type("113"), "1:13");
  assert.strictEqual(type("1136"), "11:36");
  assert.strictEqual(type("11360"), "11:36");
  assert.strictEqual(Audit.formatClockTyping("11:3", "11:36"), "1:13");
  assert.strictEqual(Audit.formatClockTyping("1:1", "1:13"), "11");
  assert.strictEqual(Audit.formatClockTyping("1", "11"), "1");
  assert.strictEqual(Audit.formatClockTyping("", "1"), "");
  assert.strictEqual(Audit.formatClockTyping("113", "1:13"), "11");
  assert.strictEqual(Audit.normClock("1136"), "11:36");
  assert.strictEqual(Audit.normClock("936"), "09:36");
  assert.strictEqual(Audit.normClock("11:36"), "11:36");
  assert.strictEqual(Audit.normClock("1:13"), "01:13");
  assert.strictEqual(Audit.normClock("9:36"), "09:36");
  assert.strictEqual(Audit.normClock("20:00"), "20:00");
  assert.strictEqual(Audit.normClock("36"), "00:36");
  assert.strictEqual(Audit.normClock("31:00"), null);
  assert.strictEqual(Audit.normClock("11:60"), null);
  assert.strictEqual(Audit.clockSeconds("1136"), 11 * 60 + 36);
  assert.strictEqual(Audit.clockSeconds("936"), 9 * 60 + 36);
  assert.strictEqual(Audit.clockSeconds("11:06"), 666);
  const change = { period: 1, periodType: "REG", time: "11:36", type: "penalty", before: { time: "11:36", type: "penalty" }, after: null };
  const hits = Audit.matchCalls(change, [
    { id: "digits", period: "1", time: "1136", type: "penalty", call: "x" },
    { id: "short", period: "1", time: "936", type: "penalty", call: "up" },
    { id: "saved", period: "1", time: "11:36", type: "penalty", call: "yes" },
    { id: "far", period: "1", time: "1200", type: "penalty", call: "x" }
  ]);
  assert.deepStrictEqual(hits.map(c => c.id), ["digits", "saved"]);
});

test("clock and ET labels", () => {
  assert.strictEqual(Audit.clockSeconds("11:06"), 666);
  assert.strictEqual(Audit.periodKey("OT"), "OT");
  assert.strictEqual(Audit.periodKey(4, "OT"), "OT");
  const parts = Audit.etParts(new Date("2026-12-11T11:30:00Z"));
  assert.strictEqual(parts.date, "2026-12-11");
  assert.strictEqual(parts.hour, 6);
  assert.strictEqual(parts.minute, 30);
  assert.ok(/6:30 AM ET$/.test(Audit.formatET("2026-12-11T11:30:00Z")));
});

test("pay periods and location hours are unchanged", () => {
  const html = fs.readFileSync(path.join(__dirname, "../gigs/index.html"), "utf8");
  const m = html.match(/\/\*LOGIC-START\*\/([\s\S]*?)\/\*LOGIC-END\*\//);
  assert.ok(m, "logic block missing");
  const sandbox = { module: { exports: {} } };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(m[1], sandbox);
  const api = sandbox.module.exports;
  const nov5 = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/schedule.json"), "utf8")).games.find(g => g.id === "nhl-2026-11-05-ANA-EDM");
  assert.strictEqual(api.posFor(nov5.role), "SAV");
  assert.strictEqual(api.posFor("Shot Attempts - Visitor"), "SAV");
  assert.strictEqual(api.posFor("Shot Attempts - Home"), "SAH");
  assert.strictEqual(api.canonPos("SA-V"), "SAV");
  assert.strictEqual(api.canonPos("SA-H"), "SAH");
  assert.strictEqual(api.canonPos("EA"), "EA");
  assert.strictEqual(api.posFor("Central Scorer - Event Analyst"), "EA");
  const inPerson = api.gameToShift({id:"phi", date:"2026-12-18", time:"19:00", away:"DET", home:"PHI", role:"Shot Attempts - Visitor", remote:false, needsConfirm:true});
  assert.strictEqual(inPerson.mode, "In-person");
  assert.strictEqual(inPerson.notes, "");
  assert.strictEqual(api.hoursOf(inPerson), 5);
  assert.strictEqual(api.gameToShift({id:"x",date:"2026-12-12",time:"15:30",away:"PIT",home:"TBL",role:"Central Scorer - Shot Attempts - Visitor",gameNumber:516,remote:true,needsConfirm:true}).notes, "");
  assert.strictEqual(api.userNote("3:30 PM ET start. Hours estimated – confirm. Central Scorer - Shot Attempts - Visitor (Game #516)"), "");
  assert.strictEqual(api.userNote("8:00 PM start. Hours estimated – confirm"), "");
  assert.strictEqual(api.userNote("3:30 PM ET start. Hours estimated – confirm. Central Scorer - Shot Attempts - Visitor (Game #516) Bring headset"), "Bring headset");
  assert.strictEqual(api.userNote("Bring headset"), "Bring headset");
  assert.strictEqual(api.defaultHours("Remote"), 4);
  assert.strictEqual(api.defaultHours("In-person"), 5);
  assert.strictEqual(api.hoursOf({ hours: "", start: "19:00", end: "", mode: "Remote" }), 4);
  assert.strictEqual(api.hoursOf({ hours: "", start: "19:00", end: "", mode: "In-person" }), 5);
  assert.strictEqual(api.hoursOf({ hours: "5.25", start: "17:00", end: "22:15", mode: "In-person" }), 5.25);
  assert.strictEqual(api.periodFor("2026-12-01", api.DEF_SET).payday, "2026-12-30");
  assert.strictEqual(api.periodFor("2026-12-15", api.DEF_SET).payday, "2026-12-30");
  assert.strictEqual(api.periodFor("2026-12-20", api.DEF_SET).payday, "2027-01-15");
  assert.strictEqual(api.periodFor("2026-11-22", api.DEF_SET).payday, "2026-12-15");
  const legacy = { hours: "3", end: "", confirm: true, notes: "Hours estimated – confirm" };
  assert.strictEqual(api.legacyDefaultHours(legacy), true);
  assert.strictEqual(api.clearLegacyDefaultHours([legacy]), 1);
  assert.strictEqual(legacy.hours, "");
  const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/schedule.json"), "utf8"));
  const flyers = ["nhl-2026-11-17-337", "nhl-2026-11-28-423", "nhl-2026-12-03-452", "nhl-2026-12-11-511"];
  for (const id of flyers) {
    const g = schedule.games.find(x => x.id === id);
    assert.strictEqual(g.remote, false, id);
    const shift = api.gameToShift(g);
    assert.strictEqual(shift.mode, "In-person");
    assert.strictEqual(shift.hours, "");
    assert.strictEqual(api.hoursOf(shift), 5);
    assert.strictEqual(api.grossOf(shift, api.DEF_SET), 145);
  }
  assert.strictEqual(schedule.games.find(g => g.id === "nhl-2026-12-12-516").remote, true);
  assert.strictEqual(schedule.games.find(g => g.id === "nhl-2026-11-05-ANA-EDM").remote, true);
  const saved = [
    { id: "nhl-2026-11-17-337", mode: "Remote", hours: "", end: "", away: "BUF", home: "PHI", notes: "keep me" },
    { id: "2026020423", mode: "Remote", hours: "4.5", end: "23:00", away: "NYI", home: "PHI" },
    { id: "nhl-2026-12-03-452", mode: "Remote", hours: "", away: "NYI", home: "PHI" },
    { id: "nhl-2026-12-11-511", mode: "In-person", hours: "", away: "CGY", home: "PHI" },
    { id: "nhl-2026-12-12-516", mode: "Remote", hours: "", away: "PIT", home: "TBL" },
    { id: "s-user", mode: "Remote", hours: "6", away: "DET", home: "PHI", notes: "typed" }
  ];
  const before = saved.length;
  assert.strictEqual(api.markFlyersInPerson(saved), 3);
  assert.strictEqual(saved.length, before);
  assert.strictEqual(saved[0].mode, "In-person");
  assert.strictEqual(saved[0].hours, "");
  assert.strictEqual(saved[0].notes, "keep me");
  assert.strictEqual(api.hoursOf(saved[0]), 5);
  assert.strictEqual(saved[1].mode, "In-person");
  assert.strictEqual(saved[1].hours, "4.5");
  assert.strictEqual(saved[1].end, "23:00");
  assert.strictEqual(api.grossOf(saved[1], api.DEF_SET), 4.5 * 29);
  assert.strictEqual(saved[2].mode, "In-person");
  assert.strictEqual(saved[4].mode, "Remote");
  assert.strictEqual(saved[5].mode, "Remote");
  assert.strictEqual(saved[5].hours, "6");
  assert.strictEqual(api.markFlyersInPerson(saved), 0);
  const dec16 = schedule.games.find(g => g.id === "nhl-2026-12-16-547");
  assert.strictEqual(dec16.home, "PHI");
  assert.strictEqual(dec16.remote, false);
  const forced = api.gameToShift({id:"phi-remote", date:"2026-12-16", time:"19:30", away:"NYR", home:"PHI", role:"Central Scorer - Event Analyst", remote:true, needsConfirm:true});
  assert.strictEqual(forced.mode, "In-person");
  assert.strictEqual(forced.hours, "");
  assert.strictEqual(api.hoursOf(forced), 5);
  assert.strictEqual(api.grossOf(forced, api.DEF_SET), 145);
  assert.strictEqual(api.gameToShift({id:"away", date:"2026-12-12", away:"PIT", home:"TBL", role:"Central Scorer - Shot Attempts - Visitor", remote:true}).mode, "Remote");
  schedule.games.filter(g => g.home === "PHI").forEach(g => {
    assert.strictEqual(api.gameToShift(g).mode, "In-person", g.id);
  });
  const phone = [
    { id: "nhl-2026-12-16-547", mode: "Remote", hours: "", home: "PHI", away: "NYR", notes: "keep" },
    { id: "nhl-2026-12-18-562", mode: "Remote", hours: "6", home: "PHI", away: "DET" },
    { id: "nhl-2026-12-12-516", mode: "Remote", hours: "", home: "TBL", away: "PIT" },
    { id: "s-extra", mode: "Remote", hours: "3", home: "EDM", away: "ANA" }
  ];
  assert.strictEqual(api.markPhiHomeInPerson(phone), 2);
  assert.strictEqual(phone.length, 4);
  assert.strictEqual(phone[0].mode, "In-person");
  assert.strictEqual(phone[0].hours, "");
  assert.strictEqual(phone[0].notes, "keep");
  assert.strictEqual(api.grossOf(phone[0], api.DEF_SET), 145);
  assert.strictEqual(phone[1].mode, "In-person");
  assert.strictEqual(phone[1].hours, "6");
  assert.strictEqual(api.grossOf(phone[1], api.DEF_SET), 174);
  assert.strictEqual(phone[2].mode, "Remote");
  assert.strictEqual(phone[3].mode, "Remote");
  assert.strictEqual(api.markPhiHomeInPerson(phone), 0);
  const dec16shift = api.gameToShift(dec16);
  assert.strictEqual(dec16shift.gameTime, "19:30");
  assert.strictEqual(dec16shift.start, "17:30");
  assert.strictEqual(api.shownTime(dec16shift), "19:30");
  assert.strictEqual(api.shownTime({ start: "18:00" }), "18:00");
  assert.strictEqual(api.hoursOf(dec16shift), 5);
  assert.strictEqual(api.grossOf(dec16shift, api.DEF_SET), 145);
  const remote7 = api.gameToShift({ id: "remote-7", date: "2026-12-01", time: "19:00", away: "FLA", home: "NYI", role: "Central Scorer - Event Analyst", remote: true, needsConfirm: true });
  assert.strictEqual(remote7.mode, "Remote");
  assert.strictEqual(remote7.start, "18:00");
  assert.strictEqual(remote7.gameTime, "19:00");
  assert.strictEqual(api.shownTime(remote7), "19:00");
  assert.strictEqual(api.hoursOf(remote7), 4);
  assert.strictEqual(api.grossOf(remote7, api.DEF_SET), 116);
  assert.strictEqual(api.clockInFromGame("19:30", "In-person"), "17:30");
  assert.strictEqual(api.clockInFromGame("19:00", "Remote"), "18:00");
  const worked = api.gameToShift(schedule.games.find(g => g.id === "nhl-2026-11-01-230"));
  assert.strictEqual(worked.status, "worked");
  assert.strictEqual(worked.start, "17:00");
  assert.strictEqual(worked.hours, "4");
  const pending = [
    { id: "nhl-2026-12-16-547", date: "2026-12-16", away: "NYR", home: "PHI", mode: "In-person", start: "19:30", end: "", hours: "", status: "upcoming" },
    { id: "remote-7", date: "2026-12-01", away: "FLA", home: "NYI", mode: "Remote", start: "19:00", end: "", hours: "", status: "upcoming" },
    { id: "hand", date: "2026-12-18", away: "DET", home: "PHI", mode: "In-person", start: "16:00", end: "", hours: "", status: "upcoming" },
    { id: "nhl-2026-11-01-230", date: "2026-11-01", away: "EDM", home: "NYR", mode: "Remote", start: "17:00", end: "21:00", hours: "4", status: "worked" },
    { id: "span", date: "2026-12-06", away: "NSH", home: "STL", mode: "Remote", start: "17:00", end: "21:00", hours: "", status: "upcoming" }
  ];
  assert.strictEqual(api.markClockInOffset(pending, schedule.games), 3);
  assert.strictEqual(pending[0].start, "17:30");
  assert.strictEqual(pending[0].gameTime, "19:30");
  assert.strictEqual(api.grossOf(pending[0], api.DEF_SET), 145);
  assert.strictEqual(pending[1].start, "18:00");
  assert.strictEqual(pending[1].gameTime, "19:00");
  assert.strictEqual(api.grossOf(pending[1], api.DEF_SET), 116);
  assert.strictEqual(pending[2].start, "16:00");
  assert.strictEqual(pending[3].start, "17:00");
  assert.strictEqual(pending[3].gameTime, undefined);
  assert.strictEqual(pending[4].start, "16:00");
  assert.strictEqual(pending[4].end, "20:00");
  assert.strictEqual(api.hoursOf(pending[4]), 4);
  assert.strictEqual(api.markClockInOffset(pending, schedule.games), 0);
  assert.ok(!/\.rem\.done\{background/.test(html));
  assert.ok(!/\.fly\.done\{background/.test(html));
  assert.ok(html.includes(".cal .d.rem{background:#c42a24}"));
  assert.ok(html.includes(".cal .d.fly{background:#d06800}"));
});

test("January 2027 roles refresh on unconfirmed schedule sync", () => {
  const gigs = fs.readFileSync(path.join(__dirname, "../gigs/schedule.json"));
  const pub = fs.readFileSync(path.join(__dirname, "../apps/clocked/public/schedule.json"));
  assert.ok(gigs.equals(pub), "schedule.json copies must stay byte-for-byte identical");
  const schedule = JSON.parse(gigs.toString("utf8"));
  assert.strictEqual(schedule.updated, "2026-12-20T02:23:00-05:00");
  const wanted = {
    "nhl-2027-01-02-656": "Central Scorer - Shot Attempts - Visitor",
    "nhl-2027-01-09-711": "Central Scorer - Event Analyst",
    "nhl-2027-01-12-729": "Central Scorer - Shot Attempts - Home",
    "nhl-2027-01-15-756": "Central Scorer - Shot Attempts - Home",
    "nhl-2027-01-18-784": "Central Scorer - Shot Attempts - Visitor",
    "nhl-2027-01-23-818": "Central Scorer - Shot Attempts - Home",
    "nhl-2027-01-28-850": "Shot Attempts - Visitor",
    "nhl-2027-01-30-871": "Central Scorer - Shot Attempts - Visitor"
  };
  for (const [id, role] of Object.entries(wanted)) {
    assert.strictEqual(schedule.games.find(g => g.id === id).role, role, id);
  }
  const html = fs.readFileSync(path.join(__dirname, "../gigs/index.html"), "utf8");
  const m = html.match(/\/\*LOGIC-START\*\/([\s\S]*?)\/\*LOGIC-END\*\//);
  const sandbox = { module: { exports: {} } };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(m[1], sandbox);
  const api = sandbox.module.exports;
  const jan2 = schedule.games.find(g => g.id === "nhl-2027-01-02-656");
  const saved = [
    { id: "nhl-2027-01-02-656", date: "2027-01-02", away: "MTL", home: "FLA", position: "Scorer", mode: "Remote", start: "12:00", end: "", hours: "", status: "upcoming", confirm: true, notes: "", gameTime: "13:00" },
    { id: "nhl-2027-01-09-711", date: "2027-01-09", away: "NYI", home: "EDM", position: "Scorer", mode: "Remote", start: "14:30", end: "", hours: "4.5", status: "upcoming", confirm: false, notes: "keep hours", gameTime: "15:30" },
    { id: "nhl-2027-01-12-729", date: "2027-01-12", away: "NJD", home: "BUF", position: "Scorer", mode: "Remote", start: "18:00", end: "22:00", hours: "4", status: "worked", confirm: false, notes: "", gameTime: "19:00" }
  ];
  const imported = saved.map(s => s.id);
  const merged = api.mergeSchedule(saved, imported, schedule.games);
  const open = merged.shifts.find(s => s.id === "nhl-2027-01-02-656");
  assert.strictEqual(open.position, api.posFor(jan2.role));
  assert.strictEqual(open.position, "SAV");
  assert.strictEqual(open.hours, "");
  assert.strictEqual(open.status, "upcoming");
  assert.strictEqual(open.confirm, true);
  assert.strictEqual(open.start, "12:00");
  const confirmed = merged.shifts.find(s => s.id === "nhl-2027-01-09-711");
  assert.strictEqual(confirmed.position, "Scorer");
  assert.strictEqual(confirmed.hours, "4.5");
  assert.strictEqual(confirmed.notes, "keep hours");
  const worked = merged.shifts.find(s => s.id === "nhl-2027-01-12-729");
  assert.strictEqual(worked.position, "Scorer");
  assert.strictEqual(worked.status, "worked");
  assert.strictEqual(worked.hours, "4");
  assert.strictEqual(merged.added, schedule.games.filter(g => !imported.includes(g.id)).length);
});

test("export CSV round-trips and merges onto the same game without a duplicate", () => {
  const html = fs.readFileSync(path.join(__dirname, "../gigs/index.html"), "utf8");
  const m = html.match(/\/\*LOGIC-START\*\/([\s\S]*?)\/\*LOGIC-END\*\//);
  const sandbox = { module: { exports: {} } };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(m[1], sandbox);
  const api = sandbox.module.exports;
  const oldPhone = [
    { id: "nhl-2026-12-16-547", date: "2026-12-16", away: "NYR", home: "PHI", position: "EA", mode: "In-person", start: "17:30", end: "", hours: "5.25", rate: "", status: "worked", confirm: false, notes: "Sat, headset" },
    { id: "s-extra", date: "2026-11-02", away: "BOS", home: "PHI", position: "SAV", mode: "In-person", start: "17:00", end: "22:00", hours: "", rate: "", status: "worked", confirm: true, notes: "note, with comma" }
  ];
  const csv = api.toCSV(oldPhone);
  assert.ok(csv.startsWith(api.COLS.join(",")));
  const parsed = api.parseCSV(csv);
  assert.strictEqual(parsed.length, 2);
  assert.strictEqual(parsed[0].hours, "5.25");
  assert.strictEqual(parsed[0].status, "worked");
  assert.strictEqual(parsed[0].confirm, false);
  assert.strictEqual(parsed[1].notes, "note, with comma");
  assert.strictEqual(parsed[1].confirm, true);
  const again = api.parseCSV(api.toCSV(parsed));
  assert.deepStrictEqual(again, parsed);
  const here = [
    { id: "local-dec16", date: "2026-12-16", away: "NYR", home: "PHI", position: "EA", mode: "In-person", start: "17:30", end: "", hours: "", status: "upcoming", confirm: true, notes: "", gameTime: "19:30" }
  ];
  const oldHeader = "id,date,away,home,position,mode,start,end,hours,rate,status,confirm,notes\n" +
    "old-id,2026-12-16,NYR,PHI,EA,In-person,17:30,,5.25,,worked,false,\"Sat, headset\"\n";
  const merged = api.mergeShiftCSV(here, api.parseCSV("\uFEFF" + oldHeader));
  assert.strictEqual(merged.updated, 1);
  assert.strictEqual(merged.added, 0);
  assert.strictEqual(merged.shifts.length, 1);
  assert.strictEqual(merged.shifts[0].id, "local-dec16");
  assert.strictEqual(merged.shifts[0].hours, "5.25");
  assert.strictEqual(merged.shifts[0].status, "worked");
  assert.strictEqual(merged.shifts[0].notes, "Sat, headset");
  assert.strictEqual(merged.shifts[0].gameTime, "19:30");
  const withNew = api.mergeShiftCSV(merged.shifts, api.parseCSV(csv));
  assert.strictEqual(withNew.updated, 1);
  assert.strictEqual(withNew.added, 1);
  assert.strictEqual(withNew.shifts.length, 2);
  const backup = api.packBackup({ gt_shifts: here, gt_pays: { "2026-12-30": { amount: 116, at: "2026-12-30" } }, gt_set: { rate: 29 }, gt_calls: { a: [] }, gt_imported: ["nhl-2026-12-16-547"], gt_audit_seen: {} });
  assert.deepStrictEqual(api.BACKUP_KEYS.every(k => k in backup), true);
  assert.deepStrictEqual(api.unpackBackup(JSON.stringify(backup)).gt_pays["2026-12-30"].amount, 116);
  assert.strictEqual(api.unpackBackup("[]"), null);
});

test("slates before the first final-horn night are not snapshotted", () => {
  const { spawnSync } = require("child_process");
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/config.json"), "utf8"));
  const fallback = JSON.parse(fs.readFileSync(path.join(__dirname, "../apps/clocked/fallback/audits/config.json"), "utf8"));
  assert.strictEqual(config.firstSlateDate, "2026-12-16");
  assert.strictEqual(fallback.firstSlateDate, config.firstSlateDate);
  assert.strictEqual(Audit.beforeFirstSlate("2026-12-15", config.firstSlateDate), true);
  assert.strictEqual(Audit.beforeFirstSlate("2026-12-10", config.firstSlateDate), true);
  assert.strictEqual(Audit.beforeFirstSlate("2026-12-16", config.firstSlateDate), false);
  assert.strictEqual(Audit.beforeFirstSlate("2026-12-17", config.firstSlateDate), false);
  assert.strictEqual(Audit.beforeFirstSlate("", config.firstSlateDate), false);
  const upcoming = [
    Audit.slateDate({ date: "2026-12-16", hour: 20, minute: 0 }, "horn"),
    Audit.slateDate({ date: "2026-12-17", hour: 0, minute: 30 }, "horn"),
    Audit.slateDate({ date: "2026-12-17", hour: 2, minute: 30 }, "horn"),
    Audit.slateDate({ date: "2026-12-17", hour: 7, minute: 17 }, "morning"),
    Audit.slateDate({ date: "2026-12-17", hour: 9, minute: 47 }, "morning")
  ];
  upcoming.forEach(slate => {
    assert.ok(slate >= "2026-12-16", slate);
    assert.strictEqual(Audit.beforeFirstSlate(slate, config.firstSlateDate), false, slate);
  });
  const stillDec15 = Audit.slateDate({ date: "2026-12-16", hour: 18, minute: 8 }, "morning");
  assert.strictEqual(stillDec15, "2026-12-15");
  assert.strictEqual(Audit.beforeFirstSlate(stillDec15, config.firstSlateDate), true);
  const root = path.join(__dirname, "..");
  function run(env) {
    return spawnSync(process.execPath, ["scripts/overnight-changes.js"], {
      cwd: root,
      env: Object.assign({}, process.env, env),
      encoding: "utf8"
    });
  }
  const byDate = run({ AUDIT_DATE: "2026-12-15", AUDIT_MODE: "morning", AUDIT_WRITE: "1" });
  assert.strictEqual(byDate.status, 0, byDate.stderr);
  assert.match(byDate.stdout, /Slate 2026-12-15/);
  assert.match(byDate.stdout, /Nothing to snapshot/);
  assert.doesNotMatch(byDate.stdout, /GET /);
  const byGame = run({ AUDIT_GAME: "2026020536", AUDIT_DATE: "2026-12-15", AUDIT_MODE: "horn", AUDIT_WRITE: "1" });
  assert.strictEqual(byGame.status, 0, byGame.stderr);
  assert.match(byGame.stdout, /Skipping 2026020536 on 2026-12-15/);
  assert.doesNotMatch(byGame.stdout, /GET /);
  assert.ok(!fs.existsSync(path.join(root, "gigs/audits/2026020536")));
});

test("Dec 15 audit files are gone and earlier nights remain", () => {
  const ids = [2026020536, 2026020537, 2026020538, 2026020539, 2026020540, 2026020541, 2026020542, 2026020543, 2026020544, 2026020545, 2026020546];
  const kept = [2026020516, 2026020511, 2026020499];
  for (const root of ["gigs/audits", "apps/clocked/fallback/audits"]) {
    const index = JSON.parse(fs.readFileSync(path.join(__dirname, "..", root, "index.json"), "utf8"));
    assert.ok(Array.isArray(index.games) && Array.isArray(index.nights), root);
    assert.deepStrictEqual(index.games.filter(g => g.date < "2026-12-16").map(g => g.date), ["2026-12-12", "2026-12-11", "2026-12-10"], root);
    ["2026-12-12", "2026-12-11", "2026-12-10"].forEach(date => assert.ok(index.nights.some(n => n.date === date), root + " " + date));
    assert.ok(!index.nights.some(n => n.date === "2026-12-15"), root);
    kept.forEach(id => assert.ok(index.games.some(g => g.gameId === id), root + " " + id));
    ids.forEach(id => assert.ok(!index.games.some(g => g.gameId === id), root + " " + id));
    index.games.filter(g => g.status === "pending").forEach(g => {
      assert.ok(g.date >= "2026-12-16", root + " " + g.gameId);
      assert.strictEqual(g.message, "Waiting for the final horn", root + " " + g.gameId);
      assert.ok(!g.baselineAt && !g.morningAt, root + " " + g.gameId);
    });
    assert.strictEqual(index.nights.reduce((n, night) => n + night.games.length, 0), index.games.length, root);
    assert.ok(!JSON.stringify(index).includes("2026-12-15"), root);
    ids.forEach(id => assert.ok(!fs.existsSync(path.join(__dirname, "..", root, String(id))), root + " " + id));
    kept.forEach(id => assert.ok(fs.existsSync(path.join(__dirname, "..", root, String(id), "status.json")), root + " " + id));
  }
});

test("the night slate and the morning slate follow Eastern Time", () => {
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 21, minute: 0 }, "horn"), "2026-12-16");
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 0, minute: 30 }, "horn"), "2026-12-15");
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 2, minute: 30 }, "horn"), "2026-12-15");
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 7, minute: 17 }, "morning"), "2026-12-15");
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 9, minute: 47 }, "morning"), "2026-12-15");
  assert.strictEqual(Audit.slateDate({ date: "2026-12-16", hour: 1, minute: 0 }, "morning"), "2026-12-14");
});

test("FINAL is not a baseline lock; OFF and OFFICIAL are", () => {
  assert.deepStrictEqual(Audit.FINAL_STATES, ["OFF", "OFFICIAL"]);
  assert.strictEqual(Audit.isFinalState("FINAL"), false);
  assert.strictEqual(Audit.isFinalState("final"), false);
  assert.strictEqual(Audit.isFinalState("OFF"), true);
  assert.strictEqual(Audit.isFinalState("OFFICIAL"), true);
  assert.strictEqual(Audit.isFinalState("LIVE"), false);
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/config.json"), "utf8"));
  const fallback = JSON.parse(fs.readFileSync(path.join(__dirname, "../apps/clocked/fallback/audits/config.json"), "utf8"));
  assert.deepStrictEqual(config.finalStates, ["OFF", "OFFICIAL"]);
  assert.deepStrictEqual(fallback.finalStates, config.finalStates);
  const night = { date: "2026-12-16", hour: 22, minute: 0 };
  const horn = { mode: "horn", hasBaseline: false, hasMorning: false, gameDate: "2026-12-16", now: night };
  assert.strictEqual(Audit.decideAction(Object.assign({}, horn, { final: Audit.isFinalState("FINAL") })).action, "wait");
  assert.strictEqual(Audit.decideAction(Object.assign({}, horn, { final: Audit.isFinalState("OFF") })).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, horn, { final: Audit.isFinalState("OFFICIAL") })).action, "baseline");
  const auto = Object.assign({}, horn, { mode: "auto" });
  assert.strictEqual(Audit.decideAction(Object.assign({}, auto, { final: Audit.isFinalState("FINAL") })).action, "wait");
  assert.strictEqual(Audit.decideAction(Object.assign({}, auto, { final: Audit.isFinalState("OFF") })).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, auto, { final: Audit.isFinalState("OFFICIAL") })).action, "baseline");
});

test("final-horn mode baselines a final game and skips the rest", () => {
  const live = { mode: "horn", final: false, hasBaseline: false, gameDate: "2026-12-15", now: { date: "2026-12-15", hour: 22, minute: 0 } };
  assert.strictEqual(Audit.decideAction(live).action, "wait");
  const ready = Object.assign({}, live, { final: true });
  assert.strictEqual(Audit.decideAction(ready).action, "baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, ready, { hasBaseline: true })).action, "done");
  const lateClock = { date: "2026-12-16", hour: 19, minute: 0 };
  assert.strictEqual(Audit.decideAction(Object.assign({}, ready, { now: lateClock })).action, "baseline");
});

test("morning mode diffs a night baseline and records a miss", () => {
  const base = { mode: "morning", final: true, gameDate: "2026-12-15", now: { date: "2026-12-16", hour: 7, minute: 17 } };
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: false })).action, "missed-baseline");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: false, final: false })).action, "wait");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: true })).action, "morning");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: true, hasMorning: true })).action, "done");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: true, hasMorning: true, refresh: true })).action, "morning");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: true, baselineLate: true })).action, "done");
  assert.strictEqual(Audit.decideAction(Object.assign({}, base, { hasBaseline: true, baselineLate: true, force: true })).action, "morning");
});

test("the slate keeps preseason, regular season, and playoffs", () => {
  assert.strictEqual(Audit.includeSlateGame({ id: 1, gameType: 1, gameScheduleState: "OK" }), true);
  assert.strictEqual(Audit.includeSlateGame({ id: 2, gameType: 2 }), true);
  assert.strictEqual(Audit.includeSlateGame({ id: 3, gameType: 3, gameScheduleState: "OK" }), true);
  assert.strictEqual(Audit.includeSlateGame({ id: 4, gameType: 2, gameScheduleState: "CNCL" }), false);
  assert.strictEqual(Audit.includeSlateGame({ id: 5, gameType: 2, gameScheduleState: "PPD" }), false);
  assert.strictEqual(Audit.includeSlateGame({ id: 6, gameType: 4 }), false);
  assert.strictEqual(Audit.includeSlateGame({ gameType: 2 }), false);
});

test("SAH, SAV, and EA counts follow the shooting team", () => {
  const awayShot = { type: "shot-on-goal", before: ev({ team: "PIT", type: "shot-on-goal" }), after: ev({ team: "PIT", type: "shot-on-goal", shotType: "wrist" }) };
  const homeShot = { type: "missed-shot", before: null, after: ev({ team: "PHI", type: "missed-shot" }) };
  const goal = { type: "goal", before: ev({ team: "PIT", type: "goal" }), after: ev({ team: "PIT", type: "goal" }) };
  const pen = { type: "penalty", before: ev({ team: "PHI", type: "penalty" }), after: null };
  const hit = { type: "hit", before: ev({ team: "PHI", type: "hit" }), after: ev({ team: "PHI", type: "hit" }) };
  assert.deepStrictEqual(Audit.changeRoles(awayShot, "PIT", "PHI"), ["SAV"]);
  assert.deepStrictEqual(Audit.changeRoles(homeShot, "PIT", "PHI"), ["SAH"]);
  assert.deepStrictEqual(Audit.changeRoles(goal, "PIT", "PHI"), ["SAV", "EA"]);
  assert.deepStrictEqual(Audit.changeRoles(pen, "PIT", "PHI"), ["EA"]);
  assert.deepStrictEqual(Audit.changeRoles(hit, "PIT", "PHI"), ["EA"]);
  assert.deepStrictEqual(Audit.roleCounts([awayShot, homeShot, goal, pen, hit], "PIT", "PHI"), { SAH: 1, SAV: 2, EA: 3 });
  const blocked = Audit.normalizePlay({
    eventId: 12,
    periodDescriptor: { number: 1, periodType: "REG" },
    timeInPeriod: "04:00",
    typeDescKey: "blocked-shot",
    details: { eventOwnerTeamId: 5, shootingPlayerId: 9, xCoord: 40, yCoord: 2, zoneCode: "O" }
  }, new Map(), { 5: "PIT" });
  assert.strictEqual(blocked.team, "PIT");
  assert.deepStrictEqual(Audit.eventRoles(blocked, "PIT", "PHI"), ["SAV"]);
});

test("automated hits, giveaways, and takeaways hide unless a scored type is involved", () => {
  const hit = { kind: "changed", type: "hit", before: ev({ type: "hit" }), after: ev({ type: "hit", team: "EDM" }) };
  const addedGive = { kind: "added", type: "giveaway", before: null, after: ev({ type: "giveaway" }) };
  const removedTake = { kind: "removed", type: "takeaway", before: ev({ type: "takeaway" }), after: null };
  const shotToHit = { kind: "changed", type: "hit", before: ev({ type: "shot-on-goal" }), after: ev({ type: "hit" }) };
  const hitToShot = { kind: "changed", type: "shot-on-goal", before: ev({ type: "hit" }), after: ev({ type: "shot-on-goal" }) };
  const giveToTake = { kind: "changed", type: "takeaway", before: ev({ type: "giveaway" }), after: ev({ type: "takeaway" }) };
  const shot = { kind: "changed", type: "shot-on-goal", before: ev({ type: "missed-shot" }), after: ev({ type: "shot-on-goal" }) };
  const faceoff = { kind: "changed", type: "faceoff", before: ev({ type: "faceoff" }), after: ev({ type: "faceoff", team: "EDM" }) };
  assert.deepStrictEqual(Audit.AUTOMATED_TYPES, ["hit", "giveaway", "takeaway"]);
  assert.strictEqual(Audit.isAutomatedType("hit"), true);
  assert.strictEqual(Audit.isAutomatedType("giveaway"), true);
  assert.strictEqual(Audit.isAutomatedType("takeaway"), true);
  assert.strictEqual(Audit.isAutomatedType("shot-on-goal"), false);
  assert.strictEqual(Audit.isAutomatedChange(hit), true);
  assert.strictEqual(Audit.isAutomatedChange(addedGive), true);
  assert.strictEqual(Audit.isAutomatedChange(removedTake), true);
  assert.strictEqual(Audit.isAutomatedChange(giveToTake), true);
  assert.strictEqual(Audit.isAutomatedChange(shotToHit), false);
  assert.strictEqual(Audit.isAutomatedChange(hitToShot), false);
  assert.strictEqual(Audit.isAutomatedChange(shot), false);
  assert.strictEqual(Audit.isAutomatedChange(faceoff), false);
  const automated = [];
  for (let i = 0; i < 10; i++) automated.push(i % 3 === 0 ? hit : i % 3 === 1 ? addedGive : removedTake);
  const mixed = [shot, Object.assign({}, shot, { type: "missed-shot" })].concat(automated);
  assert.strictEqual(mixed.length, 12);
  assert.strictEqual(Audit.visibleChanges(mixed, false).length, 2);
  assert.strictEqual(Audit.visibleChanges(mixed, true).length, 12);
  assert.deepStrictEqual(Audit.countChanges(Audit.visibleChanges(mixed, false)), { added: 0, removed: 0, changed: 2 });
  assert.strictEqual(Audit.automatedCount(mixed), 10);
  const onlyAuto = automated.slice();
  assert.strictEqual(Audit.visibleChanges(onlyAuto, false).length, 0);
  assert.strictEqual(Audit.visibleChanges(onlyAuto, true).length, 10);
  const keptFlip = Audit.visibleChanges([shotToHit, hit, hitToShot], false);
  assert.deepStrictEqual(keptFlip.map(c => c.before.type + "->" + c.after.type), ["shot-on-goal->hit", "hit->shot-on-goal"]);
  const stored = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/2026020554/diff.json"), "utf8"));
  assert.ok(stored.changes.some(c => Audit.isAutomatedChange(c)), "pipeline diffs still keep automated events");
  assert.strictEqual(stored.changes.length, 6);
  assert.strictEqual(Audit.visibleChanges(stored.changes, false).length, 4);
  assert.strictEqual(Audit.countChanges(Audit.visibleChanges(stored.changes, false)).changed, 3);
  const onlyHits = JSON.parse(fs.readFileSync(path.join(__dirname, "../gigs/audits/2026020557/diff.json"), "utf8"));
  assert.strictEqual(onlyHits.changes.length, 3);
  assert.strictEqual(Audit.visibleChanges(onlyHits.changes, false).length, 1);
  assert.strictEqual(Audit.headline(Audit.visibleChanges(onlyHits.changes, false)), "Type changed · Missed shot → Blocked shot");
});

test("a compact baseline diffs clean against the full events", () => {
  const events = [
    ev({ eventId: 1, shotType: "snap", coords: { x: 0, y: -4 }, reason: null, penalty: null, strength: "5 on 5" }),
    ev({ eventId: 2, type: "penalty", shotType: null, coords: null, penalty: { desc: "hooking", duration: 2, severity: "MIN" }, players: [{ role: "took", id: 97, name: "McDavid", number: 97, team: "EDM" }] }),
    ev({ eventId: 3, type: "goal", team: "PHI", shotType: "wrist" })
  ];
  const round = Audit.compactValue(JSON.parse(JSON.stringify(events)));
  assert.strictEqual(Audit.diffEvents(events, round).length, 0);
  assert.ok(JSON.stringify(round).length < JSON.stringify(events).length);
});

test("schedule rows match an NHL id and Philadelphia stays in person", () => {
  const games = [
    { id: "nhl-2026-12-16-547", date: "2026-12-16", away: "NYR", home: "PHI", role: "Event Analyst", gameNumber: 547, remote: true },
    { id: "nhl-2026-12-12-516", date: "2026-12-12", away: "PIT", home: "TBL", role: "Central Scorer - Shot Attempts - Visitor", gameNumber: 516, remote: true }
  ];
  assert.strictEqual(Audit.matchScheduleGame(games, { id: 2026020547, date: "2026-12-16", away: "NYR", home: "PHI" }).id, "nhl-2026-12-16-547");
  assert.strictEqual(Audit.matchScheduleGame(games, { date: "2026-12-12", away: "PIT", home: "TBL" }).role, games[1].role);
  assert.strictEqual(Audit.positionForRole("Central Scorer - Shot Attempts - Visitor"), "SAV");
  assert.strictEqual(Audit.positionForRole("Central Scorer - Shot Attempts - Home"), "SAH");
  assert.strictEqual(Audit.positionForRole("Event Analyst"), "EA");
  assert.strictEqual(Audit.positionForRole("Central Scorer - Event Analyst"), "EA");
  assert.strictEqual(Audit.positionForRole("Shot Attempts - Visitor"), "SAV");
  assert.strictEqual(Audit.inPersonGame(games[0], "PHI"), true);
  assert.strictEqual(Audit.inPersonGame(games[1], "TBL"), false);
  assert.strictEqual(Audit.inPersonGame({ remote: false, home: "TBL" }, "TBL"), true);
});

test("overnightDay stays on the previous ET date until 5 AM", () => {
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const src = html.slice(html.indexOf("function overnightDay"), html.indexOf("function auditKindLine"));
    function run(iso, todayOverride) {
      const RealDate = Date;
      const fixed = new RealDate(iso);
      class FakeDate extends RealDate {
        constructor(...args) {
          if (!args.length) super(fixed.getTime());
          else super(...args);
        }
        static now() { return fixed.getTime(); }
      }
      const context = {
        window: { Audit, __TODAY__: todayOverride },
        Audit,
        Date: FakeDate,
        today: () => "local-today"
      };
      vm.createContext(context);
      vm.runInContext(src + "\nthis.overnightDay = overnightDay;", context);
      return context.overnightDay();
    }
    assert.strictEqual(run("2026-12-19T06:30:00.000Z"), "2026-12-18", file + " 1:30 AM ET");
    assert.strictEqual(run("2026-12-19T09:59:00.000Z"), "2026-12-18", file + " 4:59 AM ET");
    assert.strictEqual(run("2026-12-19T10:00:00.000Z"), "2026-12-19", file + " 5:00 AM ET");
    assert.strictEqual(run("2026-12-19T06:30:00.000Z", "2026-12-16"), "2026-12-16", file + " __TODAY__");
  }
});

test("Overnight All NHL pins my games inside each day without a duplicate My games block", () => {
  const games = [
    { gameId: 1, date: "2026-12-20", away: "PHI", home: "BOS", startTimeUTC: "2026-12-20T18:00:00Z", startET: "1:00 PM ET", status: "pending", sample: false, mine: false },
    { gameId: 2, date: "2026-12-20", away: "NYR", home: "NYI", startTimeUTC: "2026-12-21T00:00:00Z", startET: "7:00 PM ET", status: "pending", sample: false, mine: true, role: "Central Scorer - Event Analyst", position: "EA", inPerson: false },
    { gameId: 3, date: "2026-12-19", away: "OTT", home: "CHI", startTimeUTC: "2026-12-19T23:30:00Z", startET: "6:30 PM ET", status: "baseline", sample: false, mine: true, role: "Central Scorer - Event Analyst", position: "EA", inPerson: false }
  ];
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const src = html.slice(html.indexOf("function showSampleAudits"), html.indexOf("function hasAuditDiff"));
    function renderList(filter) {
      const view = { innerHTML: "" };
      const context = {
        window: { Audit, __TODAY__: "2026-12-20" },
        Audit,
        location: { search: "" },
        URLSearchParams,
        scheduleGames: [],
        rolePatterns: Audit.DEFAULT_ROLE_PATTERNS,
        shifts: [],
        set: {},
        auditIndex: { games },
        auditFilter: filter,
        auditShowAuto: false,
        auditDayOpen: {},
        auditChecking: false,
        auditDiffs: {},
        auditSeen: {},
        localStorage: { setItem() {}, getItem(key) { return key === "gt_audit_filter" ? filter : null; } },
        document: { querySelectorAll() { return []; } },
        $: sel => (sel === "#v-audit" ? view : { onclick: null }),
        esc: v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])),
        fmtS: s => s,
        fmtPay: s => s,
        periodFor: () => ({ payday: "2027-01-15" }),
        canonPos: p => (p == null ? "" : String(p)),
        posFor: () => "EA",
        isPhiHome: g => String(g && g.home || "").toUpperCase() === "PHI",
        matchup: g => (g.away || "") + " @ " + (g.home || ""),
        today: () => "2026-12-20",
        render() {},
        runAllCheck() {},
        hasAuditDiff() { return false; },
        ensureDiff() {}
      };
      vm.createContext(context);
      vm.runInContext(src + "\nthis.renderAuditList = renderAuditList;", context);
      context.renderAuditList();
      return view.innerHTML;
    }
    const all = renderList("all");
    assert.ok(!all.includes("My games"), file + " all");
    assert.strictEqual((all.match(/NYR @ NYI/g) || []).length, 1, file + " all duplicate");
    const todayBody = all.slice(all.indexOf('data-aday="2026-12-20"'));
    const firstToday = todayBody.slice(todayBody.indexOf("abody"), todayBody.indexOf("OTT @ CHI") > 0 ? todayBody.indexOf("OTT @ CHI") : todayBody.length);
    assert.ok(firstToday.indexOf("NYR @ NYI") >= 0 && firstToday.indexOf("NYR @ NYI") < firstToday.indexOf("PHI @ BOS"), file + " pin");
    assert.ok(all.includes('audit-card mine"'), file + " accent");
    assert.ok(all.includes("EA · pays 2027-01-15"), file + " role and pay");
    assert.ok(all.includes("PHI @ BOS"), file + " slate");
    const mine = renderList("mine");
    assert.ok(!mine.includes("My games"), file + " mine heading");
    assert.ok(mine.includes("NYR @ NYI"), file + " mine today");
    assert.ok(mine.includes("OTT @ CHI"), file + " mine other day");
    assert.ok(!mine.includes("PHI @ BOS"), file + " mine filter");
    assert.strictEqual((mine.match(/NYR @ NYI/g) || []).length, 1, file + " mine duplicate");
  }
});

test("both Overnight pages and the workflow cover the full slate", () => {
  for (const file of ["gigs/index.html", "apps/clocked/ui/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    assert.ok(html.includes("All NHL"), file);
    assert.ok(html.includes("My shifts"), file);
    assert.ok(!html.includes("My games"), file);
    const list = html.slice(html.indexOf("function renderAuditList"), html.indexOf("function hasAuditDiff"));
    assert.ok(!list.includes("mineHtml"), file);
    assert.ok(!list.includes("mineToday"), file);
    assert.ok(list.includes("((auditIsMine(b)?1:0)-(auditIsMine(a)?1:0))"), file);
    assert.ok(html.includes('auditFilter==="mine"?cards.filter(auditIsMine):cards'), file);
    assert.ok(html.includes("No shifts of yours in the overnight list."), file);
    assert.ok(html.includes("matchup(g)"), file);
    assert.ok(html.includes("logo(g.away,1)"), file);
    assert.ok(html.includes("https://assets.nhle.com/logos/nhl/svg/"), file);
    assert.ok(html.includes("overnightDay"), file);
    assert.ok(html.includes("if(window.__TODAY__)return window.__TODAY__;"), file);
    assert.ok(html.includes("now.hour<5"), file);
    assert.ok(html.includes("Audit.addDays(now.date,-1)"), file);
    assert.ok(html.includes("America/New_York") || html.includes("Audit.etParts"), file);
    assert.ok(html.includes("data-aday"), file);
    assert.ok(html.includes("auditDayIsOpen"), file);
    assert.ok(html.includes("auditRoleLine"), file);
    assert.ok(html.includes('pays "+fmtPay'), file);
    const audit = html.slice(html.indexOf("function auditPatterns"), html.indexOf("function hasAuditDiff"));
    assert.ok(audit.includes("pays "), file);
    assert.ok(!/Remote/.test(audit), file);
    assert.ok(html.includes("Check now"), file);
    assert.ok(html.includes("Check all"), file);
    assert.ok(!html.includes("Check today"), file);
    assert.ok(html.includes('id="a-check-all"'), file);
    assert.ok(html.includes("runAllCheck"), file);
    assert.ok(html.includes("https://clocked-overnight-audits.tylerboylan.workers.dev"), file);
    assert.ok(html.includes('id="a-auto"'), file);
    assert.ok(html.includes("gt_audit_auto"), file);
    assert.ok(html.includes("Hits, giveaways, takeaways hidden"), file);
    assert.ok(html.includes("Hits, giveaways, takeaways shown"), file);
    assert.ok(html.includes("Audit.visibleChanges"), file);
    assert.ok(html.includes("automated event hidden") || html.includes("automated events hidden"), file);
    assert.ok(html.includes("No scored changes. Hits, giveaways, and takeaways are hidden."), file);
    assert.ok(html.includes('localStorage.getItem("gt_audit_auto")==="1"'), file);
    assert.ok(html.includes('AUDIT_ORIGIN+"/audits/"+rel'), file);
    assert.ok(html.includes('read("audits/"+rel+q)'), file);
    assert.ok(html.includes('AUDIT_ORIGIN+"/run?mode=auto"+date'), file);
    assert.ok(html.includes("runAllCheck(){runAuditCheck()}"), file);
    assert.ok(!html.includes("runAuditCheck({date:overnightDay()})"), file);
    assert.ok(html.includes("Already checked recently"), file);
    assert.ok(html.includes('toast("Updated")'), file);
    assert.ok(html.includes("https://github.com/TylerBoylan/Penalty-Tracker/actions/workflows/overnight-changes.yml"), file);
    assert.ok(html.includes("paste it in Game on GitHub Actions"), file);
    assert.ok(html.includes('window.open(WORKFLOW_URL,"_blank","noopener,noreferrer")'), file);
    assert.ok(!/ghp_|github_pat_|AKIA/.test(html), file);
  }
  const pub = fs.readFileSync(path.join(__dirname, "../apps/clocked/public/audit.js"), "utf8");
  const src = fs.readFileSync(path.join(__dirname, "../gigs/audit.js"), "utf8");
  assert.strictEqual(pub, src);
  assert.ok(fs.readFileSync(path.join(__dirname, "../gigs/sw.js"), "utf8").includes('const CACHE = "clocked-v32"'));
  assert.ok(fs.readFileSync(path.join(__dirname, "../apps/clocked/public/sw.js"), "utf8").includes('const CACHE = "clocked-sync-v18"'));
  assert.strictEqual(
    fs.readFileSync(path.join(__dirname, "../gigs/calls-speech.js"), "utf8"),
    fs.readFileSync(path.join(__dirname, "../apps/clocked/public/calls-speech.js"), "utf8")
  );
  const route = fs.readFileSync(path.join(__dirname, "../apps/clocked/src/app/api/audits/[...path]/route.ts"), "utf8");
  assert.ok(route.includes('process.env.CLOCKED_AUDITS_UPSTREAM || "https://clocked-overnight-audits.tylerboylan.workers.dev/audits"'));
  assert.ok(route.includes("upstreamUrl(rel)"));
  const yml = fs.readFileSync(path.join(__dirname, "../.github/workflows/overnight-changes.yml"), "utf8");
  assert.ok(yml.includes('cron: "7,37 1-7 * * *"'));
  assert.ok(!yml.includes("*/30 1-7"));
  assert.ok(yml.includes("8:07 PM"));
  assert.ok(yml.includes("2:37 AM"));
  assert.ok(yml.includes("9:07 PM"));
  assert.ok(yml.includes("3:37 AM"));
  assert.ok(yml.includes('cron: "17 12 * * *"'));
  assert.ok(yml.includes('cron: "47 14 * * *"'));
  assert.ok(yml.includes("MODE=horn"));
  assert.ok(yml.includes("MODE=morning"));
  assert.ok(yml.includes("firstSlateDate"));
  assert.ok(!/AUDIT_DATE:.*2026-12-15/.test(yml));
  assert.ok(!fs.existsSync(path.join(__dirname, "../.github/workflows/overnight-changes-backup.yml")));
  assert.ok(!/ghp_|github_pat_|AKIA/.test(fs.readFileSync(path.join(__dirname, "../gigs/index.html"), "utf8")));
});

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
