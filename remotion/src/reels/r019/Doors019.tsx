import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Readout, Title} from '../../lib/type';
import {findAnchors, wordTime, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, kicks, pop, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {BASE, Cabinet, Car, Contact, DoorMark, doorX, Duck, Key, Letters, Room, Spot} from './cabinet';

const ANCHORS = ['Three doors One hides', 'You pick', 'The host knows', 'He opens', 'Keep door one or', 'It feels', 'In 1990', 'About 10', 'But your', 'The other two times', 'and the host just', 'We ran', 'Keep the door', 'Switch and you win', 'Send this'];

const Scene: React.FC<{t: number; keys: CamKey[]; children: React.ReactNode; shake?: number[]; bg?: number}> = ({t, keys, children, shake, bg}) => {
	const c = camPath(keys, t, 0.05);
	const p = shake ? [c.pos[0] + shake[0], c.pos[1] + shake[1], c.pos[2] + shake[2]] : c.pos;
	return (
		<>
			<Room bg={bg} />
			{children}
			<Cam t={t} pos={p} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

const WIDE: CamKey[] = [{t: 0, pos: [-3.9, 3.0, 15.5], look: [0.0, 0.84, 0], fov: 29}, {t: 0.2, pos: [-3.3, 2.8, 15.2], look: [0.0, 0.84, 0], fov: 29, dur: 2.6}];
const WIDE2: CamKey[] = [{t: 0, pos: [-3.3, 2.8, 15.2], look: [0.0, 1.0, 0], fov: 29}, {t: 0.15, pos: [1.9, 2.4, 14.8], look: [0.05, 0.96, 0], fov: 29, dur: 2.7}];
const PRIZE: CamKey[] = [{t: 0, pos: [-1.5, 1.05, 7.4], look: [-0.35, 0.34, 3.5], fov: 30}, {t: 0.15, pos: [-1.1, 0.92, 6.9], look: [-0.3, 0.3, 3.5], fov: 30, dur: 2}];
const DUCKS: CamKey[] = [{t: 0, pos: [1.9, 0.95, 7.2], look: [0.55, 0.3, 3.4], fov: 30}, {t: 0.15, pos: [1.5, 0.84, 6.7], look: [0.5, 0.28, 3.4], fov: 30, dur: 2}];
const PICK: CamKey[] = [{t: 0, pos: [-3.2, 2.5, 12.6], look: [-0.12, 1.2, 0], fov: 29}, {t: 0.15, pos: [-2.8, 2.4, 12.0], look: [-0.12, 1.17, 0], fov: 29, dur: 2}];
const KEY: CamKey[] = [{t: 0, pos: [-1.9, 0.62, 2.1], look: [-1.0, 0.74, 0.3], fov: 31}, {t: 0.15, pos: [-1.25, 0.58, 2.2], look: [-0.62, 0.72, 0.3], fov: 31, dur: 2.5}];
const DUCK: CamKey[] = [{t: 0, pos: [-0.3, 1.75, 8], look: [1.1, 0.64, 0], fov: 30}, {t: 0.2, pos: [0.1, 1.4, 6.3], look: [1.14, 0.56, 0], fov: 30, dur: 2}];
const TWO: CamKey[] = [{t: 0, pos: [-2.7, 2.5, 13.4], look: [-0.05, 1.16, 0], fov: 29}, {t: 0.15, pos: [-1.8, 2.4, 13.0], look: [0.0, 1.14, 0], fov: 29, dur: 2.2}];
const ONE: CamKey[] = [{t: 0, pos: [-3.0, 2.3, 12.0], look: [-0.1, 1.18, 0], fov: 29}, {t: 0.15, pos: [-2.8, 2.25, 11.5], look: [-0.1, 1.15, 0], fov: 29, dur: 2}];
const LETTERS: CamKey[] = [{t: 0, pos: [1.9, 1.25, 4.5], look: [0.2, 0.5, 0.9], fov: 30}, {t: 0.15, pos: [1.65, 1.15, 4.2], look: [0.2, 0.48, 0.9], fov: 30, dur: 2.4}];
const PILE: CamKey[] = [{t: 0, pos: [1.9, 1.8, 5.6], look: [0.15, 0.6, 0.85], fov: 30}, {t: 0.15, pos: [1.5, 2.1, 6.4], look: [0.1, 0.65, 0.85], fov: 30, dur: 2.6}];
const CAR: CamKey[] = [{t: 0, pos: [2.5, 1.95, 9.6], look: [0.05, 0.62, 0.1], fov: 30}, {t: 0.2, pos: [2.0, 1.75, 8.8], look: [0.02, 0.52, 0.1], fov: 30, dur: 2.4}];
const KEPT: CamKey[] = [{t: 0, pos: [-3.5, 2.2, 12.2], look: [-0.25, 0.86, 0], fov: 29}, {t: 0.15, pos: [-3.2, 2.0, 11.5], look: [-0.25, 0.8, 0], fov: 29, dur: 2.2}];
const FINAL: CamKey[] = [{t: 0, pos: [-3.0, 2.4, 13.0], look: [0.0, 0.82, 0], fov: 29}, {t: 0.2, pos: [-3.4, 2.6, 13.6], look: [0.0, 0.84, 0], fov: 29, dur: 2.8}];

/** Whisper splits "1,000" into "1" + ",000" and "50-50" into "50" + "-50": join them for the captions. */
const joinNumbers = (ws: Word[]) => ws.reduce<Word[]>((out, w) => {
	if (out.length && /^[,.-]\d/.test(w.w)) out[out.length - 1] = {...out[out.length - 1], w: out[out.length - 1].w + w.w, e: w.e};
	else out.push(w);
	return out;
}, []);

/** Focus locked on a subject point while the camera moves. */
const track = (keys: CamKey[], sub: number[], bokeh: number, range: number) => (lt: number) => {
	const p = camPath(keys, lt, 0.05).pos;
	return {focus: Math.hypot(p[0] - sub[0], p[1] - sub[1], p[2] - sub[2]), bokeh, range};
};

const hash = (i: number) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;

export const Doors019: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aOne, aPick, aHost, aOpens, , aFeels, a1990, aLetters, aBut, aOther, aSkip, aRan, aKeep, aSwitch, aSend] = snapAll(raw, beats, 0, 0.12);
	const aDuck = wordTime(words, 'duck', aOpens);
	const aShow = aDuck + 0.55; // hold on the duck a moment before the next line
	const aDucks = wordTime(words, 'other', aOne); // "the other two hide rubber ducks"
	const aIsnt = wordTime(words, 'it', aFeels + 1.4);
	const aSavant = wordTime(words, 'told', a1990);
	const aMost = wordTime(words, 'most', aLetters);
	const aThird = wordTime(words, 'one', aBut + 1.4); // "right one time in three"
	const end = voiceEnd + 0.35;

	/** The cabinet in the room, with any doors open, marks and prizes. */
	const set = (lt: number, keys: CamKey[], o: [number, number, number], g: [number, number, number], extra?: React.ReactNode, shake?: number[]) => (
		<Scene t={lt} keys={keys} shake={shake}>
			<Cabinet open={o} glow={g} />
			{extra}
		</Scene>
	);
	const shots: Shot[] = [
		// HOOK: the closed cabinet, a duck already sitting on the table
		{start: 0, end: 1.58, render: (lt) => set(lt, WIDE, [0.012, 0.012, 0.012], [0, 0, 0], <Duck at={[-0.75, 0, 5.2]} s={2.5} turn={-1.0} />), lens: track(WIDE, [0, 1.3, 0.1], 4.5, 2.4)},
		{start: 1.58, end: aOne, render: (lt) => set(lt, WIDE2, [0.012, 0.012, 0.012], [0, 0, 0], <Duck at={[-0.75, 0, 5.2]} s={2.5} turn={-1.0} />), lens: track(WIDE2, [0, 1.3, 0.1], 4, 2.4)},
		// the prizes, on the table in front: one car...
		{
			start: aOne,
			end: aDucks,
			render: (lt) => set(lt, PRIZE, [0.012, 0.012, 0.012], [0, 0, 0], <Car at={[-0.35, 0, 3.5]} turn={-0.5} s={0.3} />),
			lens: track(PRIZE, [-0.35, 0.35, 3.5], 4.5, 0.7),
		},
		// ...and two ducks
		{
			start: aDucks,
			end: aPick,
			render: (lt) => (
				<Scene t={lt} keys={DUCKS}>
					<Cabinet open={[0.012, 0.012, 0.012]} glow={[0, 0, 0]} />
					<Duck at={[0.3, 0, 3.3]} s={2.5} turn={-0.9} />
					<Duck at={[0.95, 0, 3.75]} s={2.5} turn={0.6} />
				</Scene>
			),
			lens: track(DUCKS, [0.6, 0.3, 3.5], 4.5, 0.8),
		},
		// you pick door 1
		{
			start: aPick,
			end: aHost,
			render: (lt) => set(lt, PICK, [0.012, 0.012, 0.012], [0, 0, 0], <DoorMark i={0} o={pop(lt, 0.12)} />),
			lens: track(PICK, [doorX(0), 1.2, 0.1], 4, 1.2),
		},
		// the host knows: a low tracking move along the closed doors
		{
			start: aHost,
			end: aOpens,
			render: (lt) => set(lt, KEY, [0.012, 0.012, 0.012], [0, 0, 0], <><Key at={[-1.24, BASE + 0.012, 1.12]} turn={-1.25 + 0.03 * Math.sin(lt * 1.6)} flat /><Contact at={[-1.22, BASE + 0.012, 1.14]} w={0.3} d={0.24} turn={-1.25} o={0.55} /><Spot at={[-1.24, BASE + 0.1, 1.12]} from={[-2.4, 2.2, 3.4]} intensity={3.4} angle={0.2} /></>),
			lens: track(KEY, [-1.24, BASE + 0.06, 1.12], 4.5, 0.5),
		},
		// door 3 swings open: a duck
		{
			start: aOpens,
			end: aShow,
			render: (lt) => set(lt, DUCK, [0, 0, pop(lt, aDuck - aOpens - 0.25) * 0.95], [0.3, 0.3, 1.2], <Duck at={[doorX(2), BASE, -0.75 + 0.4 * smoother((lt - (aDuck - aOpens - 0.1)) / 0.45)]} s={3} turn={-0.3} />, kicks(lt, [aDuck - aOpens + 0.12], 0.015)),
			lens: track(DUCK, [doorX(2), 0.8, 0], 4.5, 1),
		},
		// keep door 1, or switch to door 2?
		{
			start: aShow,
			end: aFeels,
			render: (lt) => set(lt, TWO, [0, 0, 0.95], [0.2, 0.2, 0.9], <><DoorMark i={0} o={1 - smoother((lt - 0.9) / 0.5) * 0.65} /><DoorMark i={1} o={pop(lt, 1.1)} color="#7ee0c8" /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /></>),
			lens: track(TWO, [doorX(0), 1.1, 0], 4, 1.6),
		},
		// it feels like 50-50
		{
			start: aFeels,
			end: aIsnt,
			render: (lt) => set(lt, ONE, [0, 0, 0.95], [0.2, 0.2, 0.9], <><DoorMark i={0} o={0.35} /><DoorMark i={1} o={0.35} color="#7ee0c8" /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /></>),
			lens: track(ONE, [doorX(0), 1.1, 0], 4, 1.4),
		},
		// it isn't
		{
			start: aIsnt,
			end: a1990,
			render: (lt) => set(lt, TWO, [0, 0, 0.95], [0.2, 0.2, 0.9], <><DoorMark i={1} o={pop(lt, 0.05)} color="#7ee0c8" /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /></>, kicks(lt, [0.1], 0.02)),
			lens: track(TWO, [doorX(1), 1.1, 0], 4, 1.4),
		},
		// 1990: her column, one card on the table
		{
			start: a1990,
			end: aSavant,
			render: (lt) => set(lt, LETTERS, [0.012, 0.012, 0.012], [0, 0, 0], <Letters n={0.1} at={[0.25, BASE + 0.012, 0.95]} spread={0.22} />),
			lens: track(LETTERS, [0.25, 0.3, 0.95], 4.5, 0.5),
		},
		{
			start: aSavant,
			end: aLetters,
			render: (lt) => set(lt, LETTERS, [0.012, 0.012, 0.012], [0, 0, 0], <Letters n={0.2} at={[0.2, BASE + 0.012, 0.95]} spread={0.5} />),
			lens: track(LETTERS, [0.25, 0.3, 0.95], 4.5, 0.6),
		},
		// about 10,000 letters land
		{
			start: aLetters,
			end: aMost,
			render: (lt) => set(lt, PILE, [0.012, 0.012, 0.012], [0, 0, 0], <Letters n={smoother(lt / 1.2)} at={[0.15, BASE + 0.012, 0.9]} spread={1.5} />),
			lens: track(PILE, [0.2, 0.35, 0.9], 4, 1.1),
		},
		{
			start: aMost,
			end: aBut,
			render: (lt) => set(lt, PILE, [0.012, 0.012, 0.012], [0, 0, 0], <Letters n={1} at={[0.15, BASE + 0.012, 0.9]} spread={1.5} />),
			lens: track(PILE, [0.2, 0.35, 0.9], 4, 1.2),
		},
		// your first pick is right 1 time in 3
		{
			start: aBut,
			end: aThird,
			render: (lt) => set(lt, ONE, [0, 0, 0], [0, 0, 0], <DoorMark i={0} o={pop(lt, 0.1)} />),
			lens: track(ONE, [doorX(0), 1.1, 0], 4, 1.4),
		},
		{
			start: aThird,
			end: aOther,
			render: (lt) => set(lt, WIDE2, [0, 0, 0], [0, 0, 0], <DoorMark i={0} o={1} />),
			lens: track(WIDE2, [doorX(0), 1.2, 0], 4, 2),
		},
		// the other 2 times it's behind one of these two
		{
			start: aOther,
			end: aSkip,
			render: (lt) => set(lt, WIDE2, [0, 0, 0], [0, 0, 0], <><DoorMark i={0} o={0.2} /><DoorMark i={1} o={pop(lt, 0.15) * 0.8} color="#7ee0c8" /><DoorMark i={2} o={pop(lt, 0.3) * 0.8} color="#7ee0c8" /></>),
			lens: track(WIDE2, [0, 1.2, 0], 4, 2),
		},
		// and the host rules one of them out
		{
			start: aSkip,
			end: aRan,
			render: (lt) => set(lt, TWO, [0, 0, 0.95], [0.2, 0.2, 0.9], <><DoorMark i={1} o={1} color="#7ee0c8" /><DoorMark i={2} o={0.9} color="#7ee0c8" cross={pop(lt, 0.2)} /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /></>, kicks(lt, [0.3], 0.02)),
			lens: track(TWO, [doorX(1), 1.1, 0], 4, 1.8),
		},
		// 1,000 games, played fast
		{
			start: aRan,
			end: aKeep,
			render: (lt) => {
				const k = Math.floor(lt * 9);
				const win = Math.floor(hash(k) * 3);
				return set(lt, WIDE2, [win === 0 ? 0.9 : 0, win === 1 ? 0.9 : 0, win === 2 ? 0.9 : 0], [win === 0 ? 1.4 : 0, win === 1 ? 1.4 : 0, win === 2 ? 1.4 : 0], <><Car at={[doorX(win), BASE, -0.9]} turn={0} s={0.3} /><Spot at={[doorX(win), BASE + 0.3, -0.5]} from={[doorX(win) - 0.6, 3.2, 3.4]} intensity={9} angle={0.2} /></>);
			},
			lens: track(WIDE2, [0, 1.2, 0], 3.4, 2),
		},
		// keep: 337
		{
			start: aKeep,
			end: aSwitch,
			render: (lt) => set(lt, KEPT, [pop(lt, 0.25) * 0.95, 0, 0.95], [1.2, 0.2, 0.6], <><Duck at={[doorX(0), BASE, -0.8 + 0.4 * smoother((lt - 0.4) / 0.45)]} s={3} turn={0.4} /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /><DoorMark i={0} o={0.5} /></>, kicks(lt, [0.42], 0.015)),
			lens: track(KEPT, [doorX(0), 0.8, 0], 4.5, 1.1),
		},
		// switch: 663, the car
		{
			start: aSwitch,
			end: aSend,
			render: (lt) => set(lt, CAR, [0.9, pop(lt, 0.2) * 0.98, 0.95], [0.4, 1.5, 0.6], <><Car at={[doorX(1), BASE, -0.85 + 0.42 * smoother(lt / 1.6)]} /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /><Duck at={[doorX(0), BASE, -0.4]} s={3} turn={0.4} /><Spot at={[doorX(1), 0.5, 0.2]} /></>, kicks(lt, [0.35], 0.02)),
			lens: track(CAR, [doorX(1), 0.5, 0.5], 4.5, 1.3),
		},
		// send this to someone
		{
			start: aSend,
			end: end + 3,
			render: (lt) => set(lt, FINAL, [0.9, 0.98, 0.95], [0.4, 1.4, 0.6], <><Car at={[doorX(1), BASE, 0.15]} /><Duck at={[doorX(0), BASE, -0.4]} s={3} turn={0.4} /><Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} /></>),
			lens: track(FINAL, [0, 1.0, 0], 4, 2.2),
		},
	];
	return (
		<ReelShell
			words={joinNumbers(words)}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.5, threshold: 0.9, saturation: 0, grain: 0.1, vignette: 0.6}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aDuck, hue: 30, seed: 4, strength: 0.35}, {at: aSwitch, hue: 45, seed: 7, strength: 0.4}]}
			sfx={[
				{at: aDuck - 0.06, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.16, dur: 0.6},
				{at: aSkip + 0.18, src: 'sfx/computerNoise_001.wav', volume: 0.12, dur: 0.5},
				{at: aSwitch + 0.16, src: 'sfx/impactBell_heavy_001.wav', volume: 0.18, dur: 1.4},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,5,4,0.62) 0%, rgba(8,5,4,0.4) 22%, rgba(8,5,4,0) 36%)'}} />
					<Title kicker="3 DOORS, 1 CAR" text="Switch?" at={0} until={aOne} size={140} />
					<Title kicker="YOUR PICK" text="Door 1" at={aPick + 0.15} until={aHost} size={130} />
					<Title kicker="THE HOST" text="Knows where" at={aHost + 0.2} until={aOpens} />
					<Title kicker="DOOR 3" text="A duck" at={aDuck - 0.1} until={aShow} size={130} />
					<Title kicker="FEELS LIKE" text="50-50" at={aFeels + 0.9} until={aIsnt} size={150} keepCase />
					<Title kicker="PARADE, 1990" text="She said switch" at={a1990 + 0.3} until={aLetters} />
					<Readout value="10,000" label="LETTERS IN" at={aLetters + 0.5} until={aBut} top={1010} />
					<Readout value="1 in 3" label="YOUR FIRST PICK" at={aBut + 0.6} until={aOther} top={1010} />
					<Readout value="2 in 3" label="THE OTHER TWO DOORS" at={aOther + 0.3} until={aRan} top={1010} color="#7ee0c8" />
					<Title kicker="1,000 GAMES" text="In code" at={aRan + 0.2} until={aKeep} size={130} />
					<Readout value="337" label="KEEP: WINS" at={aKeep + 0.5} until={aSwitch + 0.85} top={1010} />
					<Title kicker="1,000 GAMES: KEEP 337" text="Switch 663" at={aSwitch + 0.9} until={end} />
				</>
			}
		/>
	);
};
