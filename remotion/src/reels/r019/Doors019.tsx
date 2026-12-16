import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title} from '../../lib/type';
import {findAnchors, wordTime, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, pop, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {BASE, Cabinet, Car, doorX, Duck, Room, Spot} from './cabinet';

const ANCHORS = ['Three doors One hides', 'You pick', 'The host', 'Keep door', 'It feels', 'In 1990', 'But your', 'The other', 'We ran', 'Send this'];

const Scene: React.FC<{t: number; keys: CamKey[]; children: React.ReactNode; bg?: number}> = ({t, keys, children, bg}) => {
	const c = camPath(keys, t, 0.05);
	return (
		<>
			<Room bg={bg} />
			{children}
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

const WIDE: CamKey[] = [{t: 0, pos: [-3.9, 3.0, 15.5], look: [0.0, 0.84, 0], fov: 29}, {t: 0.2, pos: [-3.3, 2.8, 15.2], look: [0.0, 0.84, 0], fov: 29, dur: 2.6}];
const DUCK: CamKey[] = [{t: 0, pos: [-0.3, 1.75, 8], look: [1.1, 0.64, 0], fov: 30}, {t: 0.2, pos: [0.1, 1.4, 6.3], look: [1.14, 0.56, 0], fov: 30, dur: 2}];
const CAR: CamKey[] = [{t: 0, pos: [-3.0, 1.9, 9.2], look: [0.25, 0.6, 0.2], fov: 30}, {t: 0.2, pos: [-2.1, 1.5, 7.5], look: [0.16, 0.36, 0.2], fov: 30, dur: 2}];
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

/** LOOK-CHECK STAGE: the three hero shots are final; the other beats hold on the hook set-up until William approves the look. */
export const Doors019: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aDoors, aPick, aHost, aKeepWord, , , , , aRan] = snapAll(raw, beats, 0, 0.12);
	const aKeep = aKeepWord + 0.55; // hold on the duck a moment: the next line starts right after it
	const aDuck = wordTime(words, 'duck', aHost);
	const aSwitch = wordTime(words, 'switch', aRan); // "Switch, and you win 663"
	const end = voiceEnd + 0.35;
	const wide = (lt: number) => (
		<Scene t={lt} keys={WIDE}>
			<Cabinet open={[0.012, 0.012, 0.012]} />
			<Duck at={[-0.05, 0, 5.4]} s={2} turn={-1.0} />
		</Scene>
	);
	const shots: Shot[] = [
		{start: 0, end: aPick, render: (lt) => wide(lt), lens: track(WIDE, [0, 1.3, 0.1], 4.5, 2.4)},
		{start: aPick, end: aHost, render: (lt) => wide(lt)},
		// door 3 swings open on "duck"
		{
			start: aHost,
			end: aKeep,
			render: (lt) => (
				<Scene t={lt} keys={DUCK}>
					<Cabinet open={[0, 0, pop(lt, aDuck - aHost - 0.25) * 0.95]} glow={[0.3, 0.3, 1.2]} />
					<Duck at={[doorX(2), BASE, -0.35]} s={3} turn={-0.3} />
				</Scene>
			),
			lens: track(DUCK, [doorX(2), 0.8, 0], 4.5, 1),
		},
		{start: aKeep, end: aSwitch, render: (lt) => wide(lt)},
		// the car rolls out of door 2
		{
			start: aSwitch,
			end: end + 3,
			render: (lt) => (
				<Scene t={lt} keys={CAR}>
					<Cabinet open={[0, 0.98, 0.98]} glow={[0.2, 1.5, 0.8]} />
					<Car at={[doorX(1), BASE, -0.85 + 1.0 * smoother(lt / 1.4)]} />
					<Duck at={[doorX(2), BASE, -0.6]} turn={-0.5} />
					<Spot at={[doorX(1), 0.5, 0.2]} />
				</Scene>
			),
			lens: track(CAR, [doorX(1), 0.5, 0.5], 4.5, 1.3),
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
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,5,4,0.62) 0%, rgba(8,5,4,0.4) 22%, rgba(8,5,4,0) 36%)'}} />
					<Title kicker="3 DOORS, 1 CAR" text="Switch?" at={0} until={aDoors} size={140} />
					<Title kicker="DOOR 3" text="A duck" at={aDuck - 0.1} until={aKeep} size={130} />
					<Title kicker="1,000 GAMES: KEEP 337" text="Switch 663" at={aSwitch + 0.9} until={end} />
				</>
			}
		/>
	);
};
