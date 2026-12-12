/**
 * Motion-design polish (Method 2). Camera grammar measured from professional shorts
 * (claude-animated-shorts motion report): glides are symmetric smootherstep moves of 18-40 frames,
 * every hold keeps pushing in 0.15-0.35 %/frame, impacts are sign-flipping kicks that die in ~7 frames,
 * rolls of 4-5 degrees, no hand-held float. Objects overshoot and settle; secondary parts lag.
 */
import {spring} from 'remotion';

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Symmetric ease-in-out (Ken Perlin's smootherstep): the default for every camera move. */
export const smoother = (x: number) => {
	const t = clamp01(x);
	return t * t * t * (t * (t * 6 - 15) + 10);
};
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const mix3 = (a: number[], b: number[], p: number) => a.map((v, i) => lerp(v, b[i], p));

export type CamKey = {t: number; pos: number[]; look: number[]; fov?: number; roll?: number; dur?: number; cut?: boolean};
export type CamState = {pos: number[]; look: number[]; fov: number; roll: number};

/**
 * Camera path through keys: from each key the camera glides to the next over `dur` seconds
 * (default 0.9 s, about 27 frames) with smootherstep, then holds with a slow push-in creep.
 * `cut: true` jumps instead of gliding. `creep` is the push-in per second during holds (fraction of distance).
 */
export const camPath = (keys: CamKey[], t: number, creep = 0.06): CamState => {
	let i = 0;
	while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
	const k = keys[i], prev = keys[i - 1];
	const st = (x: CamKey): CamState => ({pos: x.pos, look: x.look, fov: x.fov ?? 38, roll: x.roll ?? 0});
	let s = st(k);
	if (prev && !k.cut) {
		const dur = k.dur ?? 0.9;
		const p = smoother((t - k.t) / dur);
		const a = st(prev), b = st(k);
		s = {pos: mix3(a.pos, b.pos, p), look: mix3(a.look, b.look, p), fov: lerp(a.fov, b.fov, p), roll: lerp(a.roll, b.roll, p)};
	}
	// hold creep: move toward the target slowly, never a dead-still frame
	const held = Math.max(0, t - k.t - (prev && !k.cut ? k.dur ?? 0.9 : 0));
	const c = 1 - Math.exp(-creep * (held + 0.5)) + creep * 0.02;
	s = {...s, pos: mix3(s.pos, s.look, Math.min(0.35, c * 0.5))};
	return s;
};

/** Impact kick: offset that flips sign every frame and decays over ~7 frames. Add to camera pos. */
export const kick = (t: number, at: number, strength = 0.05, fps = 30): number[] => {
	const f = Math.floor((t - at) * fps);
	if (f < 0 || f > 8) return [0, 0, 0];
	const amp = strength * Math.pow(1 - f / 8, 2) * (f % 2 ? -1 : 1);
	return [amp, amp * 0.6, 0];
};
export const kicks = (t: number, ats: number[], strength = 0.05) => [0, 1, 2].map((i) => ats.reduce((sum, a) => sum + kick(t, a, strength)[i], 0));

/** Overshoot-and-settle (a damped spring) from 0 to 1 starting at `at` seconds. */
export const pop = (t: number, at: number, fps = 30, stiffness = 170, damping = 13) => spring({frame: Math.max(0, (t - at) * fps), fps, config: {stiffness, damping, mass: 1}});

/** Secondary motion: the same signal, `lagS` seconds late (antennae, tentacles, cables, hair). */
export const lag = <T,>(fn: (t: number) => T, t: number, lagS = 0.08) => fn(t - lagS);

/** Parallax: layer offset for a camera moving `camDx` world units, layer at depth `z` (bigger z = farther = moves less). */
export const parallax = (camDx: number, z: number, ref = 5) => camDx * (ref / Math.max(0.1, z));

/**
 * Lens: focus pull between subjects. Keys of {t, focus (world distance), bokeh}. Pulls take 0.5 s smootherstep.
 * Feed the result to a shot's `lens` (ReelShell DepthOfField). bokeh 0 = everything sharp (wides).
 */
export type LensKey = {t: number; focus: number; bokeh: number; dur?: number};
export const lensPath = (keys: LensKey[], t: number) => {
	let i = 0;
	while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
	const k = keys[i], prev = keys[i - 1];
	if (!prev) return {focus: k.focus, bokeh: k.bokeh};
	const p = smoother((t - k.t) / (k.dur ?? 0.5));
	return {focus: lerp(prev.focus, k.focus, p), bokeh: lerp(prev.bokeh, k.bokeh, p)};
};
/** Focus breathing: real lenses change framing slightly when focusing; tiny fov shift for a focus pull. */
export const breathe = (fov: number, focus: number, ref = 3) => fov * (1 + 0.012 * (ref / Math.max(0.3, focus) - 1));
