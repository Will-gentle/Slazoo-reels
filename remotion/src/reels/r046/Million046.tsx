/**
 * 046 A one-in-a-million thing will happen to you this month (Littlewood's law). macro-material family, looped, exploit of 047.
 * One fixed subject: a glass jar on a wooden desk that collects one bead for every "moment" you notice. A mantel clock
 * beside it, the light moving from day to night as the counter runs: 1 a second, about 30,000 a day, about 200,000 a week,
 * a million in 35 days. In the full jar one bead glows gold: the one-in-a-million moment. The last shot glides back to the
 * opening frame (loop).
 * Real assets: Poly Haven models (wooden table, mantel clock, desk lamp, postcards, notebook, books, rubber duck,
 * stationery) and HDRIs, ambientCG materials (plaster wall, wood floor, frosted glass). World units: 1 = 10 cm.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, lerp, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight, Model, modelUrl} from '../../three/assets';
import {usePBR} from '../../three/pbr';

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
		} else out.push((out[out.length - 1] ?? 0) + 2.4);
	}
	return out;
};
const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

const MODELS = ['table_wood', 'mantel_clock', 'lamp_desk', 'postcard_set', 'binder_notebook', 'book_set', 'rubber_duck', 'stationery'];
const HDRS = ['hdr_interior_warm', 'hdr_night', 'hdr_studio'];
/** Loads every model, texture and HDR up front so nothing suspends mid-chunk on CI (lesson from 022). */
const Preload: React.FC = () => {
	usePBR('plaster', 3);
	usePBR('acg_wood_floor', 4);
	useLoader(GLTFLoader, MODELS.map((m) => modelUrl(m)));
	useLoader(HDRLoader, HDRS.map((h) => staticFile(`assets/${h}.hdr`)), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/* ------------------------------------------------------------------ the jar and its beads */

const TOP = 8; // table top height (units)
const JAR: [number, number, number] = [0.4, TOP, 0.6];
const JR = 0.78, JH = 2.1, BR = 0.072; // jar inner radius, height, bead radius
/** Beads dropped in one by one: each falls at a random spot and comes to rest on the jar floor or on the beads
 * below it (a cheap settle, computed once), so the pack is random and the top is lumpy. Sizes vary about 5%. Lowest first. */
const useBeads = () => useMemo(() => {
	const pts: number[][] = [];
	const N = 1250;
	for (let i = 0; i < N; i++) {
		const r = BR * (0.95 + 0.1 * hash(i, 7));
		let best: number[] | null = null;
		for (let tries = 0; tries < 6; tries++) {
			const a = hash(i, 11 + tries) * Math.PI * 2, d = Math.sqrt(hash(i, 21 + tries)) * (JR - r * 1.05);
			const x = Math.cos(a) * d, z = Math.sin(a) * d;
			let y = 0.12 + r;
			for (const q of pts) {
				const dx = x - q[0], dz = z - q[2], rr = r + q[3];
				const h2 = rr * rr - dx * dx - dz * dz;
				if (h2 > 0) y = Math.max(y, q[1] + Math.sqrt(h2));
			}
			if (!best || y < best[1]) best = [x, y, z, r];
		}
		if (best![1] > JH - 0.2) continue;
		pts.push(best!);
	}
	return pts.sort((p, q) => p[1] - q[1]);
}, []);
/** The one gold bead: high in the jar, on the side facing the camera. */
const goldIndex = (pts: number[][]) => {
	let best = 0, score = -1e9;
	pts.forEach((p, i) => {
		const s = p[2] * 2 + p[0] * 0.8 - Math.abs(p[1] - JH * 0.68) * 3;
		if (s > score) { score = s; best = i; }
	});
	return best;
};

const beadMat = new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2});
const goldMat = new THREE.MeshStandardMaterial({color: '#ffc04a', emissive: '#ff9a00', emissiveIntensity: 0, metalness: 1, roughness: 0.36, envMapIntensity: 1.4});
const sphere = new THREE.SphereGeometry(BR, 14, 10);

