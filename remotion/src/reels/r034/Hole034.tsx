/**
 * 034 What would you see before a black hole kills you? cinematic-3d family, looped, with a running counter
 * (research gene). Everything is one ray-traced black hole (hole.tsx: lensed NASA SVS Gaia star map, accretion
 * disk, photon ring, aberration) seen from different places, plus: a Poly Haven boulder torn apart by a small hole,
 * a row of Suns against the giant's edge, and a small pod ("you") that a distant friend sees freeze at the edge.
 * World units = the hole's Schwarzschild radius (rs). The last shot glides back to the opening frame (loop).
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {YELLOW} from '../../lib/ui';
import {interpolate} from 'remotion';
import {Cam, ndcToWorld} from '../../three/camera';
import {HdrLight, KeyLight, Model, useModelBox} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {HoleSky, useStarmap} from './hole';

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const anchors = (words: Word[], list: string[][]) => {
	const out: number[] = [];
	let from = 0;
	for (const alts of list) {
		let hit = -1;
		for (const a of alts) {
			const toks = a.split(/\s+/).map(norm);
			for (let i = from; i < words.length && hit < 0; i++) if (toks.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) hit = i;
			if (hit >= 0) break;
		}
		if (hit >= 0) {
			out.push(words[hit].s);
			from = hit + 1;
		} else out.push((out[out.length - 1] ?? 0) + 2.6);
	}
	return out;
};
const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

/** Loads every texture, HDR and model up front so nothing suspends mid-chunk on CI (lesson from 022). */
const Preload: React.FC = () => {
	useStarmap();
	usePBR('acg_metal_brushed', 2);
	useLoader(GLTFLoader, staticFile('assets/models/boulder/boulder.gltf'));
	useLoader(HDRLoader, staticFile('assets/hdr_night.hdr'), (l) => l.setDataType(THREE.FloatType));
	return null;
};

const TILT = [0.16, 0, 0.1];

/* ------------------------------------------------------------------ props */

/** The boulder being torn apart: stretched along the line to the hole, shedding a stream of grit. */
const Shredded: React.FC<{t: number; p: number; at: number[]; toward: number[]}> = ({t, p, at, toward}) => {
	const box = useModelBox('boulder');
	const size = box.getSize(new THREE.Vector3());
	const k = 0.55 / Math.max(size.x, size.y, size.z);
	const dir = new THREE.Vector3(...toward).sub(new THREE.Vector3(...at)).normalize();
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
	const e = new THREE.Euler().setFromQuaternion(q);
	const stretch = 1 + 5.5 * p * p;
	const squeeze = 1 / Math.sqrt(stretch);
	const grit = useMemo(() => new Array(260).fill(0).map((_, i) => ({a: hash(i, 1), b: hash(i, 2), c: hash(i, 3)})), []);
	return (
		<group position={at as [number, number, number]} rotation={e}>
			<group scale={[squeeze, stretch, squeeze]}>
				<group position={[-box.getCenter(new THREE.Vector3()).x * k, -box.getCenter(new THREE.Vector3()).y * k, -box.getCenter(new THREE.Vector3()).z * k]}>
					<Model name="boulder" scale={k} rotation={[0.3, t * 0.4, 0.2]} />
				</group>
			</group>
			{/* grit stream pulled toward the hole */}
			{grit.map((g, i) => {
				const s = (g.a + t * (0.25 + g.b * 0.35)) % 1;
				const y = s * s * 6 * (0.15 + p);
				const r = 0.18 * squeeze * (1 - s) + 0.02;
				const o = clamp01(p * 3) * (1 - s);
				if (o < 0.02) return null;
				return (
					<mesh key={i} position={[Math.cos(g.c * 6.28) * r, 0.2 + y, Math.sin(g.c * 6.28) * r]}>
						<sphereGeometry args={[0.012 + 0.018 * g.b, 6, 4]} />
						<meshStandardMaterial color="#8a7a6c" roughness={0.9} transparent opacity={o} />
					</mesh>
				);
			})}
		</group>
	);
};

