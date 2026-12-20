/**
 * 057 never jump into a hole through Earth: cinematic-3d family, looped.
 * Three worlds: (1) the surface, a stone-lined shaft cut into real ground (Poly Haven rocks and grass, ambientCG /
 * Poly Haven ground, true HDR sky); (2) the fall, first person down the shaft, rock walls turning to glowing iron
 * near the centre; (3) a cutaway Earth (Solar System Scope maps) with the tunnel, chord tunnels and moving dots.
 * Units: surface and shaft 1 unit = 1 m; the globe is radius 10. The last shot matches the first (loop).
 */
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useLoader, useThree} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Callout, Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {YELLOW, clamp} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight, Model} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Stars, useTex} from '../../three/bodies';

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
		} else out.push((out[out.length - 1] ?? 0) + 2.2);
	}
	return out;
};

const HOLE = 1.6; // shaft radius, m
const SHAFT = 420; // shaft length rendered, m


/** Loads every texture, HDR and model the reel uses with each shot, so nothing suspends mid-chunk on CI (lesson from 022). */
const Preload: React.FC = () => {
	usePBR('stone', [5, 1]);
	usePBR('tundra', 26);
	usePBR('desert', 26);
	useTex('earth_day.jpg');
	useLoader(HDRLoader, staticFile('assets/hdr_overcast.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_desert_sun.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_night.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(GLTFLoader, staticFile('assets/models/boulder/boulder.gltf'));
	return null;
};

/* ------------------------------------------------------------------ the surface */

const ShaftWall: React.FC<{len?: number; glow?: number; y0?: number; fade?: number}> = ({len = SHAFT, glow = 0, y0 = 0, fade = 0}) => {
	const stone = usePBR('stone', [5, len / 3.2]);
	// fade > 0: the wall darkens with depth below the mouth (light from the sky only reaches a few metres down)
	const geo = useMemo(() => {
		const g = new THREE.CylinderGeometry(HOLE, HOLE, len, 72, fade > 0 ? 160 : 1, true);
		const pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3);
		for (let i = 0; i < pos.count; i++) {
			const depth = len / 2 - pos.getY(i);
			const k = fade > 0 ? Math.max(0.0, Math.exp(-depth / fade)) : 1;
			col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		return g;
	}, [len, fade]);
	return (
		<mesh position={[0, y0 - len / 2, 0]} geometry={geo}>
			<meshStandardMaterial {...stone} vertexColors side={THREE.BackSide} roughness={1} envMapIntensity={fade > 0 ? 0.4 : 0.05} emissive={new THREE.Color('#ff6a1a')} emissiveMap={stone.map} emissiveIntensity={glow} />
		</mesh>
	);
};

/** Ground with a round shaft in it. side 'home' = tundra grass under an overcast sky, 'far' = desert under sun. */
const Surface: React.FC<{side?: 'home' | 'far'; t: number}> = ({side = 'home', t}) => {
	const home = side === 'home';
	const ground = usePBR(home ? 'tundra' : 'desert', 26);
	const rim = usePBR('stone', [22, 1.6]);
	// soft dark falloff on the ground round the collar (contact shadow / ambient occlusion)
	const ao = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 256;
		c.height = 4;
		const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 256, 0);
		g.addColorStop(0, '#fff');
		g.addColorStop(1, '#000');
		x.fillStyle = g;
		x.fillRect(0, 0, 256, 4);
		const t = new THREE.CanvasTexture(c);
		return t;
	}, []);
	// rock sets sit behind and beside the shaft, never between the camera (on +z) and the hole
	const rocks = useMemo(() => [[-2.0, 3.4, 0.9], [-1.1, 4.6, 1.4], [-0.3, 3.0, 0.6], [3.6, 3.8, 1.1], [5.0, 2.6, 0.7], [-4.0, 3.2, 0.8]].map(([a, r, s], i) => ({p: [Math.cos(a) * r, -0.08, Math.sin(a) * r], rot: i * 1.3, s})), []);
	return (
		<>
			<HdrLight name={home ? 'hdr_overcast' : 'hdr_desert_sun'} intensity={home ? 0.9 : 0.75} background blur={0.03} rotation={home ? 0.6 : 2.2} />
			<KeyLight position={home ? [-14, 22, 9] : [20, 26, -8]} intensity={home ? 1.6 : 3.2} color={home ? '#eef2ff' : '#ffe2b8'} size={14} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<ringGeometry args={[HOLE + 0.1, 90, 128, 12]} />
				<meshStandardMaterial {...ground} roughness={1} />
			</mesh>
			{/* a stone collar round the mouth of the shaft */}
			<mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[HOLE + 0.15, HOLE + 1.6, 96, 1]} />
				<meshBasicMaterial color="#000000" alphaMap={ao} transparent opacity={0.75} depthWrite={false} />
			</mesh>
			<mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
				<torusGeometry args={[HOLE + 0.16, 0.2, 24, 128]} />
				<meshStandardMaterial {...rim} roughness={0.92} color="#c9c0b4" />
			</mesh>
			<ShaftWall fade={1.5} />
			{/* the bottom of what you can see: black */}
			{rocks.map((r, i) => <Model key={i} name="boulder" position={r.p} rotation={[0, r.rot, 0]} scale={r.s} tint={home ? '#b9b2a6' : '#d9b48a'} />)}
			
			{home ? <Dust t={t} /> : null}
		</>
	);
};