/** Jar of beads. `fill` 0..1 of the packed beads shown; `drops` = start times of beads falling in now; `gold` 0..1 glow. */
const Jar: React.FC<{fill: number; t: number; drops?: number[]; gold?: number}> = ({fill, t, drops = [], gold = 0}) => {
	const pts = useBeads();
	const gi = useMemo(() => goldIndex(pts), [pts]);
	const n = Math.floor(clamp01(fill) * pts.length);
	const mesh = useMemo(() => {
		const m = new THREE.InstancedMesh(sphere, beadMat, pts.length);
		m.castShadow = true;
		m.receiveShadow = true;
		return m;
	}, [pts]);
	const mtx = useMemo(() => new THREE.Matrix4(), []);
	const col = useMemo(() => new THREE.Color(), []);
	let k = 0;
	for (let i = 0; i < n; i++) {
		if (i === gi && gold > 0) continue;
		const p = pts[i];
		const sc = p[3] / BR;
		mtx.makeScale(sc, sc, sc).setPosition(p[0], p[1], p[2]);
		col.setHSL(0.09, 0.18 + 0.12 * hash(i, 31), 0.82 + 0.1 * hash(i, 32));
		mesh.setColorAt(k, col);
		mesh.setMatrixAt(k++, mtx);
	}
	mesh.count = k;
	mesh.instanceMatrix.needsUpdate = true;
	if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	goldMat.emissiveIntensity = 0.28 * gold;
	const gp = pts[gi];
	// beads falling in: drop from above the rim, bounce once on the pile
	const pileTop = n > 0 ? pts[Math.max(0, n - 1)][1] + BR : 0.12 + BR;
	const glass = (
		<>
			<mesh position={[0, JH / 2, 0]}>
				<cylinderGeometry args={[JR + 0.06, JR + 0.06, JH, 64, 1, true]} />
				<meshPhysicalMaterial color="#ffffff" roughness={0.06} transmission={1} thickness={0.06} ior={1.45} clearcoat={0.3} transparent opacity={1} side={THREE.FrontSide} envMapIntensity={0.9} specularIntensity={0.6} />
			</mesh>
			<mesh position={[0, 0.06, 0]} receiveShadow>
				<cylinderGeometry args={[JR + 0.06, JR + 0.08, 0.12, 64]} />
				<meshPhysicalMaterial color="#e8f2f0" roughness={0.06} transmission={0.9} thickness={0.4} ior={1.5} />
			</mesh>
			<mesh position={[0, JH, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[JR + 0.06, 0.035, 12, 64]} />
				<meshPhysicalMaterial color="#ffffff" roughness={0.05} transmission={1} thickness={0.1} ior={1.5} clearcoat={1} />
			</mesh>
		</>
	);
	return (
		<group position={JAR}>
			<primitive object={mesh} />
			{gold > 0 && (
				<>
					<mesh position={[gp[0], gp[1], gp[2]]} scale={(gp[3] / BR) * (1 + 0.15 * gold)} material={goldMat} geometry={sphere} />
					<pointLight position={[gp[0], gp[1], gp[2] + BR * 1.6]} color="#ffb84a" intensity={0.35 * gold} distance={0.6} decay={2} />
				</>
			)}
			{drops.map((d0, i) => {
				const u = t - d0;
				if (u < 0 || u > 1.2) return null;
				const h0 = JH + 1.4, g = 26;
				let y = h0 - 0.5 * g * u * u;
				const tl = Math.sqrt((2 * (h0 - pileTop)) / g);
				if (u > tl) { const v = u - tl; y = pileTop + Math.max(0, 1.6 * v - 0.5 * g * v * v); }
				return <mesh key={i} position={[(hash(i, 4) - 0.5) * 0.6, y, (hash(i, 5) - 0.5) * 0.6]} geometry={sphere} material={beadMat} castShadow />;
			})}
			{glass}
		</group>
	);
};

/* ------------------------------------------------------------------ the room */

/** The desk by a window: wall, floor, the table and real props. `night` 0..1 moves the light from day to evening. */
const Desk: React.FC<{night?: number; lamp?: number}> = ({night = 0, lamp}) => {
	const wall = usePBR('plaster', 3);
	const floor = usePBR('acg_wood_floor', 4);
	const lampOn = lamp ?? smoother(clamp01(night * 1.4));
	const sun = new THREE.Color('#ffe6c4').lerp(new THREE.Color('#6d86c9'), night);
	return (
		<>
			<HdrLight name="hdr_interior_warm" intensity={lerp(0.55, 0.12, night)} background={night > 0.5 ? '#06070b' : '#14110d'} />
			<KeyLight position={[-14, 22, 14]} intensity={lerp(3.2, 0.5, night)} color={`#${sun.getHexString()}`} size={8} target={[0, TOP, 0]} />
			<KeyLight position={[8, 14, -10]} intensity={lerp(1.0, 0.25, night)} color="#bcd0ff" size={8} target={[0, TOP, 0]} />
			{/* rim light behind the jar to pick out the glass edges */}
			<KeyLight position={[JAR[0] + 3, TOP + 6, JAR[2] - 12]} intensity={lerp(2.2, 1.4, night)} color="#ffe9d0" size={4} target={[JAR[0], TOP + 1, JAR[2]]} />
			{/* the desk lamp's pool of warm light */}
			<pointLight position={[3.0, TOP + 5.2, -1.0]} color="#ffb867" intensity={lampOn * 60} distance={14} decay={2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
			<mesh position={[3.0, TOP + 5.0, -1.0]}>
				<sphereGeometry args={[0.18, 16, 12]} />
				<meshBasicMaterial color={[4 * lampOn + 0.2, 2.6 * lampOn + 0.15, 1.2 * lampOn + 0.1] as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<mesh position={[0, 14, -6]} receiveShadow>
				<planeGeometry args={[60, 30]} />
				<meshStandardMaterial {...wall} color="#8e8172" roughness={1} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[60, 60]} />
				<meshStandardMaterial {...floor} color="#a08870" />
			</mesh>
			<group scale={10}>
				<Model name="table_wood" position={[0, 0, 0]} />
				<Model name="mantel_clock" position={[-0.27, 0.8, -0.14]} rotation={[0, 0.28, 0]} />
				<Model name="lamp_desk" position={[0.42, 0.8 + 0.088 * 0.6, -0.2]} rotation={[0, -2.3, 0]} scale={0.6} />
				<Model name="book_set" position={[-0.52, 0.8, -0.24]} rotation={[0, 0.15, 0]} scale={0.8} />
				<Model name="binder_notebook" position={[-0.36, 0.8 + 0.001, 0.16]} rotation={[0, 0.35, 0]} scale={0.55} />
				<Model name="postcard_set" position={[0.163, 0.8 - 0.22 * 0.3 + 0.002, 0.22]} rotation={[-Math.PI / 2, 0, 0]} scale={0.3} />
				<Model name="rubber_duck" position={[0.36, 0.8, 0.0]} rotation={[0, -0.7, 0]} scale={0.38} />
				<Model name="stationery" position={[-0.1, 0.8 + 0.074 * 0.6, 0.25]} rotation={[0, 0.2, 0]} scale={0.6} />
			</group>
		</>
	);
};

/** A dark studio version for the twist: only the jar, rim-lit. */
const Studio: React.FC = () => (
	<>
		<HdrLight name="hdr_studio" intensity={0.18} background="#050506" />
		<KeyLight position={[-8, TOP + 6, -6]} intensity={5} color="#ffd9b0" size={6} target={JAR} />
		<KeyLight position={[8, TOP + 5, -6]} intensity={3} color="#a9c3ff" size={6} target={JAR} />
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TOP, 0]} receiveShadow>
			<planeGeometry args={[40, 40]} />
			<meshStandardMaterial color="#1a1918" roughness={0.35} metalness={0.2} />
		</mesh>
	</>
);

