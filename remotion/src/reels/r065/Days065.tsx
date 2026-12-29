/**
 * 065 In 1752, Britain deleted 11 days. macro-material family, looped, wild card (history / calendars).
 * One fixed subject: a tear-off almanac on a bedside table in a candlelit Georgian bedroom. Its pages 3-13 September
 * tear away in the hook; the candle goes out on Wednesday the 2nd and the sun comes up on Thursday the 14th. The Act
 * itself, a desk globe (colonies, Europe 1582), the grandfather clock (11 minutes a year), the legend's placard that
 * turns out to be a painting on the wall, then the twist: the eleven torn pages float in a dark studio and fly into the
 * Treasury's chest, and the almanac turns 25 March -> 5 April -> 6 April. The last shot glides back to the opening frame.
 * Real assets: Poly Haven models (nightstand, wooden candlestick, old bed frame, grandfather clock, treasure chest,
 * picture frame, worn bookshelf, old books) and HDRIs, ambientCG / Poly Haven materials (plaster, wood floor, paper,
 * wood). Globe map: NASA Blue Marble (via the earth_day texture). World units: 1 = 10 cm.
 */
import React from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise2D} from '@remotion/noise';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, lerp, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight, Model, modelUrl, useModelBox} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {useTex} from '../../three/bodies';
import {Sheet, useActTexture, useFell, usePageTextures, usePlacardTexture, type PageSpec} from './paper';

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

