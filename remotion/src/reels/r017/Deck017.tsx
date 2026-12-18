import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title} from '../../lib/type';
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
const Spread: React.FC<{flip: (k: number) => number; order?: number[]; x0?: number; step?: number; z?: number}> = ({flip, order = ORDER, x0 = -2.3, step = 0.09, z = 0}) => (
	<group>
		{new Array(52).fill(0).map((_, k) => {
			const a = Math.PI * smoother(flip(k));
			const x = x0 + k * step, zz = z + 0.06 * Math.sin(k * 0.12) - 0.0006 * (k - 26) ** 2;
			const lift = Math.sin(a) * CARD.w * 0.5 + k * 0.0011;
			return (
				<group key={k} position={[x + Math.sin(a) * 0.02, lift + 0.002, zz]} rotation={[0, Math.PI / 2 + 0.03 * Math.sin(k * 0.3), 0]}>
					<group rotation={[-(a + 0.035), 0, 0]}>
						<Card pos={[0, 0, 0]} card={order[k]} up={false} curl={0.004} core={false} />
					</group>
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

/* ------------------------------------------------------------------ cameras */

const HOOK = move([0.75, 1.0, 2.95], [0.5, 0.88, 2.55], [0.1, 0.16, -0.2], [0.09, 0.16, -0.2], 31, 2.6, 0.04);
const SQUARE = move([1.8, 1.5, 2.6], [1.45, 1.25, 2.2], [0, 0.05, 0], [0, 0.05, 0], 32, 2.2);
const SPREAD_LOW = move([-3.6, 1.05, 2.0], [-3.1, 0.92, 1.7], [-0.9, 0.1, 0], [-0.5, 0.1, 0], 32, 2.6, -0.03);
const SPREAD_TOP = move([0.35, 7.2, 2.6], [0.1, 6.7, 2.2], [0.0, 0, -0.85], [0.0, 0, -0.8], 40, 2.8, 0.05);
const GLOBE = move([1.9, 2.4, 8.4], [1.1, 2.15, 7.6], [0.0, 0.95, 0], [-0.05, 0.9, 0], 38, 2.8, 0.03);

/* ------------------------------------------------------------------ the reel */

export const Deck017: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = anchors(words, [
		variant === 'A' ? ['and youve made'] : ['has never'],
		['How sure'],
		['52 cards', 'fiftytwo cards'],
		['than an'],
		['So give'],
		['and have everyone'],
		['since the Big'],
		['Wed still'],
		['We wouldnt'],
		['Why seven', 'Why 7'],
		['Mathematicians'],
		['Any fewer'],
		['Save this'],
		['Seven shuffles', '7 shuffles'],
	]);
	const [aMade, aHow, a52, aThan, aGive, aHave, aSince, aStill, aWouldnt, aWhy, aMath, aFewer, aSave, aSeven] = snapAll(raw, beats, 0, 0.12);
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
					{room({aim: [0, 0, 0], from: [-1.4, 6.0, 1.6], power: 108, angle: 0.6})}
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
		// placeholder for the rest of the build (after the look is approved)
		{
			start: aHave,
			end: end + 3,
			render: (lt) => (
				<>
					{room({aim: [0, 0, 0], from: [-1.2, 5.5, 1.4], power: 70, angle: 0.42})}
					<Riffle lt={lt} t0={0.1} dt={0.03} sq={1.9} />
					<View t={lt} keys={HOOK} />
				</>
			),
			lens: track(HOOK, [0, 0.1, 0.1], 6, 0.32),
		},
	];
	void aSince; void aStill; void aWouldnt; void aWhy; void aMath; void aFewer; void aSave; void aSeven;
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.4, threshold: 0.9, saturation: 0, grain: 0.12, vignette: 0.6}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aMade, hue: 30, seed: 3, strength: 0.16}]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,7,6,0.55) 0%, rgba(5,7,6,0.35) 24%, rgba(5,7,6,0) 40%)'}} />
					<Title kicker={variant === 'A' ? '7 SHUFFLES' : '52 CARDS'} text="Never held before" at={0} until={aHow} size={116} />
					<Title kicker="THE ODDS" text="How sure?" at={aHow + 0.1} until={a52} size={140} />
					<Title kicker="52 CARDS" text="Orders" at={a52 + 0.1} until={aThan} size={140} />
					<Title kicker="MORE ORDERS THAN" text="8 with 67 zeros" at={aThan + 0.1} until={aGive} size={112} />
					<BigNumber at={aThan + 0.35} until={aGive} />
					<Title kicker="EVERYONE ON EARTH" text="8 billion people" at={aGive + 0.1} until={aHave} size={112} />
				</>
			}
		/>
	);
};
