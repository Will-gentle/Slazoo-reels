/**
 * TEMPLATE for new 3D reels. Copy this file, write the shot list, register it in Root.tsx with
 * reelMetadata, and set "comp" in the reel's reel.json. Building blocks:
 *   three/bodies.tsx  Stars, StarStreaks, Sun, Flash, Earth, Moon, LightShell
 *   three/env.tsx     SpacetimeGrid, Ring, IcePlain, IceCeiling, Particles, Seafloor, Chimney, Plume, Worms
 *   three/camera.tsx  Cam (frame-driven camera with shake), ndcToWorld, lerp3, V
 *   lib/type.tsx      Title (kicker + masked title), Readout (HUD number), Callout (leader line)
 *   lib/ReelShell.tsx canvas + bloom/grade, shot switching, light leaks, captions, end card, voice, music, SFX
 *   lib/beats.ts      snapAll: nudge cuts onto the music's beats (max 0.14 s)
 * Rules (playbook section 3): one shot per beat, cut on the word, every shot moves, nothing static over 4 s.
 */
import React from 'react';
import {Easing, interpolate} from 'remotion';
import {ReelShell, type Shot} from '../lib/ReelShell';
import {Title} from '../lib/type';
import {findAnchors} from '../lib/timing';
import {snapAll} from '../lib/beats';
import {voiceFile, type ReelProps} from '../lib/reel';
import {Cam, V, lerp3} from '../three/camera';
import {Stars, Earth} from '../three/bodies';

const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.55, 1)});

export const TemplateReel: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ['The Sun', 'Its light', 'Gravity']);
	const A = [0, ...snapAll(raw.slice(1), beats, 0)];
	const end = voiceEnd + 0.35;
	const shots: Shot[] = [
		{start: 0, end: A[1], render: (lt, d) => (
			<>
				<Cam pos={lerp3([0, 0, 4], [0, 0, 3.4], sm(0, d, lt))} look={[0, 0, 0]} fov={42} t={lt} />
				<Stars t={lt} />
				<Earth radius={1} sunDir={V([-1, 0.5, 0.4])} lit={1} city={1} frost={0} spin={lt * 0.05} t={lt} />
			</>
		)},
		{start: A[1], end: end + 3, render: (lt) => (
			<>
				<Cam pos={[2, 1, 5]} look={[0, 0, 0]} fov={40} t={lt} />
				<Stars t={lt} />
				<Earth radius={1} sunDir={V([1, 0.2, 0.5])} lit={0.2} city={1.2} frost={0} spin={1 + lt * 0.05} t={lt} />
			</>
		)},
	];
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			music={music ? {src: music, trimSec: 0} : undefined}
			leaks={[{at: A[1], hue: 0, seed: 2}]}
			overlays={<Title kicker="TEMPLATE" text="Shot one" at={0} until={A[1]} />}
			sfx={[{at: A[1] - 0.22, src: 'sfx/forceField_002.wav', volume: 0.18}]}
		/>
	);
};
