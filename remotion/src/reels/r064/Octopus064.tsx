import React from 'react';
import {OffthreadVideo, Sequence, staticFile} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';
import {Counter, Readout, Callout} from '../../lib/type';

/** 064 "Your arms can't think. An octopus's 8 can.": Blender Cycles plates (Method 3 toolkit: caustics,
 * volumetric water + god rays, displaced sand, scattered seagrass/kelp, marine snow, procedural octopus with
 * SSS skin, X-ray nerve glow, ink volume, compositor bloom/grade/dispersion). Remotion adds type, captions, sound. */
const SHOTS: [string, number, number][] = [
	['S01', 0.0, 1.7], ['S02', 1.7, 3.65], ['S03', 3.65, 5.88], ['S04', 5.88, 7.42], ['S05', 7.42, 10.05],
	['S06', 10.05, 13.55], ['S07', 13.55, 16.62], ['S08', 16.62, 20.85], ['S09', 20.85, 23.8], ['S10', 23.8, 25.97],
	['S11', 25.97, 27.6], ['S12', 27.6, 31.5], ['S13', 31.5, 33.5], ['S14', 33.5, 34.72], ['S15', 34.72, 39.02],
	['S16', 39.02, 39.8],
];
const F = (s: number) => Math.round(s * 30);

const Plate: React.FC<{id: string}> = ({id}) => (
	<OffthreadVideo src={staticFile(`reels/064-octopus-arms/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
);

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
				fx(35.55, 'ink', 0.8),
				fx(38.95, 'whoosh', 0.35),
			]}
			overlays={
				<>
					<Counter top={270} stages={[{t: 8.2, value: 0, label: 'neurons'}, {t: 9.15, value: 500_000_000, label: 'neurons'}]} until={10.0} roll={0.9} />
					<Counter top={270} color="#7ff3ff" stages={[{t: 10.3, value: 350_000_000, label: 'in the arms'}]} until={13.5} roll={0.4} />
					<Readout value="⅔" label="OF ITS NEURONS" at={6.5} until={7.4} top={300} color="#7ff3ff" />
					<Readout value="200+" label="SUCKERS PER ARM" at={15.1} until={16.55} top={300} />
					<Callout text="NERVE RING" x={540} y={960} at={29.0} until={31.45} dx={-150} dy={-260} />
					<Callout text="BRAIN: OFF" x={600} y={860} at={30.3} until={31.45} dx={160} dy={-200} />
				</>
			}
		/>
	);
};
