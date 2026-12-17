import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Readout, Title} from '../../lib/type';
import {findAnchors, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {Contact} from '../r019/cabinet';
import {Cheque, COIN, Desk, Loose, Numeral, Pen, Register, SHARE, Stack, Tape} from './desk';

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
const View: React.FC<{t: number; keys: CamKey[]}> = ({t, keys}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />;
};

const TAPE: CamKey[] = [{t: 0, pos: [0.75, 3.6, 5.7], look: [0.08, 1.06, 0.15], fov: 34}, {t: 0.1, pos: [0.45, 3.3, 5.3], look: [0.05, 1.06, 0.15], fov: 34, dur: 2.6}];
const COINS: CamKey[] = [{t: 0, pos: [0.85, 2.3, 5.8], look: [0.1, 0.5, -0.6], fov: 37}, {t: 0.1, pos: [0.65, 2.05, 5.35], look: [0.1, 0.5, -0.6], fov: 37, dur: 2.6}];
const CHEQUES: CamKey[] = [{t: 0, pos: [0.5, 3.7, 3.3], look: [0.13, 0, 0.1], fov: 37}, {t: 0.1, pos: [0.35, 3.45, 3.1], look: [0.13, 0, 0.1], fov: 37, dur: 2.6}];

const TAPE_PATH = [[0.5, -2.9], [0.75, -2.3], [0.98, -1.5], [0.9, -0.7], [0.5, 0.1], [0.14, 0.9], [0.03, 1.8], [0.03, 3], [0.05, 4.4]];

/** Coin stacks run away from the camera on a diagonal: 1 nearest and tallest, 9 farthest. */
const stackAt = (k: number) => [-0.4 + k * 0.17, 0, 0.75 - k * 0.48];

export const Digit043: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const [aTake, aAbout, aDoubled, aHere, a1993, aOver, aSend] = snapAll(findAnchors(words, ['Take the size', 'About', 'We doubled', 'Heres why', 'In 1993', 'Over', 'Send this']), beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	// Look-check build: three hero scenes. The remaining shots are built in this look once William approves it.
	const tape = (lt: number) => (
		<>
			<Desk aim={[0.1, 0.8, 0.8]} from={[-5.2, 3.6, 1.6]} power={230} angle={0.36} books={[-4.6, 0, -6.2]} />
			<Register at={[0.75, 0, -4.4]} turn={-0.28} s={5.6} />
			<pointLight position={[-1.6, 3.4, -1.6]} color="#ffd9a8" intensity={9} distance={7} decay={2} />
			<Tape path={TAPE_PATH} width={1.35} from={10} rows={19} curl={0.08} phase={0.06} />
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
						<Numeral n={k + 1} at={[p[0], n * COIN.h + 0.004, p[2] - 0.02]} h={k ? 0.2 : 0.26} turn={0.1} color={k ? '#d9cdb4' : '#ded0b0'} />
						<Contact at={[p[0] + 0.02, n * COIN.h, p[2] + 0.03]} w={0.3} d={0.18} o={0.7} />
					</React.Fragment>
				);
			})}
			<Loose at={[0.52, 0, 1.75]} />
			<pointLight position={[1.6, 1.6, 3.4]} color="#ffe2b8" intensity={5} distance={7} decay={2} />
			<View t={lt} keys={COINS} />
		</>
	);
	const cheques = (lt: number) => (
		<>
			<Desk aim={[0.15, 0.3, 0.75]} from={[-2.8, 4.2, 1.9]} power={88} angle={0.2} books={[-2.6, 0, -4.8]} />
			{new Array(23).fill(0).map((_, i) => {
				const k = 22 - i; // the last ones laid down are on top
				const top = k < 3;
				// the heap underneath stays low and spread; the three on top are laid clear of each other
				const x = top ? [0.1, 0.16, 0.06][k] : 0.1 + 0.75 * Math.sin(i * 2.4), z = top ? [0.66, -0.06, -0.62][k] : -0.25 + 0.62 * Math.cos(i * 1.7);
				const y = top ? [0.4, 0.29, 0.18][k] : 0.01 + i * 0.006;
				return <Cheque key={k} i={k} at={[x, y, z]} bend={top ? 0.07 : 0.03} turn={top ? [0.1, -0.07, 0.12][k] : Math.sin(i * 5.1) * 0.45} ring={top} w={k === 0 ? 1.55 : 1.75} />;
			})}
			<Pen at={[0.99, 0.5, 1.28]} turn={-0.72} />
			<View t={lt} keys={CHEQUES} />
		</>
	);
	const shots: Shot[] = [
		{start: 0, end: aAbout, render: tape, lens: track(TAPE, [0, 0.7, 0.7], 4.5, 1.3)},
		{start: aAbout, end: a1993, render: coins, lens: track(COINS, [-0.45, 0.5, 0.55], 3.6, 1.7)},
		{start: a1993, end: end + 3, render: cheques, lens: track(CHEQUES, [0.1, 0.36, 0.7], 5, 0.35)},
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
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,6,5,0.5) 0%, rgba(6,6,5,0.34) 24%, rgba(6,6,5,0) 38%)'}} />
					<Title kicker="FAKE NUMBERS" text="First digit test" at={0} until={aTake} size={112} />
					<Title kicker="REAL LISTS" text="30% start with 1" at={aAbout + 0.1} until={aDoubled} size={104} />
					<Readout value="301" label="OF 1,000 START WITH 1" at={aDoubled + 1.2} until={aHere} top={1010} />
					<Title kicker="ARIZONA, 1993" text="23 cheques" at={a1993 + 0.1} until={aOver} size={104} />
					<Title kicker="OVER 90%" text="7, 8 or 9" at={aOver + 0.2} until={aSend} size={140} />
				</>
			}
		/>
	);
};
