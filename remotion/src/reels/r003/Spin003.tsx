/**
 * 003 what would kill you if Earth stopped spinning for one second: cinematic-3d family, looped.
 * Three worlds: (1) the spinning Earth in space (bodies.tsx Earth: Solar System Scope maps), with an equator band,
 * a "you" marker and a cloud/air shell that keeps going when the ground stops; (2) a desert roadside near the
 * equator (Poly Haven covered car, crates, barrels, boulders, true HDR sun) that is thrown east (+x) when the
 * planet stops; (3) the South Pole: snowfield (ambientCG snow), tundra HDR, a striped marker pole with a chrome ball.
 * Plus a size comparison of wind speeds (record gust vs the equator). Earth spins west to east = +y rotation.
 * The last shot pulls back out to the same wide globe as the first frame (loop).
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {YELLOW} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight, Model} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Earth, Stars, useTex} from '../../three/bodies';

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
	usePBR('desert', 30);
	usePBR('concrete', [3, 40]);
	usePBR('acg_snow', 24);
	useTex('earth_day.jpg');
	useTex('earth_night.jpg');
	useTex('earth_clouds.jpg', false);
	useLoader(HDRLoader, staticFile('assets/hdr_desert_sun.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_tundra.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_night.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_studio.hdr'), (l) => l.setDataType(THREE.FloatType));
	for (const m of ['covered_car', 'crate', 'barrel', 'boulder']) useLoader(GLTFLoader, staticFile(`assets/models/${m}/${m === 'crate' ? 'crate' : m === 'barrel' ? 'barrel' : m}.gltf`));
	return null;
};

/* ------------------------------------------------------------------ space */

const R = 10;
const SUN = new THREE.Vector3(0.9, 0.3, 0.12).normalize();
const TILT = 0.25;
/** rotation angle of the ground at time t: spins at `rate` rad/s until `stopAt`, then halts over `brake` s */
const spinAt = (t: number, rate: number, stopAt = 1e9, brake = 0.25) => {
	if (t < stopAt) return rate * t;
	const u = clamp01((t - stopAt) / brake);
	return rate * stopAt + rate * brake * (u - (u * u) / 2);
};

/** Equator band, glowing as `on` rises. */
const Band: React.FC<{on: number; t: number}> = ({on, t}) =>
	on <= 0.001 ? null : (
		<group rotation={[0, 0, TILT]}>
			<mesh rotation={[Math.PI / 2, 0, 0]}>
				<torusGeometry args={[R * 1.004, 0.035, 8, 256, Math.PI * 2 * smoother(on)]} />
				<meshBasicMaterial color={[4.5, 3.6, 1.0] as unknown as THREE.Color} toneMapped={false} transparent opacity={0.9} />
			</mesh>
			{/* chevrons sliding east along the band */}
			{new Array(28).fill(0).map((_, i) => {
				const a = (i / 28) * Math.PI * 2 + t * 0.6;
				return (
					<mesh key={i} position={[Math.cos(a) * R * 1.012, 0, -Math.sin(a) * R * 1.012]} rotation={[0, a, 0]}>
						<boxGeometry args={[0.04, 0.05, 0.55]} />
						<meshBasicMaterial color={[5, 4, 1.2] as unknown as THREE.Color} toneMapped={false} transparent opacity={0.8 * on} />
					</mesh>
				);
			})}
		</group>
	);

/** A marker standing on the equator ("you"), riding the ground's rotation. */
const YouPin: React.FC<{ang: number; s: number}> = ({ang, s}) =>
	s <= 0.001 ? null : (
		<group rotation={[0, 0, TILT]}>
			<group rotation={[0, ang, 0]}>
				<group position={[0, 0, R]} scale={s}>
					<mesh position={[0, 0, 0.45]} rotation={[Math.PI / 2, 0, 0]}>
						<cylinderGeometry args={[0.03, 0.03, 0.9, 12]} />
						<meshBasicMaterial color="#ffffff" toneMapped={false} />
					</mesh>
					<mesh position={[0, 0, 0.95]}>
						<sphereGeometry args={[0.16, 24, 16]} />
						<meshBasicMaterial color={[6, 5, 1.4] as unknown as THREE.Color} toneMapped={false} />
					</mesh>
					<mesh position={[0, 0, 0.95]} scale={2.4}>
						<sphereGeometry args={[0.16, 24, 16]} />
						<meshBasicMaterial color={[6, 5, 1.4] as unknown as THREE.Color} toneMapped={false} transparent opacity={0.15} depthWrite={false} />
					</mesh>
				</group>
			</group>
		</group>
	);

