import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title} from '../../lib/type';
import {findAnchors, wordTime, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, kicks, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {Contact} from '../r019/cabinet';
import {Cheque, COIN, Desk, Globe, Loose, Numeral, Pen, Register, Ruler, RULER, SHARE, Stack, Tape} from './desk';

/** Whisper splits "1,000" into "1" + ",000" and "30%" into "30" + "%", and spells cheques the US way: fix for the captions. */
const joinNumbers = (ws: Word[]) => ws.map((w) => ({...w, w: w.w.replace(/^checks/, 'cheques')})).reduce<Word[]>((out, w) => {
	if (out.length && /^(%|[,.-]\d)/.test(w.w)) out[out.length - 1] = {...out[out.length - 1], w: out[out.length - 1].w + w.w, e: w.e};
	else out.push(w);
	return out;
}, []);

const track = (keys: CamKey[], sub: number[], bokeh: number, range: number) => (lt: number) => {
	const p = camPath(keys, lt, 0.05).pos;
	return {focus: Math.hypot(p[0] - sub[0], p[1] - sub[1], p[2] - sub[2]), bokeh, range};
};
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};

const TAPE: CamKey[] = [{t: 0, pos: [0.75, 3.6, 5.7], look: [0.08, 1.06, 0.15], fov: 34}, {t: 0.1, pos: [0.45, 3.3, 5.3], look: [0.05, 1.06, 0.15], fov: 34, dur: 2.6}];
const COINS: CamKey[] = [{t: 0, pos: [0.85, 2.3, 5.8], look: [0.1, 0.5, -0.6], fov: 37}, {t: 0.1, pos: [0.65, 2.05, 5.35], look: [0.1, 0.5, -0.6], fov: 37, dur: 2.6}];
const CHEQUES: CamKey[] = [{t: 0, pos: [0.5, 3.7, 3.3], look: [0.13, 0, 0.1], fov: 37}, {t: 0.1, pos: [0.35, 3.45, 3.1], look: [0.13, 0, 0.1], fov: 37, dur: 2.6}];

const TAPE_PATH = [[0.5, -2.9], [0.75, -2.3], [0.98, -1.5], [0.9, -0.7], [0.5, 0.1], [0.14, 0.9], [0.03, 1.8], [0.03, 3], [0.05, 4.4]];

/** Coin stacks run away from the camera on a diagonal: 1 nearest and tallest, 9 farthest. */
const stackAt = (k: number) => [-0.4 + k * 0.17, 0, 0.75 - k * 0.48];

const Shade: React.FC<{spans: number[][]}> = ({spans}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (!spans.some(([a, b]) => t >= a && t < b)) return null;
	return <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,7,5,0.94) 0%, rgba(8,7,5,0.9) 22%, rgba(8,7,5,0.55) 31%, rgba(8,7,5,0) 40%)'}} />;
};

