/**
 * 022 your brain deletes your nose: cinematic-3d family. First-person view across a chess game by candlelight
 * (real Poly Haven chess set, brass candlesticks, mantel clock, cat statue, encyclopedias on a wooden table).
 * Your own nose is drawn where it really sits: a soft, out-of-focus blur at the inner edge of each eye's view.
 * 1 unit = 10 cm, so Poly Haven models sit at scale 10. Looped reel: the last shot matches the first.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Callout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {YELLOW, clamp} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {HdrLight, Model} from '../../three/assets';
import {Block, Contact} from '../r019/cabinet';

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

/* ------------------------------------------------------------------ the room */

const Candle: React.FC<{at: number[]; t: number; seed?: number}> = ({at, t, seed = 0}) => {
	const f = 1 + 0.08 * Math.sin(t * 13 + seed) + 0.05 * Math.sin(t * 23.7 + seed * 2);
	return (
		<group position={at as [number, number, number]}>
			<pointLight position={[0, 5.6, 0]} intensity={9 * f} distance={22} decay={1.6} color="#ffb36b" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.002} />
		</group>
	);
};

const Lamp: React.FC<{at: number[]; from: number[]; power: number; angle: number}> = ({at, from, power, angle}) => {
	const l = useMemo(() => {
		const s = new THREE.SpotLight('#ffd6a8', power, 0, angle, 0.9, 2);
		s.castShadow = true;
		s.shadow.mapSize.set(2048, 2048);
		s.shadow.radius = 10;
		s.shadow.bias = -0.0003;
		s.shadow.normalBias = 0.012;
		s.shadow.camera.near = 0.5;
		s.shadow.camera.far = 40;
		return s;
	}, [power, angle]);
	l.position.set(from[0], from[1], from[2]);
	l.target.position.set(at[0], at[1], at[2]);
	l.target.updateMatrixWorld();
	return <primitive object={l} />;
};

/** Candle flames on the Poly Haven candleholders (wick tops measured from the model, in its own metres). */
const WICKS = [[0.4, 0.835, 0], [0.235, 0.752, 0], [0.565, 0.752, 0], [0.31, 0.757, -0.15], [0.31, 0.757, 0.15], [0.49, 0.756, -0.15], [0.49, 0.756, 0.15], [-0.105, 0.383, 0], [0, 0.401, 0], [0.105, 0.383, 0], [-0.4, 0.366, 0]];
const Flames: React.FC<{t: number}> = ({t}) => (
	<>
		{WICKS.map((w, i) => {
			const f = 1 + 0.12 * Math.sin(t * 11 + i * 1.7) + 0.06 * Math.sin(t * 27.3 + i);
			return (
				<group key={i} position={[w[0], w[1] + 0.018 * f, w[2]]} rotation={[0, 0, 0.06 * Math.sin(t * 5 + i)]}>
					<mesh scale={[0.0055, 0.016 * f, 0.0055]}>
						<sphereGeometry args={[1, 16, 16]} />
						<meshBasicMaterial color={[9, 5, 1.6]} toneMapped={false} />
					</mesh>
					<mesh scale={[0.011, 0.026 * f, 0.011]} position={[0, 0.004, 0]}>
						<sphereGeometry args={[1, 16, 16]} />
						<meshBasicMaterial color={[3, 1.3, 0.3]} transparent opacity={0.35} toneMapped={false} depthWrite={false} />
					</mesh>
				</group>
			);
		})}
	</>
);

/** Loads the Moon texture with the room, so the Moons shot never waits on it mid-render (a chunk renders shots in
 * sequence, and a texture that suspends mid-chunk leaves the last frame on screen). */
const PreloadMoon: React.FC = () => {
	useLoader(THREE.TextureLoader, staticFile('assets/moon.jpg'));
	return null;
};

