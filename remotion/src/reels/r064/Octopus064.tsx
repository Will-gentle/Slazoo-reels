import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';
import {Counter, Readout, Callout} from '../../lib/type';

/** 064 "Your arms can't think. An octopus's 8 can.": Blender Cycles plates (Method 3 toolkit: caustics,
 * volumetric water + god rays, displaced sand, scattered seagrass/kelp, marine snow, procedural octopus with
 * SSS skin, X-ray nerve glow, ink volume, compositor bloom/grade/dispersion). Remotion adds type, captions, sound. */
const SHOTS: [string, number, number][] = [
	['S01', 0.0, 1.7], ['S02', 1.7, 3.65], ['S03', 3.65, 5.88], ['S04', 5.88, 7.42], ['S05', 7.42, 10.05],
	['S06', 10.05, 13.55], ['S07', 13.55, 15.95], ['S08', 15.95, 21.4], ['S09', 21.4, 23.57], ['S10', 23.57, 25.97],
	['S11', 25.97, 27.6], ['S12', 27.6, 31.5], ['S13', 31.5, 33.5], ['S14', 33.5, 34.3], ['S15', 34.3, 39.02],
	['S16', 39.02, 39.8],
];
const F = (s: number) => Math.round(s * 30);

/** Plates changed in the edit (critic round 1, 28 Dec 2026): S03 stray reflection painted out; S08 starts on "suckers" and is
 * eased to keep the taste flash on "touches"; only calm stretches are slowed (fast ones ghost); S10 whips through the frames
 * where the arm dips into the sand; S14 stops before the lid closes (it doesn't cover the eye); S15 (ink detail from farm/ink.py) holds the octopus until its name is said, then inks. See blender/farm/retime.py. */
const EDITED = new Set(['S03', 'S07', 'S08', 'S09', 'S10', 'S14', 'S15']);
/** Shot-by-shot exposure: lift the murky faces, calm the pale sand. S01 and S16 must match for the loop. */
const GRADE: Record<string, string> = {
	S01: 'brightness(1.3)', S16: 'brightness(1.3)', S02: 'brightness(1.32)', S03: 'brightness(1.18)', S07: 'sepia(0.22) saturate(1.2) contrast(1.12) brightness(1.2)', S09: 'brightness(1.12)',
	S10: 'brightness(1.12)', S13: 'brightness(0.9) saturate(1.2)', S14: 'brightness(1.9)', S15: 'brightness(1.15)',
};

/** Reframing: [scale at start, scale at end, seconds, origin]. S01 and S16 match for the loop. */
const PUSH: Record<string, [number, number, number, string]> = {
	S01: [1.16, 1.16, 1, '44% 56%'], S16: [1.16, 1.16, 1, '44% 56%'], S09: [1.1, 1.24, 2.17, '40% 52%'],
};

const Plate: React.FC<{id: string}> = ({id}) => {
	const f = useCurrentFrame();
	const z = PUSH[id];
	const k = z ? interpolate(f / 30, [0, z[2]], [z[0], z[1]], {extrapolateRight: 'clamp'}) : 1;
	return <OffthreadVideo src={staticFile(`reels/064-octopus-arms/plates/${id}${EDITED.has(id) ? '_edit' : ''}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover', filter: GRADE[id], transform: z ? `scale(${k})` : undefined, transformOrigin: z?.[3]}} />;
};

/** A label that follows its target: from [x, y] at t0 to [x, y] at t1 (projected from the Blender camera). */
const Track: React.FC<{text: string; from: [number, number, number]; to: [number, number, number]; at: number; until: number; dx: number; dy: number}> = ({from, to, ...p}) => {
	const t = useCurrentFrame() / 30;
	const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
	return <Callout {...p} x={interpolate(t, [from[0], to[0]], [from[1], to[1]], c)} y={interpolate(t, [from[0], to[0]], [from[2], to[2]], c)} />;
};

/** S13: pull the bright empty sand down so the lit skin is the subject. */
const Sand: React.FC = () => {
	const t = useCurrentFrame() / 30;
	if (t < 31.5 || t >= 33.5) return null;
	return <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,18,24,0) 58%, rgba(6,18,24,0.62) 72%, rgba(6,18,24,0.82) 100%)'}} />;
};

/** S11: two arm tips curl back into the corners and read as loose bits of nerve; shade the corners. */
const Corners: React.FC = () => {
	const t = useCurrentFrame() / 30;
	if (t < 25.95 || t >= 27.6) return null;
	return <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(420px 300px at 0px 0px, rgba(7,16,22,0.97) 45%, rgba(7,16,22,0) 100%), radial-gradient(260px 420px at 0px 1920px, rgba(7,16,22,0.97) 45%, rgba(7,16,22,0) 100%)'}} />;
};

const fx = (at: number, name: string, volume = 0.5) => ({at, src: `sfx/s064_${name}.wav`, volume});

export const Octopus064: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => {
	const plates = (
		<>
			{SHOTS.map(([id, a, b]) => (
				<Sequence key={id} from={F(a)} durationInFrames={F(b) - F(a)}>
					<Plate id={id} />
				</Sequence>
			))}
		</>
	);
	return (
		<ReelShell2D
			words={words}
			voiceSrc={`reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`}
			voiceEnd={voiceEnd}
			shots={[{start: 0, end: 999, render: () => plates}]}
			background="#000"
			grain={0.04}
			vignette={0.4}
			music={music ? {src: music, bed: 0.15, swell: 0.28} : undefined}
			sfx={[
				{at: 0, src: 'sfx/s064_ambience.wav', volume: 0.32},
				fx(1.62, 'whoosh', 0.35),
				fx(4.35, 'xray', 0.45),
				fx(6.18, 'pulses', 0.4),
				fx(10.0, 'whoosh', 0.3), fx(10.3, 'pulses', 0.35),
				fx(13.5, 'whoosh', 0.3),
				fx(18.28, 'taste', 0.5),
				fx(23.9, 'reach', 0.45),
				fx(26.0, 'pulses', 0.4), fx(27.7, 'pulses', 0.45),
				fx(32.45, 'light', 0.4),
				fx(36.45, 'ink', 0.8),
				fx(38.95, 'whoosh', 0.35),
			]}
			overlays={
				<>
					<Corners />
					<Sand />
					<div style={{position: 'absolute', inset: 0, transform: 'scale(0.88)', transformOrigin: '70px 270px'}}>
					<Counter top={270} stages={[{t: 8.2, value: 0, label: 'neurons'}, {t: 9.15, value: 500_000_000, label: 'neurons'}]} until={10.0} roll={0.9} />
					<Counter top={270} color="#7ff3ff" stages={[{t: 10.3, value: 350_000_000, label: 'in the arms'}]} until={13.5} roll={0.4} />
					</div>
					<Readout value="2/3" label="OF ITS NEURONS" at={6.5} until={7.4} top={300} labelSize={36} color="#7ff3ff" />
					<Readout value="200+" label="SUCKERS PER ARM" at={15.1} until={16.55} top={300} labelSize={36} />
					<Track text="NERVE RING" from={[29.0, 348, 942]} to={[31.5, 295, 923]} at={29.0} until={31.45} dx={70} dy={-250} />
				</>
			}
		/>
	);
};
