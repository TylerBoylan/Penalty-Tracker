// Order-independent parser for dictated overnight calls.
// Time, period, event type, call, player tags, and note can appear in any order.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CallSpeech = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const WORD_NUM = {
    zero: 0, oh: 0, o: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
    eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50
  };
  const JERSEY_WORD = Object.assign({}, WORD_NUM, { sixty: 60, seventy: 70, eighty: 80, ninety: 90 });
  const JERSEY_SIDE = { v: "V", h: "H", visitor: "V", away: "V", home: "H" };
  const ROLES = [
    [/\bshot\s+attempts?\s+home\b|\bsa\s+h\b|\bs\s+a\s+h\b|\bsah\b/, "SAH"],
    [/\bshot\s+attempts?\s+(?:visitor|away)\b|\bsa\s+v\b|\bs\s+a\s+v\b|\bsav\b/, "SAV"]
  ];
  const CALLS = [
    [/\b50\s+50\s+yes\b/, "yes"],
    [/\b50\s+50\s+no\b/, "no"],
    [/\bthumbs?\s+up\b/, "up"],
    [/\bthumbs?\s+down\b/, "x"],
    [/\bred\s+(?:x|ex)\b/, "x"],
    [/\bx\b/, "x"],
    [/\bno\b(?!\s+(?:events?|calls?)\b)/, "x"],
    [/\byes\b/, "up"]
  ];
  const PERIODS = [
    [/\b(?:overtime|ot)\b/, "OT"],
    [/\bshootout\b/, "SO"],
    [/\b(?:first|1st)\s+period\b|\bperiod\s+(?:one|first|1)\b|\bp\s*1\b|\b1st\b/, "1"],
    [/\b(?:second|2nd)\s+period\b|\bperiod\s+(?:two|second|2)\b|\bp\s*2\b|\b2nd\b/, "2"],
    [/\b(?:third|3rd)\s+period\b|\bperiod\s+(?:three|third|3)\b|\bp\s*3\b|\b3rd\b/, "3"],
    [/\bfirst\b/, "1"],
    [/\bsecond\b/, "2"],
    [/\bthird\b/, "3"]
  ];
  const TYPES = [
    [/\bno\s+events?\b|\bno\s+calls?\b|\bnothing\b/, "no-event"],
    [/\btip[\s-]*ins?\b|\btips?\b/, "tip-in"],
    [/\bmissed\s+shots?\b/, "missed-shot"],
    [/\bblocked\s+shots?\b/, "blocked-shot"],
    [/\bshots?\s+on\s+goal\b|\bsog\b/, "shot-on-goal"],
    [/\bgive\s*aways?\b/, "giveaway"],
    [/\btake\s*aways?\b/, "takeaway"],
    [/\bface\s*offs?\b/, "faceoff"],
    [/\bstoppages?\b|\bwhistles?\b/, "stoppage"],
    [/\bpenalt(?:y|ies)\b/, "penalty"],
    [/\b(hooking|tripping|slashing|holding the stick|holding|interference|roughing|boarding|charging|elbowing|kneeing|fighting|spearing|embellishment|clipping|cross checking|high sticking|delay of game|too many men|unsportsmanlike(?: conduct)?)\b/, "penalty"],
    [/\bshots?\b/, "shot-on-goal"],
    [/\bmiss(?:es|ed)?\b/, "missed-shot"],
    [/\bblocks?\b/, "blocked-shot"],
    [/\bhits?\b/, "hit"],
    [/\bgoals?\b/, "goal"]
  ];

  function pad(n) { return String(n).padStart(2, "0"); }
  function clock(min, sec) {
    min = +min; sec = +sec;
    if (min > 30 || sec > 59 || min < 0 || sec < 0) return null;
    return pad(min) + ":" + pad(sec);
  }
  function normalize(raw) {
    return String(raw || "")
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/fifty[\s-]+fifty/g, "50 50")
      .replace(/50\s*\/\s*50/g, "50 50")
      .replace(/\./g, "")
      .replace(/[^a-z0-9:\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function cut(text, match) {
    return (text.slice(0, match.index) + " " + text.slice(match.index + match[0].length)).replace(/\s+/g, " ").trim();
  }
  function take(text, table) {
    let best = null;
    for (let i = 0; i < table.length; i++) {
      const match = text.match(table[i][0]);
      if (!match) continue;
      if (!best || match.index < best.match.index) {
        best = { value: table[i][1], phrase: match[1] || match[0], match: match };
      }
    }
    if (!best) return null;
    return { value: best.value, phrase: best.phrase, rest: cut(text, best.match) };
  }
  function spellTimes(text) {
    const tokens = text.split(/\s+/).filter(Boolean);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const a = WORD_NUM[tokens[i]];
      const prev = out[out.length - 1];
      if (a == null || prev === "period" || prev === "p") { out.push(tokens[i]); continue; }
      const b = WORD_NUM[tokens[i + 1]];
      const c = WORD_NUM[tokens[i + 2]];
      if (b != null && (tokens[i + 2] === "second" || tokens[i + 2] === "seconds") && a >= 20 && a % 10 === 0 && b < 10) {
        out.push(String(a + b), tokens[i + 2]);
        i += 1;
        continue;
      }
      if (tokens[i + 1] === "second" || tokens[i + 1] === "seconds") { out.push(String(a)); continue; }
      if (b != null && c != null && b < 6 && c < 10 && a <= 30) {
        out.push(clock(a, b * 10 + c));
        i += 2;
        continue;
      }
      if (b != null && c != null && b >= 20 && b % 10 === 0 && c < 10 && a <= 30) {
        out.push(clock(a, b + c));
        i += 2;
        continue;
      }
      if (b != null && b < 60 && a <= 30 && b >= 10) {
        out.push(clock(a, b));
        i += 1;
        continue;
      }
      out.push(tokens[i]);
    }
    return out.join(" ");
  }
  function extractTime(text) {
    let match = text.match(/\b(\d{1,2}):(\d{2})\b/);
    if (match) {
      const time = clock(match[1], match[2]);
      if (time) return { time: time, rest: cut(text, match) };
    }
    match = text.match(/\b(\d{3,4})\b/);
    if (match) {
      const digits = match[1];
      const time = clock(digits.slice(0, -2), digits.slice(-2));
      if (time) return { time: time, rest: cut(text, match) };
    }
    match = text.match(/\b(\d{1,2})\s+seconds?\b/);
    if (match && +match[1] < 60) return { time: clock(0, match[1]), rest: cut(text, match) };
    match = text.match(/\b(\d{1,2})\s+(\d{2})\b/);
    if (match) {
      const time = clock(match[1], match[2]);
      if (time && +match[1] > 0) return { time: time, rest: cut(text, match) };
    }
    return { time: null, rest: text };
  }
  function tidy(note) {
    return String(note || "").replace(/\s+/g, " ").trim();
  }
  function jerseyTag(num, side) {
    const n = +num;
    const letter = JERSEY_SIDE[side];
    if (!letter || n < 0 || n > 99 || num === "") return null;
    return String(n) + letter;
  }
  function spokenJersey(tokens, i) {
    const raw = tokens[i];
    if (/^\d{1,2}$/.test(raw)) return { num: raw, used: 1 };
    const a = JERSEY_WORD[raw];
    if (a == null) return null;
    const b = JERSEY_WORD[tokens[i + 1]];
    if (a >= 20 && a % 10 === 0 && b != null && b < 10) return { num: String(a + b), used: 2 };
    if (a >= 1 && a <= 99) return { num: String(a), used: 1 };
    return null;
  }
  function spellJerseys(text) {
    const tokens = text.split(/\s+/).filter(Boolean);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const compact = tokens[i].match(/^(\d{1,2})([vh])$/);
      if (compact) {
        const tag = jerseyTag(compact[1], compact[2]);
        if (tag) { out.push(tag.toLowerCase()); continue; }
      }
      const jersey = spokenJersey(tokens, i);
      if (jersey) {
        const side = tokens[i + jersey.used];
        const tag = side && jerseyTag(jersey.num, side);
        if (tag) {
          out.push(tag.toLowerCase());
          i += jersey.used;
          continue;
        }
      }
      out.push(tokens[i]);
    }
    return out.join(" ");
  }
  function playerCue(before) {
    const cue = String(before || "").trim().split(/\s+/).slice(-4).join(" ");
    if (/\b(?:auditors?|requested|request|they|their)\b/.test(cue)) return "auditor";
    if (/\b(?:my|mine|i)\b/.test(cue)) return "mine";
    return "";
  }
  function extractPlayers(text) {
    const found = [];
    const re = /\b(\d{1,2})([vh])\b/g;
    let match;
    while ((match = re.exec(text))) {
      const tag = jerseyTag(match[1], match[2]);
      if (!tag) continue;
      found.push({ tag: tag, cue: playerCue(text.slice(0, match.index)), index: match.index, raw: match[0] });
    }
    let player = null, auditorPlayer = null;
    found.forEach(item => {
      if (item.cue === "auditor" && !auditorPlayer) auditorPlayer = item.tag;
      else if (item.cue === "mine" && !player) player = item.tag;
      else if (!player) player = item.tag;
      else if (!auditorPlayer) auditorPlayer = item.tag;
    });
    let rest = text;
    if (found.length) {
      found.slice().reverse().forEach(item => {
        rest = (rest.slice(0, item.index) + " " + rest.slice(item.index + item.raw.length)).replace(/\s+/g, " ").trim();
      });
      rest = rest.replace(/\b(?:my player|auditors? player|requested player|auditor(?: requested| player)?|requested)\b/g, " ").replace(/\s+/g, " ").trim();
    }
    return { player: player, auditorPlayer: auditorPlayer, rest: rest };
  }

  function parseCallTranscript(raw) {
    let text = spellJerseys(spellTimes(normalize(raw)));
    const found = { period: null, time: null, type: null, auditorType: null, call: null, position: null, player: null, auditorPlayer: null, note: "", infraction: "" };
    const role = take(text, ROLES);
    if (role) { found.position = role.value; text = role.rest; }
    const call = take(text, CALLS);
    if (call) { found.call = call.value; text = call.rest; }
    const period = take(text, PERIODS);
    if (period) { found.period = period.value; text = period.rest; }
    const timed = extractTime(text);
    found.time = timed.time;
    text = timed.rest;
    const type = take(text, TYPES);
    if (type) {
      found.type = type.value;
      if (type.value === "penalty" && type.phrase && !/^penalt/.test(type.phrase)) found.infraction = tidy(type.phrase);
      text = type.rest;
    }
    const players = extractPlayers(text);
    found.player = players.player;
    found.auditorPlayer = players.auditorPlayer;
    text = players.rest;
    if (found.type) {
      const requested = take(text, TYPES);
      if (requested) {
        found.auditorType = requested.value;
        text = requested.rest;
      } else if (found.auditorPlayer) {
        found.auditorType = found.type;
      }
    }
    text = text.replace(/\bnote\b/g, " ");
    let note = tidy(text);
    if (!note && found.infraction) note = found.infraction;
    else if (note && found.infraction && note.indexOf(found.infraction) < 0) note = tidy(found.infraction + " " + note);
    if (found.position && (!note || note.indexOf(found.position) < 0)) note = tidy((note ? note + " " : "") + found.position);
    found.note = note;
    delete found.infraction;
    return found;
  }

  return { parseCallTranscript: parseCallTranscript, normalize: normalize };
});