/** The chess table: board mid-game, two brass candlesticks with lit candles, clock, cat, books, desk lamp behind. */
const Room: React.FC<{t: number; power?: number; env?: number; candles?: boolean}> = ({t, power = 150, env = 0.24, candles = true}) => (
	<>
		<PreloadMoon />
		<HdrLight name="hdr_interior_warm" intensity={env} background blur={0.45} bgIntensity={0.05} rotation={2.6} clampMax={10} />
		<Block size={[60, 30, 0.6]} at={[0, 8, -16]} finish="plaster" color="#2a1c14" />
		<fog attach="fog" args={['#1c120c', 14, 42]} />
		<Block size={[14, 0.35, 2.4]} at={[-3, 3.2, -12]} grain="x" color="#4a3326" seed={2} />
		<Block size={[14, 0.35, 2.4]} at={[-3, 7.4, -12]} grain="x" color="#4a3326" seed={4} />
		{[-8.5, -5.2, -1.9, 1.4].map((x, i) => <Model key={i} name="book_set" position={[x, 3.38, -11.6]} rotation={[0, Math.PI / 2 + 0.03 * i, 0]} scale={11} tint={['#b98d6a', '#8a6a5a', '#a07a60', '#906050'][i]} />)}
		{[-7.2, -3.6, 0.2].map((x, i) => <Model key={'u' + i} name="book_set" position={[x, 7.58, -11.6]} rotation={[0, Math.PI / 2 - 0.03 * i, 0]} scale={11} tint={['#9a7a62', '#b98d6a', '#7a5a4a'][i]} />)}
		<Lamp at={[0, 0, 0]} from={[-3.2, 9, -2.2]} power={power} angle={0.5} />
		<directionalLight position={[5, 4, -6]} intensity={0.5} color="#8fb4ff" />
		<Block size={[26, 0.6, 13]} at={[0, -0.32, 3.0]} grain="x" r={0.06} tile={2.4} color="#5e4231" boost={0.85} seed={7} />
		<Model name="chess_set" position={[0, 0, 0]} rotation={[0, 0.06, 0]} scale={10} />
		<Contact at={[0, 0, 0]} w={6.6} d={6.6} o={0.7} />
		<Model name="brass_candle" position={[0.6, 0, -4.8]} rotation={[0, -0.4, 0]} scale={3.8} />
		{candles ? (
			<group position={[0.6, 0, -4.8]} rotation={[0, -0.4, 0]} scale={3.8}>
				<Flames t={t} />
			</group>
		) : null}
		{candles ? <Candle at={[0.6, -2.4, -4.6]} t={t} /> : null}
		<pointLight position={[-2, 6, -8]} intensity={22} distance={14} decay={1.5} color="#d17f45" />
		<Model name="mantel_clock" position={[4.3, 0.54, -2.9]} rotation={[0, -0.45, 0]} scale={10} />
		<Contact at={[4.3, 0, -2.9]} w={4} d={1.8} turn={-0.45} o={0.6} />
		<Model name="cat_statue" position={[5.4, 0, 1.2]} rotation={[0, -1.1, 0]} scale={10} />
		<Model name="book_set" position={[-7.4, 0, -1.4]} rotation={[0, 0.55, 0]} scale={10} tint="#b98d6a" />
	</>
);

/* ------------------------------------------------------------------ your nose (screen space) */

/** The nose as each eye sees it: a big, warm, out-of-focus shape entering from the inner edge of the view.
 * `l` and `r` are the opacities of the left-eye and right-eye images (0..1). */