/** A second cloud shell: the air that keeps going after the ground stops (streaky, faster when `rush`). */
const AirShell: React.FC<{ang: number; o: number}> = ({ang, o}) => {
	const clouds = useTex('earth_clouds.jpg', false);
	if (o <= 0.001) return null;
	return (
		<group rotation={[0, 0, TILT]}>
			<mesh scale={R * 1.012} rotation={[0, ang, 0]}>
				<sphereGeometry args={[1, 128, 96]} />
				<meshBasicMaterial alphaMap={clouds} color={[1.6, 1.7, 1.9] as unknown as THREE.Color} transparent opacity={o} depthWrite={false} toneMapped={false} />
			</mesh>
		</group>
	);
};

const Space: React.FC<{t: number; ang: number; band?: number; pin?: number; air?: number; airAng?: number}> = ({t, ang, band = 0, pin = 0, air = 0, airAng = 0}) => (
	<>
		<HdrLight name="hdr_night" intensity={0.04} background="#02030a" />
		<Stars t={t} count={6000} radius={500} brightness={0.85} />
		<Earth radius={R} tilt={TILT} sunDir={SUN} lit={1} city={1.1} frost={0} spin={ang} t={t * 6} spec={0.55} />
		<Band on={band} t={t} />
		<YouPin ang={ang} s={pin} />
		<AirShell ang={airAng} o={air} />
	</>
);

/* ------------------------------------------------------------------ the roadside near the equator */

type Thing = {name: string; p: number[]; ry: number; s: number; heavy: number};
const THINGS: Thing[] = [
	{name: 'covered_car', p: [-1.2, 0.3, -1.0], ry: Math.PI / 2, s: 1, heavy: 1.0},
	{name: 'crate', p: [1.9, 0, 0.9], ry: 0.3, s: 1.5, heavy: 0.5},
	{name: 'crate', p: [2.2, 0.5, 0.95], ry: -0.2, s: 1.5, heavy: 0.45},
	{name: 'crate', p: [2.8, 0, 0.4], ry: 0.9, s: 1.5, heavy: 0.55},
	{name: 'barrel', p: [-3.6, 0, 0.6], ry: 0, s: 1.2, heavy: 0.6},
	{name: 'barrel', p: [-3.0, 0, 1.2], ry: 1, s: 1.2, heavy: 0.65},
	{name: 'barrel', p: [3.8, 0, -1.8], ry: 2, s: 1.2, heavy: 0.6},
];

/** Where a loose thing is `u` seconds after the stop: thrown east (+x), lifting and tumbling. */
const thrown = (th: Thing, u: number, i: number) => {
	if (u <= 0) return {p: th.p, r: [0, th.ry, 0]};
	const v = 6 / th.heavy; // only a slow-motion fraction of 465 m/s, so the eye can follow it
	const x = th.p[0] + 0.5 * v * Math.min(u, 0.4) * Math.min(u, 0.4) / 0.4 + v * Math.max(0, u - 0.4);
	const y = th.p[1] + Math.max(0, 2.2 * u - 1.2 * u * u) * (1.2 - th.heavy * 0.6) + (th.name === 'covered_car' ? 0 : 0.6 * u);
	const spin = u * (4 - 2.5 * th.heavy) * (hash(i, 2) > 0.5 ? 1 : -1);
	return {p: [x, y, th.p[2] + (hash(i, 3) - 0.5) * 0.8 * u], r: [spin * 0.5, th.ry + spin * 0.2, -spin]};
};