/** A small escape pod ("you"): brushed metal, a glowing window, a running light. */
const Pod: React.FC<{position: number[]; s?: number; glow?: number; red?: number; stretch?: number; facing?: number[]}> = ({position, s = 1, glow = 1, red = 0, stretch = 1, facing = [0, 0, -1]}) => {
	const metal = usePBR('acg_metal_brushed', 2);
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...facing).normalize());
	const e = new THREE.Euler().setFromQuaternion(q);
	const win = new THREE.Color(1.0, 0.85, 0.55).lerp(new THREE.Color(1.0, 0.18, 0.06), red).multiplyScalar(4 * glow);
	return (
		<group position={position as [number, number, number]} rotation={e} scale={[s / Math.sqrt(stretch), s / Math.sqrt(stretch), s * stretch]}>
			<mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
				<capsuleGeometry args={[0.18, 0.42, 12, 32]} />
				<meshStandardMaterial {...metal} metalness={1} roughness={0.32} color={new THREE.Color(1, 1, 1).lerp(new THREE.Color(1, 0.4, 0.3), red).multiplyScalar(1 - 0.7 * red)} />
			</mesh>
			<mesh position={[0, 0.06, -0.34]}>
				<sphereGeometry args={[0.1, 24, 16]} />
				<meshBasicMaterial color={win as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<mesh position={[0, 0.2, 0.18]}>
				<sphereGeometry args={[0.025, 12, 8]} />
				<meshBasicMaterial color={new THREE.Color(5, 1, 0.6).multiplyScalar(glow) as unknown as THREE.Color} toneMapped={false} />
			</mesh>
		</group>
	);
};

/** 18 Suns side by side across the edge (25 million km / 1.39 million km), plus the edge drawn as a thin ring. */
const SunRow: React.FC<{p: number; t: number}> = ({p, t}) => {
	const n = 18, d = 2 / n;
	return (
		<group rotation={[TILT[0], TILT[1], TILT[2]]}>
			{new Array(n).fill(0).map((_, i) => {
				const s = smoother(clamp01(p * 2.2 - i * 0.06));
				if (s <= 0.001) return null;
				return (
					<mesh key={i} position={[-1 + d / 2 + i * d, 0, 0.02]} scale={s}>
						<sphereGeometry args={[d * 0.47, 32, 24]} />
						<meshBasicMaterial color={[3.2 + 0.2 * Math.sin(t * 3 + i), 2.2, 1.0] as unknown as THREE.Color} toneMapped={false} />
					</mesh>
				);
			})}
			<mesh rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[1, 0.006, 8, 200, Math.PI * 2 * smoother(clamp01(p * 1.6))]} />
				<meshBasicMaterial color={[2.5, 2.5, 2.6] as unknown as THREE.Color} toneMapped={false} transparent opacity={0.85} />
			</mesh>
		</group>
	);
};

/** Light leak drawn with CSS gradients: @remotion/effects' WebGL leak knocked out the three.js context on CI-like
 * renders (a black/white frame at each leak), so this reel uses a plain warm flare that sweeps across the cut. */
const CssLeak: React.FC<{t: number; at: number; dur?: number; strength?: number; x0?: number; x1?: number}> = ({t, at, dur = 0.7, strength = 0.35, x0 = -20, x1 = 120}) => {
	if (t < at - dur / 2 || t > at + dur / 2) return null;
	const p = interpolate(t, [at - dur / 2, at + dur / 2], [0, 1]);
	const x = x0 + (x1 - x0) * p;
	return (
		<div style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: strength * Math.sin(Math.PI * p),
			background: `radial-gradient(ellipse 55% 80% at ${x}% 40%, rgba(255,170,80,0.95) 0%, rgba(255,110,40,0.5) 35%, rgba(0,0,0,0) 70%)`}} />
	);
};

/* ------------------------------------------------------------------ cameras */

