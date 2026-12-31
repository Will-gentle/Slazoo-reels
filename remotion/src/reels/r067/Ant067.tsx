import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';

/** 067 "72 speakers are screaming at this ant. So loudly that it floats.": Blender Cycles plates.
 * Times match blender/r067/timing.json. Sound: 72 voices climb out of hearing by "you can't hear a thing", then the room is dead quiet. */
const SHOTS: [string, number, number][] = [
	['S01', 0, 2.2], ['S02', 2.2, 3.8333], ['S03', 3.8333, 5.2], ['S04', 5.2, 7.5], ['S05', 7.5, 9.4667], ['S19', 9.4667, 10.7667], ['S06', 10.7667, 12.5], ['S07', 12.5, 14.6], ['S08', 14.6, 16.4],
	['S09', 16.4, 19.3667], ['S10', 19.3667, 22.8667], ['S11', 22.8667, 23.9667], ['S12', 23.9667, 25.0667], ['S13', 25.0667, 26.5], ['S14', 26.5, 29.7333], ['S15', 29.7333, 31.6], ['S16', 31.6, 34.9], ['S17', 34.9, 36.6667], ['S18', 36.6667, 60],
];
/** Edited plates: S05 S09 S10 debanded; S09's calm end slowed to cover 12 empty frames cut from the head of S10. */
const EDIT = ['S05', 'S09', 'S10'];
const F = (s: number) => Math.round(s * 30);
const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const INTER = 'Inter, sans-serif';

/** A pitch meter: the number races to 40,000, the bar runs straight past the point where people stop hearing. */
const Meter: React.FC = () => {
	const t = useCurrentFrame() / 30, A = 5.3, B = 9.4;
	if (t < A || t >= B) return null;
	const k = interpolate(t, [5.55, 6.85], [0, 1], {...c, easing: (x) => 1 - Math.pow(1 - x, 3)});
	const hz = Math.round((20 + 39980 * k) / 10) * 10, half = interpolate(t, [7.75, 8.05], [0, 1], c), dim = interpolate(t, [8.35, 8.6], [0, 1], c), op = interpolate(t, [A, A + 0.2, B - 0.15, B], [0, 1, 1, 0], c);
	const W = 700;
	return (
		<div style={{position: 'absolute', left: 70, top: 250, width: W, opacity: op, fontFamily: INTER, color: '#fff', textShadow: '0 3px 16px rgba(0,0,0,0.75)'}}>
			<div style={{fontWeight: 900, fontSize: 118, letterSpacing: -4, lineHeight: 1, opacity: 1 - 0.55 * dim, fontVariantNumeric: 'tabular-nums'}}>{hz.toLocaleString('en-GB')}<span style={{fontSize: 54, letterSpacing: 0, marginLeft: 14, fontWeight: 800}}>Hz</span></div>
			<div style={{position: 'relative', height: 16, marginTop: 22, background: 'rgba(255,255,255,0.20)', borderRadius: 8}}>
				<div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(k, 0.5) * 100}%`, background: '#fff', borderRadius: 8}} />
				{k > 0.5 && <div style={{position: 'absolute', left: '50%', top: 0, bottom: 0, width: `${(k - 0.5) * 100}%`, background: '#ffb13b', borderRadius: '0 8px 8px 0', boxShadow: '0 0 26px rgba(255,150,40,0.9)'}} />}
				<div style={{position: 'absolute', left: 'calc(50% - 3px)', top: -13, width: 6, height: 42, background: '#fff', opacity: half}} />
			</div>
			<div style={{position: 'absolute', left: W / 2 - 350, width: 700, textAlign: 'center', marginTop: 24, fontWeight: 800, fontSize: 52, opacity: half, transform: `translateY(${(1 - half) * 14}px)`}}>20,000: you stop hearing</div>
		</div>
	);
};

/** 30 minutes in two seconds. */
const Timer: React.FC = () => {
	const t = useCurrentFrame() / 30;
	if (t < 28.2 || t >= 31.6) return null;
	const s = Math.round(1800 * interpolate(t, [28.3, 30.05], [0, 1], {...c, easing: (x) => x * x * (3 - 2 * x)}));
	return <div style={{position: 'absolute', left: 70, top: 250, opacity: interpolate(t, [28.2, 28.4, 31.4, 31.6], [0, 1, 1, 0], c), fontFamily: INTER, fontWeight: 900, fontSize: 118, letterSpacing: -4, lineHeight: 1, color: '#fff', fontVariantNumeric: 'tabular-nums', textShadow: '0 3px 16px rgba(0,0,0,0.75)'}}>{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</div>;
};

const Tag: React.FC<{text: string; at: number; until: number; top?: number}> = ({text, at, until, top = 1500}) => {
	const t = useCurrentFrame() / 30;
	if (t < at || t > until) return null;
	return <div style={{position: 'absolute', left: 70, top, opacity: interpolate(t, [at, at + 0.25, until - 0.15, until], [0, 1, 1, 0], c), padding: '10px 18px', background: 'rgba(6,10,20,0.62)', fontFamily: INTER, fontWeight: 800, fontSize: 42, letterSpacing: 0.5, color: '#fff'}}>{text}</div>;
};

/** Which way the sound is going. */
const Arrows: React.FC<{at: number; until: number; dir: 1 | -1; color: string}> = ({at, until, dir, color}) => {
	const t = useCurrentFrame() / 30;
	if (t < at || t > until) return null;
	const op = interpolate(t, [at, at + 0.2, until - 0.12, until], [0, 1, 1, 0], c), H = 720, n = 5;
	return (
		<svg width="150" height={H} viewBox={`0 0 150 ${H}`} style={{position: 'absolute', left: 60, top: 420, opacity: op, filter: 'drop-shadow(0 3px 10px rgba(0,0,0,0.8))'}}>
			{Array.from({length: n}).map((_, i) => {
				const u = (i / n + (t - at) * 0.55) % 1, y = dir > 0 ? u * H : (1 - u) * H;
				return <path key={i} d={dir > 0 ? `M20 ${y - 26} L75 ${y + 26} L130 ${y - 26}` : `M20 ${y + 26} L75 ${y - 26} L130 ${y + 26}`} fill="none" stroke={color} strokeWidth={18} strokeLinecap="round" strokeLinejoin="round" opacity={Math.sin(Math.PI * u)} />;
			})}
		</svg>
	);
};

/** Fine noise keeps the glowing blues free of bands. */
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

/** The plates, with the edit's own shake: the scream rattles the lens, the jet and the crash hit it. */
const Plates: React.FC = () => {
	const f = useCurrentFrame(), t = f / 30;
	const hit = (at: number, d: number, a: number) => (t >= at && t < at + d ? a * Math.pow(1 - (t - at) / d, 2) : 0);
	const scream = t < 3.8 ? interpolate(t, [0, 0.4, 3.0, 3.8], [5, 2.6, 1.6, 0], c) : 0;
	const jet = t >= 10.7667 && t < 12.5 ? interpolate(t, [10.7667, 11.2, 12.5], [24, 12, 17], c) : 0;
	const a = scream + jet + hit(17.69, 0.5, 14) + hit(33.98, 0.25, 5) + hit(36.02, 0.4, 12);
	return (
		<div style={{position: 'absolute', inset: 0, transform: `translate(${a * Math.sin(f * 2.3)}px, ${a * Math.cos(f * 3.1)}px) scale(${1 + a * 0.0024})`}}>
			{SHOTS.map(([id, x, y]) => (
				<Sequence key={id} from={F(x)} durationInFrames={F(y) - F(x)}>
					<OffthreadVideo src={staticFile(`reels/067-floating-ant/plates/${id}${EDIT.includes(id) ? '_edit' : ''}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
				</Sequence>
			))}
			{t >= 17.6 && t < 18.1 && <div style={{position: 'absolute', inset: 0, background: '#bfe6ff', opacity: interpolate(t, [17.6, 17.69, 18.1], [0, 0.18, 0], c), mixBlendMode: 'screen'}} />}
		</div>
	);
};

