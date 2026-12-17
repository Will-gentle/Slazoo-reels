import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Readout, Title} from '../../lib/type';
import {findAnchors, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {Cheque, COIN, Desk, Numeral, Pen, Register, SHARE, Stack, Tape} from './desk';

/** Whisper splits "1,000" into "1" + ",000": join them for the captions. */
const joinNumbers = (ws: Word[]) => ws.reduce<Word[]>((out, w) => {
	if (out.length && /^[,.-]\d/.test(w.w)) out[out.length - 1] = {...out[out.length - 1], w: out[out.length - 1].w + w.w, e: w.e};
	else out.push(w);
	return out;
}, []);

const track = (keys: CamKey[], sub: number[], bokeh: number, range: number) => (lt: number) => {
	const p = camPath(keys, lt, 0.05).pos;
	return {focus: Math.hypot(p[0] - sub[0], p[1] - sub[1], p[2] - sub[2]), bokeh, range};
};
const View: React.FC<{t: number; keys: CamKey[]}> = ({t, keys}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />;
};

const TAPE: CamKey[] = [{t: 0, pos: [0.75, 3.6, 5.7], look: [0.08, 0.95, 0.15], fov: 34}, {t: 0.1, pos: [0.45, 3.3, 5.3], look: [0.05, 0.95, 0.15], fov: 34, dur: 2.6}];
const COINS: CamKey[] = [{t: 0, pos: [0.95, 1.8, 5.7], look: [0.05, 0.5, -0.6], fov: 37}, {t: 0.1, pos: [0.75, 1.55, 5.2], look: [0.05, 0.5, -0.6], fov: 37, dur: 2.6}];
const CHEQUES: CamKey[] = [{t: 0, pos: [0.65, 3.6, 3.1], look: [0.18, 0, -0.06], fov: 36}, {t: 0.1, pos: [0.45, 3.35, 2.9], look: [0.18, 0, -0.06], fov: 36, dur: 2.6}];

const TAPE_PATH = [[0.5, -2.9], [0.75, -2.3], [0.98, -1.5], [0.9, -0.7], [0.5, 0.1], [0.14, 0.9], [0.03, 1.8], [0.03, 3], [0.05, 4.4]];

/** Coin stacks run away from the camera on a diagonal: 1 nearest and tallest, 9 farthest. */
const stackAt = (k: number) => [-0.5 + k * 0.19, 0, 0.75 - k * 0.48];

export const Digit043: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const [aTake, aAbout, aDoubled, aHere, a1993, aOver, aSend] = snapAll(findAnchors(words, ['Take the size', 'About', 'We doubled', 'Here', 'In 1993', 'Over', 'Send this']), beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	// Look-check build: three hero scenes. The remaining shots are built in this look once William approves it.
	const tape = (lt: number) => (
		<>
			<Desk aim={[0.1, 0.8, 0.8]} from={[-3.6, 5.6, 4.2]} power={150} angle={0.34} books={[-4.6, 0, -6.2]} />
			<Register at={[3.1, 0, -5.2]} turn={-0.45} />
			<Tape path={TAPE_PATH} width={1.35} from={10} rows={22} />
			<View t={lt} keys={TAPE} />
		</>
	);
	const coins = (lt: number) => (
		<>
			<Desk aim={[0, 0.2, -0.2]} from={[-3.4, 4.8, 3.4]} power={330} angle={0.46} books={[-3.3, 0, -6.2]} />
			{SHARE.map((n, k) => {
				const p = stackAt(k);
				return (
					<React.Fragment key={k}>
						<Stack count={n} at={p} seed={k * 13} color={k === 0 ? '#eab23c' : '#c9974a'} />
						<Numeral n={k + 1} at={[p[0], n * COIN.h + 0.004, p[2] - 0.02]} h={0.24} turn={0.1} color="#f0c25a" />
					</React.Fragment>
				);
			})}
			<View t={lt} keys={COINS} />
		</>
	);
	const cheques = (lt: number) => (
		<>
			<Desk aim={[0.1, 0, 0.35]} from={[-2.8, 4.2, 1.9]} power={62} angle={0.3} books={[-2.6, 0, -4.8]} />
			{new Array(23).fill(0).map((_, i) => {
				const k = 22 - i; // the last ones laid down are on top
				const top = k < 3;
				// the heap underneath stays low and spread; the three on top are laid clear of each other
				const x = top ? [-0.06, 0.16, 0.06][k] : 0.1 + 0.75 * Math.sin(i * 2.4), z = top ? [0.66, -0.06, -0.62][k] : -0.25 + 0.62 * Math.cos(i * 1.7);
				const y = top ? [0.36, 0.27, 0.18][k] : 0.01 + i * 0.006;
				return <Cheque key={k} i={k} at={[x, y, z]} bend={top ? 0.03 : 0.02} turn={top ? [0.1, -0.07, 0.12][k] : Math.sin(i * 5.1) * 0.45} ring={top} />;
			})}
			<Pen at={[0.3, 0.02, 1.42]} turn={0.42} />
			<View t={lt} keys={CHEQUES} />
		</>
	);
	const shots: Shot[] = [
		{start: 0, end: aAbout, render: tape, lens: track(TAPE, [0, 0.7, 0.7], 4.5, 1.3)},
		{start: aAbout, end: a1993, render: coins, lens: track(COINS, [-0.6, 0.5, 0.75], 4, 0.9)},
		{start: a1993, end: end + 3, render: cheques, lens: track(CHEQUES, [0.1, 0.3, 0.2], 4, 0.6)},
	];
	return (
		<ReelShell
			words={joinNumbers(words)}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.45, threshold: 0.9, saturation: 0, grain: 0.08, vignette: 0.6}}
			music={music ? {src: music, bed: 0.3} : undefined}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,6,5,0.66) 0%, rgba(6,6,5,0.4) 24%, rgba(6,6,5,0) 38%)'}} />
					<Title kicker="FAKE NUMBERS" text="First digit test" at={0} until={aTake} size={112} />
					<Title kicker="REAL LISTS" text="30% start with 1" at={aAbout + 0.1} until={aDoubled} size={104} keepCase />
					<Readout value="301" label="OF 1,000 START WITH 1" at={aDoubled + 1.2} until={aHere} top={1010} />
					<Title kicker="ARIZONA, 1993" text="23 cheques" at={a1993 + 0.1} until={aOver} size={104} />
					<Title kicker="OVER 90%" text="7, 8 or 9" at={aOver + 0.2} until={aSend} size={140} />
				</>
			}
		/>
	);
};
