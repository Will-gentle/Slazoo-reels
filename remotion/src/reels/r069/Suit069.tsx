import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';

/** 069 "Your spacesuit just sprang a leak. You have about 15 seconds.": Blender Cycles plates.
 * Times match T in blender/r069/shots.py. The clock is true real time: 15.0 on frame one, 0.0 on "Then, nothing".
 * Sound follows the air: the hiss dies away over the countdown and the black second is silent. */
const SHOTS: [string, number, number][] = [
	['S01', 0, 1.85], ['S02', 1.85, 3.6], ["S03", 3.6, 5.95], ["S04", 5.95, 8.1], ['S05', 8.1, 11.05], ['S06', 11.05, 13.2], ['S07', 13.2, 15.0],
	['S08', 16.1, 18.5], ['S09', 18.5, 20.6], ['S10', 20.6, 24.3], ['S11', 24.3, 25.4], ['S12', 25.4, 27.4], ['S13', 27.4, 29.65], ['S14', 29.65, 30.8], ['S15', 30.8, 34.3], ['S16', 34.3, 60],
];
const F = (s: number) => Math.round(s * 30);
const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const INTER = 'Inter, sans-serif';

/** The countdown: big tabular figures in a thin ring that drains. White, then amber, then red. */
const Clock: React.FC = () => {
	const f = useCurrentFrame(), t = f / 30;
	if (t >= 15.75) return null;
	const left = Math.max(0, 15 - t), k = left / 15;
	const col = left > 7 ? '#ffffff' : left > 3.5 ? '#ffc24a' : '#ff4a36';
	const beat = left < 7 && left > 0 ? 1 + 0.05 * Math.exp(-(t % 1) * 7) : 1;
	const r = 118, L = 2 * Math.PI * r;
	const op = left === 0 ? (Math.floor((t - 15) * 6) % 2 ? 0.25 : 1) * interpolate(t, [15.55, 15.75], [1, 0], c) : 1;
	return (
		<div style={{position: 'absolute', left: 752, top: 232, width: 270, height: 270, opacity: op, transform: `scale(${beat})`}}>
			<svg width="270" height="270" style={{position: 'absolute', filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.55))'}}>
				<circle cx="135" cy="135" r={r} fill="rgba(4,8,16,0.42)" stroke="rgba(255,255,255,0.22)" strokeWidth="9" />
				<circle cx="135" cy="135" r={r} fill="none" stroke={col} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${L * k} ${L}`} transform="rotate(-90 135 135)" />
			</svg>
			<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: INTER, fontWeight: 900, fontSize: 96, letterSpacing: -3, color: col, fontVariantNumeric: 'tabular-nums', textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>{left.toFixed(1)}</div>
		</div>
	);
};

/** Sight going: colour drains, a soft tunnel closes, black on the dot of 15.0. */
const Tunnel: React.FC = () => {
	const t = useCurrentFrame() / 30;
	if (t < 13.2 || t >= 15) return null;
	const o = interpolate(t, [13.85, 14.97], [118, 0], {...c, easing: (x) => x * x});
	return <div style={{position: 'absolute', inset: 0, background: `radial-gradient(ellipse ${o * 0.62}% ${o * 0.62}% at 50% 47%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.92) 82%, #000 100%)`}} />;
};

/** Small, honest label: the 1966 pictures are computer-made. */
const Tag: React.FC<{text: string; at: number; until: number; top?: number}> = ({text, at, until, top = 245}) => {
	const t = useCurrentFrame() / 30;
	if (t < at || t > until) return null;
	return <div style={{position: 'absolute', left: 70, top, opacity: interpolate(t, [at, at + 0.25, until - 0.15, until], [0, 1, 1, 0], c), padding: '10px 18px', background: 'rgba(6,10,20,0.62)', fontFamily: INTER, fontWeight: 800, fontSize: 32, letterSpacing: 1, color: '#fff'}}>{text}</div>;
};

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

/** Plates with the edit's own camera shake, and the grade: orbit is clean, 1966 is a touch warmer and softer. */
const Plates: React.FC = () => {
	const f = useCurrentFrame(), t = f / 30;
	const sh = (at: number, d: number, a: number) => (t >= at && t < at + d ? a * Math.pow(1 - (t - at) / d, 2) : 0);
	const a = 9 * Math.exp(-t / 0.5) + sh(5.3, 0.4, 7) + sh(24.58, 0.6, 16) + sh(26.88, 0.45, 14);
	const drain = interpolate(t, [13.8, 14.9], [1, 0.1], c);
	const old = t >= 16.1 && t < 30.8, dial = t >= 27.4 && t < 29.65;
	const bright = interpolate(t, [25.9, 26.5, 27.39, 27.4], [1.16, 0.97, 0.93, 1.16], c); // the lamps are nearer once he is down: hold his suit at the same cream
	const warm = t >= 24.3 && t < 25.4 ? 0.42 : interpolate(t, [25.9, 26.5, 27.39, 27.4], [0.12, 0.34, 0.34, 0.12], c); // hose close-up and fall sit in the same cream as the wide
	return (
		<div style={{position: 'absolute', inset: 0, transform: `translate(${a * Math.sin(f * 2.3)}px, ${a * Math.cos(f * 3.1)}px) scale(${1 + a * 0.0022})`, filter: t >= 13.2 && t < 15 ? `saturate(${drain}) blur(${(1 - drain) * 7}px)` : dial ? 'brightness(0.92) saturate(0.95) sepia(0.12) contrast(1.05)' : old ? `brightness(${t >= 24.3 && t < 25.4 ? 0.94 : bright}) saturate(${t >= 24.3 && t < 25.4 ? 1.15 : 0.95}) sepia(${warm}) contrast(1.05)` : undefined}}>
			{SHOTS.map(([id, x, y]) => (
				<Sequence key={id} from={F(x)} durationInFrames={F(y) - F(x)}>
					<OffthreadVideo src={staticFile(`reels/069-spacesuit-leak/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
				</Sequence>
			))}
			{((t >= 5.95 && t < 8.1) || (t >= 30.8 && t < 34.3)) && <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(26,2,6,0.62) 0%, rgba(26,2,6,0.42) 22%, rgba(26,2,6,0) 40%)'}} />}
			{t >= 13.2 && t < 15 && <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 400px 330px at 40px 1475px, rgba(4,8,13,1) 0%, rgba(4,8,13,0.97) 45%, rgba(4,8,13,0) 100%)'}} />}
		</div>
	);
};

const fx = (at: number, name: string, volume = 0.4, dur?: number) => ({at, src: `sfx/s069_${name}.wav`, volume, dur});

export const Suit069: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => (
	<ReelShell2D
		words={words}
		voiceSrc={`reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`}
		voiceEnd={voiceEnd}
		shots={[{start: 0, end: 999, render: () => <Plates />}]}
		background="#000"
		grain={0.04}
		vignette={0.12}
		markTop={985}
		captions={{cuts: SHOTS.slice(1).map((s) => s[1]), maxChars: 21, shift: [[0, 1.85, 150], [27.4, 29.65, 190], [29.65, 30.8, -200], [34.3, 60, -90]]}}
		music={music ? {src: music, bed: 0.12, swell: 0.24} : undefined}
		sfx={[
			fx(0, 'leak', 0.34, 15), fx(0, 'burst', 0.5), fx(0.25, 'alarm', 0.10), fx(0, 'heart', 0.62, 15),
			fx(1.8, 'whoosh', 0.3), fx(3.62, 'gasp', 0.32), fx(5.3, 'tear', 0.42),
			fx(5.95, 'boil', 0.32, 5.1), fx(10.70, 'pop', 0.5),
			fx(11.15, 'swell', 0.24), fx(13.2, 'ring', 0.34),
			fx(16.1, 'room', 0.30, 8.4), fx(16.1, 'clunk', 0.45), fx(18.45, 'whoosh', 0.18), fx(20.55, 'whoosh', 0.18),
			fx(24.56, 'hose', 0.58), fx(26.86, 'fall', 0.55),
			fx(27.4, 'room', 0.22, 2.25), fx(28.08, 'airon', 0.36, 1.6), fx(29.66, 'crunch', 0.42),
			fx(30.75, 'boilslow', 0.42, 3.5), fx(34.3, 'hiss', 0.42),
		]}
		overlays={
			<>
				<Tunnel />
				<Dither />
				<Clock />
				<Tag text="STILL ONLY 37 °C" at={8.3} until={10.65} />
				<Tag text="HOUSTON, 1966 (RECREATED)" at={16.12} until={22.6} top={1405} />
			</>
		}
	/>
);
