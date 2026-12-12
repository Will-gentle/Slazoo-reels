import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Sequence, Solid, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping, BrightnessContrast, HueSaturation, TiltShift2} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import {lightLeak} from '@remotion/effects/light-leak';
import {Kick} from '../../three/Kick';
import {Captions, EndCard} from '../../lib/ui';
import type {Word} from '../../lib/timing';
import type {Leak, Sfx, Music} from '../../lib/ReelShell';
import {useLoad015} from './tex';

/** ReelShell (house finish) plus per-shot depth of field for the macro-material look. */
export type MShot = {start: number; end: number; render: (lt: number, d: number) => React.ReactNode; focus?: (lt: number, d: number) => number[]; bokeh?: number; range?: number; band?: [number, number]};
/* Depth of field: the postprocessing DepthOfField effect renders black in headless ANGLE, so the macro
 * look uses a tilt-shift band (sharp across the subject, soft above and below); bokeh sets its strength. */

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

export const Shell015: React.FC<{
	words: Word[];
	voiceSrc: string;
	voiceEnd: number;
	shots: MShot[];
	overlays?: React.ReactNode;
	leaks?: Leak[];
	sfx?: Sfx[];
	music?: Music;
}> = ({words, voiceSrc, voiceEnd, shots, overlays, leaks = [], sfx = [], music}) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const ready = useLoad015();
	const t = frame / fps;
	const end = voiceEnd + 0.35;
	const active = shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
	const lt = t - active.start, d = active.end - active.start;
	const bed = music?.bed ?? 0.5, swell = music?.swell ?? 0.95;
	const musicVol = (f: number) => interpolate(f / fps, [0, 0.8, end - 0.3, end + 0.4, end + 1.6], [0, bed, bed, swell, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{background: '#000'}}>
			{ready ? <ThreeCanvas width={width} height={height} shadows gl={{antialias: true}} camera={{fov: 40, near: 0.01, far: 2000, position: [0, 0, 5]}}>
				<ambientLight intensity={0.04} />
				{active.render(lt, d)}
				<EffectComposer multisampling={0}>
					<TiltShift2 blur={(active.bokeh ?? 3) / 12} taper={0.55} start={[0.5, active.band?.[0] ?? 0.3]} end={[0.5, active.band?.[1] ?? 0.72]} samples={14} />
					<Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.86} luminanceSmoothing={0.2} radius={0.75} />
					<ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0005)} radialModulation modulationOffset={0.35} />
					<HueSaturation saturation={0.05} />
					<BrightnessContrast contrast={0.07} />
					<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
					<Vignette darkness={0.5} offset={0.3} />
					<Noise opacity={0.05} blendFunction={BlendFunction.OVERLAY} />
				</EffectComposer>
				<Kick />
			</ThreeCanvas> : null}
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.28) 22%, rgba(0,0,0,0) 38%)', pointerEvents: 'none'}} />
			{leaks.map((l, i) => <LeakAt key={i} {...l} />)}
			{overlays}
			<Captions words={words} until={end} />
			<EndCard at={end} />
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
