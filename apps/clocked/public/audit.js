// Overnight play-by-play diff. Shared by the Clocked page and scripts/overnight-changes.js.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Audit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Substring match against schedule.json `role`. Spotter & Video is left out.
  const DEFAULT_ROLE_PATTERNS = ["event analyst", "central scorer", "shot attempts", "scorer"];
  // Positions Clocked derives from those roles (see posFor in gigs/index.html).
  const TRACKED_POSITIONS = ["EA", "SA", "SAV", "SAH", "SA-V", "SA-H", "Scorer"];
  const FINAL_STATES = ["OFF", "OFFICIAL"];
  const SKIP_TYPES = new Set(["period-start", "period-end", "game-end"]);
  // Hits, giveaways, and takeaways are automated. Overnight hides them by default.
  const AUTOMATED_TYPES = ["hit", "giveaway", "takeaway"];
  const CALL_TOLERANCE_SEC = 15;
  const TYPE_LABEL = {
    goal: "Goal",
    penalty: "Penalty",
    "delayed-penalty": "Delayed penalty",
    "shot-on-goal": "Shot on goal",
    "missed-shot": "Missed shot",
    "tip-in": "Tip-in",
    "no-event": "No event",
    "blocked-shot": "Blocked shot",
    hit: "Hit",
    faceoff: "Faceoff",
    giveaway: "Giveaway",
    takeaway: "Takeaway",
    stoppage: "Stoppage"
  };
  const TYPE_RANK = {
    goal: 80, penalty: 70, "delayed-penalty": 60,
    "shot-on-goal": 40, "missed-shot": 36, "tip-in": 38, "blocked-shot": 36,
    hit: 15, takeaway: 12, giveaway: 12, faceoff: 8, stoppage: 2
  };
  const PLAYER_KEYS = [
    ["scoringPlayerId", "scorer"],
    ["assist1PlayerId", "assist"],
    ["assist2PlayerId", "assist"],
    ["shootingPlayerId", "shooter"],
    ["goalieInNetId", "goalie"],
    ["committedByPlayerId", "took"],
    ["drawnByPlayerId", "drawn"],
    ["hittingPlayerId", "hitter"],
    ["hitteePlayerId", "hittee"],
    ["winningPlayerId", "won"],
    ["losingPlayerId", "lost"],
    ["blockingPlayerId", "blocked"],
    ["playerId", "player"]
  ];
  const PRIMARY_ROLES = ["scorer", "shooter", "took", "hitter", "player", "won", "blocked"];

  function listedGame(game, showSample) {
    if (!game) return false;
    const sample = !!game.sample || String(game.gameId) === "2026020499";
    return !!showSample || !sample;
  }
  function roleTracked(role, patterns) {
    const r = String(role || "").toLowerCase();
    if (!r) return false;
    return (patterns || DEFAULT_ROLE_PATTERNS).some(p => r.includes(String(p).toLowerCase()));
  }
  // Same role rule as the snapshot job. Date window is today, a couple of days back, and tomorrow.
  function overnightScheduleGames(games, patterns, today, lookbackDays, aheadDays) {
    const back = lookbackDays == null ? 2 : lookbackDays;
    const ahead = aheadDays == null ? 1 : aheadDays;
    const oldest = addDays(today, -back);
    const newest = addDays(today, ahead);
    return (games || []).filter(g => g && g.date && g.date >= oldest && g.date <= newest && roleTracked(g.role, patterns));
  }
  function positionTracked(position) {
    return TRACKED_POSITIONS.indexOf(position) >= 0;
  }
  function isFinalState(state) {
    return FINAL_STATES.indexOf(String(state || "").toUpperCase()) >= 0;
  }
  function nhlGameId(gameNumber, date) {
    if (gameNumber == null || gameNumber === "") return null;
    const s = String(gameNumber).trim();
    if (/^20\d{8}$/.test(s)) return Number(s);
    if (!/^\d{1,4}$/.test(s) || !date) return null;
    const parts = String(date).split("-").map(Number);
    const season = parts[1] >= 7 ? parts[0] : parts[0] - 1;
    return Number(String(season) + "02" + s.padStart(4, "0"));
  }
  function addDays(ymd, n) {
    const [y, m, d] = String(ymd).split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + n));
    return dt.toISOString().slice(0, 10);
  }
  function etParts(date) {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const bag = {};
    fmt.formatToParts(date || new Date()).forEach(p => { if (p.type !== "literal") bag[p.type] = p.value; });
    let hour = +bag.hour;
    if (hour === 24) hour = 0;
    return { date: bag.year + "-" + bag.month + "-" + bag.day, hour: hour, minute: +bag.minute };
  }
  function formatET(isoOrDate) {
    const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    if (isNaN(date.getTime())) return "";
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit"
    });
    return fmt.format(date) + " ET";
  }
  // Game night lasts until 6:00 AM ET the next calendar day. That 6:00 run is the morning snapshot.
  function phaseFor(gameDate, now) {
    const next = addDays(gameDate, 1);
    if (now.date < next) return "night";
    if (now.date === next && now.hour < 6) return "night";
    if (now.date === next) return "morning";
    return "late";
  }
  // The night slate is today's games from noon ET on, and yesterday's games after midnight
  // until noon (west coast games are still ending). The morning check is the previous
  // night: yesterday, or the day before when it is still before 6:00 AM ET.
  function slateDate(now, mode) {
    if (!now || !now.date) return null;
    if (mode === "morning") return addDays(now.date, now.hour < 6 ? -2 : -1);
    if (now.hour < 12) return addDays(now.date, -1);
    return now.date;
  }
  // History before the first final-horn night stays on disk. The job does not
  // baseline it again or write a missed-baseline row for it.
  function beforeFirstSlate(date, firstSlate) {
    if (!date || !firstSlate) return false;
    return String(date) < String(firstSlate);
  }
  // Schedule payload games: preseason (1), regular season (2), and playoffs (3).
  // Cancelled and postponed games are not a final-horn snapshot.
  function includeSlateGame(game) {
    if (!game || game.id == null) return false;
    const state = String(game.gameScheduleState || "OK").toUpperCase();
    if (state === "CNCL" || state === "PPD") return false;
    const type = game.gameType;
    if (type != null && type !== 1 && type !== 2 && type !== 3) return false;
    return true;
  }
  function decideAction(opts) {
    const mode = opts.mode || "auto";
    const final = !!opts.final;
    const hasBaseline = !!opts.hasBaseline;
    const hasMorning = !!opts.hasMorning;
    const morningSample = !!opts.morningSample;
    const baselineLate = !!opts.baselineLate;
    if (mode === "sample") return { action: "sample", reason: "sample requested" };
    // Horn capture ignores the clock. A final game with no baseline is saved on
    // this run. Live games and games that already have a baseline are skipped.
    if (mode === "horn" || mode === "baseline") {
      if (!final && !opts.force) return { action: "wait", reason: "game is not final" };
      if (hasBaseline && !opts.force) return { action: "done", reason: "baseline already saved" };
      return { action: "baseline", reason: mode === "horn" ? "final horn" : (opts.force ? "forced baseline" : "manual baseline") };
    }
    if (mode === "morning") {
      if (!hasBaseline) {
        if (!final && !opts.force) return { action: "wait", reason: "game is not final" };
        return { action: "missed-baseline", reason: "no baseline to compare" };
      }
      if (baselineLate && !opts.force) return { action: "done", reason: "baseline was captured after the night window, so it is not a pre-review snapshot" };
      if (hasMorning && !morningSample && !opts.force && !opts.refresh) return { action: "done", reason: "morning already saved" };
      return { action: "morning", reason: opts.refresh ? "morning refresh" : "manual morning" };
    }
    const phase = phaseFor(opts.gameDate, opts.now);
    if (!final) return { action: "wait", reason: "game is not final", phase: phase };
    if (phase === "night") {
      if (!hasBaseline) return { action: "baseline", reason: "game is final on game night", phase: phase };
      return { action: "done", reason: "baseline saved; morning snapshot is at 6:00 AM ET", phase: phase };
    }
    // A dropped schedule must not leave the game with no file at all. Save the
    // current feed and mark it late so it is not treated as a pre-review snapshot.
    if (!hasBaseline) return { action: "baseline", reason: "final and the game-night baseline is missing, so save the current feed", phase: phase };
    if (baselineLate) return { action: "done", reason: "baseline was captured after 6:00 AM ET, so it is not a pre-review snapshot", phase: phase };
    if (!hasMorning || morningSample) {
      return { action: "morning", reason: morningSample ? "replacing sample morning snapshot" : "morning snapshot", phase: phase };
    }
    return { action: "done", reason: "morning snapshot already saved", phase: phase };
  }

  function labelize(s) {
    const small = { and: 1, of: 1, the: 1, a: 1 };
    return String(s || "").split("-").filter(Boolean).map((w, i) => {
      if (i && small[w]) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(" ");
  }
  function typeLabel(type) {
    return TYPE_LABEL[type] || labelize(type) || "Event";
  }
  function periodLabel(period, periodType) {
    const t = String(periodType || "").toUpperCase();
    if (t === "OT") return "OT";
    if (t === "SO") return "SO";
    return "P" + period;
  }
  function periodKey(period, periodType) {
    const raw = String(period == null ? "" : period).trim().toUpperCase();
    const t = String(periodType || "").toUpperCase();
    if (raw === "OT" || raw === "P4" || t === "OT" || raw === "4") return "OT";
    if (raw === "SO" || t === "SO" || raw === "5") return "SO";
    if (raw === "P1" || raw === "1") return "1";
    if (raw === "P2" || raw === "2") return "2";
    if (raw === "P3" || raw === "3") return "3";
    return raw.replace(/^P/, "") || t;
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  // Digits only, colon before the last two. "1" stays "1", "113" becomes "1:13", "1136" becomes "11:36".
  // If the keystroke only removed the inserted colon, drop one digit so backspace still deletes a number.
  function formatClockTyping(value, previous) {
    const prev = String(previous == null ? "" : previous);
    let digits = String(value == null ? "" : value).replace(/\D/g, "").slice(0, 4);
    const prevDigits = prev.replace(/\D/g, "").slice(0, 4);
    if (prev && String(value == null ? "" : value).length < prev.length && digits === prevDigits && digits.length) {
      digits = digits.slice(0, -1);
    }
    if (digits.length <= 2) return digits;
    return digits.slice(0, -2) + ":" + digits.slice(-2);
  }
  // "11:36", "1:13", "1136", and "936" all become "MM:SS". One or two digits are seconds.
  function normClock(t) {
    const raw = String(t == null ? "" : t).trim();
    let min, sec;
    const colon = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (colon) { min = +colon[1]; sec = +colon[2]; }
    else if (/^\d{1,4}$/.test(raw)) {
      if (raw.length <= 2) { min = 0; sec = +raw; }
      else { min = +raw.slice(0, -2); sec = +raw.slice(-2); }
    } else return null;
    if (min > 30 || sec > 59 || min < 0 || sec < 0) return null;
    return pad2(min) + ":" + pad2(sec);
  }
  function clockSeconds(t) {
    const n = normClock(t);
    if (!n) return null;
    return (+n.slice(0, 2)) * 60 + (+n.slice(3));
  }
  function strengthLabel(code) {
    const s = String(code || "");
    if (s.length < 4) return null;
    const away = +s.charAt(s.length - 3);
    const home = +s.charAt(s.length - 2);
    if (!away || !home) return null;
    return away + " on " + home;
  }
  function playerName(p) {
    if (!p) return "";
    const num = p.number != null && p.number !== "" ? "#" + p.number + " " : "";
    return num + (p.name || "Player");
  }
  function who(p) {
    if (!p) return "";
    return playerName(p) + (p.team ? " (" + p.team + ")" : "");
  }
  function primaryPlayer(ev) {
    return (ev.players || []).filter(p => PRIMARY_ROLES.indexOf(p.role) >= 0)[0] || null;
  }
  function playersByRole(ev, role) {
    return (ev.players || []).filter(p => p.role === role);
  }
  function rosterIndex(roster, teamById) {
    const map = new Map();
    (roster || []).forEach(r => {
      const last = r.lastName && (r.lastName.default || r.lastName);
      map.set(r.playerId, {
        id: r.playerId,
        name: typeof last === "string" ? last : "Player",
        number: r.sweaterNumber,
        team: (teamById && teamById[r.teamId]) || null
      });
    });
    return map;
  }
  function teamIndex(pbp) {
    const out = {};
    ["awayTeam", "homeTeam"].forEach(k => {
      const t = pbp && pbp[k];
      if (t && t.id != null) out[t.id] = t.abbrev;
    });
    return out;
  }
  function lookupPlayer(id, roster, teamHint) {
    if (id == null) return null;
    const known = roster.get(id);
    if (known) return Object.assign({ role: null }, known);
    return { id: id, name: "Player " + id, number: null, team: teamHint || null, role: null };
  }
  function normalizePlay(play, roster, teamById) {
    if (!play || SKIP_TYPES.has(play.typeDescKey)) return null;
    const det = play.details || {};
    const pd = play.periodDescriptor || {};
    const team = det.eventOwnerTeamId != null ? (teamById[det.eventOwnerTeamId] || null) : null;
    const players = [];
    PLAYER_KEYS.forEach(([key, role]) => {
      if (det[key] == null) return;
      const p = lookupPlayer(det[key], roster, team);
      p.role = role;
      players.push(p);
    });
    const hasXY = det.xCoord != null || det.yCoord != null;
    return {
      eventId: play.eventId == null ? null : play.eventId,
      period: pd.number,
      periodType: pd.periodType || "REG",
      time: play.timeInPeriod || "",
      type: play.typeDescKey || "",
      team: team,
      players: players,
      shotType: det.shotType || null,
      coords: hasXY ? { x: det.xCoord == null ? null : det.xCoord, y: det.yCoord == null ? null : det.yCoord } : null,
      zone: det.zoneCode || null,
      reason: det.reason || det.secondaryReason || null,
      penalty: play.typeDescKey === "penalty" ? {
        desc: det.descKey || null,
        duration: det.duration == null ? null : det.duration,
        severity: det.typeCode || null
      } : null,
      strength: strengthLabel(play.situationCode)
    };
  }
  function normalizeGame(pbp) {
    const teams = teamIndex(pbp);
    const roster = rosterIndex(pbp.rosterSpots, teams);
    const events = [];
    (pbp.plays || []).forEach(play => {
      const ev = normalizePlay(play, roster, teams);
      if (ev) events.push(ev);
    });
    events.sort((a, b) => (a.period - b.period) || String(a.time).localeCompare(String(b.time)) || ((a.eventId || 0) - (b.eventId || 0)));
    return {
      gameId: pbp.id,
      date: pbp.gameDate,
      away: pbp.awayTeam && pbp.awayTeam.abbrev,
      home: pbp.homeTeam && pbp.homeTeam.abbrev,
      gameState: pbp.gameState,
      events: events
    };
  }

  function sig(ev) {
    const p = primaryPlayer(ev);
    return [ev.period, ev.periodType, ev.time, ev.type, p ? p.id : ""].join("|");
  }
  function loose(ev) {
    const p = primaryPlayer(ev);
    return [ev.period, ev.periodType, ev.time, p ? p.id : ""].join("|");
  }
  function pairPass(before, after, usedB, usedA, keyFn) {
    const mb = new Map();
    const ma = new Map();
    function add(map, list, used, i) {
      if (used.has(i)) return;
      const k = keyFn(list[i]);
      if (k == null || k === "") return;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i);
    }
    before.forEach((_, i) => add(mb, before, usedB, i));
    after.forEach((_, i) => add(ma, after, usedA, i));
    const pairs = [];
    mb.forEach((ib, k) => {
      const ia = ma.get(k);
      if (ib.length === 1 && ia && ia.length === 1) {
        pairs.push([ib[0], ia[0]]);
        usedB.add(ib[0]);
        usedA.add(ia[0]);
      }
    });
    return pairs;
  }
  function sameCoords(a, b) {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a.x === b.x && a.y === b.y;
  }
  function coordText(c) {
    if (!c || (c.x == null && c.y == null)) return "none";
    return "(" + (c.x == null ? "?" : c.x) + ", " + (c.y == null ? "?" : c.y) + ")";
  }
  function penaltyText(ev) {
    if (!ev || !ev.penalty) return null;
    const bits = [labelize(ev.penalty.desc) || "Penalty"];
    if (ev.penalty.duration != null) bits.push(ev.penalty.duration + " min");
    if (ev.penalty.severity) bits.push(ev.penalty.severity);
    return bits.join(" · ");
  }
  function eventText(ev) {
    if (!ev) return "";
    const bits = [typeLabel(ev.type)];
    const pen = penaltyText(ev);
    if (pen) bits.push(pen);
    const p = primaryPlayer(ev);
    if (p) bits.push(who(p));
    if (ev.shotType) bits.push(labelize(ev.shotType));
    if (ev.reason && ev.type !== "penalty") bits.push(labelize(ev.reason));
    return bits.join(" · ");
  }
  function compareEvents(b, a) {
    const fields = [];
    function push(field, label, before, after) {
      if (before === after) return;
      if ((before == null || before === "") && (after == null || after === "")) return;
      fields.push({ field: field, label: label, before: before == null ? "" : String(before), after: after == null ? "" : String(after) });
    }
    push("type", "Type", typeLabel(b.type), typeLabel(a.type));
    push("time", "Time", b.time, a.time);
    if (b.period !== a.period || b.periodType !== a.periodType) {
      push("period", "Period", periodLabel(b.period, b.periodType), periodLabel(a.period, a.periodType));
    }
    push("team", "Team", b.team || "", a.team || "");
    push("shotType", "Shot type", b.shotType ? labelize(b.shotType) : "", a.shotType ? labelize(a.shotType) : "");
    if (!sameCoords(b.coords, a.coords)) push("coords", "Coordinates", coordText(b.coords), coordText(a.coords));
    push("zone", "Zone", b.zone || "", a.zone || "");
    push("reason", "Reason", b.reason ? labelize(b.reason) : "", a.reason ? labelize(a.reason) : "");
    push("penalty", "Penalty", penaltyText(b) || "", penaltyText(a) || "");
    push("strength", "Strength", b.strength || "", a.strength || "");
    const roles = ["scorer", "shooter", "took", "drawn", "hitter", "hittee", "player", "won", "lost", "blocked", "goalie", "assist"];
    roles.forEach(role => {
      const bb = playersByRole(b, role).map(who).join(", ");
      const aa = playersByRole(a, role).map(who).join(", ");
      const label = role === "took" ? "Taken by" : role.charAt(0).toUpperCase() + role.slice(1);
      push("player:" + role, label, bb, aa);
    });
    return fields;
  }
  function typeRank(type) {
    return TYPE_RANK[type] || 10;
  }
  function importanceOf(kind, ev, fields, other) {
    let score = kind === "removed" ? 300 : kind === "added" ? 250 : 100;
    score += Math.max(typeRank(ev && ev.type), typeRank(other && other.type));
    (fields || []).forEach(f => {
      if (f.field === "type") score += 50;
      else if (f.field.indexOf("player:") === 0) score += 18;
      else if (f.field === "time" || f.field === "period") score += 22;
      else if (f.field === "shotType" || f.field === "penalty") score += 14;
      else if (f.field === "coords" || f.field === "zone") score += 8;
    });
    return score;
  }
  function changeTitle(kind, ev, fields) {
    if (kind === "removed") {
      const pen = ev.penalty && labelize(ev.penalty.desc);
      return "Removed · " + typeLabel(ev.type) + (pen ? " · " + pen : "");
    }
    if (kind === "added") return "Added · " + typeLabel(ev.type);
    const typeField = (fields || []).filter(f => f.field === "type")[0];
    if (typeField) return "Type changed · " + typeField.before + " → " + typeField.after;
    const type = typeLabel(ev && ev.type);
    const labels = [];
    (fields || []).forEach(f => {
      if (!f || f.field === "type" || f.label === type) return;
      if (labels.indexOf(f.label) < 0) labels.push(f.label);
    });
    const fieldPart = labels.slice(0, 3).join(", ");
    return "Changed · " + type + (fieldPart ? " (" + fieldPart + ")" : "");
  }
  function changeSubject(change) {
    if (!change) return {};
    if (change.kind === "added") return change.after || change;
    if (change.kind === "removed") return change.before || change;
    return change.after || change.before || change;
  }
  // Saved diffs keep the title string from the night they were written. Rebuild
  // it from before/after so older files still name the event type.
  function displayTitle(change) {
    if (!change) return "";
    const kind = change.kind || "changed";
    const fields = Array.isArray(change.fields) ? change.fields.slice() : [];
    const before = change.before;
    const after = change.after;
    if (kind === "changed" && before && after && before.type && after.type && before.type !== after.type) {
      if (!fields.some(f => f.field === "type")) {
        fields.unshift({ field: "type", label: "Type", before: typeLabel(before.type), after: typeLabel(after.type) });
      }
    }
    let ev = changeSubject(change);
    if (ev && !ev.type && change.type) ev = Object.assign({}, ev, { type: change.type });
    if (kind === "added" || kind === "removed" || kind === "changed") return changeTitle(kind, ev, fields);
    return change.title || "";
  }
  function changeDetail(ev) {
    const bits = [periodLabel(ev.period, ev.periodType) + " " + ev.time];
    const p = primaryPlayer(ev);
    if (p) bits.push(who(p));
    const assists = playersByRole(ev, "assist").map(playerName);
    if (assists.length) bits.push("from " + assists.join(", "));
    if (ev.shotType) bits.push(labelize(ev.shotType));
    if (ev.coords) bits.push(coordText(ev.coords));
    if (ev.strength) bits.push(ev.strength);
    return bits.join(" · ");
  }
  function toChange(kind, ev, other, fields) {
    const shown = kind === "added" ? ev : ev;
    return {
      kind: kind,
      importance: importanceOf(kind, kind === "added" ? other || ev : ev, fields, other),
      eventId: (ev && ev.eventId != null ? ev.eventId : other && other.eventId),
      period: shown.period,
      periodType: shown.periodType,
      periodLabel: periodLabel(shown.period, shown.periodType),
      time: shown.time,
      type: shown.type,
      title: changeTitle(kind, kind === "changed" ? (other || ev) : shown, fields),
      detail: changeDetail(shown),
      fields: fields || [],
      before: kind === "added" ? null : ev,
      after: kind === "removed" ? null : (kind === "changed" ? other : ev)
    };
  }
  function diffEvents(before, after) {
    const b = before || [];
    const a = after || [];
    const usedB = new Set();
    const usedA = new Set();
    const pairs = [];
    function take(pass) { pass.forEach(p => pairs.push(p)); }
    take(pairPass(b, a, usedB, usedA, ev => ev.eventId != null ? "id:" + ev.eventId : null));
    take(pairPass(b, a, usedB, usedA, sig));
    take(pairPass(b, a, usedB, usedA, loose));
    const changes = [];
    pairs.forEach(([i, j]) => {
      const fields = compareEvents(b[i], a[j]);
      if (!fields.length) return;
      const ch = toChange("changed", b[i], a[j], fields);
      ch.period = b[i].period;
      ch.periodType = b[i].periodType;
      ch.periodLabel = periodLabel(b[i].period, b[i].periodType);
      ch.time = b[i].time === a[j].time ? b[i].time : b[i].time;
      ch.type = a[j].type;
      ch.detail = changeDetail(a[j]);
      if (b[i].time !== a[j].time) ch.detail = periodLabel(b[i].period, b[i].periodType) + " " + b[i].time + " → " + a[j].time + " · " + changeDetail(a[j]).split(" · ").slice(1).join(" · ");
      changes.push(ch);
    });
    b.forEach((ev, i) => { if (!usedB.has(i)) changes.push(toChange("removed", ev, null, [{ field: "event", label: "Event", before: eventText(ev), after: "" }])); });
    a.forEach((ev, i) => { if (!usedA.has(i)) changes.push(toChange("added", ev, null, [{ field: "event", label: "Event", before: "", after: eventText(ev) }])); });
    changes.sort((x, y) => y.importance - x.importance || (x.period - y.period) || String(x.time).localeCompare(String(y.time)));
    return changes;
  }
  function countChanges(changes) {
    const counts = { added: 0, removed: 0, changed: 0 };
    (changes || []).forEach(c => { if (counts[c.kind] != null) counts[c.kind]++; });
    return counts;
  }
  function headline(changes) {
    return (changes || []).slice(0, 2).map(c => displayTitle(c)).join(" · ");
  }
  function isAutomatedType(type) {
    return AUTOMATED_TYPES.indexOf(String(type || "")) >= 0;
  }
  // A changed event stays visible when either side is a scored type. Hide it only
  // when every known side is hit, giveaway, or takeaway.
  function isAutomatedChange(change) {
    if (!change) return false;
    const beforeType = change.before && change.before.type;
    const afterType = change.after && change.after.type;
    if (beforeType && afterType) return isAutomatedType(beforeType) && isAutomatedType(afterType);
    return isAutomatedType(beforeType || afterType || change.type);
  }
  function visibleChanges(changes, showAutomated) {
    const list = changes || [];
    if (showAutomated) return list.slice();
    return list.filter(c => !isAutomatedChange(c));
  }
  function automatedCount(changes) {
    return (changes || []).filter(isAutomatedChange).length;
  }
  // Same mapping as posFor in the Clocked page. Empty role stays blank.
  function positionForRole(role) {
    const r = String(role || "").toLowerCase();
    if (!r) return "";
    if (r.includes("shot attempts")) {
      if (r.includes("home")) return "SAH";
      if (r.includes("visitor") || r.includes("away")) return "SAV";
      return "SA";
    }
    if (r.includes("event analyst")) return "EA";
    if (r.includes("video") || r.includes("spotter")) return "Spotter";
    if (r.includes("scor")) return "Scorer";
    return "Other";
  }
  // Philadelphia is in person even when a row was saved as remote. Anywhere else follows the schedule flag.
  function inPersonGame(sched, home) {
    const at = String(home || (sched && sched.home) || "").toUpperCase();
    if (at === "PHI") return true;
    if (sched && sched.remote === false) return true;
    return false;
  }
  function matchScheduleGame(games, info) {
    const list = games || [];
    const id = info && info.id != null && info.id !== "" ? Number(info.id) : null;
    const date = info && (info.date || info.gameDate);
    const away = info && (info.away || (info.awayTeam && info.awayTeam.abbrev));
    const home = info && (info.home || (info.homeTeam && info.homeTeam.abbrev));
    if (id) {
      const byId = list.find(g => nhlGameId(g.gameNumber, g.date) === id);
      if (byId) return byId;
    }
    if (date && away && home) return list.find(g => g.date === date && g.away === away && g.home === home) || null;
    return null;
  }
  // Shot attempts (including a goal, which is a shot that scored) belong to SAH or SAV
  // by the shooting team. Goals, penalties, and every other event belong to EA.
  // A goal is both, so the role counts can overlap on that one change.
  function eventRoles(ev, away, home) {
    if (!ev || !ev.type) return [];
    const roles = [];
    const shot = ev.type === "shot-on-goal" || ev.type === "missed-shot" || ev.type === "blocked-shot" || ev.type === "goal" || ev.type === "tip-in";
    if (shot) {
      if (ev.team && home && ev.team === home) roles.push("SAH");
      else if (ev.team && away && ev.team === away) roles.push("SAV");
    }
    const shotOnly = ev.type === "shot-on-goal" || ev.type === "missed-shot" || ev.type === "blocked-shot" || ev.type === "tip-in";
    if (!shotOnly) roles.push("EA");
    return roles;
  }
  function changeRoles(change, away, home) {
    const set = {};
    if (!change) return [];
    eventRoles(change.before, away, home).forEach(r => { set[r] = 1; });
    eventRoles(change.after, away, home).forEach(r => { set[r] = 1; });
    if (!change.before && !change.after) eventRoles(change, away, home).forEach(r => { set[r] = 1; });
    return ["SAH", "SAV", "EA"].filter(r => set[r]);
  }
  function roleCounts(changes, away, home) {
    const counts = { SAH: 0, SAV: 0, EA: 0 };
    (changes || []).forEach(c => {
      const roles = c && c.roles && c.roles.length ? c.roles : changeRoles(c, away, home);
      roles.forEach(r => { if (counts[r] != null) counts[r]++; });
    });
    return counts;
  }
  // Drop nulls and empty strings so a baseline stays comparable but smaller on disk.
  function compactValue(value) {
    if (Array.isArray(value)) return value.map(compactValue);
    if (value && typeof value === "object") {
      const out = {};
      Object.keys(value).forEach(k => {
        const v = value[k];
        if (v == null || v === "") return;
        const next = compactValue(v);
        if (next == null || next === "") return;
        if (Array.isArray(next) && !next.length) return;
        out[k] = next;
      });
      return out;
    }
    return value;
  }
  function own(obj, key) {
    return !!(obj && Object.prototype.hasOwnProperty.call(obj, key));
  }
  function auditorCall(c) {
    return !!(c && (c.call === "up" || c.call === "x"));
  }
  function callMineType(c) {
    return (c && (c.type || c.myCall)) || "";
  }
  function callRequestedType(c) {
    if (!c) return "";
    if (own(c, "auditorType")) return c.auditorType || "";
    if (own(c, "requestedType")) return c.requestedType || "";
    return "";
  }
  function callHasAuditorTypes(c) {
    return auditorCall(c) && (own(c, "auditorType") || own(c, "requestedType") || own(c, "myCall"));
  }
  function shotTypeKey(value) {
    return String(value || "").toLowerCase().replace(/[\s_]+/g, "-");
  }
  function changeHasTipIn(change) {
    return [change && change.shotType, change && change.before && change.before.shotType, change && change.after && change.after.shotType]
      .some(s => shotTypeKey(s) === "tip-in");
  }
  function callTypeHitsChange(callType, types, change) {
    if (!callType) return true;
    if (types[callType]) return true;
    // NHL records a tip-in as a shot, miss, or goal with shotType tip-in.
    if (callType === "tip-in") {
      if (types["shot-on-goal"] || types["missed-shot"] || types["goal"] || types["tip-in"]) return true;
      if (changeHasTipIn(change)) return true;
    }
    return false;
  }
  function matchCalls(change, calls, toleranceSec) {
    const tol = toleranceSec == null ? CALL_TOLERANCE_SEC : toleranceSec;
    const keys = {};
    keys[periodKey(change.period, change.periodType)] = 1;
    if (change.periodLabel) keys[periodKey(change.periodLabel)] = 1;
    const times = [];
    [change.time, change.before && change.before.time, change.after && change.after.time].forEach(t => {
      const s = clockSeconds(t);
      if (s != null) times.push(s);
    });
    const types = {};
    [change.type, change.before && change.before.type, change.after && change.after.type].forEach(t => { if (t) types[t] = 1; });
    return (calls || []).filter(c => {
      if (!keys[periodKey(c.period)]) return false;
      const cs = clockSeconds(c.time);
      if (cs == null || !times.length || !times.some(t => Math.abs(t - cs) <= tol)) return false;
      if (callHasAuditorTypes(c)) {
        const mine = callMineType(c);
        const req = callRequestedType(c);
        // No event on one side: match the overnight row with the other side's type.
        if (mine === "no-event" || req === "no-event") {
          if (mine === "no-event" && req === "no-event") return false;
          if (mine === "no-event") {
            if (!req) return true;
            return callTypeHitsChange(req, types, change);
          }
          if (!mine) return true;
          return callTypeHitsChange(mine, types, change);
        }
        if (!mine || !req) return true;
        return callTypeHitsChange(mine, types, change) || callTypeHitsChange(req, types, change);
      }
      const t = callMineType(c);
      if (t === "no-event") return false;
      if (t && !callTypeHitsChange(t, types, change)) return false;
      return true;
    });
  }
  function viewRank(change, calls) {
    const hits = matchCalls(change, calls);
    let boost = 0;
    if (hits.some(c => c.call === "x")) boost = 1000;
    else if (hits.some(c => c.call === "yes" || c.call === "no")) boost = 800;
    else if (hits.length) boost = 400;
    return (change.importance || 0) + boost;
  }
  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }
  // A labeled sample morning feed: one real event dropped, one type flip, one shot edit, one added event.
  function buildSampleEvents(events) {
    const out = (events || []).map(clone);
    const removeAt = (() => {
      const pen = out.findIndex(e => e.type === "penalty");
      if (pen >= 0) return pen;
      return out.findIndex(e => e.type === "hit");
    })();
    if (removeAt >= 0) out.splice(removeAt, 1);
    const shots = out.filter(e => e.type === "shot-on-goal");
    if (shots[0]) {
      shots[0].type = "missed-shot";
      shots[0].shotType = shots[0].shotType === "wrist" ? "snap" : "wrist";
    }
    if (shots[1]) {
      if (shots[1].coords) shots[1].coords = { x: (shots[1].coords.x || 0) + 12, y: (shots[1].coords.y || 0) - 6 };
      shots[1].shotType = "slap";
    }
    const donor = shots[0] || out[0] || {};
    const team = donor.team || (out.find(e => e.team) || {}).team || null;
    out.push({
      eventId: 990001,
      period: 2,
      periodType: "REG",
      time: "08:41",
      type: "shot-on-goal",
      team: team,
      players: (donor.players || []).filter(p => p.role === "shooter" || p.role === "scorer" || p.role === "goalie").map(p => {
        const c = clone(p);
        if (c.role === "scorer") c.role = "shooter";
        return c;
      }),
      shotType: "wrist",
      coords: { x: 72, y: -8 },
      zone: "O",
      reason: null,
      penalty: null,
      strength: "5 on 5"
    });
    return out;
  }

  return {
    DEFAULT_ROLE_PATTERNS, TRACKED_POSITIONS, FINAL_STATES, AUTOMATED_TYPES, CALL_TOLERANCE_SEC,
    listedGame, roleTracked, overnightScheduleGames, positionTracked, isFinalState, nhlGameId, addDays, etParts, formatET, phaseFor, decideAction,
    slateDate, beforeFirstSlate, includeSlateGame, positionForRole, inPersonGame, matchScheduleGame,
    typeLabel, periodLabel, periodKey, clockSeconds, normClock, formatClockTyping, labelize,
    normalizePlay, normalizeGame, rosterIndex, teamIndex,
    diffEvents, countChanges, headline, displayTitle, compareEvents, matchCalls, viewRank, buildSampleEvents,
    isAutomatedType, isAutomatedChange, visibleChanges, automatedCount,
    eventRoles, changeRoles, roleCounts, compactValue,
    eventText, primaryPlayer
  };
});
