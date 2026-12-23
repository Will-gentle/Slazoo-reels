/**
 * 047 The animal that survived space (tardigrade). macro-material family, looped, wild card.
 * One fixed subject (research gene, 21 Dec 2026): the same tardigrade stays in the centre of frame while its world
 * changes around it: open space over Earth, a millimetre ruler, ice, a red-hot plate, dry cracked mud, the FOTON-M3
 * capsule in orbit, a lab dish, a dark studio, and back to space where a floating drop of water wakes it (loop).
 * Real assets: Poly Haven HDRIs, ambientCG materials (leather skin, snow, mud, brushed metal, frosted glass),
 * Solar System Scope Earth maps. Running counters: temperature, years without water, days in vacuum.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, pop, smoother, type CamKey} from '../../lib/motion';
import {YELLOW} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Earth, Stars, useTex} from '../../three/bodies';
import {Tardigrade} from './tardigrade';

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

const HDRS = ['hdr_night', 'hdr_studio', 'hdr_tundra', 'hdr_desert_sun', 'hdr_industrial', 'hdr_lab'];
/** Loads every texture and HDR up front so nothing suspends mid-chunk on CI (lesson from 022). */
const Preload: React.FC = () => {
	usePBR('acg_leather', [9, 5]);
	usePBR('acg_snow', 6);
	usePBR('acg_ground_mud', 5);
	usePBR('acg_metal_brushed', 3);
	usePBR('acg_glass_frosted', 2);
	usePBR('acg_plastic', [8, 1]);
	useTex('earth_day.jpg');
	useTex('earth_night.jpg');
	useTex('earth_clouds.jpg', false);
	useLoader(HDRLoader, HDRS.map((h) => staticFile(`assets/${h}.hdr`)), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/* ------------------------------------------------------------------ worlds */

const SUN = new THREE.Vector3(0.45, 0.75, 0.5).normalize();
/** Open space: stars, the Earth's curve below, hard sunlight. */
const Space: React.FC<{t: number; spin?: number; env?: string; envI?: number}> = ({t, spin = 0, env = 'hdr_night', envI = 0.25}) => (
	<>
		<Stars t={t} count={5000} radius={400} brightness={0.8} />
		<Earth radius={120} position={[-30, -150, -150]} tilt={0.3} sunDir={SUN} lit={1} city={0.6} frost={0} spin={1.9 + spin + t * 0.004} t={t * 6} spec={0.6} />
		<HdrLight name={env} intensity={envI} />
		<KeyLight position={SUN.clone().multiplyScalar(10).toArray()} intensity={2.8} color="#ffe2c0" size={3} />
		<KeyLight position={[-3, -4, -4]} intensity={1.5} color="#8fb6ff" size={6} />
	</>
);

/** A floor of a real material, plus HDR light and a key. */
const Floor: React.FC<{name: string; repeat: number; color?: string; rough?: number; metal?: boolean; emissive?: string; emi?: number; size?: number; y?: number}> = ({name, repeat, color = '#ffffff', rough, metal, emissive = '#000000', emi = 0, size = 60, y = -0.62}) => {
	const m = usePBR(name, repeat);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
			<planeGeometry args={[size, size, 1, 1]} />
			<meshStandardMaterial {...m} color={color} roughness={rough ?? 1} metalness={metal ? 1 : 0} emissive={emissive} emissiveIntensity={emi} />
		</mesh>
	);
};

/** A millimetre ruler: frosted-plastic bar with real millimetre ticks (1 mm = 2 units = one tardigrade). */
const Ruler: React.FC = () => {
	const glass = usePBR('acg_plastic', [8, 1]);
	return (
		<group position={[0, -0.62, 0]}>
			<mesh position={[0, -0.25, -28.4]} receiveShadow>
				<boxGeometry args={[80, 0.5, 60]} />
				<meshStandardMaterial {...glass} color="#f4e7b8" roughness={0.6} />
			</mesh>
			{new Array(31).fill(0).map((_, i) => {
				const x = (i - 15) * 2;
				const big = i % 5 === 0;
				return (
					<mesh key={i} position={[x - 1, 0.005, 1.6 - (big ? 1.1 : 0.6)]}>
						<boxGeometry args={[0.1, 0.01, big ? 2.2 : 1.2]} />
						<meshBasicMaterial color="#141414" />
					</mesh>
				);
			})}
		</group>
	);
};

/** Ice crystals growing on the floor around it. */
const Frost: React.FC<{p: number; t: number}> = ({p, t}) => {
	const pts = useMemo(() => new Array(70).fill(0).map((_, i) => ({x: (hash(i, 1) - 0.5) * 9, z: (hash(i, 2) - 0.5) * 7 - 0.5, s: 0.15 + hash(i, 3) * 0.45, r: hash(i, 4) * 6.28, d: hash(i, 5)})), []);
	return (
		<>
			{pts.map((c, i) => {
				const g = smoother(clamp01(p * 1.6 - c.d * 0.6));
				if (g < 0.01 || Math.hypot(c.x, c.z) < 1.4 || c.z > 1.2) return null;
				return (
					<mesh key={i} position={[c.x, -0.62 + c.s * g * 0.5, c.z]} rotation={[0.3 * Math.sin(c.r), c.r, 0.25 * Math.cos(c.r)]} scale={[c.s * g * 0.35, c.s * g, c.s * g * 0.35]}>
						<icosahedronGeometry args={[0.6, 0]} />
						<meshPhysicalMaterial color="#d6eaff" roughness={0.18} transmission={0.75} thickness={0.8} ior={1.31} clearcoat={1} flatShading />
					</mesh>
				);
			})}
			{new Array(160).fill(0).map((_, i) => {
				const y = 4 - ((hash(i, 7) * 4 + t * (0.25 + hash(i, 8) * 0.3)) % 5);
				return (
					<mesh key={`s${i}`} position={[(hash(i, 9) - 0.5) * 10, y, (hash(i, 6) - 0.5) * 8]}>
						<sphereGeometry args={[0.012 + 0.014 * hash(i, 5), 12, 8]} />
						<meshBasicMaterial color="#e8f2ff" transparent opacity={0.55} />
					</mesh>
				);
			})}
		</>
	);
};

/** Heat: shimmering bubbles and embers rising off a glowing plate. */
const Embers: React.FC<{t: number; p: number}> = ({t, p}) => (
	<>
		{new Array(140).fill(0).map((_, i) => {
			const s = (hash(i, 1) + t * (0.18 + hash(i, 2) * 0.25)) % 1;
			const r = 0.8 + hash(i, 3) * 4.5;
			const a = hash(i, 4) * 6.28;
			const ember = hash(i, 6) > 0.7;
			return (
				<mesh key={i} position={[Math.cos(a) * r, -0.5 + s * 4, Math.sin(a) * r - 0.6]}>
					<sphereGeometry args={[ember ? 0.022 : 0.05 + 0.06 * hash(i, 5), 8, 6]} />
					{ember ? <meshBasicMaterial color={[4, 1.4, 0.4] as unknown as THREE.Color} toneMapped={false} transparent opacity={(1 - s) * p} />
						: <meshPhysicalMaterial color="#ffd0a0" roughness={0.05} transparent opacity={0.35 * (1 - s) * p} clearcoat={1} />}
				</mesh>
			);
		})}
	</>
);

/** FOTON-M3 style capsule: spherical return capsule + service module, brushed metal, an open exposure tray. */
const Capsule: React.FC<{position: number[]; rotation?: number[]; scale?: number}> = ({position, rotation = [0, 0, 0], scale = 1}) => {
	const metal = usePBR('acg_metal_brushed', 3);
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={scale}>
			<mesh castShadow>
				<sphereGeometry args={[1.1, 48, 32]} />
				<meshStandardMaterial {...metal} color="#efe7d2" metalness={0.25} roughness={0.45} />
			</mesh>
			<mesh position={[-1.7, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
				<cylinderGeometry args={[0.95, 0.95, 1.6, 40]} />
				<meshStandardMaterial color="#d8d0bc" roughness={0.55} metalness={0.3} />
			</mesh>
			<mesh position={[-2.65, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
				<cylinderGeometry args={[0.7, 0.95, 0.35, 40]} />
				<meshStandardMaterial {...metal} color="#9aa0a8" metalness={1} roughness={0.4} />
			</mesh>
			{/* the open exposure tray on top */}
			<mesh position={[0.2, 1.08, 0]}>
				<cylinderGeometry args={[0.35, 0.35, 0.12, 32]} />
				<meshStandardMaterial {...metal} color="#e8e8e8" metalness={1} roughness={0.25} />
			</mesh>
			<mesh position={[-0.15, 1.3, 0]} rotation={[0, 0, 1.1]}>
				<cylinderGeometry args={[0.35, 0.35, 0.05, 32]} />
				<meshStandardMaterial {...metal} color="#e8e8e8" metalness={1} roughness={0.25} />
			</mesh>
		</group>
	);
};

/** The open tray close up: a few dozen dry tuns on metal, in the vacuum. `alive` revives the shaded half. */
const Tray: React.FC<{t: number; shade?: number; alive?: number}> = ({t, shade = 0, alive = 0}) => {
	const metal = usePBR('acg_metal_brushed', 2);
	const pts = useMemo(() => new Array(16).fill(0).map((_, i) => ({x: (hash(i, 1) - 0.5) * 8, z: (hash(i, 2) - 0.5) * 4, r: hash(i, 3) * 6.28})).filter((p) => Math.hypot(p.x, p.z) > 1.7), []);
	return (
		<group>
			<mesh position={[0, -0.75, 0]} receiveShadow>
				<cylinderGeometry args={[6, 6, 0.25, 64]} />
				<meshStandardMaterial {...metal} color="#b8bcc2" metalness={0.55} roughness={0.42} />
			</mesh>
			{shade > 0 && (
				<mesh position={[0, -0.6, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
					<circleGeometry args={[6, 64, 0, Math.PI]} />
					<meshBasicMaterial color="#02040a" transparent opacity={0.6 * shade} depthWrite={false} />
				</mesh>
			)}
			{pts.map((p, i) => {
				const shaded = p.x < 0;
				const a = shaded ? smoother(clamp01(alive * 1.8 - hash(i, 5) * 0.8)) : 0;
				return <Tardigrade key={i} position={[p.x, -0.4, p.z]} rotation={[0, p.r, 0]} scale={0.6} tun={1 - a} walk={t + i} />;
			})}
		</group>
	);
};

/** A tardigrade egg: a round shell covered in little cones (real eggs are ornamented like this). */
const Egg: React.FC<{position: number[]; s: number; crack?: number}> = ({position, s, crack = 0}) => {
	const spikes = useMemo(() => new Array(60).fill(0).map((_, i) => {
		const y = 1 - (2 * (i + 0.5)) / 60, r = Math.sqrt(1 - y * y), a = i * 2.39996;
		return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
	}), []);
	return (
		<group position={position as [number, number, number]} scale={s}>
			<mesh castShadow>
				<sphereGeometry args={[1, 32, 24]} />
				<meshPhysicalMaterial color="#efe2c4" roughness={0.45} sheen={1} sheenColor="#fff" transmission={0.25} thickness={1} />
			</mesh>
			{spikes.map((v, i) => (
				<mesh key={i} position={v.clone().multiplyScalar(1.0).toArray() as [number, number, number]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)} scale={1 - crack * 0.3}>
					<coneGeometry args={[0.09, 0.22, 8]} />
					<meshPhysicalMaterial color="#e6d6b4" roughness={0.5} />
				</mesh>
			))}
		</group>
	);
};

/** A floating sphere of water in zero gravity, wobbling: clear refracting body + a bright fresnel rim so it reads on black. */
const rimMat = () => new THREE.ShaderMaterial({
	uniforms: {uO: {value: 1}},
	vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
	fragmentShader: `varying vec3 vN; varying vec3 vW; uniform float uO; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 3.0); gl_FragColor = vec4(vec3(0.75,0.9,1.0) * f * 1.6 * uO, 1.0); }`,
	blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
});
const WaterBlob: React.FC<{position: number[]; r: number; t: number; o?: number}> = ({position, r, t, o = 1}) => {
	const rim = useMemo(rimMat, []);
	rim.uniforms.uO.value = o;
	const sc: [number, number, number] = [r * (1 + 0.05 * Math.sin(t * 7)), r * (1 + 0.05 * Math.cos(t * 6.3)), r * (1 - 0.04 * Math.sin(t * 5.1))];
	if (o < 0.01) return null;
	return (
		<group position={position as [number, number, number]} scale={sc}>
			<mesh>
				<sphereGeometry args={[1, 64, 48]} />
				<meshPhysicalMaterial color="#dff2ff" roughness={0.02} transmission={1} thickness={1.4} ior={1.33} transparent opacity={o} clearcoat={1} envMapIntensity={1.4} />
			</mesh>
			<mesh material={rim}>
				<sphereGeometry args={[1.005, 48, 32]} />
			</mesh>
		</group>
	);
};

/* ------------------------------------------------------------------ cameras */

type V = number[];
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: V, b: V, la: V, lb: V, fov: number, dur = 2.2, roll = 0, roll0 = 0, fov0 = fov): CamKey[] => [{t: 0, pos: a, look: la, fov: fov0, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const L0: V = [0, 0.05, 0];
const LS: V = [0.15, 0.12, 0]; // space shots: subject sits higher and left, clear of captions and the right UI strip
const HOOK_A: V = [5.9, 1.8, 7.7], HOOK_B: V = [4.9, 1.4, 6.6];
const C_HOOK = move(HOOK_A, HOOK_B, LS, LS, 34, 3.6, 0.03, 0);
const C_RULER = move([-0.9, 9.5, 7.2], [0.5, 8.8, 6.6], [-0.1, -0.6, -0.9], [0.2, -0.6, -0.9], 34, 2.6);
const C_ICE = move([-6.20, 1.16, 6.59], [-5.04, 0.78, 5.42], L0, L0, 36, 2.6, -0.03);
const C_HOT = move([5.27, 0.46, 4.96], [4.34, 0.39, 4.03], L0, L0, 36, 2.4, 0.04);
const C_DRY = move([0.78, 3.41, 7.13], [0.46, 2.33, 5.27], L0, L0, 34, 3.2);
const C_ORBIT = move([6, 2.5, 9], [4.5, 1.8, 7], [0, 0, 0], [0, 0.2, 0], 34, 3.2, 0.04);
const C_TRAY = move([1.0, 6.5, 9.5], [0.5, 5.2, 8.2], [0, -0.6, 0], [0, -0.6, 0], 40, 2.6, -0.03);
const C_EGGS = move([-0.5, 1.8, 6.2], [0.0, 1.5, 5.4], [0.7, -0.1, 0], [0.8, -0.1, 0], 34, 2.4);
const C_TWIST = move([0.00, 0.62, 8.53], [0.00, 0.46, 6.51], L0, L0, 30, 2.4);
const C_TUN = move([-3.41, 2.17, 4.65], [-2.48, 1.40, 3.56], L0, L0, 34, 3.6, 0.03);
const outKeys = (d: number): CamKey[] => [{t: 0, pos: [-1.2, 0.9, 4.2], look: LS, fov: 36, roll: -0.02}, {t: 0.02, pos: HOOK_A, look: LS, fov: 34, dur: Math.max(0.6, d - 0.06), roll: 0}];

/* ------------------------------------------------------------------ the reel */

export const Bear047: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const fps = useVideoConfig().fps;
	const t = useCurrentFrame() / fps;
	const raw = anchors(words, [
		['its a tardigrade', 'it is a tardigrade', 'tardigrade'],
		['about one', 'one millimetre', 'millimetre'],
		['freeze it', 'freeze'],
		['it lives', 'lives'],
		['heat it', 'heat'],
		['dry it out', 'dry it', 'dry'],
		['nope', 'still alive'],
		['so in', 'two thousand', '2007'],
		['satellite', 'to a satellite', 'strapped'],
		['ten days', '10 days', 'open vacuum'],
		['the ones', 'kept out', 'sunlight'],
		['and some', 'some even', 'laid eggs'],
		['heres the twist', 'here is the twist', 'twist'],
		['their trick', 'trick'],
		['they dry up', 'dry up'],
		['and they wait', 'they wait', 'wait'],
		['one drop', 'drop of water', 'drop'],
	]);
	const [aIts, aMm, aFreeze, aLives, aHeat, aDry, aNope, aSo, aStrap, aTen, aOnes, aEggs, aTwist, , aDryUp, aWait, aDrop] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;
	const SHARP = () => ({focus: 60, bokeh: 0.02, range: 4000});
	const macro = (focus: number, bokeh = 1.6, range = 1.6) => () => ({focus, bokeh, range});

	const shots: Shot[] = [
		// HOOK: the tardigrade drifting in open space over the Earth
		{start: 0, end: aIts, render: (lt) => (<><Preload /><Space t={t} /><Tardigrade walk={t * 0.6} rotation={[0.1, -0.35, 0.05]} /><View t={lt} keys={C_HOOK} /></>), lens: macro(5.2, 1.2, 2.5)},
		// it's a tardigrade, about 1 mm long: walking along a millimetre ruler
		{start: aIts, end: aFreeze, render: (lt) => (<><Preload /><HdrLight name="hdr_studio" intensity={0.45} background="#0e0d0c" /><KeyLight position={[3, 6, 3]} intensity={2.2} size={4} /><KeyLight position={[-5, 2, -4]} intensity={1.5} color="#bcd4ff" size={5} /><Ruler /><Tardigrade position={[-0.25 + lt * 0.12, 0, 0.3]} walk={t * 0.9} /><View t={lt} keys={C_RULER} /></>), lens: macro(12, 1.2, 4)},
		// freeze it to minus 272: frost and ice crystals grow, blue light
		{start: aFreeze, end: aHeat, render: (lt, d) => (<><Preload /><HdrLight name="hdr_tundra" intensity={0.35} background="#06101c" /><KeyLight position={[-3, 5, 2]} intensity={2.6} color="#bfdcff" size={5} /><KeyLight position={[4, 1, -4]} intensity={2.2} color="#6fa8ff" size={4} /><Floor name="acg_snow" repeat={6} color="#9fb4cf" /><Frost p={clamp01(lt / (d * 0.7))} t={t} /><Tardigrade walk={t * 0.4 * (1 - clamp01(lt / d))} tint="#c4a88e" /><View t={lt} keys={C_ICE} shake={kicks(lt, [aLives - aFreeze], 0.02)} /></>), lens: macro(8.2, 2.0, 2.2)},
		// heat it past boiling, to 150: a glowing plate, embers, orange light
		{start: aHeat, end: aDry, render: (lt, d) => (<><Preload /><HdrLight name="hdr_industrial" intensity={0.35} background="#140603" /><KeyLight position={[3, 4, 3]} intensity={2.2} color="#ffc48a" size={4} /><KeyLight position={[0, -0.3, 0]} intensity={1.6} color="#ff5a1e" size={8} /><Floor name="acg_metal_brushed" repeat={3} color="#6a5a52" rough={0.45} metal emissive="#ff3a0a" emi={0.25 + 0.9 * clamp01(lt / d)} /><Embers t={t} p={clamp01(lt / 0.6)} /><Tardigrade walk={t * 1.1} tint="#e8b896" glow={0.04 * clamp01(lt / d)} /><View t={lt} keys={C_HOT} /></>), lens: macro(6.2, 1.4, 2.6)},
		// dry it out for 10 years: cracked mud under a hard sun, it shrivels into a tun
		{start: aDry, end: aNope, render: (lt, d) => (<><Preload /><HdrLight name="hdr_desert_sun" intensity={0.8} background="#1d140c" /><KeyLight position={[5, 7, 2]} intensity={4.5} color="#ffe2b8" size={2} /><Floor name="acg_ground_mud" repeat={5} color="#c9b49a" /><Tardigrade tun={smoother(clamp01(lt / (d * 0.85)))} walk={t * 0.3} /><View t={lt} keys={C_DRY} /></>), lens: macro(6.0, 1.3, 2.6)},
		// nope, still alive: a drop lands, it pops back open
		{start: aNope, end: aSo, render: (lt) => (<><Preload /><HdrLight name="hdr_desert_sun" intensity={0.8} background="#1d140c" /><KeyLight position={[5, 7, 2]} intensity={4.5} color="#ffe2b8" size={2} /><Floor name="acg_ground_mud" repeat={5} color="#b09a80" /><Tardigrade tun={1 - clamp01(pop(lt, 0.1))} wake={Math.sin(clamp01(lt / 0.6) * Math.PI)} walk={t} /><View t={lt} keys={move([0.8, 3.2, 7.8], [-0.9, 2.1, 7.0], L0, L0, 34, 1.6)} shake={kicks(lt, [0.12], 0.025)} /></>), lens: macro(7.4, 1.2, 3)},
		// so in 2007, scientists sent about 3,000 into orbit: the capsule over the Earth
		{start: aSo, end: aStrap, render: (lt) => (<><Preload /><Space t={t} spin={0.4} env="hdr_studio" envI={0.55} /><Capsule position={[0, 0, 0]} rotation={[0.15, 0.4 + lt * 0.05, 0.1]} /><View t={lt} keys={C_ORBIT} /></>), lens: SHARP},
		// to a satellite and sent them into orbit: low angle under the capsule, sliding past, Earth turning behind
		{start: aStrap, end: aTen, render: (lt) => (<><Preload /><Space t={t} spin={0.5 + lt * 0.05} env="hdr_studio" envI={0.55} /><Capsule position={[0, 0, 0]} rotation={[0.15, 0.6 + lt * 0.05, 0.1]} /><View t={lt} keys={move([4.5, 8.0, 5.0], [2.0, 6.8, 7.4], [-0.6, 0, 0], [-0.3, 0, 0], 38, 2.4, -0.05, 0.02)} /></>), lens: SHARP},
		// ten days in open vacuum: the open tray of tuns, the Earth turning below
		{start: aTen, end: aOnes, render: (lt) => (<><Preload /><Space t={t + 40} spin={0.6 + lt * 0.08} env="hdr_studio" envI={0.6} /><Tray t={t} /><View t={lt} keys={C_TRAY} /></>), lens: macro(9, 0.9, 5)},
		// kept out of sunlight, most came back alive: the shaded half wakes up
		{start: aOnes, end: aEggs, render: (lt, d) => (<><Preload /><Space t={t + 40} spin={0.9} env="hdr_studio" envI={0.6} /><Tray t={t} shade={smoother(clamp01(lt / 0.8))} alive={clamp01((lt - 0.6) / Math.max(0.5, d - 0.8))} /><View t={lt} keys={move([0.5, 5.2, 8.2], [-1.2, 4.6, 7.2], [0, -0.6, 0], [-1.4, -0.6, 0], 40, 2.6)} /></>), lens: macro(8.4, 0.9, 5)},
		// some even laid eggs that hatched: eggs beside it, one cracks
		{start: aEggs, end: aTwist, render: (lt, d) => (<><Preload /><HdrLight name="hdr_lab" intensity={0.45} background="#0c0f10" /><KeyLight position={[-3, 5, 3]} intensity={2.8} size={4} /><KeyLight position={[4, 2, -4]} intensity={1.4} color="#ffd6a8" size={4} /><Floor name="acg_plastic" repeat={4} color="#8f8a82" rough={0.6} /><Tardigrade position={[-0.6, 0, 0]} walk={t * 0.8} rotation={[0, 0.3, 0]} />{[[1.4, -0.3, 0.6], [1.9, -0.35, -0.2], [1.3, -0.33, -0.9], [2.4, -0.3, 0.7]].map((p, i) => (<Egg key={i} position={p} s={0.3 * pop(lt, 0.1 + i * 0.12)} crack={i === 0 ? clamp01((lt - d * 0.5) / 0.4) : 0} />))}<View t={lt} keys={C_EGGS} /></>), lens: macro(5.6, 1.3, 2.6)},
		// here's the twist, their trick isn't being tough: dark studio, rim light, push in
		{start: aTwist, end: aDryUp, render: (lt) => (<><Preload /><HdrLight name="hdr_studio" intensity={0.25} background="#050505" /><KeyLight position={[-4, 3, -3]} intensity={5} color="#ffd8b0" size={2} /><KeyLight position={[4, 3, -3]} intensity={3} color="#a8c4ff" size={2} /><Floor name="acg_glass_frosted" repeat={4} color="#2a2a2a" rough={0.25} /><Tardigrade walk={t * 0.5} rotation={[0, 0.55, 0]} /><View t={lt} keys={C_TWIST} /></>), lens: macro(6.5, 1.1, 2.6)},
		// they dry up into a little ball that looks dead, and they wait: the tun, light sweeping as time passes
		{start: aDryUp, end: aDrop, render: (lt, d) => {
			const u = clamp01(lt / d);
			const sweep = (aWait - aDryUp) > 0 ? clamp01((lt - (aWait - aDryUp)) / Math.max(0.4, d - (aWait - aDryUp))) : u;
			return (<><Preload /><HdrLight name="hdr_studio" intensity={0.22} background="#050505" /><KeyLight position={[6 * Math.cos(sweep * 3), 4, 6 * Math.sin(sweep * 3)]} intensity={4} color="#ffe0c0" size={2} /><KeyLight position={[-4, 3, -3]} intensity={1.6} color="#a8c4ff" size={2} /><Floor name="acg_glass_frosted" repeat={4} color="#2a2a2a" rough={0.25} /><Tardigrade tun={smoother(clamp01(lt / Math.min(1.4, d * 0.5)))} walk={t * 0.3} /><View t={lt} keys={C_TUN} /></>);
		}, lens: macro(4.2, 1.2, 2.2)},
		// one drop of water is all it takes to wake up: back in space, a floating drop engulfs the tun, it unfolds; glide to the opening frame (loop)
		{start: aDrop, end: end + 3, render: (lt) => {
			const d = LOOP - aDrop;
			const u = clamp01(lt / d);
			const hit = 0.42;
			const blobX = 2.6 - 2.6 * smoother(clamp01(u / hit));
			const absorb = clamp01((u - hit) / 0.35);
			const wakeP = clamp01((u - hit - 0.05) / 0.4);
			return (<><Preload /><Space t={t - LOOP} /><Tardigrade tun={1 - smoother(wakeP)} wake={Math.sin(wakeP * Math.PI)} walk={(t - LOOP) * 0.6} rotation={[0.1 * smoother(wakeP), -0.35 * smoother(wakeP), 0.05 * smoother(wakeP)]} /><WaterBlob position={[blobX, -0.05 * (1 - absorb), 0.3]} r={0.46 * (1 - 0.25 * absorb) + 0.4 * absorb} t={t} o={1 - smoother(clamp01((u - hit - 0.1) / 0.3))} /><View t={lt} keys={outKeys(d)} /></>);
		}, lens: macro(5.0, 1.2, 2.5)},
	];
	for (const s of shots) if (!s.lens) s.lens = SHARP;

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.6, threshold: 0.8, saturation: 0, grain: 0.12, vignette: 0.7}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[]}
			sfx={[
				{at: aFreeze + 0.05, src: 'sfx/forceField_000.wav', volume: 0.04, dur: 1.2},
				{at: aNope + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.04, dur: 0.9},
				{at: aSo + 0.05, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.05, dur: 1.4},
				{at: aTwist + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.5) 0%, rgba(4,4,6,0.22) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="10 DAYS IN SPACE" text="Survived space. No suit." at={-0.6} until={aIts} size={104} />
					<Readout label="TARDIGRADE, ACTUAL LENGTH" value="1 MM" at={aMm} until={aFreeze} color={YELLOW} top={250} />
					<Counter unit="°C" top={250} until={aDry} roll={0.9}
						stages={[
							{t: aFreeze, value: 20, label: 'room temperature'},
							{t: aLives - 0.05, value: -272, label: 'near absolute zero'},
							{t: aHeat + 0.9, value: 150, label: 'past boiling'},
						]} />
					<Counter unit=" yrs" top={250} until={aSo} roll={Math.max(0.6, aNope - aDry - 0.3)} stages={[{t: aDry, value: 0, label: 'no water'}, {t: aNope - 0.05, value: 10, label: 'still alive'}]} />
					<Title kicker="SEPTEMBER 2007" text="3,000 sent into orbit" at={aSo + 0.1} until={aTen} size={100} />
					<Counter unit=" days" top={250} until={aOnes} roll={Math.max(0.6, aOnes - aTen - 0.4)} stages={[{t: aTen, value: 0, label: 'open vacuum'}, {t: aOnes - 0.1, value: 10, label: 'open vacuum'}]} />
					<Title kicker="SHADED FROM THE SUN" text="Most came back alive" at={mid(aOnes, aEggs, 0.35)} until={aEggs} size={100} />
					<Title kicker="BACK ON EARTH" text="Eggs that hatched" at={aEggs + 0.1} until={aTwist} size={104} />
					<Title kicker="THE TWIST" text="It plays dead" at={aTwist + 0.1} until={aDrop} size={130} />
					<Title kicker="TO WAKE IT UP" text="Just add water" at={aDrop + 0.1} until={LOOP - 1.0} size={120} />
				</>
			}
		/>
	);
};