const fx = (at: number, name: string, volume = 0.4, dur?: number) => ({at, src: `sfx/s067_${name}.wav`, volume, dur});

export const Ant067: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => (
	<ReelShell2D
		words={words}
		voiceSrc={`reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`}
		voiceEnd={voiceEnd}
		shots={[{start: 0, end: 999, render: () => <Plates />}]}
		background="#000"
		grain={0.03}
		vignette={0.14}
		markTop={300}
		mark={[36.8, 38.7]}
		captions={{cuts: SHOTS.slice(1).map((s) => s[1]), maxChars: 21, shift: [[0, 19.0, 190], [19.0, 22.8667, 62], [22.8667, 34.9, 190], [34.9, 36.6667, 302], [36.6667, 60, 190]]}}
		music={music ? {src: music, bed: 0.16, swell: 0.2} : undefined}
		sfx={[
			fx(0, 'scream', 0.30, 3.86), fx(2.2, 'legs', 0.16, 1.6), fx(3.84, 'room', 0.35),
			fx(5.45, 'climb', 0.20), fx(5.15, 'whoosh', 0.22), fx(7.5, 'gale', 0.34), fx(9.45, 'whoosh', 0.2),
			fx(10.74, 'jet', 0.52, 1.78), fx(12.5, 'down', 0.24), fx(14.6, 'up', 0.24), fx(17.66, 'freeze', 0.62),
			fx(19.85, 'catch0', 0.42), fx(20.75, 'catch1', 0.36), fx(21.42, 'catch2', 0.36), fx(21.95, 'catch3', 0.34),
			fx(22.86, 'water', 0.46), fx(23.98, 'squelch', 0.5), fx(25.08, 'gem', 0.30),
			fx(26.45, 'whoosh', 0.2), fx(26.5, 'lab', 0.34, 5.1), fx(29.75, 'legs', 0.14, 1.8),
			fx(33.93, 'takeoff', 0.55, 1.0), fx(34.9, 'flyin', 0.34), fx(36.0, 'jar', 0.68), fx(36.7, 'legs', 0.17, 2.4), fx(37.55, 'rise', 0.30),
		]}
		overlays={
			<>
				<Dither />
				<Meter />
				<Timer />
				<Tag text="SOUND WAVES, SLOWED DOWN" at={7.6} until={9.4} top={1250} />
				<Tag text="THE REAL SOUND PATTERN, CALCULATED" at={17.75} until={20.4} top={250} />
				<Arrows at={12.55} until={14.6} dir={1} color="#ffb13b" />
				<Arrows at={14.65} until={16.4} dir={-1} color="#7fd0ff" />
				<Tag text="REAL SIZE: UNDER 4 MM" at={22.95} until={26.4} top={262} />
				<Tag text="CHINA, 2006 (RECREATED)" at={26.6} until={28.2} top={262} />
			</>
		}
	/>
);
