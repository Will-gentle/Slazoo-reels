import React from 'react';
import {AbsoluteFill, Sequence, Solid, interpolate, staticFile, useCurrentFrame, useVideoConfig, random, getInputProps} from 'remotion';
import {Audio} from '@remotion/media';
import {lightLeak} from '@remotion/effects/light-leak';
import {Captions, CornerMark, EndCard} from './ui';
import type {Word} from './timing';
import type {Leak, Sfx, Music} from './ReelShell';

/** Shell for 2D / illustrated reels: same overlays, audio and finish as ReelShell, no 3D canvas.
 * Shots render ordinary React/SVG. A film finish (grain, vignette, soft bloom) sits on top. */
export type Shot2D = {start: number; end: number; render: (lt: number, d: number) => React.ReactNode};

const LeakAt: React.FC<Leak> = ({at, seed, hue, dur = 0.7, strength = 0.5}) => {
	const {fps, width, height} = useVideoConfig();
	const t = useCurrentFrame() / fps;
	if (t < at - dur / 2 || t > at + dur / 2) return null;
	const p = interpolate(t, [at - dur / 2, at + dur / 2], [0, 1]);
	return (
		<div style={{position: 'absolute', inset: 0, opacity: strength * Math.sin(Math.PI * p), mixBlendMode: 'screen'}}>
			<Solid width={width} height={height} effects={[lightLeak({seed, hueShift: hue, progress: p})]} />
		</div>
	);
};

const Grain: React.FC<{amount?: number}> = ({amount = 0.08}) => {
	const f = useCurrentFrame();
	return (
		<AbsoluteFill style={{opacity: amount, mixBlendMode: 'overlay', pointerEvents: 'none'}}>
			<svg width="100%" height="100%">
				<filter id={`grain${f % 6}`}>
					<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(random(`g${f}`) * 1000)} />
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="100%" height="100%" filter={`url(#grain${f % 6})`} />
			</svg>
		</AbsoluteFill>
	);
};

export const ReelShell2D: React.FC<{
	words: Word[];
	voiceSrc: string;
	voiceEnd: number;
	shots: Shot2D[];
	overlays?: React.ReactNode;
	leaks?: Leak[];
	sfx?: Sfx[];
	music?: Music;
	background?: string;
	grain?: number;
	vignette?: number;
	markTop?: number; // moves the slazoo.com mark when its usual spot is too bright
	mark?: [number, number]; // when the slazoo.com mark shows on a looped reel (default: the last 4 s)
	captions?: {cuts?: number[]; maxChars?: number; shift?: [number, number, number][]; film?: boolean};
}> = ({words, voiceSrc, voiceEnd, shots, overlays, leaks = [], sfx = [], music: musicIn, background = '#000', grain = 0.08, vignette = 0.6, captions, markTop, mark}) => {
	// William, 14 Dec 2026: Instagram gets a trending track attached at publish time, so those renders carry voice + SFX only
	const music = (getInputProps() as {ig_audio?: boolean}).ig_audio ? undefined : musicIn;
	const loop = !!(getInputProps() as {loop?: boolean}).loop; // looped reels: corner mark, no end card, no music fade
	const {fps} = useVideoConfig();
	const t = useCurrentFrame() / fps;
	const end = voiceEnd + 0.35;
	const active = shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
	const bed = music?.bed ?? 0.5, swell = music?.swell ?? 0.95;
	/** dips: [from, to] stretches where the music drops to almost nothing, for a real silence. */
	const dip = (t: number) => (music?.dips ?? []).reduce((v, [a, b]) => v * interpolate(t, [a, a + 0.08, b, b + 0.5], [1, 0.06, 0.06, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), 1);
	const musicVol = (f: number) => dip(f / fps) * (loop ? interpolate(f / fps, [0, 0.3], [bed, bed], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : interpolate(f / fps, [0, 0.8, end - 0.3, end + 0.4, end + 1.6], [0, bed, bed, swell, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	return (
		<AbsoluteFill style={{background, overflow: 'hidden'}}>
			<AbsoluteFill>{active.render(t - active.start, active.end - active.start)}</AbsoluteFill>
			<AbsoluteFill style={{background: `radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,${vignette}) 100%)`, pointerEvents: 'none'}} />
			<Grain amount={grain} />
			{leaks.map((l, i) => <LeakAt key={i} {...l} />)}
			{overlays}
			<Captions words={words} until={end} {...captions} />
			{loop ? <CornerMark from={mark?.[0] ?? Math.max(0, end - 4)} until={mark?.[1]} top={markTop} /> : <EndCard at={end} />}
			<Audio src={staticFile(voiceSrc)} />
			{music ? <Audio src={staticFile(music.src)} trimBefore={Math.round((music.trimSec ?? 0) * fps)} volume={musicVol} /> : null}
			{sfx.map((s, i) => (
				<Sequence key={i} from={Math.max(0, Math.round(s.at * fps))} durationInFrames={s.dur ? Math.round(s.dur * fps) : undefined}>
					<Audio src={staticFile(s.src)} volume={s.volume ?? 0.3} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
