import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {MONO, YELLOW, clamp, ease} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {Model} from '../../three/assets';
import {Contact} from '../r019/cabinet';
import {Globe} from '../r043/desk';
import {CARD, Card, Pile, Table, hash} from './table';

/** Whisper writes numbers as digits and sometimes "7" for "seven": each anchor lists the forms to try, in order. */
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const anchors = (words: Word[], list: string[][]) => {
	const out: number[] = [];
	let from = 0;
	for (const alts of list) {
		let hit = -1;
		for (const a of alts) {
			const toks = a.split(/\s+/).map(norm);
			for (let i = from; i < words.length && hit < 0; i++) if (toks.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) hit = i;
			if (hit >= 0) break;
		}
		if (hit >= 0) {
			out.push(words[hit].s);
			from = hit + 1;
		} else out.push((out[out.length - 1] ?? 0) + 2.2);
	}
	return out;
};

/** A seeded shuffle: the order the deck lands in, so face-up cards never repeat. */
const ORDER = (() => {
	const a = new Array(52).fill(0).map((_, i) => i);
	for (let i = 51; i > 0; i--) {
		const j = Math.floor(hash(i, 77) * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
})();

const track = (keys: CamKey[], sub: number[], bokeh: number, range: number) => (lt: number) => {
	const p = camPath(keys, lt, 0.05).pos;
	return {focus: Math.hypot(p[0] - sub[0], p[1] - sub[1], p[2] - sub[2]), bokeh, range};
};
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0): CamKey[] => [{t: 0, pos: a, look: la, fov}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

/* ------------------------------------------------------------------ the riffle */

/** Spring 0..1 with a little overshoot, from time `at`. */
const springAt = (t: number, at: number) => spring({frame: Math.max(0, (t - at) * 30), fps: 30, config: {stiffness: 260, damping: 14, mass: 0.6}});

/**
 * Two half-decks riffled into each other, released from the bottom up and alternating sides; then squared.
 * `t0` first release, `dt` seconds per card, `sq` when the halves are pushed together.
 */
const Riffle: React.FC<{lt: number; t0: number; dt?: number; sq?: number; at?: number[]; turn?: number; seed?: number}> = ({lt, t0, dt = 0.026, sq = 99, at = [0, 0, 0], turn = 0, seed = 0}) => {
	const s = smoother((lt - sq) / 0.42);
	const cards: React.ReactNode[] = [];
	for (let h = 0; h < 2; h++) {
		const side = h ? 1 : -1;
		for (let i = 0; i < 26; i++) {
			const j = (hash(i * 2 + h, seed + 3) - 0.5) * 0.9;
			const rel = t0 + (2 * i + h + j) * dt;
			const held = 0.035 + 0.085 * (i / 25) + 0.012 * hash(i, seed + h);
			const q = lt < rel ? 0 : springAt(lt, rel);
			const bend = held * (1 - q);
			const curl = 0.012 * (1 - q) - 0.006 * Math.sin(Math.PI * clamp01(q)) * (1 - s);
			const y = (2 * i + h) * CARD.t + 0.0016;
			const jx = (hash(i, seed + 11 + h) - 0.5) * 0.012 * (1 - s), jz = (hash(i, seed + 21 + h) - 0.5) * 0.014 * (1 - s), jr = (hash(i, seed + 31 + h) - 0.5) * 0.02 * (1 - s);
			const cx = side * 0.47 * (1 - s) + jx, yaw = (h ? Math.PI : 0) + side * -0.3 * (1 - s) + jr;
			cards.push(<Card key={h * 26 + i} pos={[cx, y, jz]} rot={[0, yaw, 0]} bend={bend} curl={curl} card={ORDER[(2 * i + h + seed * 7) % 52]} shadow={i % 2 === 0 || i > 22} />);
		}
	}
	return (
		<group position={at as [number, number, number]} rotation={[0, turn, 0]}>
			{cards}
			<Contact at={[0, 0, 0]} w={2.3} d={1.5} o={0.95} />
		</group>
	);
};

/* ------------------------------------------------------------------ the ribbon spread */

/** 52 cards spread in a ribbon across the felt; `flip(k)` 0..1 turns card k face up (a wave). `order` = card at k. */
const Spread: React.FC<{flip: (k: number) => number; order?: number[]; x0?: number; step?: number; z?: number; yaw?: number}> = ({flip, order = ORDER, x0 = -2.3, step = 0.09, z = 0, yaw = Math.PI / 2}) => (
	<group>
		{new Array(52).fill(0).map((_, k) => {
			const f = flip(k), a = Math.PI * smoother(f);
			const x = x0 + k * step, zz = z + 0.06 * Math.sin(k * 0.12) - 0.0006 * (k - 26) ** 2;
			const lift = Math.sin(a) * CARD.w * 0.5 + k * 0.0011;
			return (
				<group key={k} position={[x + Math.sin(a) * 0.02, lift + 0.002, zz]} rotation={[0, yaw + 0.03 * Math.sin(k * 0.3), 0]}>
					{f >= 1 ? (
						<Card pos={[0, 0.0012, 0]} rot={[0.035, 0, 0]} card={order[k]} up curl={0.004} core={false} matte />
					) : (
						<group rotation={[-(a + 0.035), 0, 0]}>
							<Card pos={[0, 0, 0]} card={order[k]} up={false} curl={0.004} core={false} matte />
						</group>
					)}
				</group>
			);
		})}
		<Contact at={[x0 + 26 * step, 0, z]} w={52 * step + 1.2} d={1.4} o={0.65} />
	</group>
);

/** The deck laid in a ring (a wheel spread), seen from above; the wave runs round it. */
const Wheel: React.FC<{flip: (k: number) => number; r?: number; spin?: number}> = ({flip, r = 1.0, spin = 0}) => (
	<group rotation={[0, spin, 0]}>
		{new Array(52).fill(0).map((_, k) => {
			const th = (k / 52) * Math.PI * 2, a = Math.PI * smoother(flip(k));
			const lift = Math.sin(a) * (CARD.w * 0.5 + 0.07) + k * 0.0011;
			return (
				<group key={k} position={[Math.cos(th) * r, lift + 0.002, Math.sin(th) * r]} rotation={[0, -th, 0]}>
					<group rotation={[a + 0.03, 0, 0]}>
						<Card pos={[0, 0, 0]} card={ORDER[k]} curl={0.004} core={false} />
					</group>
					<Contact at={[0, -lift, 0]} w={CARD.h * 1.25} d={CARD.w * 1.3} o={0.32} />
				</group>
			);
		})}
	</group>
);

/* ------------------------------------------------------------------ the orbit */

/** Tiny cards streaming round the desk globe in a tilted ring: "a billion decks each". */
const Orbit: React.FC<{lt: number; n?: number; grow?: number}> = ({lt, n = 150, grow = 1}) => (
	<group position={[0, 1.49, 0]} rotation={[0.32, 0, -0.22]} scale={0.42}>
		{new Array(n).fill(0).map((_, i) => {
			if (i / n > grow) return null;
			const r = 3.2 + 1.1 * hash(i, 4), a = (i / n) * Math.PI * 2 + lt * (0.35 + 0.25 * hash(i, 5)) + hash(i, 6) * 0.3;
			const y = (i % 3 - 1) * 0.12 + (hash(i, 7) - 0.5) * 0.06;
			return <Card key={i} pos={[Math.cos(a) * r, y, Math.sin(a) * r]} rot={[(hash(i, 8) - 0.5) * 0.5, -a + Math.PI / 2 + (hash(i, 11) - 0.5) * 0.6, (hash(i, 9) - 0.5) * 0.4]} card={ORDER[i % 52]} up={hash(i, 10) > 0.7} shadow={i % 3 === 0} />;
		})}
	</group>
);

/* ------------------------------------------------------------------ overlays */

const BIG_ = '80,658,175,170,943,878,571,660,636,856,403,766,975,289,505,440,883,277,824,000,000,000,000';
const GROUPS = BIG_.split(',');
const BIG = GROUPS.join('');
/** The exact count, typed out digit by digit in mono; the leading 8 in yellow. */
const BigNumber: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at || t > until) return null;
	const shown = Math.floor(interpolate(t, [at, at + 0.7], [0, BIG.length], clamp));
	const p = interpolate(t, [at, at + 0.3], [0, 1], {...clamp, easing: ease}), out = interpolate(t, [until - 0.18, until], [1, 0], clamp);
	return (
		<div style={{position: 'absolute', top: 600, left: 90, right: 250, opacity: p * out, fontFamily: MONO}}>
			<div style={{fontSize: 24, fontWeight: 800, letterSpacing: 4, color: 'rgba(255,255,255,0.65)', marginBottom: 10}}>EXACT COUNT · 52! ORDERS</div>
			<div style={{fontSize: 41, fontWeight: 800, lineHeight: 1.22, color: '#fff', textShadow: '0 3px 18px rgba(0,0,0,0.7)', display: 'flex', flexWrap: 'wrap', columnGap: 0}}>
				{GROUPS.map((g, i) => {
					const s0 = GROUPS.slice(0, i).join('').length;
					const vis = Math.max(0, Math.min(g.length, shown - s0));
					return (
						<span key={i} style={{whiteSpace: 'nowrap'}}>
							{i === 0 ? <><span style={{color: YELLOW}}>{g.slice(0, Math.min(1, vis))}</span>{g.slice(1, vis)}</> : g.slice(0, vis)}
							<span style={{opacity: 0.18}}>{g.slice(vis)}</span>
							{i < GROUPS.length - 1 ? <span style={{opacity: vis === g.length ? 1 : 0.25}}>,</span> : null}
						</span>
					);
				})}
			</div>
		</div>
	);
};

