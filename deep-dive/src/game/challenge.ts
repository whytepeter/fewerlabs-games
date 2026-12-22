import { store } from '../core/settings';
import { dayKey } from './daily';

/**
 * Daily Dive challenges: a link that says "beat 1,240 m in today's trench". The Daily Dive is the same course
 * for everyone, so it's a fair race. The link holds only the day and the depth (no name: anyone can edit a
 * link, so nothing in it is shown as text from someone else).
 */
const DAY = 'daily', DEPTH = 'm', MAX = 100000;
const LIVE = 'https://deepdive.fewerlabs.dev/';

interface Saved { day: string; depth: number }
/** The link opened was for a day that's over. */
let expired = false;

/** Read a challenge from the address once at startup, then tidy the address. */
export function readChallenge() {
  try {
    const url = new URL(location.href), day = url.searchParams.get(DAY), depth = Math.floor(Number(url.searchParams.get(DEPTH)));
    if (!day) return;
    url.searchParams.delete(DAY); url.searchParams.delete(DEPTH);
    history.replaceState(null, '', url);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(depth > 0 && depth <= MAX)) return;
    if (day === dayKey()) store.set('challenge', { day, depth } satisfies Saved);
    else expired = true;
  } catch { /* odd address: no challenge */ }
}

export const challenge = {
  /** The friend's depth to beat in today's Daily Dive, or 0. */
  get depth() { const c = store.get<Saved | null>('challenge', null); return c && c.day === dayKey() ? c.depth : 0; },
  get expired() { return expired && !this.depth; },
  link(depth: number) {
    const url = new URL(import.meta.env.DEV ? location.origin : LIVE);
    url.searchParams.set(DAY, dayKey());
    url.searchParams.set(DEPTH, String(Math.floor(depth)));
    return url.toString();
  },
  /** Share sheet where there is one, otherwise copy. 'copied' and 'failed' need telling; 'shared' and 'closed' don't. */
  async share(depth: number): Promise<'shared' | 'closed' | 'copied' | 'failed'> {
    const text = `I reached ${depth.toLocaleString()} m in today’s Deep Dive trench. Can you beat me?`, url = this.link(depth);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Deep Dive', text, url }); return 'shared'; } catch (e) {
        if ((e as DOMException).name === 'AbortError') return 'closed';
      }
    }
    return await copy(`${text} ${url}`) ? 'copied' : 'failed';
  },
};

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed (a frame): the old way */ }
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* unsupported */ }
  t.remove();
  return ok;
}