export const Nose: React.FC<{l: number; r: number; soft?: number}> = ({l, r, soft = 1}) => {
	// The nose as the right eye sees it: the bridge rises from the inner corner of the eye (upper left) and widens
	// down to the tip and nostril (lower left), so it enters the frame as a tapering, curved wedge. Always defocused.
	const blob = (side: 'L' | 'R', o: number) => {
		if (o <= 0.001) return null;
		const id = 'n' + side;
		return (
			<svg key={side} width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: o, transform: side === 'L' ? undefined : 'scaleX(-1)'}}>
				<defs>
					<filter id={id + 'b'} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={34 * soft} /></filter>
					<filter id={id + 'c'} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={22 * soft} /></filter>
					<linearGradient id={id + 'g'} x1="0" y1="0" x2="1" y2="0.25">
						<stop offset="0" stopColor="#4a271d" />
						<stop offset="0.55" stopColor="#9a5a44" />
						<stop offset="0.85" stopColor="#d79a7c" />
						<stop offset="1" stopColor="#e9b495" />
					</linearGradient>
					<radialGradient id={id + 't'} cx="0.35" cy="0.5" r="0.6">
						<stop offset="0" stopColor="#2a130d" stopOpacity="0.85" />
						<stop offset="1" stopColor="#2a130d" stopOpacity="0" />
					</radialGradient>
				</defs>
				{/* the whole form, shadow side to the left */}
				<path d="M -120 620 C 40 640 150 860 220 1080 C 290 1290 360 1470 330 1660 C 300 1830 180 1960 -120 2000 Z" fill={`url(#${id}g)`} filter={`url(#${id}b)`} />
				{/* lit ridge along the bridge, catching the candles */}
				<path d="M 60 760 C 150 900 220 1080 270 1260 C 300 1380 312 1470 300 1560" stroke="#ffd2b4" strokeOpacity="0.55" strokeWidth="46" fill="none" strokeLinecap="round" filter={`url(#${id}c)`} />
				{/* the tip and nostril in shadow */}
				<ellipse cx="150" cy="1760" rx="230" ry="170" fill={`url(#${id}t)`} filter={`url(#${id}b)`} />
			</svg>
		);
	};
	return (
		<div style={{position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none'}}>
			{blob('L', l)}
			{blob('R', r)}
		</div>
	);
};

/** Eyelid: the top and bottom lids close to `p` (0 open, 1 shut). */
const Lids: React.FC<{p: number}> = ({p}) => {
	if (p <= 0.001) return null;
	const h = 980 * p;
	const lid = (top: boolean) => (
		<div style={{position: 'absolute', left: -200, right: -200, height: h + 260, [top ? 'top' : 'bottom']: -260, background: '#050403', borderRadius: top ? '0 0 50% 50% / 0 0 260px 260px' : '50% 50% 0 0 / 260px 260px 0 0', filter: 'blur(26px)'}} />
	);
	return (
		<div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
			{lid(true)}
			{lid(false)}
		</div>
	);
};

/** The blind spot: a dark hole in the view that the brain fills in (p 0 = open hole, 1 = filled). */
const Hole: React.FC<{p: number; o: number}> = ({p, o}) => {
	if (o <= 0.001) return null;
	const r = 230 * (1 - 0.35 * p);
	return (
		<div style={{position: 'absolute', left: 540 - r, top: 960 - r, width: 2 * r, height: 2 * r, borderRadius: '50%', opacity: o}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: '#020202', opacity: 1 - p, filter: 'blur(14px)'}} />
			<div style={{position: 'absolute', inset: -6, borderRadius: '50%', border: `4px solid ${YELLOW}`, opacity: 0.85 * (1 - p * 0.6), boxShadow: `0 0 30px ${YELLOW}66`}} />
		</div>
	);
};

/* ------------------------------------------------------------------ the two fields of view (top-down diagram) */

/** One eye's field of view as a glowing fan on the table, with the slice the nose blocks left dark. */
const Fan: React.FC<{at: number[]; grow: number; side: 1 | -1; cut: number}> = ({at, grow, side, cut}) => {
	const fade = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d')!, g = x.createRadialGradient(128, 128, 4, 128, 128, 128);
		g.addColorStop(0, '#fff');
		g.addColorStop(0.55, '#777');
		g.addColorStop(1, '#000');
		x.fillStyle = g;
		x.fillRect(0, 0, 256, 256);
		return new THREE.CanvasTexture(c);
	}, []);
	// angles: PI/2 points straight ahead (away from you); smaller angles point right. Each eye sees about 60 degrees
	// towards the nose and 100 degrees away from it; the nose takes the slice nearest the nasal edge (15%).
	const nasal = 1.05, temporal = 1.75, span = nasal + temporal, nose = span * 0.15;
	const start = side === 1 ? Math.PI / 2 - nasal : Math.PI / 2 - temporal;
	const noseStart = side === 1 ? start : start + span - nose;
	const r = 0.4 + 7.5 * grow;
	const lit = (a0: number, len: number, c: string, o: number, k: string) => (
		<mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[at[0], 0.03, at[2]]}>
			<ringGeometry args={[0.02, r, 64, 1, a0, len]} />
			<meshBasicMaterial color={c} alphaMap={fade} transparent opacity={o} depthWrite={false} blending={k === 'n' ? THREE.NormalBlending : THREE.AdditiveBlending} side={THREE.DoubleSide} />
		</mesh>
	);
	return (
		<group>
			{side === 1 ? lit(start + nose, span - nose, '#ffc77a', 0.2, 'a') : lit(start, span - nose, '#ffc77a', 0.2, 'a')}
			{lit(noseStart, nose, '#0b0604', 0.8 * cut, 'n')}
		</group>
	);
};