/** Fine dust drifting in the light over the hole. */
const Dust: React.FC<{t: number; frozen?: number}> = ({t, frozen = 0}) => {
	const geo = useMemo(() => {
		const n = 500, a = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) {
			const h = (k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;
			a[i * 3] = (h(1) - 0.5) * 9;
			a[i * 3 + 1] = h(2) * 4 - 1.5;
			a[i * 3 + 2] = (h(3) - 0.5) * 9;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(a, 3));
		return g;
	}, []);
	const tt = t * (1 - frozen);
	return (
		<points geometry={geo} position={[0.2 * Math.sin(tt * 0.3), 0.08 * tt % 1, 0.15 * Math.cos(tt * 0.2)]}>
			<pointsMaterial color="#fff1d6" size={0.009} sizeAttenuation transparent opacity={0.3} depthWrite={false} />
		</points>
	);
};

/* ------------------------------------------------------------------ the fall */

/** Light streaks sliding past along the shaft wall (speed cue). */
const Streaks: React.FC<{camY: number; speed: number; color?: string; o?: number}> = ({camY, speed, color = '#ffd9a8', o = 1}) => {
	const items = useMemo(() => new Array(70).fill(0).map((_, i) => {
		const h = (k: number) => ((Math.sin(i * 12.9 + k * 78.2) * 43758.5453) % 1 + 1) % 1;
		return {a: h(1) * Math.PI * 2, r: HOLE * (0.55 + 0.4 * h(2)), y: h(3) * 60};
	}), []);
	const len = Math.min(9, 0.08 + speed * 0.035);
	return (
		<group>
			{items.map((s, i) => {
				const y = camY - 30 + ((s.y - camY) % 60 + 60) % 60;
				return (
					<mesh key={i} position={[Math.cos(s.a) * s.r, y, Math.sin(s.a) * s.r]}>
						<boxGeometry args={[0.035, len, 0.035]} />
						<meshBasicMaterial color={color} transparent opacity={0.22 * o * clamp01(speed / 20)} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
					</mesh>
				);
			})}
		</group>
	);
};

/** Inside the shaft at depth: walls lit only by your own lamp, glowing hotter as `heat` rises (0 rock, 1 iron core). */
const Deep: React.FC<{camY: number; heat: number; speed: number; sky?: number}> = ({camY, heat, speed, sky = 0}) => (
	<>
		<HdrLight name="hdr_night" intensity={0.02} background="#000000" />
		<fog attach="fog" args={[new THREE.Color('#000000').lerp(new THREE.Color('#ff7a1e'), heat * heat * 0.9), 1.5, 30 - 12 * heat]} />
		<group position={[0, camY + 200, 0]}>
			<ShaftWall glow={0.05 + 4 * heat * heat} len={420} />
		</group>
		<pointLight position={[0.2, camY + 0.6, 0.3]} intensity={6 * (1 - 0.6 * heat)} distance={18} decay={1.6} color="#ffe6c4" />
		<pointLight position={[0, camY - 14, 0]} intensity={30 * heat} distance={30} decay={1.2} color="#ff7a26" />
		{sky > 0 ? <pointLight position={[0, camY + 30, 0]} intensity={sky * 40} distance={40} decay={1.2} color="#e8f0ff" /> : null}
		<Streaks camY={camY} speed={speed} color={heat > 0.4 ? '#ffb070' : '#e8eefc'} />
	</>
);

