export const MAX_IDS = 4500; // free-plan subrequest cap (~45 requests x 100 messages)
export const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function parseCommand(text = "") {
  const m = text.match(/^\/(del|deleteallfromhere|except|confirm|cancel)(@\w+)?\s*$/i);
  if (!m) return null;
  const cmd = m[1].toLowerCase();
  return cmd === "deleteallfromhere" ? "del" : cmd;
}

// Every id from start to end, minus the excluded ones
export function buildIds(start, end, excluded = []) {
  const ex = new Set(excluded);
  const ids = [];
  for (let id = start; id <= end; id++) if (!ex.has(id)) ids.push(id);
  return ids;
}

export function chunk(arr, size = 100) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// Dates are Unix seconds, as Telegram sends them
export const isTooOld = (msgDate, now) => now - msgDate > MAX_AGE_SECONDS;