/* ------------------------------------------------------------------ ten full Moons */

/** A night sky of fixed stars far behind the Moons. */
const Stars: React.FC = () => {
	const geo = useMemo(() => {
		const n = 900, a = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) {
			const h = (k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;
			a[i * 3] = (h(1) - 0.5) * 160;
			a[i * 3 + 1] = (h(2) - 0.5) * 260;
			a[i * 3 + 2] = -60 - h(3) * 30;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(a, 3));
		return g;
	}, []);
	return (
		<points geometry={geo}>
			<pointsMaterial color="#fff2dc" size={0.22} sizeAttenuation transparent opacity={0.8} />
		</points>
	);
};

const Moons: React.FC<{t: number; n: number}> = ({t, n}) => {
	const tex = useLoader(THREE.TextureLoader, staticFile('assets/moon.jpg'));
	const map = useMemo(() => {
		const m = tex.clone();
		m.colorSpace = THREE.SRGBColorSpace;
		m.anisotropy = 8;
		m.needsUpdate = true;
		return m;
	}, [tex]);
	return (
		<group>
			{new Array(10).fill(0).map((_, i) => {
				const p = smoother(clamp01((n - i) / 1));
				return (
					<mesh key={i} position={[(i - 4.5) * 1.02 - 1.0, 0, 0]} rotation={[0.1 + 0.05 * Math.sin(i * 2.1), -1.4 + 0.35 * Math.sin(i * 1.3) + t * 0.05, 0]} scale={0.5 * (0.6 + 0.4 * p)} visible={p > 0.01}>
						<sphereGeometry args={[1, 64, 48]} />
						<meshStandardMaterial map={map} roughness={1} color={new THREE.Color(1, 1, 1).multiplyScalar(0.15 + 0.85 * p)} />
					</mesh>
				);
			})}
		</group>
	);
};

/** A measuring bracket under the row of Moons: the width of the blind spot. */
const Bracket: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at || t > until) return null;
	const p = smoother(clamp01((t - at) / 0.5)), o = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const x0 = 470 - 350 * p, x1 = 470 + 350 * p, y = 1060;
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: o}}>
			<line x1={x0} y1={y} x2={x1} y2={y} stroke={YELLOW} strokeWidth={3} />
			<line x1={x0} y1={y - 18} x2={x0} y2={y + 18} stroke={YELLOW} strokeWidth={3} />
			<line x1={x1} y1={y - 18} x2={x1} y2={y + 18} stroke={YELLOW} strokeWidth={3} />
			<text x={470} y={y + 66} textAnchor="middle" fill={YELLOW} opacity={p} style={{fontFamily: 'JetBrains Mono', fontWeight: 800, fontSize: 40, letterSpacing: 4}}>YOUR BLIND SPOT</text>
		</svg>
	);
};

/* ------------------------------------------------------------------ cameras */

/** Your own nose, modelled: a soft skin form just in front of the eye, at the inner (left) edge of the right eye's view.
 * It sits about 6 cm from the lens, far inside the depth of field, so it always renders as a warm, shaded blur. */