/** The riffle count, 1 to 7, as a HUD readout. */
const Counter: React.FC<{at: number; until: number; count: (t: number) => number}> = ({at, until, count}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const n = count(t);
	return <Readout label="RIFFLE SHUFFLES" value={`${n} / 7`} at={at} until={until} color={n >= 7 ? YELLOW : '#ffffff'} top={610} />;
};

/* ------------------------------------------------------------------ cameras */

const HOOK = move([0.75, 1.0, 2.95], [0.5, 0.88, 2.55], [0.1, 0.16, -0.2], [0.09, 0.16, -0.2], 31, 2.6, 0.04);
const SQUARE = move([1.8, 1.5, 2.6], [1.45, 1.25, 2.2], [0, 0.05, 0], [0, 0.05, 0], 32, 2.2);
const SPREAD_LOW = move([-3.6, 1.05, 2.0], [-3.1, 0.92, 1.7], [-0.9, 0.1, 0], [-0.5, 0.1, 0], 32, 2.6, -0.03);
const SPREAD_TOP = move([0.35, 7.2, 2.6], [0.1, 6.7, 2.2], [0.0, 0, -0.85], [0.0, 0, -0.8], 40, 2.8, 0.05);
const GLOBE = move([1.9, 2.4, 8.4], [1.1, 2.15, 7.6], [0.0, 0.95, 0], [-0.05, 0.9, 0], 38, 2.8, 0.03);