/** Dust: drifting slowly while calm, streaking east once the stop has happened. */
const Dust: React.FC<{t: number; rush: number}> = ({t, rush}) => {
	const n = 900;
	const base = useMemo(() => new Array(n).fill(0).map((_, i) => [(hash(i, 1) - 0.5) * 60, 0.05 + hash(i, 2) * hash(i, 2) * 1.1, (hash(i, 3) - 0.5) * 30 - 4]), []);
	const len = 0.02 + 1.2 * rush;
	return (
		<group>
			{base.map((b, i) => {
				if (i % 3 !== 0 && rush < 0.05) return null;
				if (i % 2 === 1) return null;
				const x = ((b[0] + t * (0.15 + 60 * rush) + 30) % 60 + 60) % 60 - 30;
				return (
					<mesh key={i} position={[x, b[1] + 0.05 * Math.sin(t + i), b[2]]}>
						<boxGeometry args={[len, 0.008, 0.008]} />
						<meshBasicMaterial color="#ffe6c2" transparent opacity={0.1 + 0.08 * rush} depthWrite={false} toneMapped={false} />
					</mesh>
				);
			})}
		</group>
	);
};

const Roadside: React.FC<{t: number; u: number; rush: number}> = ({t, u, rush}) => {
	const ground = usePBR('desert', 30);
	const road = usePBR('concrete', [3, 40]);
	const rocks = useMemo(() => [[-9, -9, 1.6], [7, -12, 2.2], [14, -7, 1.4], [-15, -14, 2.6], [3, -18, 2.0], [-5, -22, 3.0]], []);
	return (
		<>
			<HdrLight name="hdr_desert_sun" intensity={0.8} background blur={0.02} rotation={2.2} />
			<KeyLight position={[-18, 24, 10]} intensity={3.0} color="#ffe2b8" size={16} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[200, 200]} />
				<meshStandardMaterial {...ground} roughness={1} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.01, -1.0]} receiveShadow>
				<planeGeometry args={[4.2, 200]} />
				<meshStandardMaterial {...road} roughness={0.95} color="#9a958e" />
			</mesh>
			{/* centre line, dashed */}
			{new Array(40).fill(0).map((_, i) => (
				<mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-60 + i * 3, 0.02, -1.0]}>
					<planeGeometry args={[1.4, 0.12]} />
					<meshStandardMaterial color="#e9dfc4" roughness={0.8} />
				</mesh>
			))}
			{THINGS.map((th, i) => {
				const s = thrown(th, u, i);
				return <Model key={i} name={th.name} position={s.p} rotation={s.r} scale={th.s} />;
			})}
			{rocks.map((r, i) => <Model key={`r${i}`} name="boulder" position={[r[0], -0.1, r[1]]} rotation={[0, i * 1.7, 0]} scale={r[2]} tint="#d9b48a" />)}
			<Dust t={t} rush={rush} />
		</>
	);
};

/* ------------------------------------------------------------------ wind comparison */

const Bar: React.FC<{y: number; len: number; grow: number; color: number[]}> = ({y, len, grow, color}) => {
	const L = Math.max(0.001, len * smoother(clamp01(grow)));
	return (
		<group position={[-1.9 + L / 2, y, 0]}>
			<mesh>
				<boxGeometry args={[L, 0.26, 0.26]} />
				<meshStandardMaterial color={color as unknown as THREE.Color} emissive={color as unknown as THREE.Color} emissiveIntensity={0.35} roughness={0.35} metalness={0.2} />
			</mesh>
		</group>
	);
};

const Wind: React.FC<{t: number; rec: number; eq: number}> = ({t, rec, eq}) => (
	<>
		<HdrLight name="hdr_studio" intensity={0.25} background="#05060a" />
		<Stars t={t} count={2500} radius={300} brightness={0.5} />
		{/* the record gust: one short bar */}
		<Bar y={1.6} len={0.9} grow={rec} color={[0.35, 0.55, 1.0]} />
		{/* the equator: four of them end to end */}
		{[0, 1, 2, 3].map((k) => (
			<group key={k} position={[k * 0.95, 0, 0]}>
				<Bar y={0.9} len={0.9} grow={clamp01(eq * 4 - k)} color={[1.0, 0.75, 0.15]} />
			</group>
		))}
		<Dust t={t * 0.5} rush={0.15} />
	</>
);