/** A glide between two framings over a shot: symmetric smootherstep, then the creep takes over. */
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0): CamKey[] => [{t: 0, pos: a, look: la, fov}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const MACRO = move([-0.75, 1.75, 2.9], [-0.6, 1.5, 2.45], [-0.25, 0.42, 0.35], [-0.25, 0.4, 0.3], 34, 2.2);
const GLOBE = move([1.4, 2.2, 7.6], [0.5, 2.0, 6.7], [0.02, 1.62, 0], [0.02, 1.58, 0], 34, 2.6);
const COLUMN = move([0.2, 2.3, 3.2], [-0.15, 2.0, 2.5], [-0.15, 0.45, 0.35], [-0.2, 0.45, 0.3], 34, 1.6);
const EQUAL = move([1.2, 2.6, 6.0], [0.85, 2.3, 5.8], [0.1, 0.36, -0.6], [0.1, 0.42, -0.6], 37, 2.8);
const NINE = move([1.9, 1.25, -0.9], [1.62, 1.0, -1.35], [0.92, 0.22, -3.0], [0.93, 0.2, -3.0], 33, 2.2);
const PRINT = move([1.6, 3.2, 6.2], [0.9, 3.0, 5.6], [0.1, 1.25, -0.4], [0.06, 1.15, 0], 36, 2.8);
const PAIR = move([0.75, 1.3, 3.2], [0.35, 1.08, 2.75], [0.0, 0.2, 0], [0.0, 0.2, 0], 34, 2.4);
const TALL = move([-0.5, 1.45, 3.9], [-0.2, 1.3, 3.5], [0.0, 0.42, 0], [0.0, 0.42, 0], 34, 2.6);
const RULE1 = move([0.85, 2.3, 4.6], [0.6, 2.15, 4.3], [-0.12, 0.42, 0.0], [-0.12, 0.4, -0.1], 35, 2.2);
const RULE2 = move([0.6, 2.9, 4.7], [0.2, 3.15, 4.75], [-0.1, 0.4, -0.2], [-0.1, 0.36, -0.3], 35, 2.2);
const DEAL = move([0.9, 4.3, 4.0], [0.6, 3.9, 3.5], [0.12, 0, -0.05], [0.13, 0, 0.0], 37, 2.4);
const HEAP = move([0.0, 2.1, 3.6], [0.2, 1.95, 3.35], [0.2, 0.2, 0.25], [0.26, 0.2, 0.25], 37, 3.2);
const AMOUNT = move([0.8, 2.3, 2.8], [0.62, 2.05, 2.5], [0.4, 0.34, 0.4], [0.43, 0.36, 0.48], 34, 1.8);
const THREE_ = move([0.85, 3.2, 3.0], [0.6, 3.05, 2.8], [0.26, 0.2, 0.1], [0.28, 0.2, 0.14], 35, 2);
const WIDE = move([-1.5, 3.1, 7.6], [-0.7, 2.9, 6.9], [0.15, 1.75, -0.4], [0.1, 1.6, -0.2], 36, 2.8);

/** Coins that slide from an even share (11 each) to the real shares. */
const EVEN = 11;

export const Digit043: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ['Take the size', 'and look', "You'd think", 'They', 'About', 'Under', 'We doubled', 'and 301', 'Heres why', 'Going from', 'but 900', 'anything that', 'gets stuck', 'In 1993', 'a state', 'nearly', 'with 23', 'Over', 'Send this', 'and tell']);
	const [aTake, aLook, aThink, aThey, aAbout, aUnder, aDoubled, a301, aHere, aGoing, aBut, aAny, aStuck, a1993, aState, aNearly, aWith, aOver, aSend, aTell] = snapAll(raw, beats, 0, 0.12);
	const aHook2 = variant === 'A' ? wordTime(words, 'the', 0.5) : wordTime(words, 'numbers', 0.5);
	const aDont = wordTime(words, 'dont', aThey);
	const a200 = wordTime(words, '200', aGoing);
	const a11 = wordTime(words, '11', aBut);
	const a7 = wordTime(words, '7', aOver), a8 = wordTime(words, '8', aOver), a9 = wordTime(words, '9', aOver);
	const end = voiceEnd + 0.35;

	const till = (lt: number, keys: CamKey[], phase: number, rows = 19) => (
		<>
			<Desk aim={[0.1, 0.8, 0.8]} from={[-5.2, 3.6, 1.6]} power={230} angle={0.36} books={[-4.6, 0, -6.2]} />
			<Register at={[0.75, 0, -4.4]} turn={-0.28} s={5.6} />
			<pointLight position={[-1.6, 3.4, -1.6]} color="#ffd9a8" intensity={9} distance={7} decay={2} />
			<Tape path={TAPE_PATH} width={1.35} from={10} rows={rows} show={19} curl={0.08} phase={phase} />
			<View t={lt} keys={keys} />
		</>
	);
	/** Nine stacks; `m` 0 = even shares, 1 = the real ones. */
	const coins = (lt: number, keys: CamKey[], m: (k: number) => number = () => 1, shake?: number[]) => (
		<>
			<Desk aim={[0, 0.2, -0.2]} from={[-3.4, 4.8, 3.4]} power={330} angle={0.46} books={[-3.3, 0, -6.2]} />
			{SHARE.map((n, k) => {
				const p = stackAt(k), most = Math.max(n, EVEN), c = EVEN + (n - EVEN) * m(k);
				return (
					<React.Fragment key={k}>
						<Stack count={most} grow={Math.min(1, c / most)} hop={0} at={p} seed={k * 13} color={k === 0 ? '#eab23c' : '#c9974a'} />
						<Numeral n={k + 1} at={[p[0], c * COIN.h + 0.004, p[2] - 0.02]} h={k ? 0.2 : 0.26} turn={0.1} color={k ? '#d9cdb4' : '#ded0b0'} />
						{m(k) === 1 && <Contact at={[p[0] + 0.02, n * COIN.h, p[2] + 0.03]} w={0.3} d={0.18} o={0.7} />}
					</React.Fragment>
				);
			})}
			<Loose at={[0.52, 0, 1.75]} />
			<pointLight position={[1.6, 1.6, 3.4]} color="#ffe2b8" intensity={5} distance={7} decay={2} />
			<View t={lt} keys={keys} shake={shake} />
		</>
	);
	/** One coin = 50. `base` coins are there already, `add` more land on top from `at`. */
	const growth = (lt: number, keys: CamKey[], base: number, add: number, at: number) => (
		<>
			<Desk aim={[0, 0.2, 0]} from={[-3.4, 4.8, 3.4]} power={300} angle={0.4} books={[-3.3, 0, -5.4]} />
			<Stack count={base} at={[-0.24, 0, 0]} seed={5} color="#c9974a" />
			<group>
				<Stack count={base} at={[0.24, 0, 0]} seed={21} color="#c9974a" />
				<group position={[0, 0, 0]}>
					{new Array(add).fill(0).map((_, i) => {
						const t0 = at + i * 0.16, q = Math.min(1, Math.max(0, (lt - t0) / 0.22));
						return lt < t0 ? null : <Stack key={i} count={1} at={[0.24, (base + i) * COIN.h + (1 - q * q) * 0.7, 0]} seed={40 + i} color="#ffc94a" />;
					})}
				</group>
			</group>
			<pointLight position={[1.2, 1.3, 2.4]} color="#ffe2b8" intensity={3.5} distance={6} decay={2} />
			<View t={lt} keys={keys} shake={kicks(lt, new Array(add).fill(0).map((_, i) => at + i * 0.16 + 0.22), 0.006)} />
		</>
	);
	const rule = (lt: number, keys: CamKey[], p: number) => (
		<>
			<Desk aim={[0, 0, 0.1]} from={[-3.4, 4.8, 3.4]} power={185} angle={0.5} books={[-3.3, 0, -6.4]} />
			<Ruler p={p} />
			<View t={lt} keys={keys} />
		</>
	);
	/** The 23 cheques. `deal`: each lands in turn; `rings`: how much of each of the top three rings is drawn. */
	const cheques = (lt: number, keys: CamKey[], o: {deal?: boolean; rings?: number[]; aim?: number[]; angle?: number; power?: number; pen?: boolean} = {}) => {
		const rings = o.rings ?? [1, 1, 1];
		// the pencil follows the ring it is drawing on the top cheque
		const a = -2.4 + rings[0] * 1.15 * Math.PI * 2, d = rings[0] > 0 && rings[0] < 1 ? 1 : 0;
		return (
			<>
				<Desk aim={o.aim ?? [0.15, 0.3, 0.75]} from={[-2.8, 4.2, 1.9]} power={o.power ?? 88} angle={o.angle ?? 0.2} books={[-2.6, 0, -4.8]} />
				{new Array(23).fill(0).map((_, i) => {
					const k = 22 - i; // the last ones laid down are on top
					const top = k < 3;
					// the heap underneath stays low and spread; the three on top are laid clear of each other
					const x = top ? [0.1, 0.16, 0.06][k] : 0.1 + 0.75 * Math.sin(i * 2.4), z = top ? [0.66, -0.06, -0.62][k] : -0.25 + 0.62 * Math.cos(i * 1.7);
					const y = top ? [0.4, 0.29, 0.18][k] : 0.01 + i * 0.006;
					const t0 = i * 0.06 - 0.35, q = o.deal ? smoother((lt - t0) / 0.34) : 1;
					if (o.deal && lt < t0) return null;
					return <Cheque key={k} i={k} at={[x + (1 - q) * 1.6, y + (1 - q) * 1.5, z + (1 - q) * 1.2]} tilt={(1 - q) * 0.7} bend={(top ? 0.07 : 0.03) + (1 - q) * 0.25} turn={(top ? [0.1, -0.07, 0.12][k] : Math.sin(i * 5.1) * 0.45) + (1 - q) * 0.9} ring={top ? rings[k] : false} w={k === 0 ? 1.55 : 1.75} />;
				})}
				{o.pen !== false && <Pen at={[0.99 + d * 0.07 * Math.cos(a), 0.5 + d * 0.02, 1.28 + d * (0.1 * Math.sin(a) - 0.1)]} turn={-0.72} />}
				<View t={lt} keys={keys} />
			</>
		);
	};
	const PACE = 0.06; // the tape always creeps: rows per second
	const shots: Shot[] = [
		// HOOK: the till tape, still feeding through; then close on the first digits
		{start: 0, end: aHook2, render: (lt) => till(lt, TAPE, -0.5 + 0.5 * smoother(lt / 0.9) + PACE), lens: track(TAPE, [0, 0.7, 0.7], 4.5, 1.3)},
		{start: aHook2, end: aTake, render: (lt) => till(lt, MACRO, PACE + lt * 0.12), lens: track(MACRO, [-0.35, 0.5, 0.5], 4.5, 0.5)},
		// every country on Earth
		{
			start: aTake,
			end: aLook,
			render: (lt) => (
				<>
					<Desk aim={[0, 1.2, 0]} from={[-3.6, 4.6, 4.4]} power={300} angle={0.34} books={[-3.3, 0, -4.6]} />
					<Globe at={[0, 0, 0]} spin={-1.1 + lt * 0.75} />
					<View t={lt} keys={GLOBE} />
				</>
			),
			lens: track(GLOBE, [0, 1.5, 0.9], 4, 1.2),
		},
		{start: aLook, end: aThink, render: (lt) => till(lt, COLUMN, 0.5 + lt * 0.15), lens: track(COLUMN, [-0.35, 0.5, 0.4], 4.5, 0.6)},
		// you'd think: even shares. They don't.
		{start: aThink, end: aThey, render: (lt) => coins(lt, EQUAL, () => 0), lens: track(EQUAL, [0, 0.3, -0.2], 3.2, 2.4)},
		{start: aThey, end: aAbout, render: (lt) => coins(lt, EQUAL.slice(1), (k) => smoother((lt - (aDont - aThey - 0.12) - k * 0.02) / 0.4), kicks(lt, [aDont - aThey + 0.12], 0.02)), lens: track(EQUAL.slice(1), [-0.2, 0.4, 0.2], 3.4, 2.2)},
		// about 30% (approved hero), under 5%
		{start: aAbout, end: aUnder, render: (lt) => coins(lt, COINS), lens: track(COINS, [-0.45, 0.5, 0.55], 3.6, 1.7)},
		{start: aUnder, end: aDoubled, render: (lt) => coins(lt, NINE), lens: track(NINE, [0.96, 0.25, -3.09], 4.5, 0.5)},
		// doubled 1,000 times: the tape races, then stops on the count
		{start: aDoubled, end: a301, render: (lt, d) => till(lt, PRINT, -17 * smoother(lt / d), 37), lens: track(PRINT, [0, 0.7, 0.7], 4, 1.5)},
		{start: a301, end: aHere, render: (lt) => till(lt, MACRO, 0.06 + lt * 0.1), lens: track(MACRO, [-0.35, 0.5, 0.5], 4.5, 0.5)},
		// why: 100 to 200 doubles, 900 to 1,000 barely grows
		{start: aHere, end: aBut, render: (lt) => growth(lt, PAIR, 2, 2, a200 - aHere - 0.2), lens: track(PAIR, [0, 0.1, 0.1], 4, 0.7)},
		{start: aBut, end: aAny - 0.4, render: (lt) => growth(lt, TALL, 18, 2, a11 - aBut - 0.2), lens: track(TALL, [0, 0.4, 0.1], 4, 0.7)},
		// steady growth rolls along the ruler and spends longest on 1
		{start: aAny - 0.4, end: aStuck, render: (lt) => rule(lt, RULE1, 0.02 + lt * 0.1), lens: (lt) => track(RULE1, [0.1, 0.15, 1.1 - lt * 0.1 * RULER], 4, 0.9)(lt)},
		{start: aStuck, end: a1993, render: (lt) => rule(lt, RULE2, 0.02 + (aStuck - aAny + 0.4) * 0.1 + smoother(lt / 2.2) * 0.8), lens: track(RULE2, [0, 0.15, 0.4], 3.2, 2.6)},
		// Arizona, 1993
		{start: a1993, end: aState, render: (lt) => cheques(lt, DEAL, {deal: true, rings: [0, 0, 0], pen: false, aim: [0.1, 0, 0.1], angle: 0.34, power: 92}), lens: track(DEAL, [0.1, 0.2, 0.2], 3.2, 1.4)},
		{start: aState, end: aNearly, render: (lt) => cheques(lt, HEAP, {rings: [0, 0, 0], pen: false, aim: [0.15, 0.2, 0.4], angle: 0.28}), lens: track(HEAP, [0.1, 0.4, 0.85], 4.5, 0.6)},
		{start: aNearly, end: aWith, render: (lt) => cheques(lt, AMOUNT, {rings: [0, 0, 0], pen: false}), lens: track(AMOUNT, [0.4, 0.42, 0.65], 5, 0.4)},
		{start: aWith, end: aOver, render: (lt) => cheques(lt, DEAL.slice(1), {rings: [0, 0, 0], pen: false, aim: [0.1, 0, 0.1], angle: 0.34, power: 92}), lens: track(DEAL.slice(1), [0.1, 0.3, 0.3], 3.4, 1.4)},
		// over 90%: the pencil rings the first digit, then 7, 8 and 9 (approved hero)
		{start: aOver, end: a7 - 0.25, render: (lt) => cheques(lt, CHEQUES, {rings: [smoother((lt - 0.25) / 0.8), 0, 0]}), lens: track(CHEQUES, [0.1, 0.36, 0.7], 5, 0.35)},
		{start: a7 - 0.25, end: aSend, render: (lt) => cheques(lt, THREE_, {rings: [smoother((lt - (a8 - a7 + 0.17)) / 0.26) * 0.999 + 0.001, smoother((lt - (a9 - a7 + 0.17)) / 0.26), smoother((lt - 0.17) / 0.26)], aim: [0.2, 0.2, 0.2], angle: 0.32, pen: false}), lens: track(THREE_, [0.4, 0.3, 0.1], 3.4, 1.3)},
		// send this; back to the first digits for the loop
		{start: aSend, end: aTell, render: (lt) => till(lt, WIDE, 0.4 + lt * 0.15), lens: track(WIDE, [0, 0.7, 0.7], 4, 1.6)},
		{start: aTell, end: end + 3, render: (lt) => till(lt, TAPE, lt * 0.06), lens: track(TAPE, [0, 0.7, 0.7], 4.5, 1.3)},
	];
	return (
		<ReelShell
			words={joinNumbers(words)}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.45, threshold: 0.9, saturation: 0, grain: 0.08, vignette: 0.5}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aDont, hue: 35, seed: 4, strength: 0.18}, {at: a1993, hue: 20, seed: 9, strength: 0.18}]}
			sfx={[
				{at: aDont - 0.04, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.14, dur: 0.6},
				{at: aDoubled + 0.1, src: 'sfx/computerNoise_001.wav', volume: 0.09, dur: 1.4},
				{at: a301 + 0.12, src: 'sfx/impactBell_heavy_001.wav', volume: 0.14, dur: 1.3},
				{at: a200 + 0.02, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.08, dur: 0.4},
				{at: a11 + 0.02, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.08, dur: 0.4},
				{at: aOver + 0.9, src: 'sfx/impactBell_heavy_001.wav', volume: 0.1, dur: 1.2},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,6,5,0.5) 0%, rgba(6,6,5,0.34) 24%, rgba(6,6,5,0) 38%)'}} />
					{/* close on the tape the print runs under the title, so the lamp falls off harder up there */}
					<Shade spans={[[aHook2, aTake], [aLook, aThink], [a301, aHere]]} />
					<Title kicker={variant === 'A' ? 'FAKE NUMBERS' : 'REAL NUMBERS'} text="First digit test" at={0} until={aTake} size={112} />
					<Title kicker="TAKE A REAL LIST" text="Country sizes" at={aTake + 0.15} until={aLook} size={104} />
					<Title kicker="IGNORE THE REST" text="First digit" at={aLook + 0.1} until={aThink} size={112} />
					<Title kicker="YOU'D EXPECT" text="11% each" at={aThink + 0.2} until={aDont - 0.1} size={130} />
					<Title kicker="REAL LISTS" text="30% start with 1" at={aAbout + 0.1} until={aUnder} size={104} />
					<Title kicker="AND WITH A 9" text="Under 5%" at={aUnder + 0.1} until={aDoubled} size={130} />
					<Title kicker="IN CODE" text="Doubled 1,000 times" at={aDoubled + 0.2} until={a301} size={104} />
					<Title kicker="OF 1,000 ANSWERS" text="301 start with 1" at={a301 + 0.05} until={aHere} size={104} />
					<Title kicker="1 COIN = 50" text="100 to 200" at={aGoing + 0.1} until={a200 + 0.5} size={112} />
					<Title kicker="100 TO 200" text="Double" at={a200 + 0.55} until={aBut} size={130} />
					<Title kicker="1 COIN = 50" text="900 to 1,000" at={aBut + 0.15} until={a11 - 0.25} size={112} />
					<Title kicker="900 TO 1,000" text="Just 11%" at={a11 - 0.2} until={aAny - 0.4} size={130} />
					<Title kicker="STEADY GROWTH" text="Stuck on 1" at={aAny - 0.1} until={a1993} size={120} />
					<Title kicker="ARIZONA" text="1993" at={a1993 + 0.3} until={aState} size={150} />
					<Title kicker="ARIZONA, 1993" text="Found guilty" at={aState + 0.2} until={aNearly} size={112} />
					<Title kicker="NEARLY" text="$2 million" at={aNearly + 0.1} until={aWith} size={120} />
					<Title kicker="ARIZONA, 1993" text="23 cheques" at={aWith + 0.1} until={aOver} size={104} />
					<Title kicker="FIRST DIGIT" text="Over 90%" at={aOver + 0.15} until={a7 - 0.25} size={130} />
					<Title kicker="OVER 90%" text="7, 8 or 9" at={a7 - 0.2} until={aSend} size={130} />
					<Title kicker="SEND THIS ON" text="Check digit one" at={aSend + 0.2} until={end} size={112} />
				</>
			}
		/>
	);
};
