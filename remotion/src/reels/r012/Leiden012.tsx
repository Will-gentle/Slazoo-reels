import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title, Readout, Callout} from '../../lib/type';
import {Cam} from '../../three/camera';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, lensPath, breathe, smoother} from '../../lib/motion';
import {Steam} from '../r033/mat';
import {Kitchen, Drop, Cushion, PAN, PAN_FLOOR} from './kitchen';
import {Sizzle, Wide, Overhead, GapLevel, HeatFlow, Books, Uphill, Outro} from './shots';

const P = PAN as [number, number, number];
const F = PAN_FLOOR;
/** Height of a drop's centre so its squashed base hovers `gap` above the pan. */
const dropY = (r: number, gap = 0.0006) => F + r * 0.83 + gap;

/** Macro: one drop hovering on the brass, steam curling off, the hob glowing under it. */
const MacroDrop: React.FC<{t: number; cam: {pos: number[]; look: number[]; fov: number}}> = ({t, cam}) => {
	const x = P[0] + 0.004 * Math.sin(t * 1.3), z = P[2] + 0.003 * Math.cos(t * 0.9);
	return (
		<>
			<Kitchen props={false} env={0.6} key={0.5} envRot={1.2 + Math.PI} />
			<Drop position={[x, dropY(0.008), z]} r={0.008} t={t} />
			<Drop position={[P[0] - 0.03, dropY(0.0045), P[2] - 0.03]} r={0.0045} t={t + 2} seed={3} />
			<Drop position={[P[0] + 0.012, dropY(0.0035), P[2] - 0.05]} r={0.0035} t={t + 5} seed={5} />
			<Steam position={[x, F + 0.008, z]} t={t * 0.8} amount={0.9} width={0.014} seed={4} />
			<Steam position={[P[0] - 0.03, F + 0.005, P[2] - 0.03]} t={t * 0.7 + 3} amount={0.6} width={0.009} seed={7} />
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Medium: drops skating across the pan on the stove. */
const Skate: React.FC<{t: number; cam: {pos: number[]; look: number[]; fov: number}}> = ({t, cam}) => {
	const drops = [0, 1, 2, 3].map((i) => {
		const a = t * (0.9 + i * 0.23) + i * 1.7, rad = 0.018 + 0.01 * ((i * 7) % 3);
		const r = i === 0 ? 0.009 : 0.004 + 0.0012 * (i % 3);
		return [P[0] + rad * Math.cos(a), dropY(r), P[2] + rad * Math.sin(a * 1.1), r];
	});
	return (
		<>
			<Kitchen />
			{drops.map((d, i) => (
				<React.Fragment key={i}>
					<Drop position={d.slice(0, 3)} r={d[3]} t={t + i} seed={i} />
					<Steam position={[d[0], F + 0.004, d[2]]} t={t + i} amount={0.45} width={0.008} seed={i + 2} />
				</React.Fragment>
			))}
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Explainer: cutaway side view of the drop on its steam cushion (gap exaggerated, labelled). */
const Cutaway: React.FC<{t: number; cam: {pos: number[]; look: number[]; fov: number}}> = ({t, cam}) => {
	const lift = 0.0032 + 0.0003 * Math.sin(t * 6); // gap exaggerated about 30x so you can see it
	return (
		<>
			<Kitchen props={false} env={0.6} key={0.5} envRot={1.2 + Math.PI} />
			<Drop position={[P[0], dropY(0.0075, lift), P[2]]} r={0.0075} t={t} sliver={1} />
			<Cushion position={[P[0], F + 0.0012, P[2]]} r={0.0068} t={t} strength={0.7} />
			<Cushion position={[P[0], F + 0.0022, P[2]]} r={0.0058} t={t + 1} strength={0.45} />
			<Steam position={[P[0], F + 0.012, P[2] - 0.01]} t={t} amount={0.35} width={0.006} seed={11} />
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

const ANCHORS = ['Flick water', 'Now heat', 'It skates', 'Why would', 'The bottom', 'The drop never', 'Steam moves', 'A German doctor', 'In 2006', 'The drops climbed', 'So when water'];

export const Leiden012: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aFlick, aHeat, aSkate, aWhy, aBottom, aNever, aSteam, aDoc, a2006, aUp, aSo] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const macroKeys = (t: number) =>
		camPath(
			[
				{t: 0, pos: [P[0] + 0.06, F + 0.018, P[2] + 0.085], look: [P[0] - 0.004, F + 0.002, P[2] - 0.006], fov: 30},
				{t: 2.2, pos: [P[0] + 0.055, F + 0.026, P[2] + 0.08], look: [P[0] - 0.004, F + 0.005, P[2] - 0.006], fov: 28, dur: 1.2},
			],
			t,
		);
	const fixedLens = (focus: number, bokeh: number, range: number) => () => ({focus, bokeh, range});
	const shots: Shot[] = [
		{
			start: 0,
			end: aFlick,
			render: (lt) => <MacroDrop t={lt} cam={macroKeys(lt)} />,
			lens: (lt) => {
				const c = macroKeys(lt);
				const dd = Math.hypot(c.pos[0] - P[0], c.pos[1] - F, c.pos[2] - P[2]);
				return {...lensPath([{t: 0, focus: dd, bokeh: 6}], lt), range: 0.02};
			},
		},
		{start: aFlick, end: aHeat, render: (lt, d) => <Sizzle t={lt} d={d} />, lens: fixedLens(0.09, 3, 0.025)},
		{start: aHeat, end: aSkate, render: (lt, d) => <Wide t={lt} d={d} />, lens: fixedLens(0.9, 1.2, 0.35)},
		{
			start: aSkate,
			end: aWhy,
			render: (lt, d) => {
				const p = smoother(lt / Math.max(1, d));
				const cam = {pos: [P[0] + 0.1 - 0.03 * p, F + 0.2 - 0.04 * p, P[2] + 0.2 - 0.05 * p], look: [P[0] + 0.01, F + 0.012, P[2] - 0.01], fov: breathe(32, 0.27)};
				return <Skate t={lt} cam={cam} />;
			},
			lens: fixedLens(0.27, 2.5, 0.08),
		},
		{start: aWhy, end: aBottom, render: (lt, d) => <Overhead t={lt} d={d} />, lens: fixedLens(0.2, 1.5, 0.08)},
		{
			start: aBottom,
			end: aNever,
			render: (lt, d) => {
				const p = smoother(lt / Math.max(1, d));
				const cam = {pos: [P[0] + 0.012, F + 0.022, P[2] + 0.092 - 0.01 * p], look: [P[0] - 0.001, F + 0.006, P[2]], fov: 26};
				return <Cutaway t={lt} cam={cam} />;
			},
			lens: (lt, d) => {
				const p = smoother(lt / Math.max(1, d));
				return {focus: 0.094 - 0.01 * p, bokeh: 2.5, range: 0.025};
			},
		},
		{start: aNever, end: aSteam, render: (lt, d) => <GapLevel t={lt} d={d} />, lens: fixedLens(0.075, 2.2, 0.02)},
		{start: aSteam, end: aDoc, render: (lt, d) => <HeatFlow t={lt} d={d} />, lens: fixedLens(0.075, 2.2, 0.02)},
		{start: aDoc, end: a2006, render: (lt, d) => <Books t={lt} d={d} />, lens: fixedLens(0.5, 1.5, 0.2)},
		{start: a2006, end: aSo, render: (lt, d) => <Uphill t={lt} d={d} climb={lt >= aUp - a2006 ? smoother((lt - (aUp - a2006)) / 1.6) : 0} />, lens: fixedLens(0.107, 1.8, 0.04)},
		{start: aSo, end: end + 3, render: (lt, d) => <Outro t={lt} d={d} />},
	];
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 0.7, threshold: 0.85, saturation: 0}}
			music={{src: 'assets/music_deliberate_thought.mp3', bed: 0.4}}
			overlays={
				<>
					<Title kicker="THE LEIDENFROST EFFECT" text="Too hot, not too cold" at={0} until={aFlick} accent="#ffb36b" />
					<Readout label="PAN" value="168°C" at={aFlick + 0.2} until={aHeat} color="#ff9a5a" top={560} />
					<Readout label="PAN" value="202°C" at={aHeat} until={aSkate} color="#ff9a5a" top={560} />
					<Readout label="DROP LIFETIME" value="152 s" at={aSkate} until={aWhy} color="#9fe3ff" top={560} />
					<Title kicker="WHY?" text="A cushion of steam" at={aWhy} until={aNever} accent="#ffb36b" />
					<Callout text="80 µm gap" x={560} y={1010} at={aBottom + 1} until={aNever} color="#ffb36b" dx={-140} dy={-300} />
					<Title kicker="STEAM VS WATER" text="20x worse at heat" at={aSteam} until={aDoc} accent="#9fe3ff" />
					<Title kicker="J. G. LEIDENFROST" text="1750s" at={aDoc} until={a2006} accent="#ffb36b" />
					<Title kicker="2006" text="Hot sawteeth" at={a2006} until={aUp} accent="#9fe3ff" />
					<Title kicker="THE DROPS" text="Climbed uphill" at={aUp} until={aSo} accent="#9fe3ff" />
					<Title kicker="SO" text="Too hot" at={aSo} until={end} accent="#ffb36b" />
				</>
			}
		/>
	);
};