const ROWS: number[][] = [[0, 0, 0], [-1.9, -2.2, 0.35], [1.8, -2.6, 0.62], [-0.2, -4.6, 0.18], [2.6, -5.8, 0.8], [-3.0, -5.4, 0.5]];
const ROWS_CAM = move([1.2, 2.2, 3.9], [0.8, 2.0, 3.4], [0, 0.35, -2.4], [-0.05, 0.3, -2.5], 34, 2.6, 0.03);
const TICK = move([-0.6, 0.95, 2.45], [-0.4, 0.85, 2.1], [0, 0.12, -0.1], [0, 0.11, -0.1], 31, 2.2, -0.04);
const CLOCK = move([1.9, 1.6, 5.2], [1.45, 1.35, 4.5], [-0.05, 0.45, 0.3], [0.0, 0.4, 0.3], 34, 1.4);
const HIGH = move([0.0, 6.0, 1.6], [0.0, 7.6, 2.0], [0, 0, -0.55], [0, 0, -0.6], 40, 2.2);
const RIBBON = move([-1.7, 1.35, 1.75], [-1.55, 1.15, 1.45], [-1.25, 0.03, -0.05], [-1.2, 0.03, -0.05], 32, 2.2, -0.04);
const RIBBON_OUT = move([-1.2, 1.15, 1.45], [-2.3, 1.9, 2.6], [-0.9, 0.03, -0.05], [0.9, 0.0, -0.3], 34, 1.6, -0.02);
const SEVEN = move([1.5, 2.2, 2.9], [1.25, 1.9, 2.5], [0.05, -0.12, -0.15], [0.07, -0.14, -0.13], 32, 1.6, 0.03);
const COUNT1 = move([0.35, 1.25, 2.6], [0.1, 1.1, 2.25], [0.05, 0.32, -0.1], [0.0, 0.32, -0.15], 31, 2.4, 0.04);
const RUNS_LOW = move([-1.0, 4.1, 1.5], [-0.6, 3.8, 1.3], [-1.0, 0, -0.35], [-0.6, 0, -0.35], 36, 2.4, 0.0);
const RUNS_TOP = move([-0.3, 4.1, 1.5], [0.25, 3.8, 1.3], [-0.3, 0, -0.35], [0.25, 0, -0.35], 36, 2.6);
const WIDE = move([1.4, 1.7, 4.2], [0.95, 1.45, 3.6], [-0.4, 0.45, -1.0], [-0.4, 0.4, -1.0], 34, 2.8, 0.03);
/** One riffle a second, forever. */
const loop = (t: number) => ((t % 1) + 1) % 1;
/** 7 of hearts (suits are S, H, D, C; ranks A..K). */
const SEVEN_H = 13 + 6;
/** A brand-new deck (A..K of each suit) after a single riffle: two halves interleaved, slightly unevenly. */
const ONCE = (() => {
	const a = new Array(26).fill(0).map((_, i) => i), b = new Array(26).fill(0).map((_, i) => 26 + i), out: number[] = [];
	let i = 0, j = 0, k = 0;
	while (i < 26 || j < 26) {
		const fromA = j >= 26 || (i < 26 && hash(k, 51) < 0.5);
		const run = 1 + Math.floor(hash(k, 52) * 2.2);
		for (let r = 0; r < run; r++) if (fromA ? i < 26 : j < 26) out.push(fromA ? a[i++] : b[j++]);
		k++;
	}
	return out;
})();

