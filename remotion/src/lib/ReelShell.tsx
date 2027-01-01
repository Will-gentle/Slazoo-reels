import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Sequence, Solid, interpolate, staticFile, useCurrentFrame, useVideoConfig, getInputProps} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {EffectComposer, DepthOfField, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping, BrightnessContrast, HueSaturation} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import {lightLeak} from '@remotion/effects/light-leak';
import {Kick} from '../three/Kick';
import {Captions, CornerMark, EndCard} from './ui';
import type {Word} from './timing';

/** Everything a 3D reel shares: canvas + post stack, shot switching, light leaks, captions,
 * end card, voice, music bed and sound effects. A new reel only supplies shots and overlays. */
export type Lens = {focus: number; bokeh: number; range?: number};
/** A shot: its 3D content, plus an optional lens (depth of field) that can change over the shot. */
export type Shot = {start: number; end: number; render: (lt: number, d: number) => React.ReactNode; lens?: (lt: number, d: number) => Lens};
export type Leak = {at: number; hue: number; seed: number; strength?: number; dur?: number};
export type Sfx = {at: number; src: string; volume?: number; dur?: number};
export type Music = {src: string; trimSec?: number; bed?: number; swell?: number; dips?: [number, number][]};
export type Grade = {bloom?: number; threshold?: number; saturation?: number; contrast?: number; vignette?: number; grain?: number};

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

export const ReelShell: React.FC<{
	words: Word[];
	voiceSrc: string;
	voiceEnd: number;
	shots: Shot[];
	overlays?: React.ReactNode;
	leaks?: Leak[];
	sfx?: Sfx[];
	music?: Music;
	grade?: Grade;
	/** MSAA samples for the post stack (0 = off, as in reels before 019). */
	msaa?: number;
}> = ({words, voiceSrc, voiceEnd, shots, overlays, leaks = [], sfx = [], music: musicIn, grade = {}, msaa = 0}) => {
	// William, 14 Dec 2026: Instagram gets a trending track attached at publish time, so those renders carry voice + SFX only
	const music = (getInputProps() as {ig_audio?: boolean}).ig_audio ? undefined : musicIn;
	const loop = !!(getInputProps() as {loop?: boolean}).loop; // looped reels: corner mark, no end card, no music fade
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const t = frame / fps;
	const end = voiceEnd + 0.35;
	const active = shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
	const lens = active.lens ? active.lens(t - active.start, active.end - active.start) : null;
	const bed = music?.bed ?? 0.5, swell = music?.swell ?? 0.95;
	const musicVol = (f: number) => loop ? interpolate(f / fps, [0, 0.3], [bed, bed], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : interpolate(f / fps, [0, 0.8, end - 0.3, end + 0.4, end + 1.6], [0, bed, bed, swell, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<ThreeCanvas width={width} height={height} shadows gl={{antialias: true}} camera={{fov: 40, near: 0.05, far: 5000, position: [0, 0, 5]}}>
				<ambientLight intensity={0.05} />
				{active.render(t - active.start, active.end - active.start)}
				<EffectComposer multisampling={msaa}>
					{lens && lens.bokeh > 0.01 ? <DepthOfField focusDistance={lens.focus} focusRange={lens.range ?? Math.max(0.25, lens.focus * 0.18)} bokehScale={lens.bokeh} resolutionScale={0.75} /> : <></>}
					<Bloom mipmapBlur intensity={grade.bloom ?? 1.1} luminanceThreshold={grade.threshold ?? 0.82} luminanceSmoothing={0.2} radius={0.78} />
					<ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0005)} radialModulation modulationOffset={0.35} />
					<HueSaturation saturation={grade.saturation ?? 0.06} />
					<BrightnessContrast contrast={grade.contrast ?? 0.06} />
					<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
					<Vignette darkness={grade.vignette ?? 0.55} offset={0.3} />
					<Noise opacity={grade.grain ?? 0.05} blendFunction={BlendFunction.OVERLAY} />
				</EffectComposer>
				<Kick />
			</ThreeCanvas>
			{leaks.map((l, i) => <LeakAt key={i} {...l} />)}
			{overlays}
			<Captions words={words} until={end} />
			{loop ? <CornerMark from={Math.max(0, end - 4)} /> : <EndCard at={end} />}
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