const NoseMesh: React.FC<{pos: number[]; look: number[]; o: number; t: number}> = ({pos, look, o, t}) => {
	const f = new THREE.Vector3(look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]).normalize();
	const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
	const u = new THREE.Vector3().crossVectors(r, f).normalize();
	const at = (x: number, y: number, z: number) => new THREE.Vector3(pos[0], pos[1], pos[2]).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z);
	const m = new THREE.Matrix4().makeBasis(r, u, f.clone().negate());
	const q = new THREE.Quaternion().setFromRotationMatrix(m);
	const c = at(-0.36, -0.28, 0.62), light = at(0.25, 0.35, 0.35);
	const flick = 1 + 0.06 * Math.sin(t * 12) + 0.04 * Math.sin(t * 25);
	if (o <= 0.01) return null;
	return (
		<>
			<group position={c} quaternion={q}>
				<mesh rotation={[0.25, 0.35, -0.42]} scale={[0.19, 0.46, 0.3]}>
					<sphereGeometry args={[1, 64, 48]} />
					<meshPhysicalMaterial color="#c98468" roughness={0.5} sheen={0.8} sheenColor="#ffc4a8" sheenRoughness={0.5} clearcoat={0.15} clearcoatRoughness={0.6} transparent opacity={o} />
				</mesh>
			</group>
			<pointLight position={light} intensity={0.9 * flick} distance={1.6} decay={2} color="#ffb070" />
		</>
	);
};
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]; nose?: number; gt?: number}> = ({t, keys, shake = [0, 0, 0], nose = 0, gt = 0}) => {
	const c = camPath(keys, t, 0.05);
	const p = c.pos.map((v, i) => v + shake[i]);
	return (
		<>
			<Cam t={t} pos={p} look={c.look} fov={c.fov} roll={c.roll} />
			<NoseMesh pos={p} look={c.look} o={nose} t={gt} />
		</>
	);
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0): CamKey[] => [{t: 0, pos: a, look: la, fov}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];
const track = (keys: CamKey[], sub: number[], bokeh: number, range: number) => (lt: number) => {
	const p = camPath(keys, lt, 0.05).pos;
	return {focus: Math.hypot(p[0] - sub[0], p[1] - sub[1], p[2] - sub[2]), bokeh, range};
};

// first-person: seated across the board, eyes about 45 cm above the table
const POV0 = move([0.0, 4.9, 8.6], [0.0, 4.7, 8.0], [0, 0.6, -0.6], [0, 0.55, -0.7], 46, 2.4);
const POV_R = move([0.6, 4.4, 6.8], [0.2, 4.3, 6.3], [0.9, 0.7, -1.0], [0.6, 0.6, -1.0], 44, 2.2, 0.0);
const CLOCK = move([2.6, 1.9, 1.2], [2.9, 1.7, 0.4], [4.2, 1.2, -2.9], [4.25, 1.15, -2.9], 34, 2.2, 0.03);
const TOP = move([0.0, 16.0, 8.6], [0.0, 17.5, 8.3], [0, 0, 2.4], [0, 0, 2.2], 50, 2.4);
const PUSH = move([0.0, 4.4, 6.8], [-0.6, 4.2, 5.4], [-2.0, 1.6, -1.6], [-3.4, 3.0, -2.6], 42, 2.4);
const STARE = move([-0.2, 5.0, 6.4], [-0.15, 4.8, 5.8], [0.15, 0.4, -0.9], [0.15, 0.4, -0.95], 40, 2.4);
const WIDE = move([9.5, 6.5, 10.5], [8.6, 5.9, 9.6], [0, 1.0, 0], [0, 1.0, 0], 38, 2.6, 0.03);
const NEAR = move([0.3, 4.3, 5.4], [0.25, 4.1, 5.0], [0.15, 0.6, -0.9], [0.15, 0.55, -0.95], 38, 2.4);
const PAN = move([0.0, 4.4, 6.6], [0.0, 4.4, 6.6], [-4.6, 2.6, -2.6], [4.3, 1.4, -2.9], 46, 2.6);
const CLEAN = move([0.3, 4.5, 7.0], [0.0, 4.4, 6.6], [0.3, 0.6, -0.6], [0.0, 0.6, -0.7], 44, 2.4);
const SKY = move([0.0, 0.3, 49], [0.0, 0.2, 47], [0, 0, 0], [0, 0, 0], 32, 2.6);