/* ------------------------------------------------------------------ the South Pole */

const useStripe = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 256;
		c.height = 2048;
		const x = c.getContext('2d')!;
		for (let i = 0; i < 16; i++) {
			x.fillStyle = i % 2 ? '#f4f1ea' : '#c8202a';
			x.save();
			x.translate(0, i * 128);
			x.transform(1, -0.35, 0, 1, 0, 0);
			x.fillRect(-256, 0, 1024, 128);
			x.restore();
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.anisotropy = 8;
		t.generateMipmaps = true;
		return t;
	}, []);

const Snowfall: React.FC<{t: number}> = ({t}) => {
	const base = useMemo(() => new Array(700).fill(0).map((_, i) => [(hash(i, 4) - 0.5) * 24, hash(i, 5) * 9, (hash(i, 6) - 0.5) * 24]), []);
	return (
		<group>
			{base.map((b, i) => (
				<mesh key={i} position={[b[0] + 0.3 * Math.sin(t * 0.7 + i), ((b[1] - t * 0.35) % 9 + 9) % 9, b[2]]}>
					<sphereGeometry args={[0.012, 6, 4]} />
					<meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
				</mesh>
			))}
		</group>
	);
};

const Pole: React.FC<{t: number}> = ({t}) => {
	const snow = usePBR('acg_snow', 24);
	const stripe = useStripe();
	const flags = useMemo(() => [0.4, 1.2, 2.0, 2.8, 3.6, 4.4, 5.2, 6.0].map((a, i) => ({a, r: 4.2, c: ['#3a5f8a', '#d8d2c4', '#4a6b52', '#b0874a', '#7a8790', '#a8473a', '#4f7f86', '#c9c2b2'][i]})), []);
	return (
		<>
			<HdrLight name="hdr_tundra" intensity={0.8} background="#9fb0c4" rotation={1.2} />
			<fog attach="fog" args={['#a9b8ca', 25, 140]} />
			<KeyLight position={[14, 3.2, 6]} intensity={2.6} color="#ffdcb0" size={10} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[200, 200, 1, 1]} />
				<meshStandardMaterial {...snow} roughness={0.85} color={[1.25, 1.3, 1.38] as unknown as THREE.Color} />
			</mesh>
			{/* the striped marker with a chrome ball */}
			<mesh position={[0, 0.65, 0]} castShadow>
				<cylinderGeometry args={[0.07, 0.07, 1.3, 32]} />
				<meshStandardMaterial map={stripe} roughness={0.35} />
			</mesh>
			<mesh position={[0, 1.55, 0]} castShadow>
				<sphereGeometry args={[0.26, 64, 48]} />
				<meshStandardMaterial color="#ffffff" metalness={1} roughness={0.2} envMapIntensity={0.9} />
			</mesh>
			{/* a ring of plain flags on poles (no real national flags) */}
			{flags.map((f, i) => {
				const x = Math.cos(f.a) * f.r, z = Math.sin(f.a) * f.r - 1.5;
				const wave = 0.15 * Math.sin(t * 3 + i);
				return (
					<group key={i} position={[x, 0, z]}>
						<mesh position={[0, 1.1, 0]} castShadow>
							<cylinderGeometry args={[0.025, 0.025, 2.2, 12]} />
							<meshStandardMaterial color="#cfd3d8" metalness={0.8} roughness={0.3} />
						</mesh>
						<mesh position={[0.32, 1.95, 0]} rotation={[0, wave, 0]} castShadow>
							<planeGeometry args={[0.62, 0.38]} />
							<meshStandardMaterial color={f.c} roughness={0.85} side={THREE.DoubleSide} />
						</mesh>
					</group>
				);
			})}
			<Snowfall t={t} />
		</>
	);
};