/* ------------------------------------------------------------------ the cutaway Earth */

const ClipOn: React.FC = () => {
	const {gl} = useThree();
	useLayoutEffect(() => {
		gl.localClippingEnabled = true;
	}, [gl]);
	return null;
};

/** Layers of the Earth's cross-section (PREM radii as a fraction of 6,371 km). */
const useSection = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 1024;
		const x = c.getContext('2d')!;
		const R = 512;
		const ring = (r: number, stops: [number, string][]) => {
			const g = x.createRadialGradient(R, R, 0, R, R, r * R);
			for (const [o, col] of stops) g.addColorStop(o, col);
			x.fillStyle = g;
			x.beginPath();
			x.arc(R, R, r * R, 0, Math.PI * 2);
			x.fill();
		};
		ring(1, [[0, '#5a1e0a'], [0.985, '#7a3416'], [1, '#3b2a1e']]); // crust edge
		ring(0.985, [[0.55, '#b4401a'], [0.8, '#8a2c12'], [1, '#5c1f0c']]); // mantle
		ring(0.546, [[0.35, '#ffb347'], [1, '#e2621c']]); // outer core
		ring(0.191, [[0, '#fff6d8'], [1, '#ffd27a']]); // inner core
		// faint convection texture
		for (let i = 0; i < 2600; i++) {
			const a = Math.random() * Math.PI * 2, r = (0.56 + 0.42 * Math.random()) * R;
			x.fillStyle = `rgba(0,0,0,${0.03 + 0.05 * Math.random()})`;
			x.fillRect(R + Math.cos(a) * r, R + Math.sin(a) * r, 3 + 6 * Math.random(), 2);
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);

const GR = 10;
/** A point on the section's rim at angle a (radians from the equator, counter-clockwise; +x = prime meridian). */
const rim = (a: number, r = GR * 0.975) => [Math.cos(a) * r, Math.sin(a) * r, 0.03];
const deg = Math.PI / 180;

const Line: React.FC<{a: number[]; b: number[]; grow: number; color?: string; w?: number; o?: number}> = ({a, b, grow, color = '#ffffff', w = 0.07, o = 1}) => {
	if (grow <= 0.001) return null;
	const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
	const E = A.clone().lerp(B, grow), mid = A.clone().add(E).multiplyScalar(0.5), len = A.distanceTo(E);
	const ang = Math.atan2(E.y - A.y, E.x - A.x);
	return (
		<mesh position={mid} rotation={[0, 0, ang]}>
			<planeGeometry args={[len, w]} />
			<meshBasicMaterial color={color} transparent opacity={o} toneMapped={false} depthWrite={false} />
		</mesh>
	);
};