/* ------------------------------------------------------------------ the reel */

export const Nose022: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['its right there', 'its right'],
		['every second'],
		['each eye loses', 'each eye'],
		['try it'],
		['close one'],
		['and stare'],
		['that pale'],
		['thats your'],
		['so why'],
		['its too'],
		['and it never'],
		['vision scientist'],
		['so it quietly', 'quietly'],
		['it even'],
		['nearly'],
		['and now'],
		['you probably'],
		['stop thinking'],
	]);
	const [aThere, aSecond, aBlocks, aTry, aClose, aStare, aPale, aYour, aWhy, aToo, aNever, aBrain, aEdits, aEven, aNearly, aNow, aProb, aStop] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;

	// nose opacity over the whole reel (global time): starts visible, is "deleted" in the hook, comes back at the end
	const START = 0.7;
	const both = (x: number) => ({l: x, r: x});
	const left = (x: number) => ({l: x, r: 0});
	const noseAt = (tt: number): {l: number; r: number} => {
		if (tt < aThere) return left(interpolate(tt, [0, 0.5, Math.max(0.9, aThere - 0.3)], [START, START, 0], clamp));
		if (tt < aSecond) return both(interpolate(tt, [aThere, aThere + 0.5], [0, 0.38], clamp));
		if (tt < aBlocks) return {l: 0.3, r: 0};
		if (tt < aClose) return both(0);
		if (tt < aStare) return {l: interpolate(tt, [aClose + 0.6, aClose + 1.0], [0, 0.85], clamp), r: 0};
		if (tt < aWhy) return {l: 0.85, r: 0};
		if (tt < aToo) return both(0);
		if (tt < aNever) return {l: interpolate(tt, [aToo, aToo + 0.3], [0, 0.8], clamp), r: 0};
		if (tt < aBrain) return {l: 0.75, r: 0};
		if (tt < aEdits) return {l: interpolate(tt, [aBrain + 0.2, aEdits], [0.75, 0], clamp), r: 0};
		if (tt < aNow) return both(0);
		if (tt < aProb) return left(interpolate(tt, [aNow, aProb], [0, 0.35], clamp));
		if (tt < aStop) return left(interpolate(tt, [aProb, aProb + 0.6], [0.35, 0.62], clamp));
		return left(interpolate(tt, [aStop, end], [0.62, START], clamp));
	};
	const nose = noseAt(t);
	const lids = t >= aClose && t < aStare ? Math.sin(Math.PI * clamp01((t - aClose) / 0.75)) * 0.92 : 0;

	const shots: Shot[] = [
		// HOOK: your view across the board; your nose is there, then the brain wipes it out
		{start: 0, end: aThere, render: (lt) => (<><Room t={t} /><View t={lt} keys={POV0} /></>), lens: track(POV0, [0, 0.8, 0], 5, 1.6)},
		// it's right there, in the corner of both eyes
		{start: aThere, end: aSecond, render: (lt) => (<><Room t={t} /><View t={lt} keys={POV_R} /></>), lens: track(POV_R, [0.6, 0.8, -0.6], 5, 1.6)},
		// every second you're awake: the clock ticking
		{start: aSecond, end: aBlocks, render: (lt) => (<><Room t={t} power={130} /><View t={lt} keys={CLOCK} shake={kicks(lt, [0.5, 1.5], 0.004)} /></>), lens: track(CLOCK, [4.3, 1.2, -2.9], 4, 0.9)},
		// 15% of each eye's view: two fields of view drawn on the table from above
		{
			start: aBlocks,
			end: aTry,
			render: (lt, d) => {
				const g = smoother(clamp01(lt / 0.8)), cut = smoother(clamp01((lt - 0.7) / 0.5));
				return (
					<>
						<Room t={t} power={110} env={0.2} />
						<Fan at={[-0.35, 0, 5.6]} grow={g} side={1} cut={cut} />
						<Fan at={[0.35, 0, 5.6]} grow={g} side={-1} cut={cut} />
						<View t={lt} keys={TOP} />
					</>
				);
			},
		},
		// try it: push in toward the candle
		{start: aTry, end: aClose, render: (lt) => (<><Room t={t} /><View t={lt} keys={PUSH} /></>), lens: track(PUSH, [-4.6, 4.5, -2.6], 4.5, 2.0)},
		// close one eye (the lids blink shut, then one eye opens on the nose)
		{start: aClose, end: aStare, render: (lt) => (<><Room t={t} /><View t={lt} keys={STARE} /></>), lens: track(STARE, [0.15, 1.2, -0.4], 6, 1.2)},
		// and stare straight ahead: locked on the white king
		{start: aStare, end: aPale, render: (lt) => (<><Room t={t} /><View t={lt} keys={STARE} /></>), lens: track(STARE, [0.15, 1.2, -0.4], 6, 1.2)},
		{start: aPale, end: aYour, render: (lt) => (<><Room t={t} /><View t={lt} keys={NEAR} /></>), lens: track(NEAR, [0.15, 1.2, -0.4], 6.5, 1.0)},
		{start: aYour, end: aWhy, render: (lt) => (<><Room t={t} /><View t={lt} keys={NEAR} shake={kicks(lt, [0.15], 0.01)} /></>), lens: track(NEAR, [0.15, 1.2, -0.4], 6.5, 1.0)},
		// so why don't you see it all day? the whole table from outside
		{start: aWhy, end: aToo, render: (lt) => (<><Room t={t} /><View t={lt} keys={WIDE} /></>), lens: track(WIDE, [0, 1, 0], 2.2, 3)},
		// too close to focus: a soft, skin-toned blur right in front of the lens, the king sharp behind
		{
			start: aToo,
			end: aNever,
			render: (lt) => (
				<>
					<Room t={t} />
					<View t={lt} keys={NEAR} />
				</>
			),
			lens: track(NEAR, [0.15, 1.2, -0.4], 6.5, 1.0),
		},
		// and it never moves: the view pans across the room, the nose stays put
		{start: aNever, end: aBrain, render: (lt) => (<><Room t={t} /><View t={lt} keys={PAN} /></>), lens: track(PAN, [0, 1, -1], 4.5, 2.2)},
		// so your brain treats it as not part of the world, and edits it out
		{start: aBrain, end: (aBrain + aEdits) / 2, render: (lt) => (<><Room t={t} /><View t={lt} keys={CLEAN} /></>), lens: track(CLEAN, [0, 0.8, 0], 5, 1.6)},
		{start: (aBrain + aEdits) / 2, end: aEdits, render: (lt) => (<><Room t={t} power={140} /><View t={lt} keys={CLOCK} /></>), lens: track(CLOCK, [4.3, 1.2, -2.9], 4, 0.9)},
		{start: aEdits, end: aEven, render: (lt) => (<><Room t={t} power={170} /><View t={lt} keys={POV_R} shake={kicks(lt, [0.1], 0.008)} /></>), lens: track(POV_R, [0.6, 0.8, -0.6], 5, 1.6)},
		// it even fills in a hole in each eye
		{start: aEven, end: aNearly, render: (lt) => (<><Room t={t} /><View t={lt} keys={STARE} /></>), lens: track(STARE, [0.15, 1.2, -0.4], 6, 1.2)},
		// nearly ten full Moons wide
		{
			start: aNearly,
			end: aNow,
			render: (lt, d) => (
				<>
					<Stars />
					<directionalLight position={[-1.5, 0.8, 10]} intensity={3.0} color="#fff3e0" />
					<Moons t={lt} n={interpolate(lt, [0.0, Math.max(0.6, d * 0.45)], [2, 10.5], clamp)} />
					<View t={lt} keys={SKY} />
				</>
			),
		},
		// and right now, because you're thinking about it...
		{start: aNow, end: aProb, render: (lt) => (<><Room t={t} /><View t={lt} keys={POV_R} /></>), lens: track(POV_R, [0.6, 0.8, -0.6], 5, 1.6)},
		{start: aProb, end: aStop, render: (lt) => (<><Room t={t} /><View t={lt} keys={STARE} shake={kicks(lt, [0.3], 0.008)} /></>), lens: track(STARE, [0.15, 1.2, -0.4], 6, 1.2)},
		// stop thinking about it, and... (back to the opening frame: the loop)
		{start: aStop, end: end + 3, render: (lt, d) => (<><Room t={t} /><View t={Math.max(0, lt - Math.max(0, d - 3 - 0.35))} keys={POV0} /></>), lens: track(POV0, [0, 0.8, 0], 5, 1.6)},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.7, threshold: 0.8, saturation: 0, grain: 0.12, vignette: 0.62}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aWhy, hue: 25, seed: 4, strength: 0.16}, {at: aNearly, hue: 210, seed: 8, strength: 0.14}, {at: aNow, hue: 30, seed: 2, strength: 0.14}]}
			sfx={[
				{at: aSecond + 0.45, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.05, dur: 0.4},
				{at: aEdits + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.08, dur: 1.2},
			]}
			overlays={
				<>
					<Nose l={nose.l} r={nose.r} soft={t >= aToo && t < aNever ? 1 - 0.3 * Math.abs(Math.sin((t - aToo) * 3.2)) : 1} />
					<Hole p={smoother(clamp01((t - aEven - 0.8) / 0.7))} o={t >= aEven && t < aNearly ? interpolate(t, [aEven, aEven + 0.25], [0, 1], clamp) : 0} />
					<Lids p={lids} />
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,5,4,0.55) 0%, rgba(6,5,4,0.3) 22%, rgba(6,5,4,0) 38%)'}} />
					<Title kicker={variant === 'A' ? 'RIGHT NOW' : 'LOOK CLOSER'} text="Your nose, deleted" at={0} until={aThere} size={116} />
					<Title kicker="ALWAYS THERE" text="Both eyes" at={aThere + 0.1} until={aSecond} size={140} />
					<Callout text="YOUR NOSE" x={250} y={1250} at={aThere + 0.45} until={aSecond} dx={150} dy={-170} color={YELLOW} />
					<Title kicker="EVERY SECOND" text="All day long" at={aSecond + 0.1} until={aBlocks} size={130} />
					<Callout text="YOUR NOSE" x={300} y={1185} at={aBlocks + 1.0} until={aTry} dx={262} dy={0} color={YELLOW} />
					<Title kicker="THE NOSE BLOCKS" text="15% each" at={aBlocks + 0.1} until={aTry} size={130} />
					<Title kicker="TRY IT" text="Close one eye" at={aTry + 0.1} until={aPale} size={124} />
					<Title kicker="THAT BLUR?" text="Your nose" at={aYour + 0.05} until={aWhy} size={150} />
					<Title kicker="SO WHY" text="Not all day?" at={aWhy + 0.1} until={aToo} size={140} />
					<Title kicker="TOO CLOSE" text="Can't focus" at={aToo + 0.1} until={aNever} size={140} />
					<Title kicker="NEVER MOVES" text="Always the same" at={aNever + 0.1} until={aBrain} size={120} />
					<Title kicker="VISION SCIENTIST M. WEBSTER" text="Body, cancelled" at={aBrain + 0.1} until={aEdits} size={130} />
					<Title kicker="YOUR BRAIN" text="Edited out" at={aEdits + 0.05} until={aEven} size={150} />
					<Title kicker="BLIND SPOT" text="A hole in each eye" at={aEven + 0.1} until={aNearly} size={112} />
					<Bracket at={aNearly + 0.5} until={aNow} />
					<Title kicker="ABOUT 5° WIDE" text="Nearly 10 Moons" at={aNearly + 0.1} until={aNow} size={124} />
					<Title kicker="NOW YOU SEE IT" text="Can't unsee it" at={aProb + 0.1} until={aStop} size={130} />
				</>
			}
		/>
	);
};