/* ------------------------------------------------------------------ cameras */

const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const G_HOOK = move([10, 9, 46], [8, 7, 40], [0, 0.5, 0], [0, 0.5, 0], 40, 3.2);
const G_YOU = move([16, 6, 26], [8, 4, 22], [0, 2, 6], [0, 2, 8], 38, 2.4);
const G_EQ = move([-6, 5, 28], [-12, 3, 24], [0, 0, 2], [2, 0, 0], 36, 2.4, -0.06);
const G_EQ2 = move([18, -2, 18], [20, -1, 14], [0, 0, 0], [0, 0.5, 0], 38, 2.2, 0.07);
const G_STOP = move([4, 3, 30], [3, 2.5, 27], [0, 0, 0], [0, 0, 0], 40, 2.0);
const G_AIR = move([20, 12, 22], [16, 10, 20], [0, 0, 0], [0, 0, 0], 42, 2.4, 0.05);
const G_TWIST = move([8, 4, 30], [16, -20, 18], [0, 0, 0], [0, -3, 0], 42, 1.4, 0.0, 0);
/** pull out from the pole to the opening framing, arriving `d` s after the shot starts (the loop point) */
const outKeys = (d: number) => [{t: 0, pos: [3, -14, 6], look: [0, -9.5, 0], fov: 46, roll: 0}, {t: 0.02, pos: [10, 9, 46], look: [0, 0.5, 0], fov: 40, dur: Math.max(0.6, d - 0.06), roll: 0}] as CamKey[];

const R_CALM = move([5.5, 1.5, 7.5], [4.6, 1.4, 6.8], [0, 0.8, -1], [0, 0.8, -1], 46, 2.6);
const R_JOLT = move([-2, 1.3, 7.2], [-1.6, 1.25, 6.8], [0.5, 0.7, -0.6], [0.5, 0.7, -0.6], 50, 1.0);
const R_FLY = move([-1, 0.75, 8.5], [9, 0.85, 8], [4, 1.0, -0.5], [15, 1.1, -0.5], 50, 1.8);
const R_WIDE = move([-6, 3.2, 12], [-4, 3, 11], [6, 0.8, -2], [10, 0.8, -2], 48, 2.0);

const W_A = move([0, 0.6, 14], [0, 0.7, 12.8], [0, 0.6, 0], [0, 0.7, 0], 40, 2.0);
const W_C = move([-3.2, 1.6, 10.5], [-2.6, 1.4, 10.0], [0.4, 1.1, 0], [0.4, 1.1, 0], 40, 2.2, -0.05);
const W_B = move([3.0, -0.6, 11.5], [2.4, -0.4, 11.0], [0, 0.8, 0], [0, 0.8, 0], 40, 2.0, 0.04);

const P_WIDE = move([7, 2.2, 8], [5.5, 1.9, 6.6], [0, 1, -0.5], [0, 1.1, -0.5], 46, 2.6);
const P_BALL = move([2.9, 1.75, 3.0], [2.4, 1.75, 2.5], [0, 1.6, 0], [0, 1.65, 0], 40, 2.4);
const P_RISE = move([1.2, 2.0, 2.0], [2.5, 8, 6], [0, 1.4, 0], [0, 0.6, -0.5], 50, 2.4);

/* ------------------------------------------------------------------ the reel */

