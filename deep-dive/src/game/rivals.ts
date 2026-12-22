import { cloud } from '../core/cloud';

/**
 * Other divers' flags: as you dive, the board is asked for the next diver at least GAP metres past the last
 * flag, so there is always someone a little further down to pass. One small read per flag, kept for FRESH ms,
 * so diving again and again asks for nothing new. Offline or without the cloud there are simply no flags.
 */
export interface Rival { name: string; depth: number }

const FIRST = 100, GAP = 200, LOOK = 500, FRESH = 5 * 60000;

interface Chain { at: number; list: Rival[]; done: boolean; busy: boolean }
const chains = new Map<string, Chain>();

async function extend(c: Chain, day?: string) {
  c.busy = true;
  const last = c.list[c.list.length - 1];
  const next = await cloud.nextAbove(last ? last.depth + GAP : FIRST, day);
  if (next) c.list.push({ name: next.name, depth: next.best });
  else c.done = true; // nobody deeper, or offline: ask again once this chain is stale
  c.busy = false;
}

export const rivals = {
  /** The flags known so far on the all-time board, or on one `day`'s; looks up the next one as `depth` nears the last. */
  near(depth: number, day?: string): readonly Rival[] {
    if (!cloud.enabled) return [];
    const key = day ?? '';
    let c = chains.get(key);
    // A stale chain is only replaced at the start of a dive, so flags never shuffle mid-dive.
    if (!c || (depth < 5 && !c.busy && Date.now() - c.at > FRESH)) chains.set(key, c = { at: Date.now(), list: [], done: false, busy: false });
    const last = c.list[c.list.length - 1];
    if (!c.done && !c.busy && (last?.depth ?? 0) < depth + LOOK) void extend(c, day);
    return c.list;
  },
};