type V = number[];
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const camAt = (keys: CamKey[], t: number) => camPath(keys, t, 0.05).pos as V;
const move = (a: V, b: V, la: V, lb: V, fov: number, dur = 2.2, roll = 0, roll0 = 0, fov0 = fov): CamKey[] => [{t: 0, pos: a, look: la, fov: fov0, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const O: V = [0, 0, 0];
const H_A: V = [5, 4.2, 58], H_B: V = [4.2, 3.4, 50];
const G_HOOK = move(H_A, H_B, O, O, 34, 3.4);
const SMALL_AT = ndcToWorld([14.15, 4.1, 30.3], [3.0, 0.65, 5.25], 30, 0.28, -0.12, 8.6);
const G_SMALL = move([14.5, 4.2, 31], [13.8, 4.0, 29.6], [3.2, 0.7, 5.5], [2.8, 0.6, 5.0], 30, 2.6, 0.05);
const G_GIANT = move([2.5, 1.5, 24], [6, 3.8, 62], O, O, 38, 2.4, 0, 0.04);
const G_GAL = move([-300, 0, 0], [-300, 0, 0], [-299, 0.03, 0.08], [-299, 0, 0], 46, 2.6, 0.04, 0, 62);
const G_EDGE = move([0.4, 0.3, 9], [0.2, 0.15, 8], O, O, 40, 2.4);
const G_FALL = move([0, 4, 62], [0, 3, 46], O, O, 46, 2.8);
const G_SKY = move([0, 1.6, 26], [0, 1.0, 14], O, O, 52, 2.6);
const G_RING = move([0.8, 2.4, 34], [0.6, 1.8, 27], O, O, 40, 2.6, 0.06);
const G_FRIEND = move([10, 6.5, 28], [9.4, 6.1, 26.5], [1.2, 0.8, 1.3], [0.8, 0.55, 0.85], 15, 3.4);
const G_CROSS = move([0, 0.15, 3.2], [0, 0.0, 1.15], O, O, 70, 1.4);
const G_IN = move([0, 0, 0.6], [0, 0, 0.4], [0, 0, 3], [0, 0, 3], 60, 2.6, 0.08);
const G_SPAG = move([0.25, 0.12, 0.2], [0.2, 0.1, 0.1], [0, 0, 3], [0, 0, 3], 54, 2.6, -0.05);
const outKeys = (d: number): CamKey[] => [{t: 0, pos: [2, 1.2, 22], look: O, fov: 44, roll: 0}, {t: 0.02, pos: H_A, look: O, fov: 34, dur: Math.max(0.6, d - 0.06), roll: 0}];

/* ------------------------------------------------------------------ the reel */

export const Hole034: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['a small one', 'small'],
		['so pick', 'pick a giant', 'giant'],
		['like the one', 'centre of our', 'center of our'],
		['which weighs', 'weighs'],
		['its edge', 'it is edge', 'edge'],
		['the fall', 'fall takes'],
		['as you speed', 'speed up'],
		['then rings', 'rings'],
		['thats light', 'that is light', 'looped'],
		['your friend', 'friend'],
		['sees you', 'slow down'],
		['you dont stop', 'you do not stop', 'dont stop'],
		['heres the twist', 'here is the twist', 'twist'],
		['not even light', 'not even'],
		['in twelve', 'twelve point', '12.8'],
		['and nobody', 'nobody'],
	]);
	const [aSmall, aPick, aLike, aWeigh, aEdge, aFall, aSpeed, aRings, aLoop, aFriend, aSees, aDont, aTwist, aNot, aSpag, aNobody] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;

	const sky = (lt: number, keys: CamKey[], extra: Partial<React.ComponentProps<typeof HoleSky>> = {}, tt = t) => <HoleSky cam={camAt(keys, lt)} t={tt} tilt={TILT} {...extra} />;
	const fallBeta = (lt: number, d: number, b0: number, b1: number) => b0 + (b1 - b0) * smoother(clamp01(lt / Math.max(d, 0.1)));

	const shots: Shot[] = [
		// HOOK: the giant hole, disk and lensed stars, camera drifting in
		{start: 0, end: aSmall, render: (lt) => (<><Preload />{sky(lt, G_HOOK)}<View t={lt} keys={G_HOOK} /></>)},
		// a small one rips you apart: a boulder stretched into a stream
		{start: aSmall, end: aPick, render: (lt, d) => (<><Preload />{sky(lt, G_SMALL, {disk: 0.45})}<HdrLight name="hdr_night" intensity={0.5} /><KeyLight position={[-2, 1.5, 6]} intensity={4.5} color="#ffc890" size={6} target={SMALL_AT} /><KeyLight position={[12, 6, 18]} intensity={0.6} color="#9fb8ff" size={6} target={SMALL_AT} /><Shredded t={t} p={clamp01(lt / d)} at={SMALL_AT} toward={[0, 0, 0]} /><View t={lt} keys={G_SMALL} /></>), lens: () => ({focus: 8.6, bokeh: 1.4, range: 3})},
		// so pick a giant: pull back, the hole gets huge
		{start: aPick, end: aLike, render: (lt) => (<><Preload />{sky(lt, G_GIANT)}<View t={lt} keys={G_GIANT} /></>)},
		// like the one at the centre of our galaxy: the real Milky Way core (Gaia), zooming in
		{start: aLike, end: aEdge, render: (lt) => (<><Preload />{sky(lt, G_GAL, {hole: 0, skyGain: 0.9})}<View t={lt} keys={G_GAL} /></>)},
		// its edge is 25 million km across: 18 Suns side by side across the edge
		{start: aEdge, end: aFall, render: (lt, d) => (<><Preload />{sky(lt, G_EDGE, {disk: 0.25})}<SunRow p={clamp01(lt / (d * 0.8))} t={t} /><View t={lt} keys={G_EDGE} /></>)},
		// the fall takes 3 hours: from far out, counter starts
		{start: aFall, end: aSpeed, render: (lt) => (<><Preload />{sky(lt, G_FALL)}<View t={lt} keys={G_FALL} /></>)},
		// the sky ahead shrinks and brightens (aberration grows)
		{start: aSpeed, end: aRings, render: (lt, d) => (<><Preload />{sky(lt, G_SKY, {fwd: [0, -0.07, -1], beta: fallBeta(lt, d, 0.1, 0.5)})}<View t={lt} keys={G_SKY} /></>)},
		// then rings appear: close, photon ring and lensed disk fill the frame
		{start: aRings, end: aLoop, render: (lt) => (<><Preload />{sky(lt, G_RING, {fwd: [0, -0.04, -1], beta: 0.3, disk: 0.6})}<View t={lt} keys={G_RING} /></>)},
		{start: aLoop, end: aFriend, render: (lt) => (<><Preload />{sky(lt, move([-1.2, 0.9, 24], [-0.9, 0.7, 20], O, O, 44, 2.4, -0.05), {fwd: [0, -0.02, -1], beta: 0.35, disk: 0.6})}<View t={lt} keys={move([-1.2, 0.9, 24], [-0.9, 0.7, 20], O, O, 44, 2.4, -0.05)} /></>)},
		// your friend, far away, sees you slow down and freeze at the edge (pod slows, reddens, dims)
		{start: aFriend, end: aDont, render: (lt, d) => {
			const u = clamp01(lt / d);
			const r = 1.25 + 4.5 * Math.exp(-4.5 * u);
			const dir = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
			const red = smoother(clamp01((u - 0.25) / 0.6));
			return (<><Preload />{sky(lt, G_FRIEND)}<HdrLight name="hdr_night" intensity={0.5} /><KeyLight position={[6, 8, 20]} intensity={2.2} color="#ffd8b0" size={4} target={[1, 0.7, 1]} /><Pod position={dir.clone().multiplyScalar(r).toArray()} s={2.2} glow={1 - 0.75 * red} red={red} facing={[0.73, 0, -0.68]} /><View t={lt} keys={G_FRIEND} /></>);
		}},
		// you don't stop: straight in, the dark fills the frame
		{start: aDont, end: aTwist, render: (lt) => (<><Preload />{sky(lt, G_CROSS, {fwd: [0, 0, -1], beta: 0.7})}<View t={lt} keys={G_CROSS} shake={kicks(lt, [0.5], 0.03)} /></>)},
		// here's the twist, not even light can turn back: inside, the outside world shrinks to a disc behind you
		{start: aTwist, end: aSpag, render: (lt, d) => (<><Preload />{sky(lt, G_IN, {fwd: [0, 0, -1], inside: 0.15 + 0.5 * clamp01(lt / d)})}<View t={lt} keys={G_IN} /></>)},
		// in 12.8 seconds, you're spaghetti: the pod stretches into a thread against the shrinking disc
		{start: aSpag, end: aNobody, render: (lt, d) => {
			const u = clamp01(lt / d);
			return (<><Preload />{sky(lt, G_SPAG, {fwd: [0, 0, -1], inside: 0.65 + 0.3 * u})}<HdrLight name="hdr_night" intensity={0.05} /><KeyLight position={[0, 1, 6]} intensity={1.8} color="#ffd2a0" size={3} /><Pod position={[-0.12, -0.05, 1.6 + 0.6 * u]} s={0.5} stretch={1 + 7 * u * u} facing={[0.12, 0.05, -1]} glow={0.35} /><View t={lt} keys={G_SPAG} /></>);
		}},
		// and nobody out there will ever know: pull out to the opening frame (loop)
		{start: aNobody, end: end + 3, render: (lt) => (<><Preload />{sky(lt, outKeys(LOOP - aNobody), {}, t - LOOP)}<View t={lt} keys={outKeys(LOOP - aNobody)} /></>)},
	];

	// Keep depth of field mounted in every shot: toggling the DoF pass on and off between shots froze the composer
	// (GL_INVALID_OPERATION on the multisampled depth blit, then every later frame repeated the last one).
	const SHARP = () => ({focus: 60, bokeh: 0.02, range: 4000});
	for (const s of shots) if (!s.lens) s.lens = SHARP;

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.9, threshold: 0.7, saturation: 0, grain: 0.14, vignette: 0.75}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[]}
			sfx={[
				{at: aSmall + 0.3, src: 'sfx/forceField_000.wav', volume: 0.05, dur: 1.4},
				{at: aPick + 0.05, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.06, dur: 1.4},
				{at: aRings + 0.05, src: 'sfx/engineCircular_002.wav', volume: 0.04, dur: 1.6},
				{at: aDont + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
			]}
			overlays={
				<>
					<CssLeak t={t} at={aLike} />
					<CssLeak t={t} at={aRings} x0={110} x1={-10} />
					<CssLeak t={t} at={aTwist} strength={0.25} />
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.5) 0%, rgba(4,4,6,0.25) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="WHAT IF" text="You fall into a black hole" at={0} until={aSmall} size={104} />
					<Title kicker="TOO SMALL" text="Shredded before the edge" at={aSmall + 0.1} until={aPick} size={104} />
					<Title kicker="SO GO BIG" text="Pick a giant" at={aPick + 0.1} until={aLike} size={130} />
					<Readout label="CENTRE OF OUR GALAXY" value="4 MILLION SUNS" at={aWeigh} until={aEdge} color={YELLOW} top={250} />
					<Readout label="THE EDGE, ACROSS" value="25 MILLION KM" at={aEdge + 0.2} until={mid(aEdge, aFall, 0.55)} color="#ffd9a0" top={250} />
					<Title kicker="25 MILLION KM" text="18 Suns wide" at={mid(aEdge, aFall, 0.55)} until={aFall} size={124} />
					<Counter unit="M km" top={250} until={aFriend} roll={0.9}
						stages={[
							{t: aFall + 0.1, value: 640, label: '4x Earth to Sun'},
							{t: aSpeed + 0.6, value: 100, label: 'closer than the Sun is'},
							{t: aRings + 0.4, value: 16, label: '62% of light speed'},
						]}
						sub={() => 'TO THE EDGE'} />
					<Title kicker="YOUR FRIEND SEES" text="You freeze at the edge" at={aFriend + 0.1} until={aDont} size={104} />
					<Counter unit="M km" top={250} until={aTwist} roll={0.6} stages={[{t: aDont, value: 16, label: '62% of light speed'}, {t: aDont + 0.7, value: 0, label: 'the edge'}]} sub={() => 'TO THE EDGE'} />
					<Title kicker="THE TWIST" text="No way back" at={aTwist + 0.1} until={aSpag} size={140} />
					<Counter unit="s" top={250} decimals={1} until={aNobody} roll={Math.max(0.5, aNobody - aSpag - 0.2)} stages={[{t: aSpag, value: 12.8, label: 'left'}, {t: aNobody - 0.1, value: 0, label: 'left'}]} />
				</>
			}
		/>
	);
};