export const Spin003: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['right now', 'right'],
		['at the equator', 'equator'],
		['you dont feel', 'you do not feel', 'feel'],
		['youre moving', 'you are moving', 'moving with'],
		['then the planet', 'then the', 'planet'],
		['cars'],
		['even the sea', 'the sea'],
		['the air'],
		['thats a wind', 'that is a wind', 'a wind'],
		['four hundred', '408'],
		['but heres', 'but here is', 'twist'],
		['at the south', 'south pole', 'south'],
		['so the only', 'the only'],
		['on the pole', 'are on'],
	]);
	const [aNow, aEq, aFeel, aWith, aStop, aCars, aSea, aAir, aWind, aRec, aTwist, aPole, aOnly, aOn] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3; // looped reels end here (reelMetadata)
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;
	const RATE = 0.22; // visual spin rate (rad/s), far faster than real so you can see it
	const aDont = mid(aStop, aCars, 0.55); // "You don't."

	const shots: Shot[] = [
		// HOOK: the whole Earth turning in space
		{start: 0, end: aNow, render: (lt) => (<><Preload /><Space t={t} ang={spinAt(t, RATE)} air={0} /><View t={lt} keys={G_HOOK} /></>)},
		// the ground under you is racing east: a marker riding the surface
		{start: aNow, end: aEq, render: (lt) => (<><Preload /><Space t={t} ang={spinAt(t, RATE)} pin={smoother(clamp01(lt / 0.35))} /><View t={lt} keys={G_YOU} /></>)},
		// at the equator, 1,670 km/h: the band lights up
		{start: aEq, end: mid(aEq, aFeel, 0.5), render: (lt) => (<><Preload /><Space t={t} ang={spinAt(t, RATE)} band={clamp01(lt / 1.0)} pin={1} /><View t={lt} keys={G_EQ} /></>)},
		{start: mid(aEq, aFeel, 0.5), end: aFeel, render: (lt) => (<><Preload /><Space t={t} ang={spinAt(t, RATE)} band={1} pin={1} /><View t={lt} keys={G_EQ2} /></>)},
		// you don't feel a thing: a calm roadside, dust drifting
		{start: aFeel, end: aWith, render: (lt) => (<><Preload /><Roadside t={t} u={0} rush={0} /><View t={lt} keys={R_CALM} /></>), lens: () => ({focus: 6.5, bokeh: 1.6, range: 5})},
		{start: aWith, end: aStop, render: (lt) => (<><Preload /><Roadside t={t} u={0} rush={0} /><View t={lt} keys={R_WIDE} /></>)},
		// then the planet stops: the globe brakes hard, the band freezes
		{start: aStop, end: aDont, render: (lt) => (<><Preload /><Space t={t} ang={spinAt(lt + 2, RATE * 3, 2.3, 0.2)} band={1} pin={1} /><View t={lt} keys={G_STOP} shake={kicks(lt, [0.32], 0.12)} /></>)},
		// you don't: the roadside jolts, everything starts to move east
		{start: aDont, end: aCars, render: (lt) => (<><Preload /><Roadside t={t} u={lt * 0.6} rush={clamp01(lt * 2)} /><View t={lt} keys={R_JOLT} shake={kicks(lt, [0.02, 0.2], 0.09)} /></>), lens: () => ({focus: 6, bokeh: 1.4, range: 6})},
		// cars, crates...: thrown past the camera
		{start: aCars, end: aSea, render: (lt) => (<><Preload /><Roadside t={t} u={0.5 + lt * 0.9} rush={1} /><View t={lt} keys={R_FLY} shake={kicks(lt, [0.1, 0.5], 0.05)} /></>), lens: () => ({focus: 8.5, bokeh: 1.8, range: 4})},
		// even the sea fly east, faster than sound: back in space, the air and water shell racing on over a stopped Earth
		{start: aSea, end: aAir, render: (lt) => (<><Preload /><Space t={t} ang={0.6} air={0.9} airAng={0.6 + 1.1 * lt} /><View t={lt} keys={G_AIR} /></>)},
		{start: aAir, end: aWind, render: (lt) => (<><Preload /><Roadside t={t} u={2.4 + lt} rush={1} /><View t={lt} keys={R_WIDE} shake={kicks(lt, [0.05], 0.03)} /></>)},
		// four times faster than the worst gust ever recorded: bars
		{start: aWind, end: mid(aWind, aRec, 0.5), render: (lt) => (<><Preload /><Wind t={t} rec={clamp01(lt / 0.5)} eq={clamp01((lt - 0.5) / 1.6)} /><View t={lt} keys={W_A} /></>)},
		{start: mid(aWind, aRec, 0.5), end: aRec, render: (lt) => (<><Preload /><Wind t={t} rec={1} eq={1} /><View t={lt} keys={W_C} /></>)},
		{start: aRec, end: aTwist, render: (lt) => (<><Preload /><Wind t={t} rec={1} eq={1} /><View t={lt} keys={W_B} /></>)},
		// but here's the twist: the camera swings under the stopped Earth to the South Pole
		{start: aTwist, end: aPole, render: (lt) => (<><Preload /><Space t={t} ang={0.6} /><View t={lt} keys={G_TWIST} /></>)},
		// at the South Pole, the ground barely moves: the marker in the snow
		{start: aPole, end: aOnly, render: (lt) => (<><Preload /><Pole t={t} /><View t={lt} keys={P_WIDE} /></>), lens: () => ({focus: 7, bokeh: 1.2, range: 6})},
		{start: aOnly, end: aOn, render: (lt) => (<><Preload /><Pole t={t} /><View t={lt} keys={P_BALL} /></>), lens: () => ({focus: 3.6, bokeh: 2.2, range: 1.5})},
		// on the pole, wondering: rise away, out to the wide globe of the first frame (loop)
		{start: aOn, end: aOn + 0.45, render: (lt) => (<><Preload /><Pole t={t} /><View t={lt} keys={P_RISE} /></>)},
		// ends on exactly the opening frame: same camera, same rotation, same clouds (loop)
		{start: aOn + 0.45, end: end + 3, render: (lt) => (<><Preload /><Space t={t - LOOP} ang={RATE * (t - LOOP)} /><View t={lt} keys={outKeys(LOOP - aOn - 0.45)} /></>)},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.8, threshold: 0.78, saturation: 0, grain: 0.14, vignette: 0.7}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[{at: aFeel, hue: 35, seed: 4, strength: 0.14}, {at: aWind, hue: 210, seed: 7, strength: 0.12}, {at: aPole, hue: 200, seed: 2, strength: 0.12}]}
			sfx={[
				{at: aStop + 0.3, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.08, dur: 1.4},
				{at: aDont + 0.02, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
				{at: aCars + 0.05, src: 'sfx/forceField_000.wav', volume: 0.06, dur: 1.4},
				{at: aAir + 0.05, src: 'sfx/engineCircular_002.wav', volume: 0.04, dur: 1.6},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.55) 0%, rgba(4,4,6,0.28) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="WHAT IF" text="Earth stops for 1 second" at={0} until={aNow} size={112} />
					<Title kicker="RIGHT NOW" text="Racing east" at={aNow + 0.1} until={aEq} size={130} />
					<Readout label="EQUATOR" value="1,670 KM/H" at={aEq + 0.2} until={aFeel} color={YELLOW} top={250} />
					<Title kicker="YOU MOVE WITH IT" text="You feel nothing" at={aFeel + 0.1} until={aStop} size={112} />
					<Title kicker="FOR ONE SECOND" text="The planet stops" at={aStop + 0.1} until={aDont} size={112} />
					<Title kicker="CARS, CRATES, THE SEA" text="Faster than sound" at={aCars + 0.1} until={aAir} size={112} />
					<Title kicker="AND THEN" text="The air keeps going" at={aAir + 0.1} until={aWind} size={112} />
					<Readout label="RECORD GUST" value="408 KM/H" at={aWind + 0.3} until={aRec + 0.6} color="#9cc4ff" top={250} />
					<Title kicker="BARROW ISLAND, 1996" text="4x the record gust" at={aRec + 0.6} until={aTwist} size={112} />
					<Title kicker="BUT" text="The twist" at={aTwist + 0.1} until={aPole} size={140} />
					<Title kicker="BUT HERE" text="The South Pole" at={aPole + 0.1} until={aOnly} size={124} />
					<Title kicker="THE SAFEST SPOT" text="Ground speed: zero" at={aOnly + 0.1} until={aOn + 0.4} size={130} />
				</>
			}
		/>
	);
};
