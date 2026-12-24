import React from 'react';
import {AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';
import {Counter, Readout, Callout, Title} from '../../lib/type';
import {clamp, ease, MONO, YELLOW} from '../../lib/ui';

/** 011 "Don't drop Saturn in your bath": Method 3 test. Every picture is a Blender Cycles plate
 * (reels/011-saturn-bath/plates/<shot>.mp4, frames numbered on this reel's timeline);
 * Remotion adds the type, captions, sound and finish. */
const SHOTS: [string, number, number][] = [
	['S01', 0.0, 2.3], ['S02', 2.3, 4.5], ['S03', 4.5, 7.4], ['S04', 7.4, 11.5], ['S05', 11.5, 13.0],
	['S06', 13.0, 15.7], ['S07a', 15.7, 19.0], ['S07b', 19.0, 22.6], ['S08a', 22.6, 25.5], ['S08b', 25.5, 28.5],
	['S09', 28.5, 30.9], ['S10a', 30.9, 34.0], ['S10b', 34.0, 36.8], ['S11', 36.8, 40.2], ['S12', 40.2, 43.5],
	['S13', 43.5, 45.6], ['S14', 45.6, 47.8], ['S15', 47.8, 50.1],
];
const F = (s: number) => Math.round(s * 30);

const Plate: React.FC<{id: string}> = ({id}) => (
	// the plate's first frame is global frame F(start), so it plays in lock-step with the voice
	<OffthreadVideo src={staticFile(`reels/011-saturn-bath/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
);

/** A thin dashed waterline with labels either side, for the cutaway. */
// ys: [time, y] keys (the camera drifts, so the line tracks the projected water surface; a jump = a cut)
const Waterline: React.FC<{ys: [number, number][]; at: number; until: number; above: number; below: number}> = ({ys, at, until, above, below}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const y = interpolate(t, ys.map((k) => k[0]), ys.map((k) => k[1]), clamp);
	if (t < at - 0.05 || t > until) return null;
	const p = interpolate(t, [at, at + 0.5], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.25, until], [1, 0], clamp);
	const a2 = interpolate(t, [above, above + 0.35], [0, 1], {...clamp, easing: ease});
	const b2 = interpolate(t, [below, below + 0.35], [0, 1], {...clamp, easing: ease});
	return (
		<AbsoluteFill style={{opacity: out, pointerEvents: 'none'}}>
			<div style={{position: 'absolute', left: 60, top: y, width: 960 * p, borderTop: '4px dashed rgba(255,255,255,0.9)', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.5))'}} />
			<div style={{position: 'absolute', left: 70, top: y - 92, opacity: a2, fontFamily: MONO, fontWeight: 800, fontSize: 40, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,0.7)'}}>▲ 30% ABOVE</div>
			<div style={{position: 'absolute', left: 70, top: y + 26, opacity: b2, fontFamily: MONO, fontWeight: 800, fontSize: 40, color: YELLOW, textShadow: '0 3px 14px rgba(0,0,0,0.7)'}}>▼ 70% UNDER WATER</div>
		</AbsoluteFill>
	);
};

const Whoosh = (at: number, src = 'sfx/s011_whoosh.wav', volume = 0.5) => ({at, src, volume});

export const Saturn011: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => {
	// ReelShell2D renders the active shot with local time; plates need global sync, so wrap each in its own Sequence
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
			grain={0.045}
			vignette={0.42}
			music={music ? {src: music, bed: 0.16, swell: 0.3} : undefined}
			sfx={[
				{at: 2.22, src: 'sfx/s011_splash.wav', volume: 0.85},
				Whoosh(4.42), Whoosh(7.32, 'sfx/s011_whoosh.wav', 0.35), Whoosh(12.92, 'sfx/s011_whoosh.wav', 0.3),
				{at: 19.25, src: 'sfx/s011_clunk.wav', volume: 0.5}, {at: 21.85, src: 'sfx/s011_clunk.wav', volume: 0.55},
				{at: 28.45, src: 'sfx/s011_drop.wav', volume: 0.55},
				{at: 35.95, src: 'sfx/s011_clunk.wav', volume: 0.7},
				Whoosh(36.7, 'sfx/s011_whoosh.wav', 0.45),
				{at: 40.15, src: 'sfx/s011_rumble.wav', volume: 0.75},
				{at: 47.75, src: 'sfx/s011_drip.wav', volume: 0.5},
			]}
			overlays={
				<>
					<Title kicker="WHAT IF" text="Saturn in your bath" at={0.05} until={2.25} />
					<Counter top={300} stages={[{t: 5.65, value: 1, label: 'Earth'}, {t: 6.4, value: 95, label: 'x heavier'}]} until={7.35} roll={0.7} />
					<Counter top={300} stages={[{t: 8.25, value: 0, label: 'Earths inside'}, {t: 11.2, value: 763, label: 'Earths inside'}]} until={11.45} roll={2.9} />
					<Readout value="96%" label="HYDROGEN" at={14.1} until={15.6} top={330} />
					<Readout value="0.69" label="SATURN · g/cm³" at={17.55} until={18.95} top={330} />
					<Callout text="SATURN 0.69" x={895} y={1000} at={19.1} until={22.55} dx={-60} dy={-380} />
					<Callout text="WATER 1.00" x={182} y={1000} at={21.55} until={22.55} dx={270} dy={-210} />
					<Waterline ys={[[23.0, 912], [24.5, 882], [25.49, 869], [25.51, 1022], [27.0, 1018], [28.4, 1010]]} at={23.2} until={28.4} above={26.4} below={23.6} />
					<Callout text="BATH WATER" x={165} y={1035} at={35.0} until={36.75} dx={300} dy={-220} />
					<Callout text="SATURN" x={930} y={965} at={36.4} until={36.75} dx={-120} dy={-200} />
					<Readout value="> SATURN" label="WEIGHT OF THE WATER" at={44.2} until={45.55} top={790} />
				</>
			}
		/>
	);
};