/** Something falling along a straight tunnel from a to b: simple harmonic, phase 0 at a, 1 at b. */
const Faller: React.FC<{a: number[]; b: number[]; phase: number; color?: number[]; size?: number}> = ({a, b, phase, color = [6, 4.6, 2.2], size = 0.2}) => {
	const k = (1 - Math.cos(Math.PI * clamp01(phase))) / 2;
	const p = a.map((v, i) => v + (b[i] - v) * k);
	return (
		<group position={[p[0], p[1], 0.12]}>
			<mesh>
				<sphereGeometry args={[size, 24, 16]} />
				<meshBasicMaterial color={color as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<mesh scale={2.2}>
				<sphereGeometry args={[size, 24, 16]} />
				<meshBasicMaterial color={color as unknown as THREE.Color} transparent opacity={0.18} toneMapped={false} depthWrite={false} />
			</mesh>
		</group>
	);
};

type Chord = {a: number; b: number; phase: number; grow: number; size?: number};
const Globe: React.FC<{t: number; tunnel?: number; you?: number; chords?: Chord[]; jet?: number; spin?: number; pins?: number}> = ({t, tunnel = 1, you = -1, chords = [], jet = -1, spin = 0, pins = 0}) => {
	const day = useTex('earth_day.jpg');
	const section = useSection();
	// a quarter wedge cut out (x > 0 and z > 0): two half-disc faces show the inside
	const planes = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)], []);
	const sun = new THREE.Vector3(0.75, 0.5, 0.35).normalize();
	return (
		<>
			<ClipOn />
			<HdrLight name="hdr_night" intensity={0.05} background="#02030a" />
			<Stars t={t} count={5000} radius={400} brightness={0.8} />
			<directionalLight position={sun.clone().multiplyScalar(60)} intensity={2.6} color="#fff4e2" />
			<ambientLight intensity={0.07} />
			<group rotation={[0, spin, 0]}>
				<mesh>
					<sphereGeometry args={[GR, 128, 96]} />
					<meshStandardMaterial map={day} roughness={0.85} metalness={0} clippingPlanes={planes} clipIntersection side={THREE.DoubleSide} />
				</mesh>
				<mesh position={[0, 0, 0.005]}>
					<circleGeometry args={[GR, 128, -Math.PI / 2, Math.PI]} />
					<meshBasicMaterial map={section} toneMapped={false} color={[1.25, 1.15, 1.05] as unknown as THREE.Color} side={THREE.DoubleSide} />
				</mesh>
				<mesh position={[0.005, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
					<circleGeometry args={[GR, 128, -Math.PI / 2, Math.PI]} />
					<meshBasicMaterial map={section} toneMapped={false} color={[1.0, 0.92, 0.84] as unknown as THREE.Color} side={THREE.DoubleSide} />
				</mesh>
				{/* the tunnel, pole to pole */}
				<Line a={[0, GR * 0.975, 0.06]} b={[0, -GR * 0.975, 0.06]} grow={tunnel} color="#0a0806" w={0.32} />
				<Line a={[0, GR * 0.975, 0.08]} b={[0, -GR * 0.975, 0.08]} grow={tunnel} color="#ffe9c0" w={0.1} o={0.9} />
				{you >= 0 ? <Faller a={[0, GR, 0]} b={[0, -GR, 0]} phase={you} /> : null}
				{chords.map((c, i) => {
					const A = rim(c.a), B = rim(c.b);
					return (
						<group key={i}>
							<Line a={[A[0], A[1], 0.06]} b={[B[0], B[1], 0.06]} grow={c.grow} color="#0a0806" w={0.3} />
							<Line a={[A[0], A[1], 0.08]} b={[B[0], B[1], 0.08]} grow={c.grow} color={YELLOW} w={0.1} o={0.95} />
							{c.grow > 0.98 ? <Faller a={A} b={B} phase={c.phase} color={[6, 5.2, 1.2]} size={c.size ?? 0.17} /> : null}
						</group>
					);
				})}
				{jet >= 0 ? <Faller a={rim(90 * deg, GR + 0.25)} b={rim(90 * deg - jet * Math.PI, GR + 0.25)} phase={1} color={[2.6, 3.2, 4.2]} size={0.2} /> : null}
				{pins > 0 ? [51.5, 48.9].map((la, i) => (
					<mesh key={i} position={rim(la * deg, GR + 0.05) as [number, number, number]} scale={pins}>
						<sphereGeometry args={[0.09, 16, 12]} />
						<meshBasicMaterial color={[4, 3.4, 1] as unknown as THREE.Color} toneMapped={false} />
					</mesh>
				)) : null}
			</group>
			{/* soft blue rim of atmosphere */}
			<mesh scale={GR * 1.03}>
				<sphereGeometry args={[1, 96, 64]} />
				<shaderMaterial
					transparent
					depthWrite={false}
					side={THREE.BackSide}
					blending={THREE.AdditiveBlending}
					vertexShader={`varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`}
					fragmentShader={`varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 4.0); gl_FragColor = vec4(vec3(0.3,0.55,1.0) * f * 2.8, 1.0); }`}
				/>
			</mesh>
		</>
	);
};

/* ------------------------------------------------------------------ cameras */

const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

// surface: standing at the edge, looking down into the shaft
const EDGE = move([0.15, 3.0, 1.7], [0.05, 2.7, 1.3], [0, -6, -1.4], [0, -8, -1.2], 60, 2.6);
// far side: rising out of the hole into daylight, then hanging at the top
const RISE = move([0, -5, 0.15], [0, 1.5, 0.2], [0, 8, 1.2], [0.3, 2.4, 6], 64, 2.0);
const HANG = move([0, 1.6, 0.25], [0, 1.75, 0.3], [0.3, 3.0, 4.5], [0.4, 3.2, 4.8], 58, 2.4);
const TIP = move([0, 1.8, 0.3], [0, 1.4, 0.2], [0.3, 3.2, 4.8], [0, -8, 0.4], 62, 1.8);
// globe
const G_WIDE = move([44, 16, 50], [38, 12, 44], [0.9, 3, 0], [0.9, 3, 0], 40, 2.6);
const G_TUNNEL = move([30, 10, 48], [34, 8, 42], [0, 3, 0], [0, 2.5, 0], 42, 2.4);
const G_JET = move([34, 20, 38], [30, 18, 36], [0, 3.5, 0], [0, 4, 0], 40, 2.4);
const G_CHORDS = move([14, -4, 54], [10, -2, 50], [0.9, 3, 0], [0.9, 3, 0], 42, 2.6);
const G_EUROPE = move([12, 10, 14], [10, 9, 11], [6.2, 7.8, 0], [6.4, 7.9, 0], 34, 2.2);
const G_ALL = move([18, 4, 52], [15, 3, 49], [0.9, 3, 0], [0.9, 3, 0], 42, 2.6);

/** Falling camera inside the shaft. y(lt) is depth (negative), look 'down' or 'up'. */
const fallCam = (y: number, look: 'down' | 'up', roll = 0, wob = 0): CamKey[] => {
	const ly = look === 'down' ? -10 : 10;
	return [{t: 0, pos: [0.15 * Math.sin(wob), y, 0.1 * Math.cos(wob)], look: [0.05, y + ly, 0.35], fov: 74, roll}];
};

/* ------------------------------------------------------------------ the reel */

export const Earth057: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['no air'],
		['youd fall'],
		['by the centre', 'by the center', 'by the'],
		['thirty times', '30 times'],
		['then gravity'],
		['now it'],
		['after'],
		['for a split', 'for a'],
		['heres the', 'here is', 'heres'],
		['dig a', 'dig'],
		['even london', 'london'],
		['and the trip', 'the trip'],
		['but with', 'but'],
		['drop back', 'drop'],
	]);
	const [aAir, aFall, aCentre, aJet, aFlip, aPull, aAfter, aStop, aWeird, aDig, aLondon, aTrip, aBut, aDrop] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;

	// depth through the fall (m below the surface, for the shaft shots): accelerates, then slows
	const fallY = (lt: number, v0: number, acc: number) => -(v0 * lt + 0.5 * acc * lt * lt);

	const shots: Shot[] = [
		// HOOK: at the edge of the shaft, looking down into the dark
		{start: 0, end: aAir, render: (lt) => (<><Preload /><Surface t={t} /><View t={lt} keys={EDGE} /></>), lens: () => ({focus: 3.2, bokeh: 3, range: 2.5})},
		// no air, no heat, just a perfect tunnel straight down: the cutaway Earth, the tunnel draws pole to pole
		{start: aAir, end: aFall, render: (lt) => (<><Preload /><Globe t={t} tunnel={smoother(clamp01((lt - 0.3) / 1.2))} /><View t={lt} keys={G_TUNNEL} /></>)},
		// you'd fall for nineteen minutes: first person, looking down, walls rushing up
		{start: aFall, end: mid(aFall, aCentre, 0.45), render: (lt) => {
			const y = fallY(lt, 6, 14);
			return (<><Preload /><Deep camY={y} heat={0} speed={6 + 14 * lt} sky={0.6} /><View t={lt} keys={fallCam(y, 'up', 0.0, lt)} /></>);
		}},
		{start: mid(aFall, aCentre, 0.45), end: aCentre, render: (lt) => {
			const y = fallY(lt + 1.5, 6, 18) - 40;
			return (<><Preload /><Deep camY={y} heat={0.12 * lt} speed={30 + 20 * lt} /><View t={lt} keys={fallCam(y, 'down', 0.12 * lt, lt * 3)} shake={kicks(lt, [0.1], 0.02)} /></>);
		}},
		// by the centre, eight kilometres a second: the walls glow with heat, streaks everywhere
		{start: aCentre, end: aJet, render: (lt) => {
			const y = -1000 - 120 * lt;
			return (<><Preload /><Deep camY={y} heat={0.55 + 0.25 * clamp01(lt / 2)} speed={120} /><View t={lt} keys={fallCam(y, 'down', 0.3 + 0.1 * lt, lt * 6)} shake={kicks(lt, [0.05, 0.6, 1.2], 0.025)} /></>);
		}},
		// thirty times faster than a jet: the cutaway, a slow jet on the surface vs you in the tunnel
		{start: aJet, end: aFlip, render: (lt, d) => {
			const p = clamp01(lt / Math.max(0.5, d));
			return (<><Preload /><Globe t={t} you={0.12 + 0.36 * p} jet={0.012 * p + 0.004} /><View t={lt} keys={G_JET} /></>);
		}},
		// then gravity flips: at the centre, the view rolls over
		{start: aFlip, end: aPull, render: (lt) => {
			const r = Math.PI * smoother(clamp01((lt - 0.15) / 0.7));
			const y = -2000 - 110 * lt;
			return (<><Preload /><Deep camY={y} heat={1} speed={110} /><View t={lt} keys={fallCam(y, 'down', r, lt * 6)} shake={kicks(lt, [0.2], 0.05)} /></>);
		}},
		// now it pulls you back: looking up the shaft, slowing, the far opening ahead
		{start: aPull, end: mid(aPull, aAfter, 0.55), render: (lt) => {
			const y = -3000 + 80 * lt - 12 * lt * lt;
			return (<><Preload /><Deep camY={y} heat={0.6 - 0.25 * lt} speed={80 - 24 * lt} /><View t={lt} keys={fallCam(y, 'up', 0.05, lt * 3)} /></>);
		}},
		{start: mid(aPull, aAfter, 0.55), end: aAfter, render: (lt) => {
			const y = -60 + 14 * lt - 2 * lt * lt;
			return (<><Preload /><Deep camY={y} heat={0} speed={14 - 4 * lt} sky={0.8 + 0.4 * lt} /><View t={lt} keys={fallCam(y, 'up', 0, lt)} /></>);
		}},
		// after thirty-eight minutes, you reach the far side: rising out into desert daylight
		{start: aAfter, end: aStop, render: (lt) => (<><Preload /><Surface side="far" t={t} /><View t={lt} keys={RISE} /></>), lens: () => ({focus: 6, bokeh: 1.5, range: 6})},
		// for a split second, you stop: hanging at the top, the dust frozen
		{start: aStop, end: aWeird, render: (lt) => (<><Preload /><Surface side="far" t={aStop} /><View t={lt * 0.5} keys={HANG} /></>), lens: () => ({focus: 5, bokeh: 2, range: 5})},
		// here's the weird part: back out to the cutaway
		{start: aWeird, end: aDig, render: (lt) => (<><Preload /><Globe t={t} tunnel={1} spin={0} /><View t={lt} keys={G_WIDE} /></>)},
		// dig a straight tunnel between any two places: chords appear, every faller moves together
		{start: aDig, end: aLondon, render: (lt) => {
			const g = (k: number) => smoother(clamp01((lt - 0.15 - 0.22 * k) / 0.5));
			const ph = clamp01((lt - 1.4) / 2.5);
			const chords: Chord[] = [
				{a: 80 * deg, b: 15 * deg, phase: ph, grow: g(0)},
				{a: -20 * deg, b: -82 * deg, phase: ph, grow: g(1)},
				{a: 70 * deg, b: -60 * deg, phase: ph, grow: g(2)},
				{a: 51.5 * deg, b: -15 * deg, phase: ph, grow: g(3)},
			];
			return (<><Preload /><Globe t={t} tunnel={1} you={ph} chords={chords} /><View t={lt} keys={G_CHORDS} /></>);
		}},
		// even London and Paris: a short chord just under Europe
		{start: aLondon, end: aTrip, render: (lt) => (<><Preload /><Globe t={t} tunnel={0} pins={smoother(clamp01(lt / 0.4))} chords={[{a: 51.5 * deg, b: 48.9 * deg, phase: clamp01((lt - 0.8) / 1.6), grow: smoother(clamp01((lt - 0.3) / 0.5)), size: 0.035}]} /><View t={lt} keys={G_EUROPE} /></>)},
		// and the trip still takes about forty minutes: everyone arrives at once
		{start: aTrip, end: aBut, render: (lt) => {
			const ph = clamp01(lt / 2.2);
			const chords: Chord[] = [
				{a: 80 * deg, b: 15 * deg, phase: ph, grow: 1},
				{a: -20 * deg, b: -82 * deg, phase: ph, grow: 1},
				{a: 70 * deg, b: -60 * deg, phase: ph, grow: 1},
				{a: 51.5 * deg, b: 48.9 * deg, phase: ph, grow: 1},
			];
			return (<><Preload /><Globe t={t} tunnel={1} you={ph} chords={chords} /><View t={lt} keys={G_ALL} /></>);
		}},
		// but with nobody there to grab you: hanging at the far edge, then tipping back down into the hole
		{start: aBut, end: aDrop, render: (lt) => (<><Preload /><Surface side="far" t={t} /><View t={lt} keys={HANG} /></>), lens: () => ({focus: 5, bokeh: 2, range: 5})},
		{start: aDrop, end: mid(aDrop, end, 0.5), render: (lt) => (<><Preload /><Surface side="far" t={t} /><View t={lt} keys={TIP} /></>), lens: () => ({focus: 3, bokeh: 2.5, range: 3})},
		// So... back at the edge where it began (matches the first frame: the loop)
		{start: mid(aDrop, end, 0.5), end: end + 3, render: (lt, d) => (<><Preload /><Surface t={t} /><View t={Math.max(0, lt - Math.max(0, d - 3 - 0.35))} keys={EDGE} /></>), lens: () => ({focus: 3.2, bokeh: 3, range: 2.5})},
	];

	const timer = (from: number, to: number, a: number, b: number) => {
		const m = interpolate(t, [a, b], [from, to], clamp);
		const mm = Math.floor(m), ss = Math.floor((m - mm) * 60);
		return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
	};

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.8, threshold: 0.78, saturation: 0, grain: 0.14, vignette: 0.7}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aCentre, hue: 25, seed: 3, strength: 0.16}, {at: aAfter, hue: 40, seed: 6, strength: 0.14}, {at: aWeird, hue: 210, seed: 9, strength: 0.12}]}
			sfx={[
				{at: aFall + 0.05, src: 'sfx/forceField_000.wav', volume: 0.06, dur: 1.4},
				{at: aCentre + 0.02, src: 'sfx/engineCircular_002.wav', volume: 0.05, dur: 1.6},
				{at: aFlip + 0.15, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.07, dur: 1.2},
				{at: aStop + 0.02, src: 'sfx/impactBell_heavy_001.wav', volume: 0.06, dur: 1.2},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.55) 0%, rgba(4,4,6,0.28) 22%, rgba(4,4,6,0) 38%)'}} />
					{/* a dark band behind the captions (and the titles) while the walls glow orange */}
					<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 700, opacity: t >= aCentre && t < aJet || t >= aFlip && t < aPull ? 1 : 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.4) 55%, rgba(0,0,0,0) 100%)'}} />
					<div style={{position: 'absolute', left: 0, right: 0, top: 1020, height: 360, opacity: t >= aCentre && t < aJet || t >= aFlip && t < aPull ? 1 : 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 35%, rgba(0,0,0,0.5) 65%, rgba(0,0,0,0) 100%)'}} />
					<Title kicker={variant === 'A' ? 'WARNING' : 'WHAT IF'} text={variant === 'A' ? 'Never jump in' : 'Falling forever'} at={0} until={aAir} size={130} />
					<Title kicker="NO AIR, NO HEAT" text="A perfect tunnel" at={aAir + 0.1} until={aFall} size={112} />
					<Readout label="FALLING" value={timer(0, 19, aFall, aCentre)} at={aFall + 0.2} until={aCentre} color={YELLOW} top={250} />
					<Readout label="SPEED" value="8KM/S" at={aCentre + 0.15} until={aJet} color="#ffffff" top={250} />
					<Callout text="YOU" x={445} y={1010} at={aJet + 0.3} until={aFlip} dx={-170} dy={-90} color={YELLOW} />
					<Title kicker="FASTER THAN A JET" text="30x" at={aJet + 0.1} until={aFlip} size={170} />
					<Title kicker="PAST THE CENTRE" text="Gravity flips" at={aFlip + 0.1} until={aPull} size={130} />
					<Readout label="FALLING" value={timer(19, 38.18, aPull, aAfter)} at={aPull + 0.15} until={aAfter + 0.9} color={YELLOW} top={250} />
					<Title kicker="38 MINUTES" text="The far side" at={aAfter + 0.9} until={aStop} size={124} />
					<Title kicker="FOR A SPLIT SECOND" text="You stop" at={aStop + 0.1} until={aWeird} size={150} />
					<Title kicker="NOW THE WEIRD PART" text="Any tunnel" at={aWeird + 0.1} until={aDig + 1.2} size={140} />
					<Title kicker="EVEN" text="London to Paris" at={aLondon + 0.1} until={aTrip} size={112} />
					<Title kicker="EVERY STRAIGHT TUNNEL" text="About 40 minutes" at={aTrip + 0.1} until={aBut} size={112} />
				</>
			}
		/>
	);
};