/* ------------------------------------------------------------------ cameras */

type V = number[];
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: V, b: V, la: V, lb: V, fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const JC: V = [JAR[0], TOP + 1.25, JAR[2]]; // jar centre
const HOOK_A: V = [JAR[0] + 2.4, TOP + 2.6, JAR[2] + 7.6], HOOK_B: V = [JAR[0] + 1.9, TOP + 2.3, JAR[2] + 6.6];
const JH_LOOK: V = [JAR[0] - 0.1, TOP + 1.85, JAR[2]];
const C_HOOK = move(HOOK_A, HOOK_B, JH_LOOK, JH_LOOK, 34, 3.4, 0.02, 0);
const C_BOOK = move([-4.2, TOP + 3.6, 5.6], [-3.4, TOP + 2.6, 4.4], [-3.0, TOP, 1.5], [-2.9, TOP + 0.1, 1.4], 34, 2.6, -0.03);
const C_CLOCK = move([-1.0, TOP + 1.9, 3.4], [-1.5, TOP + 1.5, 2.8], [-2.7, TOP + 1.0, -1.3], [-2.6, TOP + 1.0, -1.3], 34, 2.6, 0.02);
const C_DROP = move([JAR[0] + 0.3, TOP + 2.4, JAR[2] + 4.0], [JAR[0] + 0.1, TOP + 2.0, JAR[2] + 3.4], [JAR[0], TOP + 1.3, JAR[2]], [JAR[0], TOP + 1.1, JAR[2]], 36, 2.4);
const C_LOW = move([JAR[0] - 2.2, TOP + 0.5, JAR[2] + 3.0], [JAR[0] - 1.6, TOP + 0.7, JAR[2] + 2.6], [JAR[0], TOP + 1.0, JAR[2]], [JAR[0], TOP + 1.0, JAR[2]], 36, 2.4, -0.04);
const C_WIDE = move([1.2, TOP + 4.4, 10.6], [0.8, TOP + 3.8, 9.4], [0.1, TOP + 1.0, 0.2], [0.1, TOP + 1.0, 0.2], 34, 3.0);
const C_ORBIT = (d: number): CamKey[] => [{t: 0, pos: [JAR[0] + 4.6, TOP + 2.6, JAR[2] + 2.4], look: JC, fov: 34, roll: 0.03}, {t: 0.02, pos: [JAR[0] - 3.6, TOP + 2.2, JAR[2] + 3.8], look: JC, fov: 34, roll: -0.02, dur: Math.max(1, d - 0.1)}];
const C_TOP = move([JAR[0] + 0.4, TOP + 6.0, JAR[2] + 1.6], [JAR[0] + 0.2, TOP + 4.6, JAR[2] + 1.2], [JAR[0], TOP + 1.2, JAR[2]], [JAR[0], TOP + 1.3, JAR[2]], 34, 2.6);
const C_MACRO = move([JAR[0] + 1.5, TOP + 1.9, JAR[2] + 3.8], [JAR[0] + 1.1, TOP + 1.7, JAR[2] + 3.1], [JAR[0] + 0.2, TOP + 1.35, JAR[2] + 0.5], [JAR[0] + 0.2, TOP + 1.35, JAR[2] + 0.5], 32, 2.4);
const C_CARDS = move([2.0, TOP + 2.4, 5.2], [2.4, TOP + 1.7, 4.4], [2.6, TOP, 2.0], [2.6, TOP + 0.05, 2.0], 34, 2.4, 0.03);
const C_TWIST = move([JAR[0], TOP + 1.3, JAR[2] + 6.5], [JAR[0], TOP + 1.3, JAR[2] + 5.0], JC, JC, 30, 2.4);
const outKeys = (d: number): CamKey[] => [{t: 0, pos: [JAR[0] - 3.0, TOP + 3.2, JAR[2] + 6.0], look: JC, fov: 36, roll: -0.02}, {t: 0.02, pos: HOOK_A, look: JH_LOOK, fov: 34, dur: Math.max(0.6, d - 0.06), roll: 0}];