/* ------------------------------------------------------------------ the reel */

export const Deck017: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = anchors(words, [
		variant === 'A' ? ['and youve made'] : ['has never'],
		['How sure'],
		['52 cards', 'fiftytwo cards'],
		['than an'],
		['So give'],
		['and have everyone'],
		['once a second'],
		['since the Big', 'Since the Big'],
		['Wed still'],
		['We wouldnt'],
		['of a trillionth'],
		['Why seven', 'Why 7', 'Why'],
		['Mathematicians'],
		['riffle shuffles'],
		['Any fewer'],
		['and it still'],
		['Save this'],
		['Seven shuffles', '7 shuffles'],
	]);
	const [aMade, aHow, a52, aThan, aGive, aHave, aOnce, aSince, aStill, aWouldnt, aOfA, aWhy, aMath, aRiffle, aFewer, aItStill, aSave, aSeven] = snapAll(raw, beats, 0, 0.12);
	// seven riffles from "Mathematicians" to "Any fewer": the count ends on 7 as the line ends
	const c0 = aMath + 0.1, P7 = Math.max(0.6, (aFewer - 0.25 - c0) / 7);
	const loop7 = (t: number) => (t < 0 ? t : t - Math.min(6, Math.floor(t / P7)) * P7) / P7 * 1.0;
	const count = (t: number) => Math.min(7, Math.max(1, Math.floor((t - c0) / P7) + 1));
	const end = voiceEnd + 0.35;

	const room = (props?: Partial<React.ComponentProps<typeof Table>>) => <Table {...props} />;

	const shots: Shot[] = [
		// HOOK: macro on the riffle, cards cascading from both thumbs
		{
			start: 0,
			end: aMade,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 70, angle: 0.42})}
					<Riffle lt={lt} t0={0.15} dt={0.036} />
					<View t={lt} keys={HOOK} />
				</>
			),
			lens: track(HOOK, [0, 0.1, 0.1], 6, 0.32),
		},
		{
			start: aMade,
			end: aHow,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 79, angle: 0.45})}
					<Riffle lt={lt} t0={-1.2} dt={0.03} sq={0.25} />
					<View t={lt} keys={SQUARE} shake={kicks(lt, [0.6], 0.012)} />
				</>
			),
			lens: track(SQUARE, [0, 0.05, 0], 3.5, 0.9),
		},
		// HOW SURE: the squared deck alone under the lamp, magnifier beside it
		{
			start: aHow,
			end: a52,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.0, 5.6, 0.8], power: 83, angle: 0.36})}
					<Pile n={52} at={[0, 0, 0]} turn={0.12} top={ORDER[0]} />
					<Model name="magnifier" position={[0.95, 0, 0.35]} rotation={[0, -0.7, 0]} scale={10} />
					<View t={lt} keys={move([1.4, 1.1, 1.9], [1.05, 0.9, 1.55], [0.1, 0.05, 0], [0.1, 0.05, 0], 32, 2)} />
				</>
			),
			lens: track(move([1.4, 1.1, 1.9], [1.05, 0.9, 1.55], [0.1, 0.05, 0], [0.1, 0.05, 0], 32, 2), [0, 0.08, 0], 4, 0.6),
		},
		// 52 cards: the ribbon spread, low along the line; the wave turns them up
		{
			start: a52,
			end: aThan,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 46, angle: 0.6, rimPower: 3})}
					<Spread flip={(k) => (lt - 0.25 - k * 0.04) / 0.3} />
					<View t={lt} keys={SPREAD_LOW} />
				</>
			),
			lens: track(SPREAD_LOW, [-1.6, 0.05, 0], 4, 1.2),
		},
		{
			start: aThan,
			end: aGive,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 108, angle: 0.6})}
					<Wheel r={0.9} flip={(k) => (lt + 0.2 - k * 0.04) / 0.32} spin={0.6 + lt * 0.04} />
					<View t={lt} keys={SPREAD_TOP} />
				</>
			),
			lens: track(SPREAD_TOP, [0, 0, 0.4], 3.2, 1.6),
		},
		// 8 billion of us, a billion decks each: cards orbit the desk globe
		{
			start: aGive,
			end: aHave,
			render: (lt, d) => (
				<>
					{room({aim: [0, 1.2, 0], from: [-2.2, 6.2, 2.6], power: 119, angle: 0.42, props: false, hdrRot: 4.2, rim: [-1.5, 2.6, -3.5]})}
					<pointLight position={[2.5, 2.2, 5]} intensity={6} distance={10} decay={2} color="#9fb8ff" />
					<Globe at={[0, 0, 0]} spin={-1.3 + lt * 0.5} />
					<Orbit lt={lt} n={130} grow={0.35 + 0.65 * smoother(lt / Math.max(0.6, d * 0.7))} />
					<View t={lt} keys={GLOBE} />
				</>
			),
			lens: track(GLOBE, [0, 1.4, 0.6], 3.2, 1.6),
		},
		// have everyone shuffle every deck: rows of decks riffling under the lamps, once a second
		{
			start: aHave,
			end: aOnce,
			render: (lt) => (
				<>
					{room({aim: [0, 0, -1.6], from: [-1.6, 6.4, 1.2], power: 120, angle: 0.62})}
					{ROWS.map(([x, z, ph], i) => <Riffle key={i} lt={loop(lt + ph)} t0={0.05} dt={0.011} sq={0.56} at={[x, 0, z]} turn={0.15 * Math.sin(i * 1.7)} seed={i + 2} />)}
					<View t={lt} keys={ROWS_CAM} />
				</>
			),
			lens: track(ROWS_CAM, [0.2, 0.1, 0.1], 3.6, 1.3),
		},
		{
			start: aOnce,
			end: aSince,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 75, angle: 0.42})}
					<Riffle lt={loop(lt + 0.2)} t0={0.05} dt={0.011} sq={0.56} seed={5} />
					<View t={lt} keys={TICK} shake={kicks(lt, [0.7, 1.7, 2.7].map((x) => x - 0.2), 0.008)} />
				</>
			),
			lens: track(TICK, [0, 0.1, 0.1], 5, 0.4),
		},
		// since the Big Bang: a real mantel clock on the table, the deck beside it
		{
			start: aSince,
			end: aStill,
			render: (lt) => (
				<>
					{room({aim: [0.4, 0.5, 0.3], from: [-1.4, 5.6, 3.2], power: 120, angle: 0.5})}
					<Model name="mantel_clock" position={[0, 0.32, 0]} rotation={[0, 0.2, 0]} scale={6} />
					<pointLight position={[0.6, 1.0, 1.6]} intensity={2.2} distance={4} decay={2} color="#ffe0b0" />
					<Pile n={52} at={[0.75, 0, 1.25]} turn={-0.4} top={ORDER[3]} />
					<View t={lt} keys={CLOCK} />
				</>
			),
			lens: track(CLOCK, [0.3, 0.6, 0.3], 3, 1.4),
		},
		// we'd still fall short: the ring from high above, only a sliver turned up
		{
			start: aStill,
			end: aWouldnt,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 108, angle: 0.6})}
					<Wheel r={0.9} flip={(k) => (k < 2 ? 1 : 0)} spin={0.9 + lt * 0.03} />
					<View t={lt} keys={HIGH} />
				</>
			),
			lens: track(HIGH, [0, 0, 0], 2, 2.5),
		},
		// a trillionth of a trillionth: one card face up in a ribbon that runs off into the dark
		{
			start: aWouldnt,
			end: aOfA,
			render: (lt) => (
				<>
					{room({aim: [0.6, 0, 0], from: [-1.4, 6.0, 1.6], power: 60, angle: 0.55, rimPower: 3})}
					<Spread x0={4.41} step={-0.11} flip={(k) => (k === 51 ? smoother((lt - 0.2) / 0.5) : 0)} />
					<View t={lt} keys={RIBBON} />
				</>
			),
			lens: track(RIBBON, [-1.2, 0.05, 0], 4.5, 0.7),
		},
		{
			start: aOfA,
			end: aWhy,
			render: (lt) => (
				<>
					{room({aim: [0.6, 0, 0], from: [-1.4, 6.0, 1.6], power: 60, angle: 0.55, rimPower: 3})}
					<Spread x0={4.41} step={-0.11} flip={(k) => (k === 51 ? 1 : 0)} />
					<View t={lt} keys={RIBBON_OUT} />
				</>
			),
			lens: track(RIBBON_OUT, [-1.2, 0.05, 0], 3, 1.2),
		},
		// why seven? the seven of hearts turns over beside the deck
		{
			start: aWhy,
			end: aMath,
			render: (lt) => {
				const a = Math.PI * springAt(lt, 0.35);
				return (
					<>
						{room({aim: [0, 0, 0], from: [-1.0, 5.6, 0.8], power: 80, angle: 0.36})}
						<Pile n={44} at={[-0.95, 0, -0.35]} turn={0.25} top={ORDER[9]} />
						<group position={[0.25, Math.sin(a) * (CARD.w * 0.5 + 0.03) + 0.002, 0.2]} rotation={[0, Math.PI / 2 - 0.12, 0]}>
							<group rotation={[a, 0, 0]}>
								<Card pos={[0, 0, 0]} card={SEVEN_H} core={false} />
							</group>
						</group>
						<Contact at={[0.25, 0, 0.2]} w={0.9} d={1.1} o={0.45} />
						<View t={lt} keys={SEVEN} shake={kicks(lt, [0.62], 0.01)} />
					</>
				);
			},
			lens: track(SEVEN, [0.25, 0.02, 0.2], 5, 0.45),
		},
		// mathematicians proved: seven riffle shuffles, counted
		{
			start: aMath,
			end: aRiffle,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 72, angle: 0.42})}
					<Riffle lt={loop7(lt + aMath - c0)} t0={0.05} dt={0.011} sq={0.56} seed={9} />
					<View t={lt} keys={COUNT1} />
				</>
			),
			lens: track(COUNT1, [0, 0.1, 0.1], 5, 0.4),
		},
		{
			start: aRiffle,
			end: aFewer,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 78, angle: 0.45})}
					<Riffle lt={loop7(lt + aRiffle - c0)} t0={0.05} dt={0.011} sq={0.56} seed={9} />
					<View t={lt} keys={SQUARE} />
				</>
			),
			lens: track(SQUARE, [0, 0.05, 0], 3.5, 0.9),
		},
		// any fewer: a new deck riffled once, face up; long runs of the old order still show
		{
			start: aFewer,
			end: aItStill,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 42, angle: 0.6, rimPower: 3})}
					<Spread order={ONCE} yaw={-Math.PI / 2} x0={-1.6} step={0.16} flip={(k) => (lt + 0.4 - k * 0.025) / 0.22} />
					<View t={lt} keys={RUNS_LOW} />
				</>
			),
			lens: track(RUNS_LOW, [-1.3, 0, 0], 2.5, 1.6),
		},
		{
			start: aItStill,
			end: aSave,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 42, angle: 0.6, rimPower: 3})}
					<Spread order={ONCE} yaw={-Math.PI / 2} x0={-1.6} step={0.16} flip={() => 1} />
					<View t={lt} keys={RUNS_TOP} />
				</>
			),
			lens: track(RUNS_TOP, [0, 0, 0], 2, 2.2),
		},
		// save this for card night: the whole table, deck squared, globe and clock in the dark behind
		{
			start: aSave,
			end: aSeven,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 6.0, 1.6], power: 95, angle: 0.5})}
					<Pile n={52} at={[0, 0, 0]} turn={0.12} top={ORDER[0]} />
					<Globe at={[-2.2, 0, -3.4]} spin={lt * 0.3} />
					<Model name="mantel_clock" position={[2.4, 0.54, -3.6]} rotation={[0, -0.3, 0]} scale={10} />
					<View t={lt} keys={WIDE} />
				</>
			),
			lens: track(WIDE, [0, 0.1, 0], 3, 1.4),
		},
		// seven shuffles: back to the riffle (the loop)
		{
			start: aSeven,
			end: end + 3,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 70, angle: 0.42})}
					<Riffle lt={lt} t0={0.1} dt={0.036} />
					<View t={lt} keys={HOOK} />
				</>
			),
			lens: track(HOOK, [0, 0.1, 0.1], 6, 0.32),
		},
	];
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.4, threshold: 0.9, saturation: 0, grain: 0.12, vignette: 0.6}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aMade, hue: 30, seed: 3, strength: 0.16}, {at: aSince, hue: 25, seed: 7, strength: 0.16}, {at: aWhy, hue: 35, seed: 11, strength: 0.18}, {at: aSeven, hue: 30, seed: 5, strength: 0.16}]}
			sfx={[
				{at: aThan + 0.35, src: 'sfx/computerNoise_001.wav', volume: 0.07, dur: 0.8},
				{at: aWhy + 0.55, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.1, dur: 0.6},
				{at: aFewer - 0.3, src: 'sfx/impactBell_heavy_001.wav', volume: 0.1, dur: 1.2},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,7,6,0.55) 0%, rgba(5,7,6,0.35) 24%, rgba(5,7,6,0) 40%)'}} />
					<Title kicker={variant === 'A' ? '7 SHUFFLES' : '52 CARDS'} text="Never held before" at={0} until={aHow} size={116} />
					<Title kicker="THE ODDS" text="How sure?" at={aHow + 0.1} until={a52} size={140} />
					<Title kicker="52 CARDS" text="Orders" at={a52 + 0.1} until={aThan} size={140} />
					<Title kicker="MORE ORDERS THAN" text="8 with 67 zeros" at={aThan + 0.1} until={aGive} size={112} />
					<BigNumber at={aThan + 0.35} until={aGive} />
					<Title kicker="EVERYONE ON EARTH" text="8 billion people" at={aGive + 0.1} until={aHave} size={112} />
					<Title kicker="EVERY DECK" text="Every deck, every second" at={aHave + 0.1} until={aSince} size={92} />
					<Title kicker="SINCE THE BIG BANG" text="13.8 billion years" at={aSince + 0.1} until={aStill} size={104} />
					<Title kicker="STILL" text="Not even close" at={aStill + 0.1} until={aWouldnt} size={120} />
					<Title kicker="WE'D COVER LESS THAN" text="1 in a trillion trillion" at={aWouldnt + 0.15} until={aWhy} size={88} />
					<Title kicker="THE CATCH" text="Why seven?" at={aWhy + 0.05} until={aMath} size={140} />
					<Title kicker="BAYER & DIACONIS, 1992" text="7 riffle shuffles" at={aMath + 0.1} until={aFewer} size={108} />
					<Counter at={aMath + 0.1} until={aFewer} count={count} />
					<Title kicker="ONE SHUFFLE" text="Old order still there" at={aFewer + 0.1} until={aSave} size={96} />
					<Title kicker="CARD NIGHT" text="Save this" at={aSave + 0.1} until={aSeven} size={140} />
					<Title kicker="7 SHUFFLES" text="Never held before" at={aSeven + 0.1} until={end} size={116} />
				</>
			}
		/>
	);
};
