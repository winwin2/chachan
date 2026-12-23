/* One swipe, one roll of the wheel or one key takes the film to its next stop, at a steady pace, and parks it exactly there.
   Past the last stop the page scrolls the ordinary way. People who ask for less motion keep ordinary scrolling everywhere. */
export const GLIDES = !matchMedia("(prefers-reduced-motion:reduce)").matches;

/* stops: () => [{ in, out, f }] in page pixels, top to bottom (anywhere between in and out looks the same); f = the frame shown there
   seconds: how long each move from one stop to the next takes
   moves: () => how far the picture travels at each frame, once known: frames that race past get more of that time, so the eye sees a steady pace */
export function glider({ stops, seconds, moves = () => null }) {
  let S = [], Y = [], C = [], known, run = null, parked = -1e9, idle = 0, touching = false;
  const EDGE = 2, here = () => (run ? run.y : scrollY), last = () => S[S.length - 1], mid = (s) => (s.in + s.out) / 2, now = () => performance.now();
  const put = (y) => scrollTo({ top: y, behavior: "instant" });
  const next = (dir, y) => { if (dir > 0) return S.findIndex((s) => s.in > y + EDGE); for (let k = S.length - 1; k >= 0; k--) if (S[k].out < y - EDGE) return k; return -1; };
  const nearest = (y) => S.reduce((a, s, k) => (Math.abs(mid(s) - y) < Math.abs(mid(S[a]) - y) ? k : a), 0);

  function clock() { // Y (page position) against C (seconds from the top): how the film would play if left running
    const q = moves(); if (known === q && Y.length) return; known = q; Y = [mid(S[0])]; C = [0];
    for (let k = 0; k + 1 < S.length; k++) { const a = S[k], b = S[k + 1], n = Math.abs((b.f ?? 0) - (a.f ?? 0)), c = C[C.length - 1];
      if (n > 1) { let w = Array.from({ length: n }, (_, i) => (q ? q[a.f + i] : 1)); const avg = w.reduce((s, x) => s + x, 0) / n || 1; w = w.map((x) => Math.min(2.4, Math.max(0.5, ((x || avg) / avg) ** 0.65)));
        w = w.map((_, i) => { let s = 0, m = 0; for (let j = -3; j <= 3; j++) if (w[i + j]) { s += w[i + j] * (4 - Math.abs(j)); m += 4 - Math.abs(j); } return s / m; }); // no sudden change of pace
        const all = w.reduce((s, x) => s + x, 0); let sum = 0; for (let i = 0; i < n - 1; i++) { sum += w[i]; Y.push(a.out + ((b.in - a.out) * (i + 1)) / n); C.push(c + (seconds[k] * sum) / all); } }
      Y.push(mid(b)); C.push(c + seconds[k]); }
  }
  const read = (A, B, x) => { let i = 1; while (i < A.length - 1 && A[i] < x) i++; return B[i - 1] + ((B[i] - B[i - 1]) * (x - A[i - 1])) / (A[i] - A[i - 1] || 1); };
  function to(k, secs) { // leaves at the speed it already has, so a second swipe on the way never jolts
    const y = here(); if (!S[k] || Math.abs(mid(S[k]) - y) < 1) return; const same = known === moves(); clock(); const c0 = run && same ? run.c : read(Y, C, y), c1 = read(Y, C, mid(S[k])), d = c1 - c0, T = secs || Math.min(3.2, Math.max(0.7, Math.abs(d)));
    run = { k, c0, c1, T, t: 0, y, c: c0, v0: run ? run.v : (d / T) * 0.4, way: Math.sign(d) }; run.v = run.v0; clearTimeout(idle);
  }
  function step(dir) { // true when the film takes this gesture
    if (run) { const way = run.way; if (way === dir && run.t / run.T < 0.45) return true; const k = way === dir ? run.k + dir : next(dir, run.y); if (S[k]) to(k); return true; }
    const y = scrollY, k = next(dir, y); if (k < 0 || (dir < 0 && y > last().out + EDGE)) return false; to(k); return true;
  }
  const takes = (dir) => !!run || (dir > 0 ? scrollY < last().in - EDGE : scrollY <= last().out + EDGE && next(-1, scrollY) >= 0);

  const hitch = { at: -1e9, len: 0, last: 0 }; // the browser was held up: events around then arrive late and in one lump
  function tick(dt) {
    const n = now(); if (n - hitch.last > 90) { hitch.len = n - hitch.last; hitch.at = n; } hitch.last = n;
    if (!run) return; const r = run; r.t = Math.min(r.T, r.t + dt); const s = r.t / r.T, d = r.c1 - r.c0, m = r.v0 * r.T;
    r.c = r.c0 + m * (s * s * s - 2 * s * s + s) + d * (3 * s * s - 2 * s * s * s); r.v = (m * (3 * s * s - 4 * s + 1) + d * (6 * s - 6 * s * s)) / r.T; r.y = read(C, Y, r.c);
    put(r.y); if (s >= 1) { put(mid(S[r.k])); from = mid(S[r.k]); run = null; parked = now(); }
  }

  /* wheel and trackpad. One push of a trackpad keeps sending events for a second: all of them are one gesture until it speeds up again.
     Speed is averaged over the last 90 ms or more, because a busy browser hands over several events rolled into one */
  const w = { at: -1e9, dir: 0, peak: 0, low: 0, start: 0, mine: false, log: [] };
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dir = Math.sign(e.deltaY), d = Math.abs(e.deltaY) * [1, 33, innerHeight][e.deltaMode], t = e.timeStamp;
    const gap = t - w.at, anew = gap > (t - hitch.at < 400 ? 170 + hitch.len : 170) || dir !== w.dir; if (anew) w.log = []; w.log.push([t, d, anew ? 90 : gap]); while (t - w.log[0][0] > 90) w.log.shift(); const v = (90 * w.log.reduce((n, x) => n + x[1], 0)) / Math.max(20, w.log.reduce((n, x) => n + x[2], 0));
    const fresh = anew || (w.low < w.peak * 0.45 && v > w.low * 2 + 24 && t - w.start > 300);
    if (fresh) { w.start = t; w.peak = w.low = v; w.dir = dir; w.mine = false; } else if (v >= w.peak) w.peak = w.low = v; else w.low = Math.min(w.low, v);
    w.at = t;
    const held = !fresh && w.mine && !run && now() - parked > 450 && d >= 40 && v >= w.peak * 0.6; // still rolling hard after a rest: carry on
    if (fresh || held) {
      if (dir < 0 && !run && scrollY > last().out + EDGE) { if (scrollY - d * 1.2 > last().out) return; w.mine = true; to(S.length - 1, 0.6); } // coming back up from the ordinary page
      else if (takes(dir)) w.mine = step(dir); else { w.mine = false; return; }
    }
    if (w.mine) e.preventDefault();
  }, { passive: false });

  /* fingers */
  let f = null;
  addEventListener("touchstart", (e) => { touching = true; f = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, mine: null, done: false } : null; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!f || e.touches.length !== 1) return; const dx = e.touches[0].clientX - f.x, dy = e.touches[0].clientY - f.y, dir = dy < 0 ? 1 : -1;
    if (f.mine === null) { if (!dx && !dy) return; f.mine = Math.abs(dy) >= Math.abs(dx) && takes(dir); }
    if (!f.mine) return; if (e.cancelable) e.preventDefault(); if (!f.done && Math.abs(dy) > 12) { f.done = true; step(dir); }
  }, { passive: false });
  const lift = (e) => { touching = e.touches.length > 0; if (!touching) { f = null; rest(); } };
  addEventListener("touchend", lift, { passive: true }); addEventListener("touchcancel", lift, { passive: true });

  /* keys */
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input,textarea,select,[contenteditable]")) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === " " && !e.target.closest?.("a,button") ? (e.shiftKey ? -1 : 1) : 0);
    if (dir && takes(dir)) { e.preventDefault(); if (!e.repeat || !run) step(dir); }
  });

  /* anything else that moves the page (scrollbar, a restored position, a fling coming up from below) ends on the nearest stop */
  let from = 0; // where it last lay still: a short pull goes back, a longer one carries on the way it was going
  const rest = () => { clearTimeout(idle); idle = setTimeout(() => { const y = scrollY, far = y - from; from = y; if (!S.length || run || touching || y > last().in || S.some((s) => y >= s.in - EDGE && y <= s.out + EDGE)) return; const k = Math.abs(far) > innerHeight * 0.08 ? next(Math.sign(far), y) : -1; to(k < 0 ? nearest(y) : k); }, 320); };
  addEventListener("scroll", () => run || rest(), { passive: true });

  const jump = (y) => { run = null; clearTimeout(idle); put(y); from = y; parked = now(); }; // straight there, nothing plays
  return { to, jump, tick, get busy() { return !!run; }, stops: () => S, measure() { S = stops(); Y = []; run = null; rest(); } };
}
