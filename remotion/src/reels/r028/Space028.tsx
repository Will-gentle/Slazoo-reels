import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';
import {Callout, Counter, Readout} from '../../lib/type';

/** 028 "In 1962, you could watch a nuke in space kill 300 streetlights." (Starfish Prime): Blender Cycles plates.
 * Times match T in blender/r028/shots.py. No explosion sound anywhere: "No bang, though." S06 drops to near silence. */
const SHOTS: [string, number, number][] = [
	['S01', 0, 4.8], ['S02', 4.8, 7.35], ['S03', 7.35, 9.8], ['S04', 9.8, 13.05], ['S05', 13.05, 16.3], ['S06', 16.3, 19.5], ['S07', 19.5, 23.9],
	['S08', 23.9, 26.2], ['S09', 26.2, 29.0], ['S10', 29.0, 32.15], ['S11', 32.15, 36.0], ['S12', 36.0, 40.3], ['S13', 40.3, 43.5], ['S14', 43.5, 60],
];
const F = (s: number) => Math.round(s * 30);
const GRADE: Record<string, string> = {};

/** A label that follows its target: points are [seconds, x, y], projected from the Blender camera. */
const Track: React.FC<{text: string; pts: [number, number, number][]; at: number; until: number; dx: number; dy: number; color?: string}> = ({pts, ...p}) => {
	const t = useCurrentFrame() / 30;
	const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
	const ts = pts.map((q) => q[0]);
	return <Callout {...p} x={interpolate(t, ts, pts.map((q) => q[1]), c)} y={interpolate(t, ts, pts.map((q) => q[2]), c)} />;
};
const HAWAII: [number, number, number][] = [[20.3, 535, 1158], [21.1, 541, 1144], [21.9, 549, 1113], [22.7, 554, 1070], [23.9, 555, 1041]];

const fx = (at: number, name: string, volume = 0.4, dur?: number) => ({at, src: `sfx/s028_${name}.wav`, volume, dur});

export const Space028: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => {
	const plates = (
		<>
			{SHOTS.map(([id, a, b]) => (
				<Sequence key={id} from={F(a)} durationInFrames={F(b) - F(a)}>
					<OffthreadVideo src={staticFile(`reels/028-space-bomb/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover', filter: GRADE[id]}} />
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
			vignette={0.35}
			music={music ? {src: music, bed: 0.15, swell: 0.28} : undefined}
			sfx={[
				fx(0, 'night', 0.3, 4.8), fx(1.05, 'flash', 0.45), fx(3.2, 'fuses', 0.6),
				fx(4.75, 'coast', 0.3), fx(7.2, 'whoosh', 0.25),
				fx(9.8, 'party', 0.3, 3.2),
				fx(13.05, 'night', 0.25, 3.2), fx(14.95, 'noon', 0.4),
				fx(19.5, 'pulse', 0.5), fx(21.5, 'fuses', 0.2),
				fx(23.95, 'lamp', 0.45), fx(23.9, 'night', 0.2, 2.3),
				fx(26.8, 'alarm', 0.28, 2.2),
				fx(29.0, 'aurora', 0.32), fx(29.0, 'night', 0.2, 3.1),
				fx(32.2, 'geiger', 0.35, 3.8),
				fx(36.2, 'telstar', 0.22), fx(40.2, 'whoosh', 0.3), fx(43.4, 'whoosh', 0.25), fx(43.5, 'night', 0.3),
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, transform: 'scale(0.88)', transformOrigin: '70px 270px'}}>
						<Counter top={270} unit="km" stages={[{t: 7.4, value: 0, label: 'up'}, {t: 8.2, value: 400, label: 'space station height'}]} until={9.7} roll={0.8} />
						<Counter top={270} unit="km" stages={[{t: 22.1, value: 0, label: 'from the blast'}, {t: 23.0, value: 1400, label: 'from the blast'}]} until={23.85} roll={0.8} />
						<Counter top={270} stages={[{t: 40.6, value: 6, label: 'satellites'}, {t: 42.1, value: 16183, label: 'satellites today'}]} until={43.4} roll={1.3} />
					</div>
					<Readout value="11 PM" label="HAWAII, 8 JULY 1962" at={13.25} until={14.95} top={300} labelSize={36} />
					<Readout value="TELSTAR 1" label="LAUNCHED THE NEXT DAY" at={38.0} until={40.2} top={300} labelSize={36} />
					<Track text="HAWAII" pts={HAWAII} at={20.4} until={23.8} dx={-90} dy={-170} />
				</>
			}
		/>
	);
};