const MODELS = ['nightstand', 'candlestick', 'bed_old', 'grandfather_clock', 'treasure_chest', 'picture_frame', 'pocket_watch'];
const HDRS = ['hdr_interior_warm', 'hdr_night', 'hdr_studio'];
const Preload: React.FC = () => {
	usePBR('plaster', 3);
	usePBR('acg_wood_floor', 4);
	usePBR('wood', 1);
	useTex('earth_day.jpg');
	useLoader(GLTFLoader, MODELS.map((m) => modelUrl(m)));
	useLoader(HDRLoader, HDRS.map((h) => staticFile(`assets/${h}.hdr`)), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/** A model scaled to a height (world units), its base centred on `at`. */
const Fit: React.FC<{name: string; h: number; at: number[]; ry?: number; tint?: string}> = ({name, h, at, ry = 0, tint}) => {
	const box = useModelBox(name);
	const size = box.getSize(new THREE.Vector3());
	const s = h / Math.max(1e-6, size.y);
	const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
	return (
		<group position={at as [number, number, number]} rotation={[0, ry, 0]}>
			<Model name={name} scale={s} position={[-cx * s, -box.min.y * s, -cz * s]} tint={tint} />
		</group>
	);
};

/* ------------------------------------------------------------------ the almanac */

const PAGES: Record<string, PageSpec> = {
	s2: {weekday: 'Wednesday', day: '2', month: 'September', year: '1752'},
	s14: {weekday: 'Thursday', day: '14', month: 'September', year: '1752', red: true},
	m25: {weekday: 'Lady Day', day: '25', month: 'March', note: 'tax year begins'},
	a5: {day: '5', month: 'April', year: '1753', note: 'tax year begins'},
	a6: {day: '6', month: 'April', year: '1800', note: 'tax year begins', red: true},
};
for (let d = 3; d <= 13; d++) PAGES[`s${d}`] = {weekday: ['Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday'][(d - 3) % 7], day: String(d), month: 'September', year: '1752'};
const LOST = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((d) => `s${d}`);

const PW = 1.6, PH = 2.0; // page size
const TILT = -0.2; // almanac leans back

/** Tear-off almanac on a little wooden stand. `top` is the page showing; `tears` pages rip off the top and flutter away. */
const Almanac: React.FC<{top: string; under?: string; tears?: {key: string; at: number}[]; t: number; position: number[]; ry?: number; floating?: number}> = ({top, under, tears = [], t, position, ry = 0}) => {
	const ready = useFell();
	const tx = usePageTextures(PAGES, ready);
	const wood = usePBR('wood', 1);
	// the page on top of the pad is the oldest tear that hasn't started yet, else `top`
	const pending = tears.filter((x) => t < x.at);
	const showing = pending.length ? pending[0].key : top;
	const beneath = pending.length > 1 ? pending[1].key : pending.length === 1 ? top : under ?? top;
	return (
		<group position={position as [number, number, number]} rotation={[0, ry, 0]}>
			{/* stand: a sloped back board on a foot */}
			<mesh position={[0, 0.08, 0.1]} castShadow receiveShadow>
				<boxGeometry args={[PW + 0.5, 0.16, 1.2]} />
				<meshStandardMaterial {...wood} color="#c08a58" roughness={0.6} />
			</mesh>
			<group position={[0, 0.16, 0]} rotation={[TILT, 0, 0]}>
				<mesh position={[0, PH / 2 + 0.2, -0.08]} castShadow receiveShadow>
					<boxGeometry args={[PW + 0.32, PH + 0.42, 0.12]} />
					<meshStandardMaterial {...wood} color="#b07a4a" roughness={0.55} />
				</mesh>
				{/* brass top clip */}
				<mesh position={[0, PH + 0.28, 0.06]} castShadow>
					<boxGeometry args={[PW * 0.8, 0.12, 0.1]} />
					<meshStandardMaterial color="#c9a25a" metalness={0.85} roughness={0.45} />
				</mesh>
				{/* the pad of pages */}
				<mesh position={[0, PH / 2 + 0.1, 0.0]} castShadow receiveShadow>
					<boxGeometry args={[PW, PH, 0.1]} />
					<meshStandardMaterial color="#d9c9a4" roughness={0.95} />
				</mesh>
				<Sheet map={tx[beneath]} w={PW} h={PH} position={[0, PH / 2 + 0.1, 0.051]} side={THREE.FrontSide} />
				<Sheet map={tx[showing]} w={PW} h={PH} position={[0, PH / 2 + 0.1, 0.053]} side={THREE.FrontSide} />
				{/* torn pages: hinge up from the clip, then flutter off */}
				{tears.map(({key, at}, i) => {
					const u = t - at;
					if (u < 0 || u > 2.4) return null;
					const lift = smoother(clamp01(u / 0.28));
					const fly = Math.max(0, u - 0.2);
					const sx = (hash(i, 1) - 0.4) * 2.2, sz = 1.4 + hash(i, 2);
					return (
						<group key={key} position={[sx * fly, PH + 0.1 + 1.4 * fly - 0.9 * fly * fly, 0.06 + sz * fly]}>
							<group rotation={[-1.9 * lift - 1.2 * fly, (hash(i, 3) - 0.5) * 2.4 * fly, (hash(i, 4) - 0.5) * 1.6 * fly + 0.25 * Math.sin(fly * 7)]}>
								<Sheet map={tx[key]} w={PW} h={PH} position={[0, -PH / 2, 0.003]} />
							</group>
						</group>
					);
				})}
			</group>
		</group>
	);
};

/** Torn pages hanging in the air around a point, slowly turning (the twist), or flying into the chest (`into` 0..1 each). */
const FloatingPages: React.FC<{t: number; center: number[]; into?: (i: number) => number; target?: number[]; count?: number}> = ({t, center, into, target = [0, 0, 0], count = 11}) => {
	const ready = useFell();
	const tx = usePageTextures(PAGES, ready);
	return (
		<>
			{LOST.slice(0, count).map((key, i) => {
				const a = (i / 11) * Math.PI * 2 + t * 0.25;
				const r = 4.2 + 0.8 * hash(i, 7);
				const home = [center[0] + Math.cos(a) * r, center[1] + 0.6 + (hash(i, 8) - 0.5) * 2.4 + 0.15 * Math.sin(t * 1.3 + i), center[2] + Math.sin(a) * r * 0.6 - 1.2];
				const p = into ? smoother(clamp01(into(i))) : 0;
				if (p >= 1) return null;
				const arc = Math.sin(Math.PI * p) * 2.2;
				const pos = [lerp(home[0], target[0], p), lerp(home[1], target[1], p) + arc, lerp(home[2], target[2], p)];
				const s = 0.55 * (1 - 0.6 * p);
				return (
					<group key={key} position={pos as [number, number, number]} rotation={[0.3 * Math.sin(t + i), -a + Math.PI / 2 + 0.4 * Math.sin(t * 0.7 + i), 0.2 * Math.sin(t * 0.9 + i * 2)]} scale={s}>
						<Sheet map={tx[key]} w={PW} h={PH} />
					</group>
				);
			})}
		</>
	);
};

/* ------------------------------------------------------------------ the globe */

/** A desk globe: NASA Blue Marble map aged to parchment tones, brass meridian ring, turned wooden stand. */
const Globe: React.FC<{position: number[]; spin: number; r?: number}> = ({position, spin, r = 0.8}) => {
	const map = useTex('earth_day.jpg');
	const wood = usePBR('wood', 1);
	return (
		<group position={position as [number, number, number]}>
			<mesh position={[0, 0.08, 0]} castShadow receiveShadow>
				<cylinderGeometry args={[0.55, 0.65, 0.16, 48]} />
				<meshStandardMaterial {...wood} color="#6a4428" roughness={0.5} />
			</mesh>
			<mesh position={[0, 0.45, 0]} castShadow>
				<cylinderGeometry args={[0.07, 0.12, 0.6, 24]} />
				<meshStandardMaterial {...wood} color="#6a4428" roughness={0.5} />
			</mesh>
			<group position={[0, 0.85 + r, 0]} rotation={[0, 0, 0.41]}>
				<mesh rotation={[0, spin, 0]} castShadow receiveShadow>
					<sphereGeometry args={[r, 96, 64]} />
					<meshStandardMaterial map={map} color="#e8cf98" roughness={0.42} metalness={0} />
				</mesh>
				<mesh rotation={[0, Math.PI / 2, 0]} castShadow>
					<torusGeometry args={[r + 0.06, 0.025, 12, 96]} />
					<meshStandardMaterial color="#b58a3a" metalness={1} roughness={0.3} />
				</mesh>
			</group>
		</group>
	);
};

/* ------------------------------------------------------------------ the bedroom */

const TOP = 6.4; // nightstand top
const ALM: number[] = [0.2, TOP, 0.4];
const CANDLE: number[] = [-1.55, TOP, 0.5];
const GLOBE: number[] = [2.3, TOP, -0.6];
const CANDLE_H = 2.6;
const FLAME: number[] = [CANDLE[0], TOP + CANDLE_H + 0.2, CANDLE[2]];

/** Candle flame: a soft emissive teardrop plus a flickering warm point light. `lit` 0..1. */
const Flame: React.FC<{t: number; lit: number}> = ({t, lit}) => {
	if (lit <= 0.01) return null;
	const f = 1 + 0.12 * noise2D('fl', t * 6, 0) + 0.05 * noise2D('fl2', t * 17, 3);
	const sway = 0.03 * noise2D('sw', t * 3, 1);
	return (
		<group position={FLAME as [number, number, number]}>
			<mesh position={[sway, 0, 0]} scale={[0.05 * lit, 0.15 * lit * f, 0.05 * lit]}>
				<sphereGeometry args={[1, 24, 16]} />
				<meshBasicMaterial color={[5, 2.6, 0.9] as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<mesh position={[sway * 0.5, -0.08, 0]} scale={[0.03 * lit, 0.06 * lit, 0.03 * lit]}>
				<sphereGeometry args={[1, 16, 12]} />
				<meshBasicMaterial color={[0.6, 0.8, 2.2] as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<pointLight position={[0, 0.1, 0.1]} color="#ff9a48" intensity={lit * 26 * f} distance={22} decay={2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
		</group>
	);
};

/** The bedroom. `day` 0 = candlelit night, 1 = Thursday morning sun. `candle` 0..1 lit. */
const Room: React.FC<{t: number; day?: number; candle?: number; placard?: number; globe?: number}> = ({t, day = 0, candle = 1, placard = 0, globe = 0.9}) => {
	const wall = usePBR('plaster', 3);
	const floor = usePBR('acg_wood_floor', 4);
	const ready = useFell();
	const plac = usePlacardTexture(ready);
	const moon = new THREE.Color('#5d74b8').lerp(new THREE.Color('#ffd7a0'), day);
	return (
		<>
			<HdrLight name="hdr_interior_warm" intensity={lerp(0.1, 0.45, day)} background={day > 0.5 ? '#16110c' : '#05060a'} />
			{/* window light from the left */}
			<KeyLight position={[-20, 18, 10]} intensity={lerp(1.1, 3.4, day)} color={`#${moon.getHexString()}`} size={8} target={[0, TOP, 0]} />
			<KeyLight position={[10, 12, 12]} intensity={lerp(0.08, 0.6, day)} color="#c8d4ff" size={8} target={[0, TOP, 0]} />
			<Flame t={t} lit={candle} />
			<mesh position={[0, 14, -5]} receiveShadow>
				<planeGeometry args={[70, 30]} />
				<meshStandardMaterial {...wall} color="#7f7262" roughness={1} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[70, 70]} />
				<meshStandardMaterial {...floor} color="#8a7058" />
			</mesh>
			<Fit name="nightstand" h={TOP} at={[0, 0, -0.6]} />
			<Fit name="candlestick" h={CANDLE_H} at={CANDLE} />
			<group position={WATCH as [number, number, number]} rotation={[-0.22, -0.35, 0]}><Fit name="pocket_watch" h={0.85} at={[0, 0, 0]} /></group>
			<Fit name="bed_old" h={11} at={[-15.5, 0, -0.5]} ry={Math.PI / 2} />
			<Fit name="grandfather_clock" h={20} at={[8.5, 0, -3.6]} ry={-0.2} />
			{/* the painting on the wall above the stand: the legend's placard, framed */}
			<group position={[2.0, TOP + 9.0, -4.85]}>
				<Fit name="picture_frame" h={5.6} at={[0, -2.8, 0]} />
				<Sheet map={plac} w={6.5} h={4.8} position={[0, 0, -0.02]} side={THREE.FrontSide} />
				{placard > 0 && <pointLight position={[0.6, -1.2, 2.2]} color="#ff8a3a" intensity={placard * 12 * (1 + 0.2 * noise2D('tor', t * 7, 2))} distance={9} decay={2} />}
			</group>
			<Globe position={GLOBE} spin={globe} />
		</>
	);
};

/** The printed Act lying on the stand, with a red wax seal stamped at `seal`. */
const Act: React.FC<{t: number; seal: number}> = ({t, seal}) => {
	const ready = useFell();
	const act = useActTexture(ready);
	const p = clamp01((t - seal) / 0.18);
	const s = t < seal ? 0 : 1 + 0.25 * Math.exp(-(t - seal) * 9) * Math.cos((t - seal) * 30);
	return (
		<group position={[0.0, TOP + 0.02, 0.6]} rotation={[-Math.PI / 2, 0, 0.12]}>
			<Sheet map={act} w={5.1} h={7.0} side={THREE.FrontSide} />
			{p > 0 && (
				<mesh position={[1.6, -2.75, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[s, 1, s]} castShadow>
					<cylinderGeometry args={[0.45, 0.5, 0.1, 40]} />
					<meshPhysicalMaterial color="#8c1414" roughness={0.35} clearcoat={0.4} />
				</mesh>
			)}
		</group>
	);
};

/** Dark studio for the twist and the tax story: one plinth, rim lights, the Treasury's chest. */
const SC: number[] = [0, 8, 0];
const CHEST: number[] = [2.6, 8, -0.4];
const Studio: React.FC<{gold?: number}> = ({gold = 0}) => (
	<>
		<HdrLight name="hdr_studio" intensity={0.16} background="#040405" />
		<KeyLight position={[-6, 18, 10]} intensity={3.4} color="#ffd9b0" size={10} target={SC} />
		<KeyLight position={[9, 13, -8]} intensity={2.4} color="#a9c3ff" size={6} target={SC} />
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 8, 0]} receiveShadow>
			<planeGeometry args={[60, 60]} />
			<meshStandardMaterial color="#171513" roughness={0.4} metalness={0.15} />
		</mesh>
		<mesh position={[0, 16, -9]} receiveShadow>
			<planeGeometry args={[60, 30]} />
			<meshStandardMaterial color="#2a2520" roughness={1} />
		</mesh>
		<pointLight position={[0, 12, -7]} color="#ffcf9a" intensity={18} distance={16} decay={2} />
		<Fit name="treasure_chest" h={2.4} at={CHEST} ry={-0.5} />
		{gold > 0 && <pointLight position={[CHEST[0], CHEST[1] + 2.6, CHEST[2] + 0.6]} color="#ffb84a" intensity={gold * 10} distance={8} decay={2} />}
	</>
);

/* ------------------------------------------------------------------ cameras */

type V = number[];
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: V, b: V, la: V, lb: V, fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const AC: V = [ALM[0], TOP + 1.25, ALM[2]]; // almanac centre
const HOOK_A: V = [ALM[0] + 1.0, TOP + 2.6, ALM[2] + 10.4], HOOK_B: V = [ALM[0] + 0.7, TOP + 2.3, ALM[2] + 9.0];
const HOOK_LOOK: V = [ALM[0] - 0.6, TOP + 2.2, ALM[2]];
const C_HOOK = move(HOOK_A, HOOK_B, HOOK_LOOK, HOOK_LOOK, 34, 3.0, 0.02, 0);
const C_CANDLE = move([CANDLE[0] + 1.4, TOP + 3.3, 3.4], [CANDLE[0] + 1.0, TOP + 3.0, 2.7], [CANDLE[0], FLAME[1] - 0.3, CANDLE[2]], [CANDLE[0], FLAME[1] - 0.25, CANDLE[2]], 34, 2.6, -0.02);
const C_MORNING = move([ALM[0] - 1.6, TOP + 1.6, 4.6], [ALM[0] - 1.0, TOP + 1.5, 3.8], AC, AC, 34, 2.4, 0.02);
const C_ACT = move([0.8, TOP + 8.4, 4.6], [0.3, TOP + 7.4, 3.8], [0.3, TOP, -1.4], [0.0, TOP, -1.2], 36, 2.6, 0.03);
const C_GLOBE = (from: V, to: V, ly = 1.85): CamKey[] => move(from, to, [GLOBE[0], TOP + ly, GLOBE[2]], [GLOBE[0], TOP + ly, GLOBE[2]], 32, 2.4);
const WATCH: number[] = [1.45, TOP, 1.55];
const C_CLOCK = move([WATCH[0] - 0.5, TOP + 0.75, WATCH[2] + 2.6], [WATCH[0] - 0.25, TOP + 0.6, WATCH[2] + 2.0], [WATCH[0], TOP + 0.42, WATCH[2]], [WATCH[0], TOP + 0.42, WATCH[2]], 30, 2.6, -0.02);
const C_WIDE = move([-3.2, TOP + 3.8, 12.0], [-2.4, TOP + 3.2, 10.6], [0.0, TOP + 2.2, -0.5], [0.0, TOP + 2.0, -0.5], 36, 3.0);
const C_PLACARD = move([2.3, TOP + 8.8, -1.2], [2.0, TOP + 9.1, -1.6], [2.0, TOP + 9.0, -4.8], [2.0, TOP + 9.0, -4.8], 40, 2.4, 0.03, -0.02);
const C_REVEAL = move([2.0, TOP + 9.0, -2.0], [0.6, TOP + 5.0, 9.5], [2.0, TOP + 9.0, -4.8], [1.4, TOP + 5.6, -2.0], 38, 1.15);
const STC: V = [SC[0], SC[1] + 1.3, SC[2]];
const C_TWIST = move([0, SC[1] + 2.2, 11], [0, SC[1] + 2.0, 8.6], [0, SC[1] + 1.5, 0], STC, 34, 2.6);
const C_TAX = move([-1.2, SC[1] + 2.0, 6.0], [-0.6, SC[1] + 1.8, 5.0], [1.2, SC[1] + 1.2, 0], [1.2, SC[1] + 1.2, 0], 34, 2.6, -0.02);
const C_CHEST = move([0.4, SC[1] + 4.6, 11.6], [0.8, SC[1] + 4.0, 10.4], [1.3, SC[1] + 1.4, -0.2], [1.3, SC[1] + 1.3, -0.2], 36, 2.4, 0.02);
const C_MACRO = move([0.4, SC[1] + 1.4, 3.6], [0.2, SC[1] + 1.3, 3.0], STC, STC, 32, 2.2);
const C_ORBIT = (d: number): CamKey[] => [{t: 0, pos: [-3.6, SC[1] + 2.4, 5.6], look: [0.9, SC[1] + 1.2, 0], fov: 34, roll: -0.02}, {t: 0.02, pos: [3.4, SC[1] + 2.6, 6.2], look: [0.9, SC[1] + 1.2, 0], fov: 34, roll: 0.02, dur: Math.max(1, d - 0.1)}];
const outKeys = (d: number): CamKey[] => [{t: 0, pos: [ALM[0] - 3.0, TOP + 3.6, ALM[2] + 9.0], look: HOOK_LOOK, fov: 36, roll: -0.02}, {t: 0.02, pos: HOOK_A, look: HOOK_LOOK, fov: 34, dur: Math.max(0.6, d - 0.06), roll: 0}];

/* ------------------------------------------------------------------ the reel */

export const Days065: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const fps = useVideoConfig().fps;
	const t = useCurrentFrame() / fps;
	const raw = anchors(words, [
		['youd blow', 'you would blow', 'blow'],
		['and wake', 'wake'],
		['gone'],
		['by law', 'law'],
		['even in', 'colonies'],
		['why'],
		['the old calendar', 'old calendar', 'calendar'],
		['and over', 'over the centuries', 'centuries'],
		['piled'],
		['much of europe', 'europe'],
		['britain held', 'held out', 'held'],
		['legend'],
		['give us', 'give'],
		['probably a myth', 'probably'],
		['but heres', 'but here is', 'twist'],
		['the days never', 'never'],
		['the tax year', 'tax year', 'tax'],
		['and the treasury', 'treasury'],
		['so it moved', 'moved'],
		['in 1800', '1800', 'eighteen'],
		['thats why', 'that is why', 'why'],
		['so the 11', 'so the eleven', 'so the'],
	]);
	const [aBlow, aWake, aGone, aLaw, aEven, aWhy, aOld, aOver, aPiled, aMuch, aHeld, aLegend, aGive, aMyth, aTwist, aNever, aTax, aTreasury, aMoved, a1800, aThats, aSo] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const SHARP = () => ({focus: 60, bokeh: 0.02, range: 4000});
	const macro = (focus: number, bokeh = 1.4, range = 2.5) => () => ({focus, bokeh, range});
	// hook: pages 2..13 tear away, one every ~0.13 s, leaving the 14th
	const hookTears = ['s2', ...LOST].map((key, i) => ({key, at: 0.55 + i * Math.min(0.13, (aBlow - 1.0) / 12)}));
	const intoChest = (i: number) => (t - (aTreasury + 0.3 + i * Math.min(0.16, (aMoved + 0.8 - aTreasury) / 13))) / 0.7;
	const chestTop = [CHEST[0], CHEST[1] + 2.4, CHEST[2]];
	void aOld; void aPiled; void aGive; void aNever;

	const shots: Shot[] = [
		// HOOK: the almanac by candlelight on Wednesday the 2nd; eleven pages rip away to Thursday the 14th
		{start: 0, end: aBlow, render: (lt) => (<><Preload /><Room t={t} /><Almanac t={t} top="s14" tears={hookTears} position={ALM} /><View t={lt} keys={C_HOOK} shake={kicks(lt, hookTears.map((x) => x.at + 0.05), 0.006)} /></>), lens: macro(9.6, 1.0, 4)},
		// you'd blow out your candle on Wednesday the 2nd: the flame, the page behind it soft
		{start: aBlow, end: aWake, render: (lt, d) => (<><Preload /><Room t={t} candle={1 - smoother(clamp01((lt - (d - 0.55)) / 0.35))} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={C_CANDLE} /></>), lens: macro(3.0, 1.6, 1.6)},
		// and wake up on Thursday the 14th: morning sun, the page says 14
		{start: aWake, end: aGone, render: (lt, d) => (<><Preload /><Room t={t} candle={0} day={smoother(clamp01(lt / Math.max(0.6, d * 0.7)))} /><Almanac t={t} top="s14" position={ALM} /><View t={lt} keys={C_MORNING} /></>), lens: macro(4.2, 1.2, 2.5)},
		// gone. by law: the printed Act, the seal stamps on "law"
		{start: aGone, end: aEven, render: (lt) => (<><Preload /><Room t={t} candle={0} day={1} /><Act t={t} seal={aLaw + 0.05} /><View t={lt} keys={C_ACT} shake={kicks(lt, [aLaw + 0.05 - aGone], 0.02)} /></>), lens: macro(6.2, 0.9, 3)},
		// even in the American colonies: the globe turns to North America
		{start: aEven, end: aWhy, render: (lt) => (<><Preload /><Room t={t} candle={0} day={1} globe={gs(t, aEven, -0.4, -0.05)} /><Almanac t={t} top="s14" position={ALM} /><View t={lt} keys={C_GLOBE([GLOBE[0] - 0.5, TOP + 3.4, 2.9], [GLOBE[0] - 0.3, TOP + 3.1, 2.4], 1.95)} /></>), lens: macro(3.3, 1.4, 1.5)},
		// why? the old calendar ran 11 minutes too long: the grandfather clock
		{start: aWhy, end: aOver, render: (lt) => (<><Preload /><Room t={t} candle={0} day={0.8} /><Almanac t={t} top="s14" position={ALM} /><View t={lt} keys={C_CLOCK} /></>), lens: macro(2.25, 1.6, 0.8)},
		// over the centuries, minutes piled up into days: the room cycles day and night, pages tear off nonstop
		{start: aOver, end: aMuch, render: (lt, d) => (<><Preload /><Room t={t} candle={0.5 + 0.5 * Math.cos(lt * 8)} day={0.5 - 0.5 * Math.cos(lt * 8)} /><Almanac t={t} top="s2" tears={Array.from({length: 40}, (_, i) => ({key: LOST[i % 11], at: aOver + 0.1 + i * (d / 40)}))} position={ALM} /><View t={lt} keys={C_WIDE} /></>), lens: SHARP},
		// much of Europe fixed it in 1582: the globe on Europe
		{start: aMuch, end: aHeld, render: (lt) => (<><Preload /><Room t={t} candle={1} day={0.25} globe={gs(t, aMuch, -1.2, -1.38)} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={C_GLOBE([GLOBE[0] + 0.4, TOP + 4.1, 2.6], [GLOBE[0] + 0.2, TOP + 3.8, 2.1], 2.2)} /></>), lens: macro(3.2, 1.4, 1.5)},
		// Britain held out for 170 years: tight on Britain, a slow turn
		{start: aHeld, end: aLegend, render: (lt) => (<><Preload /><Room t={t} candle={1} day={0.25} globe={gs(t, aHeld, -1.38, -1.3)} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={C_GLOBE([GLOBE[0], TOP + 4.0, 1.7], [GLOBE[0], TOP + 3.8, 1.45], 2.4)} /></>), lens: macro(2.2, 1.8, 0.8)},
		// legend says crowds shouted "give us our eleven days": the placard in torchlight
		{start: aLegend, end: aMyth, render: (lt) => (<><Preload /><Room t={t} candle={1} placard={1} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={C_PLACARD} shake={[0.03 * noise2D('hx', lt * 2, 0), 0.03 * noise2D('hy', 0, lt * 2), 0]} /></>), lens: macro(3.3, 1.0, 2)},
		// probably a myth: pull back, it's a painting on the bedroom wall
		{start: aMyth, end: aTwist, render: (lt) => (<><Preload /><Room t={t} candle={1} placard={0.4} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={C_REVEAL} /></>), lens: SHARP},
		// the twist: the days never left: the eleven pages hang in the air around the almanac
		{start: aTwist, end: aTax, render: (lt) => (<><Preload /><Studio /><Almanac t={t} top="m25" position={SC} /><FloatingPages t={t} center={SC} /><View t={lt} keys={C_TWIST} shake={kicks(lt, [0.05], 0.012)} /></>), lens: macro(8.6, 0.9, 4)},
		// the tax year used to start on 25 March (Lady Day)
		{start: aTax, end: aTreasury, render: (lt) => (<><Preload /><Studio /><Almanac t={t} top="m25" position={SC} /><FloatingPages t={t} center={SC} /><View t={lt} keys={C_TAX} /></>), lens: macro(5.2, 1.2, 2.5)},
		// the Treasury refused to lose 11 days of tax: the pages fly into the chest, the almanac turns to 5 April
		{start: aTreasury, end: a1800, render: (lt) => (<><Preload /><Studio gold={smoother(clamp01((t - aTreasury - 0.4) / 1.2))} /><Almanac t={t} top="a5" tears={[{key: 'm25', at: aMoved + 0.3}]} position={SC} /><FloatingPages t={t} center={SC} into={intoChest} target={chestTop} /><View t={lt} keys={C_CHEST} /></>), lens: macro(9.0, 0.8, 4)},
		// in 1800, one more day: 5 April tears off to 6 April
		{start: a1800, end: aThats, render: (lt) => (<><Preload /><Studio gold={1} /><Almanac t={t} top="a6" tears={[{key: 'a5', at: a1800 + 0.75}]} position={SC} /><View t={lt} keys={C_MACRO} shake={kicks(lt, [0.8], 0.02)} /></>), lens: macro(3.0, 1.4, 1.6)},
		// that's why the tax year still starts on 6 April: orbit the almanac and the chest
		{start: aThats, end: aSo, render: (lt, d) => (<><Preload /><Studio gold={1} /><Almanac t={t} top="a6" position={SC} /><View t={lt} keys={C_ORBIT(d)} /></>), lens: macro(6.4, 0.8, 4)},
		// so the 11 days Britain deleted still decide when it pays: back to the bedroom, glide into the opening frame (loop)
		{start: aSo, end: end + 3, render: (lt) => (<><Preload /><Room t={t} /><Almanac t={t} top="s2" position={ALM} /><View t={lt} keys={outKeys(LOOP - aSo)} /></>), lens: macro(9.6, 1.0, 4)},
	];
	for (const s of shots) if (!s.lens) s.lens = SHARP;

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.6, threshold: 0.8, saturation: 0, grain: 0.07, vignette: 0.72}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[]}
			sfx={[
				{at: aLaw + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.04, dur: 0.9},
				{at: aTwist + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
				{at: a1800 + 0.8, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.03, dur: 0.6},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.66) 0%, rgba(4,4,6,0.4) 24%, rgba(4,4,6,0) 42%)'}} />
					<Title kicker="SEPTEMBER 1752" text="Britain deleted 11 days" at={-0.6} until={aBlow} size={104} />
					<Title kicker="WEDNESDAY" text="2 September" at={aBlow + 0.1} until={aWake} size={112} />
					<Title kicker="THE NEXT MORNING" text="14 September" at={aWake + 0.1} until={aGone} size={112} />
					<Title kicker="CALENDAR ACT, 1750" text="Gone. By law." at={aGone + 0.05} until={aEven} size={116} />
					<Title kicker="ALSO" text="The American colonies" at={aEven + 0.05} until={aWhy} size={96} />
					<Title kicker="THE OLD CALENDAR" text="11 minutes too long. Every year." at={aWhy + 0.1} until={aOver} size={92} />
					<Counter top={250} until={aMuch} roll={0.9} unit=" days"
						stages={[
							{t: aOver + 0.2, value: 1, label: 'adrift'},
							{t: aOver + (aMuch - aOver) * 0.6, value: 10, label: 'adrift by 1582'},
						]} />
					<Title kicker="1582" text="Europe fixes it" at={aMuch + 0.05} until={aHeld} size={112} />
					<Title kicker="BRITAIN" text="170 years late" at={aHeld + 0.05} until={aLegend} size={112} />
					<Title kicker="THE LEGEND" text="Give us our 11 days!" at={aLegend + 0.05} until={aMyth} size={104} />
					<Title kicker="HISTORIANS" text="Probably a myth" at={aMyth + 0.05} until={aTwist} size={112} />
					<Title kicker="THE TWIST" text="The days never left" at={aTwist + 0.05} until={aTax} size={110} />
					<Title kicker="THE TAX YEAR" text="Started 25 March" at={aTax + 0.05} until={aTreasury} size={110} />
					<Title kicker="THE TREASURY" text="+11 days of tax" at={aTreasury + 0.05} until={a1800} size={112} />
					<Title kicker="1800" text="+1 more day" at={a1800 + 0.05} until={aThats} size={116} />
					<Title kicker="UK TAX YEAR, STILL" text="Starts 6 April" at={aThats + 0.05} until={LOOP - 0.6} size={116} />
				</>
			}
		/>
	);
};

/** Globe spin easing from spin0 to spin1 over 2.4 s from `from`. */
const gs = (t: number, from: number, spin0: number, spin1: number) => lerp(spin0, spin1, smoother(clamp01((t - from) / 2.4)));