/* ------------------------------------------------------------------ the reel */

export const Million046: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const fps = useVideoConfig().fps;
	const t = useCurrentFrame() / fps;
	const raw = anchors(words, [
		['a mathematician', 'mathematician'],
		['worked out', 'worked'],
		['say you', 'notice'],
		['a car horn', 'car horn', 'horn'],
		['a text', 'text'],
		['a cough', 'cough'],
		['youre awake', 'you are awake', 'awake'],
		['thats almost', 'that is almost', 'almost'],
		['after a week', 'a week', 'week'],
		['after 35', 'after thirty', '35 days', 'thirtyfive', 'days'],
		['and in a', 'in a million moments', 'moments'],
		['youd expect', 'you would expect', 'expect'],
		['the song', 'song'],
		['you bump', 'bump'],
		['littlewood called', 'called those', 'miracles'],
		['heres the twist', 'here is the twist', 'twist'],
		['theyre not', 'they are not', 'not lucky'],
		['so if', 'hasnt happened', 'happened'],
	]);
	const [aMath, aWorked, aSay, aHorn, aText, aCough, aAwake, aAlmost, aWeek, a35, aAnd, aExpect, aSong, aBump, aCalled, aTwist, aNot, aSo] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const SHARP = () => ({focus: 60, bokeh: 0.02, range: 4000});
	const macro = (focus: number, bokeh = 1.4, range = 2.5) => () => ({focus, bokeh, range});
	const FULL = 0.97;
	const ticks = (from: number, to: number) => { const o: number[] = []; for (let x = from; x < to; x += 1) o.push(x); return o; };

	const shots: Shot[] = [
		// HOOK: the full jar on the desk at dusk, one bead glowing gold
		{start: 0, end: aMath, render: (lt) => (<><Preload /><Desk night={0.55} /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={C_HOOK} /></>), lens: macro(7.2, 1.1, 3)},
		// a mathematician called John Littlewood: his notebook and books on the desk
		{start: aMath, end: aWorked, render: (lt) => (<><Preload /><Desk night={0.1} /><Jar fill={0} t={t} /><View t={lt} keys={C_BOOK} /></>), lens: macro(4.6, 1.1, 3)},
		// worked out why, in 1953: the clock, time
		{start: aWorked, end: aSay, render: (lt) => (<><Preload /><Desk night={0.1} /><Jar fill={0} t={t} /><View t={lt} keys={C_CLOCK} /></>), lens: macro(3.2, 1.3, 2)},
		// say you notice one thing every second: one bead drops into the empty jar each second
		{start: aSay, end: aHorn, render: (lt) => (<><Preload /><Desk night={0} /><Jar fill={0} t={t} drops={ticks(aSay + 0.15, aHorn + 0.5)} /><View t={lt} keys={C_DROP} /></>), lens: macro(3.6, 1.2, 2.5)},
		// a car horn, a text, a cough: a bead lands on each word, low angle, a kick on each
		{start: aHorn, end: aAwake, render: (lt) => (<><Preload /><Desk night={0} /><Jar fill={0.004} t={t} drops={[aHorn - 0.45, aText - 0.45, aCough - 0.45]} /><View t={lt} keys={C_LOW} shake={kicks(lt, [aHorn - aHorn, aText - aHorn, aCough - aHorn].map((x) => x + 0.05), 0.015)} /></>), lens: macro(2.9, 1.2, 2)},
		// awake about 8 hours a day: the whole desk, daylight, beads pouring in
		{start: aAwake, end: aAlmost, render: (lt, d) => (<><Preload /><Desk night={0} /><Jar fill={0.004 + 0.05 * clamp01(lt / d)} t={t} drops={ticks(aAwake, aAlmost + 1).flatMap((x) => [x, x + 0.33, x + 0.66])} /><View t={lt} keys={C_WIDE} /></>), lens: SHARP},
		// almost 30,000 moments by bedtime: the light falls to night, the lamp comes on
		{start: aAlmost, end: aWeek, render: (lt, d) => (<><Preload /><Desk night={smoother(clamp01(lt / d))} /><Jar fill={0.054 + 0.03 * clamp01(lt / d)} t={t} drops={ticks(aAlmost, aWeek + 1).flatMap((x) => [x, x + 0.25, x + 0.5, x + 0.75])} /><View t={lt} keys={C_ORBIT(d)} /></>), lens: macro(5.0, 0.8, 4)},
		// after a week, about 200,000: days flick past (light pulsing day/night), the jar fills
		{start: aWeek, end: a35, render: (lt, d) => (<><Preload /><Desk night={0.5 - 0.5 * Math.cos(lt * 9)} /><Jar fill={0.084 + 0.12 * clamp01(lt / d)} t={t} /><View t={lt} keys={C_TOP} /></>), lens: macro(5.2, 0.9, 4)},
		// after 35 days, a million: the jar fills to the brim, impact
		{start: a35, end: aAnd, render: (lt, d) => (<><Preload /><Desk night={0.5 - 0.5 * Math.cos(lt * 12)} /><Jar fill={0.2 + (FULL - 0.2) * smoother(clamp01(lt / Math.max(0.4, d * 0.85)))} t={t} /><View t={lt} keys={C_LOW} shake={kicks(lt, [Math.max(0.4, d * 0.85)], 0.03)} /></>), lens: macro(2.9, 1.0, 2.5)},
		// and in a million moments: slow orbit of the full jar
		{start: aAnd, end: aExpect, render: (lt, d) => (<><Preload /><Desk night={0.55} /><Jar fill={FULL} t={t} /><View t={lt} keys={C_ORBIT(d)} /></>), lens: macro(5.0, 0.8, 4)},
		// you'd expect one to be one in a million: macro, the gold bead lights up
		{start: aExpect, end: aSong, render: (lt) => (<><Preload /><Desk night={0.55} /><Jar fill={FULL} t={t} gold={smoother(clamp01((lt - 0.5) / 0.6))} /><View t={lt} keys={C_MACRO} /></>), lens: macro(2.75, 2.2, 0.45)},
		// the song in your head comes on the radio: the glowing bead, the lamp light pulsing like a beat
		{start: aSong, end: aBump, render: (lt) => (<><Preload /><Desk night={0.7} lamp={0.75 + 0.25 * Math.max(0, Math.sin(lt * 9.4))} /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={C_DROP} /></>), lens: macro(3.4, 1.2, 2.2)},
		// you bump into your neighbour on holiday: the postcards on the desk
		{start: aBump, end: aCalled, render: (lt) => (<><Preload /><Desk night={0.4} /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={C_CARDS} /></>), lens: macro(3.0, 1.3, 2)},
		// Littlewood called those miracles: wide on the desk at night, the gold bead glowing in the jar
		{start: aCalled, end: aTwist, render: (lt) => (<><Preload /><Desk night={0.8} /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={C_WIDE} /></>), lens: SHARP},
		// here's the twist, not lucky, overdue: dark studio, rim light, push in
		{start: aTwist, end: aSo, render: (lt) => (<><Preload /><Studio /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={C_TWIST} shake={kicks(lt, [aNot - aTwist + 0.05], 0.015)} /></>), lens: macro(5.6, 1.1, 2.6)},
		// so if it hasn't happened this month, don't worry: glide back to the opening frame (loop)
		{start: aSo, end: end + 3, render: (lt) => (<><Preload /><Desk night={0.55} /><Jar fill={FULL} t={t} gold={1} /><View t={lt} keys={outKeys(LOOP - aSo)} /></>), lens: macro(7.2, 1.1, 3)},
	];
	for (const s of shots) if (!s.lens) s.lens = SHARP;

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.6, threshold: 0.8, saturation: 0, grain: 0.07, vignette: 0.7}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[]}
			sfx={[
				{at: a35 + 0.4, src: 'sfx/impactBell_heavy_001.wav', volume: 0.04, dur: 0.9},
				{at: aExpect + 0.5, src: 'sfx/forceField_000.wav', volume: 0.04, dur: 1.2},
				{at: aTwist + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.66) 0%, rgba(4,4,6,0.4) 24%, rgba(4,4,6,0) 42%)'}} />
					<Title kicker="THE MATHS OF MIRACLES" text="1 in a million. This month." at={-0.6} until={aMath} size={100} />
					<Title kicker="J. E. LITTLEWOOD, 1953" text="The law of miracles" at={aMath + 0.1} until={aSay} size={104} />
					<Counter top={250} until={aAnd} roll={0.9}
						stages={[
							{t: aSay + 0.15, value: 1, label: 'moments noticed'},
							{t: aCough + 0.1, value: 3, label: 'moments noticed'},
							{t: aAlmost + 0.8, value: 28800, label: 'one day awake'},
							{t: aWeek + 0.6, value: 201600, label: 'one week'},
							{t: a35 + 0.8, value: 1008000, label: '35 days'},
						]} />
					<Title kicker="ODDS: 1 IN 1,000,000" text="One of them" at={aExpect + 0.4} until={aSong} size={120} />
					<Title kicker="LITTLEWOOD'S WORD" text="Miracles" at={aCalled + 0.05} until={aTwist} size={140} />
					<Title kicker="THE TWIST" text="Not lucky. Overdue." at={aTwist + 0.1} until={LOOP - 1.0} size={120} />
				</>
			}
		/>
	);
};
