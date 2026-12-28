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
const HAWAII: [number, number, number][] = [[20.3, 522, 1156], [21.1, 527, 1135], [21.5, 530, 1117], [21.9, 545, 1092], [22.3, 560, 1064], [22.7, 566, 1041], [23.1, 566, 1025], [23.9, 566, 1014]];
const BURST: [number, number, number][] = [[19.5, 568, 358], [20.3, 565, 349], [20.7, 561, 331], [21.1, 553, 303], [21.5, 543, 265], [21.9, 529, 219], [22.3, 515, 171], [22.7, 501, 127], [23.1, 490, 95], [23.9, 483, 74]];

/** S07: a glow that follows the fireball, so its core stays white and its shells melt instead of looking like a target. */
const Glow: React.FC = () => {
	const t = useCurrentFrame() / 30;
	if (t < 19.5 || t >= 23.9) return null;
	const ts = BURST.map((q) => q[0]);
	const x = interpolate(t, ts, BURST.map((q) => q[1])), y = interpolate(t, ts, BURST.map((q) => q[2]));
	return <div style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', background: `radial-gradient(circle at ${x}px ${y}px, rgba(255,255,255,1) 0px, rgba(255,252,240,0.92) 95px, rgba(225,255,235,0.45) 190px, rgba(160,225,190,0.2) 330px, rgba(150,70,90,0.12) 520px, rgba(0,0,0,0) 760px)`}} />;
};

/** Faint noise added to the blacks, so the smooth night skies don't show bands after compression. */
const Dither: React.FC = () => {
	const f = useCurrentFrame();
	return (
		<svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.05, mixBlendMode: 'screen'}}>
			<filter id={`dither${f % 5}`}>
				<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="1" seed={(f * 37) % 991} />
				<feColorMatrix type="matrix" values="1.6 0 0 0 -0.3  1.6 0 0 0 -0.3  1.6 0 0 0 -0.3  0 0 0 0 1" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#dither${f % 5})`} />
		</svg>
	);
};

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
			vignette={0.14}
			captions={{cuts: SHOTS.slice(1).map((s) => s[1]), maxChars: 21}}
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
					<Glow />
					<Dither />
					<div style={{position: 'absolute', inset: 0, transform: 'scale(0.88)', transformOrigin: '70px 270px'}}>
						<Counter top={270} unit="km" stages={[{t: 7.4, value: 0, label: 'up'}, {t: 8.2, value: 400, label: 'space station height'}]} until={9.7} roll={0.8} />
						<Counter top={270} unit="km" stages={[{t: 22.1, value: 0, label: 'from the blast'}, {t: 23.0, value: 1400, label: 'from the blast'}]} until={23.85} roll={0.8} />
						<Counter top={270} stages={[{t: 40.6, value: 0, label: 'active satellites'}, {t: 42.1, value: 16183, label: 'active satellites'}]} until={43.4} roll={1.3} />
					</div>
					<Readout value="11 PM" label="HAWAII, 8 JULY 1962" at={13.25} until={14.95} top={300} labelSize={36} />
					<Readout value="TELSTAR 1" label="LAUNCHED THE NEXT DAY" at={38.0} until={40.2} top={300} labelSize={36} />
					<Track text="HAWAII" pts={HAWAII} at={20.4} until={23.8} dx={-90} dy={-170} />
					<Track text="PULSE, SLOWED DOWN" pts={[[20.0, 690, 690], [20.6, 690, 765], [20.75, 690, 835], [21.2, 690, 960]]} at={19.8} until={21.2} dx={-50} dy={-50} color="#ffffff" />
					<Track text="THE BOMB" pts={[[7.6, 500, 800], [8.6, 520, 800], [9.6, 535, 735]]} at={7.7} until={9.7} dx={-70} dy={170} />
				</>
			}
		/>
	);
};
