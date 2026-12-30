/**
 * 030 This bridge ripped itself apart (Tacoma Narrows, 7 Nov 1940). diorama-3d family, looped, wild card.
 * One fixed subject: the bridge over the strait, seen as a tilt-shift miniature under a storm sky. The deck is a live
 * simulation: an antisymmetric torsional mode (node at mid-span, up to 45 degrees, one cycle every 5 s), rolling
 * vertical waves ("Galloping Gertie"), and at the end of the story a 600 ft centre section that breaks and falls.
 * A simulation HUD reads out wind, twist angle and clock time. The twist ends with a glide back to frame 1 (loop).
 * Real assets: Poly Haven HDRI (overcast) and materials (concrete, metal, rusted metal, tundra ground), ambientCG
 * (rope, leather). Bridge, swing and wind streaks are built from primitives (abstract structure / diagram).
 * World units: 1 = 10 m. Water at y=0, deck about 6 units above it, towers 13.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, lerp, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {INTER, MONO, YELLOW, clamp, ease} from '../../lib/ui';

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
		} else out.push((out[out.length - 1] ?? 0) + 2.0);
	}
	return out;
};
const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

/* ------------------------------------------------------------------ geometry constants */

const L = 42.7; // half main span (853 m)
const SIDE = 33.5; // side spans (335 m)
const DECK = 6.0; // deck height above water
const TOWER = 13.0; // tower top
const W = 0.6; // half deck width (11.9 m wide)
const GD = 0.24; // girder depth
const PERIOD = 5; // seconds per twist cycle (WSDOT)
const BREAK = [-9.1, 9.1]; // 600 ft (183 m) centre section

/** Bridge state: twist amplitude (degrees), galloping amplitude (units), break progress (seconds since it broke, <0 = intact). */
type State = {s: number; twist: number; gal: number; broke: number};
const theta = (x: number, st: State) => {
	if (Math.abs(x) > L) return 0;
	return (st.twist * Math.PI / 180) * Math.sin((Math.PI * x) / L) * Math.cos((2 * Math.PI * st.s) / PERIOD);
};
const lift = (x: number, st: State) => {
	if (Math.abs(x) > L) return 0;
	const env = Math.cos((Math.PI * x) / (2 * L));
	return st.gal * env * Math.sin((x / (2 * L)) * Math.PI * 9 - (2 * Math.PI * st.s) / 2.2);
};
/** Extra fall for the broken centre section. */
const fall = (x: number, st: State) => {
	if (st.broke < 0 || x < BREAK[0] || x > BREAK[1]) return {dy: 0, rx: 0, rz: 0};
	const u = st.broke;
	const dy = Math.min(DECK + 1.2, 0.5 * 9.8 * 0.35 * u * u); // slowed: miniature reads better
	return {dy, rx: 0.45 * smoother(u / 1.8), rz: 0.12 * smoother(u / 1.8) * (x / BREAK[1])};
};
/** World position of a point on the deck cross-section: (x, along-width offset w, up offset h). */
const deckPoint = (x: number, w: number, h: number, st: State): number[] => {
	const a = theta(x, st);
	const f = fall(x, st);
	const ca = Math.cos(a + f.rx), sa = Math.sin(a + f.rx);
	const y = DECK + lift(x, st) - f.dy + w * sa + h * ca + f.rz * w;
	const z = w * ca - h * sa;
	return [x, y, z];
};

/* ------------------------------------------------------------------ procedural textures */

/** Tiling normal map for wind-driven water (sum of sines + noise), made once. */
const waterNormal = (() => {
	const N = 512;
	const data = new Uint8Array(N * N * 4);
	const hgt = (x: number, y: number) => {
		let v = 0;
		for (let k = 0; k < 22; k++) {
			const a = hash(k, 1) * Math.PI * 2, f = 3 + Math.floor(hash(k, 2) * 21);
			v += Math.sin((Math.cos(a) * x + Math.sin(a) * y) * f * 2 * Math.PI + hash(k, 3) * 6) / f;
		}
		return v;
	};
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		const x = i / N, y = j / N, e = 1 / N;
		const dx = (hgt(x + e, y) - hgt(x - e, y)) * 6, dy = (hgt(x, y + e) - hgt(x, y - e)) * 6;
		const n = new THREE.Vector3(-dx, -dy, 1).normalize();
		const o = (j * N + i) * 4;
		data[o] = (n.x * 0.5 + 0.5) * 255; data[o + 1] = (n.y * 0.5 + 0.5) * 255; data[o + 2] = (n.z * 0.5 + 0.5) * 255; data[o + 3] = 255;
	}
	const tx = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
	tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
	tx.generateMipmaps = true;
	tx.minFilter = THREE.LinearMipmapLinearFilter;
	tx.magFilter = THREE.LinearFilter;
	tx.anisotropy = 8;
	tx.needsUpdate = true;
	return tx;
})();

/* ------------------------------------------------------------------ preload (lesson from 022) */

const Preload: React.FC = () => {
	usePBR('concrete', 1);
	usePBR('metal', 1);
	usePBR('rustmetal', 1);
	usePBR('tundra', 1);
	usePBR('acg_rope', 1);
	usePBR('acg_leather', 1);
	useLoader(HDRLoader, ['hdr_overcast', 'hdr_studio'].map((h) => staticFile(`assets/${h}.hdr`)), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/* ------------------------------------------------------------------ the deck (deforming ribbon box) */

const STATIONS = (() => {
	const xs: number[] = [];
	const x0 = -L - SIDE, x1 = L + SIDE;
	for (let x = x0; x <= x1 + 1e-6; x += 0.5) xs.push(+x.toFixed(3));
	for (const b of BREAK) { xs.push(b - 0.02, b + 0.02); }
	return xs.sort((a, b) => a - b);
})();

/** Cross-section corners (w, h): top-left, top-right, bottom-right, bottom-left. */
const SECTION: number[][] = [[-W, 0], [W, 0], [W, -GD], [-W, -GD]];

const useRibbon = (section: number[][], closed: boolean) => useMemo(() => {
	const n = STATIONS.length, m = section.length;
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * m * 3), 3));
	const uv = new Float32Array(n * m * 2);
	for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { uv[(i * m + k) * 2] = STATIONS[i] / 6; uv[(i * m + k) * 2 + 1] = k / (m - 1 || 1); }
	g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	const idx: number[] = [];
	for (let i = 0; i < n - 1; i++) {
		// leave a gap at each break line (the section is drawn separately when it falls)
		if (BREAK.some((b) => STATIONS[i] < b && STATIONS[i + 1] > b)) continue;
		const kmax = closed ? m : m - 1;
		for (let k = 0; k < kmax; k++) {
			const a = i * m + k, b = i * m + ((k + 1) % m), c = (i + 1) * m + k, d = (i + 1) * m + ((k + 1) % m);
			idx.push(a, c, b, b, c, d);
		}
	}
	g.setIndex(idx);
	return g;
}, [section, closed]);

const fillRibbon = (g: THREE.BufferGeometry, section: number[][], st: State) => {
	const p = g.getAttribute('position') as THREE.BufferAttribute;
	const m = section.length;
	STATIONS.forEach((x, i) => {
		section.forEach(([w, h], k) => {
			const q = deckPoint(x, w, h, st);
			p.setXYZ(i * m + k, q[0], q[1], q[2]);
		});
	});
	p.needsUpdate = true;
	g.computeVertexNormals();
	g.computeBoundingSphere();
};

const LINE: number[][] = [[-0.03, 0.004], [0.03, 0.004]];
const RAIL_L: number[][] = [[-W, 0.0], [-W, 0.09]];
const GIRD_L: number[][] = [[-W - 0.006, 0.03], [-W - 0.006, -GD - 0.03]];
const GIRD_R: number[][] = [[W + 0.006, -GD - 0.03], [W + 0.006, 0.03]];
const RAIL_R: number[][] = [[W, 0.09], [W, 0.0]];

const Deck: React.FC<{st: State}> = ({st}) => {
	const road = usePBR('concrete', [1, 1]);
	const steel = usePBR('metal', [1, 1]);
	const g = useRibbon(SECTION, true);
	const line = useRibbon(LINE, false);
	const rl = useRibbon(RAIL_L, false), rr = useRibbon(RAIL_R, false);
	const gl = useRibbon(GIRD_L, false), gr = useRibbon(GIRD_R, false);
	fillRibbon(gl, GIRD_L, st);
	fillRibbon(gr, GIRD_R, st);
	fillRibbon(g, SECTION, st);
	fillRibbon(line, LINE, st);
	fillRibbon(rl, RAIL_L, st);
	fillRibbon(rr, RAIL_R, st);
	return (
		<>
			<mesh geometry={g} castShadow receiveShadow>
				<meshStandardMaterial {...road} color="#9a968e" roughness={0.9} side={THREE.DoubleSide} />
			</mesh>
			<mesh geometry={line}>
				<meshStandardMaterial color="#d8c27a" roughness={0.7} side={THREE.DoubleSide} />
			</mesh>
			{[gl, gr].map((gg, i) => <mesh key={i} geometry={gg} castShadow receiveShadow><meshStandardMaterial {...steel} color="#4f5653" metalness={0.55} roughness={0.5} side={THREE.DoubleSide} /></mesh>)}
			<mesh geometry={rl} castShadow><meshStandardMaterial {...steel} color="#5d6260" metalness={0.6} roughness={0.5} side={THREE.DoubleSide} /></mesh>
			<mesh geometry={rr} castShadow><meshStandardMaterial {...steel} color="#5d6260" metalness={0.6} roughness={0.5} side={THREE.DoubleSide} /></mesh>
		</>
	);
};

/* ------------------------------------------------------------------ cables, suspenders, towers */

const cableY = (x: number) => {
	const ax = Math.abs(x);
	if (ax <= L) return DECK + 0.5 + (TOWER - DECK - 0.5) * (x / L) ** 2;
	const u = (ax - L) / SIDE; // side span down to the anchorage
	return TOWER - (TOWER - DECK - 0.2) * (u * 0.85 + 0.15 * u * u);
};
const Cables: React.FC = () => {
	const steel = usePBR('metal', [40, 1]);
	const geo = useMemo(() => [-1, 1].map((sz) => {
		const pts: THREE.Vector3[] = [];
		for (let x = -L - SIDE; x <= L + SIDE + 1e-6; x += 0.8) pts.push(new THREE.Vector3(x, cableY(x), sz * (W + 0.05)));
		return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.07, 8, false);
	}), []);
	return <>{geo.map((g, i) => <mesh key={i} geometry={g} castShadow><meshStandardMaterial {...steel} color="#7b807c" metalness={0.8} roughness={0.35} /></mesh>)}</>;
};

const HANGERS = (() => {
	const xs: number[] = [];
	for (let x = -L - SIDE + 1.2; x < L + SIDE - 1; x += 1.25) if (Math.abs(Math.abs(x) - L) > 0.6) xs.push(x);
	return xs;
})();
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
const hangerMat = new THREE.MeshStandardMaterial({color: '#6f7470', metalness: 0.7, roughness: 0.4});
const Suspenders: React.FC<{st: State}> = ({st}) => {
	const mesh = useMemo(() => {
		const m = new THREE.InstancedMesh(unitCyl, hangerMat, HANGERS.length * 2);
		m.castShadow = true;
		return m;
	}, []);
	const mtx = useMemo(() => new THREE.Matrix4(), []);
	const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
	let k = 0;
	for (const x of HANGERS) for (const sz of [-1, 1]) {
		const broken = st.broke >= 0 && x > BREAK[0] && x < BREAK[1];
		const top = new THREE.Vector3(x, cableY(x), sz * (W + 0.05));
		let bot = new THREE.Vector3(...(deckPoint(x, sz * W, 0.05, st) as [number, number, number]));
		if (broken) bot = top.clone().add(new THREE.Vector3(0, -1.2 - 0.4 * hash(x * 10, sz), 0)); // snapped, dangling
		const d = bot.clone().sub(top);
		const len = d.length();
		const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
		mtx.compose(top.clone().add(d.multiplyScalar(0.5)), q, new THREE.Vector3(0.018, len, 0.018));
		mesh.setMatrixAt(k++, mtx);
	}
	mesh.count = k;
	mesh.instanceMatrix.needsUpdate = true;
	return <primitive object={mesh} />;
};

const Tower: React.FC<{x: number}> = ({x}) => {
	const steel = usePBR('metal', [1, 6]);
	const conc = usePBR('concrete', [2, 2]);
	const legH = TOWER + 0.3 - 1.4;
	return (
		<group position={[x, 0, 0]}>
			{/* concrete pier */}
			<mesh position={[0, 0.2, 0]} castShadow receiveShadow>
				<boxGeometry args={[2.0, 3.2, 3.6]} />
				<meshStandardMaterial {...conc} color="#8f8b84" roughness={0.95} />
			</mesh>
			{[-1, 1].map((sz) => (
				<mesh key={sz} position={[0, 1.4 + legH / 2, sz * (W + 0.1)]} castShadow receiveShadow>
					<boxGeometry args={[0.55, legH, 0.4]} />
					<meshStandardMaterial {...steel} color="#8f9792" metalness={0.45} roughness={0.55} />
				</mesh>
			))}
			{/* portal struts and X-bracing between the legs */}
			{[DECK - 0.5, 9.0, 11.4, TOWER - 0.1].map((y, i) => (
				<mesh key={i} position={[0, y, 0]} castShadow>
					<boxGeometry args={[0.45, i === 3 ? 0.55 : 0.32, 2 * (W + 0.1)]} />
					<meshStandardMaterial {...steel} color="#8f9792" metalness={0.45} roughness={0.55} />
				</mesh>
			))}
			{[[2.2, DECK - 0.6], [DECK + 0.4, 9.0]].map(([y0, y1], i) => {
				const h = y1 - y0, wv = 2 * (W + 0.1), len = Math.hypot(h, wv), a = Math.atan2(wv, h);
				return [a, -a].map((r, j) => (
					<mesh key={`${i}${j}`} position={[0, (y0 + y1) / 2, 0]} rotation={[r, 0, 0]} castShadow>
						<boxGeometry args={[0.18, len, 0.12]} />
						<meshStandardMaterial {...steel} color="#8f9792" metalness={0.45} roughness={0.55} />
					</mesh>
				));
			})}
			{/* cable saddles */}
			{[-1, 1].map((sz) => (
				<mesh key={`s${sz}`} position={[0, TOWER + 0.25, sz * (W + 0.05)]} castShadow>
					<boxGeometry args={[0.9, 0.4, 0.3]} />
					<meshStandardMaterial color="#555b58" metalness={0.6} roughness={0.5} />
				</mesh>
			))}
		</group>
	);
};

/** The falling centre section: its own ribbon (stations inside the break), plus a splash when it hits. */
const SPLASH = Array.from({length: 160}, (_, i) => i);
const Splash: React.FC<{st: State}> = ({st}) => {
	if (st.broke < 0) return null;
	const hitT = Math.sqrt((2 * (DECK + 0.4)) / (9.8 * 0.35));
	const u = st.broke - hitT;
	if (u < 0 || u > 3.2) return null;
	const mesh = (
		<>
			{SPLASH.map((i) => {
				const x = lerp(BREAK[0], BREAK[1], hash(i, 1));
				const vz = (hash(i, 2) - 0.5) * 3.0, vy = 2.5 + 4 * hash(i, 3), vx = (hash(i, 4) - 0.5) * 1.2;
				const y = vy * u - 0.5 * 9.8 * 0.6 * u * u;
				if (y < -0.2) return null;
				const s = 0.08 + 0.18 * hash(i, 5);
				return (
					<mesh key={i} position={[x + vx * u, Math.max(0, y), vz * u]} scale={s * (1 + u * 0.6)}>
						<sphereGeometry args={[1, 8, 6]} />
						<meshStandardMaterial color="#e9eef0" roughness={0.6} transparent opacity={clamp01(1 - u / 3.2) * 0.85} />
					</mesh>
				);
			})}
			{/* foam ring */}
			<mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1 + u * 0.5, 1 + u * 0.8, 1]}>
				<ringGeometry args={[BREAK[1] * 0.6, BREAK[1] * 1.05, 64]} />
				<meshStandardMaterial color="#dfe5e6" roughness={0.8} transparent opacity={0.6 * clamp01(1 - u / 3.2)} />
			</mesh>
		</>
	);
	return mesh;
};

/* ------------------------------------------------------------------ the world */

const Water: React.FC<{s: number}> = ({s}) => {
	const nm = useMemo(() => { const t = waterNormal.clone(); t.repeat.set(140, 140); t.needsUpdate = true; return t; }, []);
	const nm2 = useMemo(() => { const t = waterNormal.clone(); t.repeat.set(37, 37); t.rotation = 0.9; t.needsUpdate = true; return t; }, []);
	nm.offset.set(s * 0.004, -s * 0.02);
	nm2.offset.set(-s * 0.002, -s * 0.006);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
			<planeGeometry args={[900, 900]} />
			<meshPhysicalMaterial color="#2c3a3c" roughness={0.3} metalness={0.05} normalMap={nm} normalScale={new THREE.Vector2(0.18, 0.18)} clearcoat={0.8} clearcoatRoughness={0.12} clearcoatNormalMap={nm2} clearcoatNormalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={1.1} />
		</mesh>
	);
};

/** The two shores of the Narrows: wooded bluffs rising from the water at each end. */
const Shore: React.FC<{side: number}> = ({side}) => {
	const ground = usePBR('tundra', [14, 14]);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(160, 260, 120, 160);
		const p = g.getAttribute('position') as THREE.BufferAttribute;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), y = p.getY(i);
			const d = x + 80; // distance from the water's edge
			const h = 14 * smoother(clamp01(d / 30)) + 2.5 * Math.sin(y * 0.07 + x * 0.05) + 1.5 * Math.sin(y * 0.19 - x * 0.13) * smoother(clamp01(d / 20));
			p.setZ(i, h - 1.2);
		}
		g.computeVertexNormals();
		return g;
	}, []);
	return (
		<mesh geometry={geo} rotation={[-Math.PI / 2, 0, side < 0 ? Math.PI : 0]} position={[side * (L + SIDE + 74), 0, 0]} receiveShadow castShadow>
			<meshStandardMaterial {...ground} color="#6e7563" roughness={1} />
		</mesh>
	);
};

/** Anchorages and approach road on each shore. */
const Anchor: React.FC<{side: number}> = ({side}) => {
	const conc = usePBR('concrete', [2, 1]);
	return (
		<group position={[side * (L + SIDE + 1.2), 0, 0]}>
			<mesh position={[0, DECK / 2, 0]} castShadow receiveShadow>
				<boxGeometry args={[3.2, DECK + 0.6, 3.2]} />
				<meshStandardMaterial {...conc} color="#8d8982" roughness={0.95} />
			</mesh>
			<mesh position={[side * 12, DECK + 0.05, 0]} receiveShadow>
				<boxGeometry args={[22, 0.2, 1.3]} />
				<meshStandardMaterial {...conc} color="#76736d" roughness={0.95} />
			</mesh>
		</group>
	);
};

/** Wind made visible: thin streaks blowing across the strait at a steady speed (40 mph), in +z. */
const STREAKS = 420;
const streakGeo = new THREE.BoxGeometry(0.01, 0.01, 1);
const streakMat = new THREE.MeshBasicMaterial({color: '#e8eef2', transparent: true, opacity: 0.22, depthWrite: false});
const Wind: React.FC<{s: number; opacity?: number; area?: number[]}> = ({s, opacity = 0.22, area = [-70, 70, DECK - 4, DECK + 8]}) => {
	const mesh = useMemo(() => new THREE.InstancedMesh(streakGeo, streakMat, STREAKS), []);
	streakMat.opacity = opacity;
	const mtx = useMemo(() => new THREE.Matrix4(), []);
	const span = 60, v = 1.8; // units per second (18 m/s ~ 40 mph)
	for (let i = 0; i < STREAKS; i++) {
		const x = lerp(area[0], area[1], hash(i, 1)), y = lerp(area[2], area[3], hash(i, 2));
		const z = (((hash(i, 3) * span + s * v * (0.85 + 0.3 * hash(i, 4))) % span) + span) % span - span / 2;
		const len = 1.5 + 3 * hash(i, 5);
		mtx.makeScale(1, 1, len).setPosition(x, y + 0.3 * Math.sin(z * 0.3 + i), z);
		mesh.setMatrixAt(i, mtx);
	}
	mesh.instanceMatrix.needsUpdate = true;
	return <primitive object={mesh} />;
};

/** A 1940s-shaped car (no person), riding the deck at station x. */
const Car: React.FC<{st: State; x: number}> = ({st, x}) => {
	const p = deckPoint(x, 0.22, 0.0, st);
	const a = theta(x, st);
	return (
		<group position={p as [number, number, number]} rotation={[-a, 0, 0]}>
			<group rotation={[0, Math.PI / 2, 0]} scale={0.1}>
				<mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[1.8, 0.6, 4.6]} /><meshPhysicalMaterial color="#2b2e30" roughness={0.3} clearcoat={1} metalness={0.4} /></mesh>
				<mesh position={[0, 1.1, -0.2]} castShadow><boxGeometry args={[1.6, 0.6, 2.2]} /><meshPhysicalMaterial color="#2b2e30" roughness={0.3} clearcoat={1} metalness={0.4} /></mesh>
				<mesh position={[0, 1.12, -0.2]}><boxGeometry args={[1.62, 0.42, 1.8]} /><meshStandardMaterial color="#9fb0b8" roughness={0.1} metalness={0.6} /></mesh>
				{[[-0.85, 1.5], [0.85, 1.5], [-0.85, -1.5], [0.85, -1.5]].map(([wx, wz], i) => (
					<mesh key={i} position={[wx, 0.35, wz]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.36, 0.36, 0.28, 16]} /><meshStandardMaterial color="#111" roughness={0.8} /></mesh>
				))}
			</group>
		</group>
	);
};

/** The way the driver went: glowing marks along the walkway from the car to the tower, drawn in as `p` goes 0..1. */
const Trail: React.FC<{st: State; from: number; to: number; p: number}> = ({st, from, to, p}) => {
	const n = 40;
	return (
		<>
			{Array.from({length: n}, (_, i) => {
				const f = i / (n - 1);
				if (f > p) return null;
				const x = lerp(from, to, f);
				const q = deckPoint(x, -0.42, 0.03, st);
				return (
					<mesh key={i} position={q as [number, number, number]}>
						<sphereGeometry args={[0.045, 8, 6]} />
						<meshBasicMaterial color={[3.2, 2.4, 0.6] as unknown as THREE.Color} toneMapped={false} />
					</mesh>
				);
			})}
		</>
	);
};

const World: React.FC<{st: State; wind?: number; car?: number | null; trail?: number; focusX?: number}> = ({st, wind = 0.2, car = null, trail = -1, focusX = -L / 2}) => (
	<>
		<HdrLight name="hdr_overcast" intensity={0.45} background blur={0.35} bgIntensity={0.5} />
		<fog attach="fog" args={['#7f888d', 30, 170]} />
		<KeyLight position={[focusX - 22, DECK + 30, 26]} intensity={3.4} color="#fff1dc" size={34} target={[focusX, DECK, 0]} />
		<directionalLight position={[focusX + 30, DECK + 12, -40]} intensity={1.6} color="#a9c2e0" />
		<Water s={st.s} />
		<Shore side={-1} />
		<Shore side={1} />
		<Anchor side={-1} />
		<Anchor side={1} />
		<Tower x={-L} />
		<Tower x={L} />
		<Cables />
		<Suspenders st={st} />
		<Deck st={st} />
		<Splash st={st} />
		{car !== null && <Car st={st} x={car} />}
		{trail >= 0 && car !== null && <Trail st={st} from={car - 0.6} to={-L + 1.2} p={trail} />}
		{wind > 0 && <Wind s={st.s} opacity={wind * 0.5} />}
	</>
);

/* ------------------------------------------------------------------ studio scenes: the swing and the wind-tunnel section */

const StudioBase: React.FC = () => (
	<>
		<HdrLight name="hdr_studio" intensity={0.22} background="#07080a" />
		<KeyLight position={[-6, 9, 6]} intensity={4.6} color="#ffe2c2" size={6} target={[0, 2, 0]} />
		<KeyLight position={[6, 6, -6]} intensity={2.4} color="#a9c3ff" size={6} target={[0, 2, 0]} />
		<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
			<planeGeometry args={[60, 60]} />
			<meshStandardMaterial color="#2a2b2e" roughness={0.45} metalness={0.15} />
		</mesh>
	</>
);

/** A playground swing pushed in rhythm: the textbook picture of resonance. Push arrows fire at the back of each swing. */
const Swing: React.FC<{t: number}> = ({t}) => {
	const rope = usePBR('acg_rope', [1, 8]);
	const seat = usePBR('acg_leather', 1);
	const steel = usePBR('metal', [1, 3]);
	const P = 2.4, amp = 0.55 * (0.7 + 0.3 * clamp01(t / 4));
	const a = amp * Math.sin((2 * Math.PI * t) / P);
	const H = 4.2;
	const phase = ((t / P) % 1 + 1) % 1; // push at phase 0.75 (back of the swing)
	const push = Math.max(0, 1 - Math.abs(phase - 0.78) / 0.12);
	return (
		<group>
			{[-1, 1].map((sx) => [-1, 1].map((sz) => (
				<mesh key={`${sx}${sz}`} position={[sx * 1.3, H / 2, sz * 0.9]} rotation={[sz * -0.2, 0, sx * 0.12]} castShadow>
					<cylinderGeometry args={[0.07, 0.07, H + 0.3, 12]} />
					<meshStandardMaterial {...steel} color="#8a5a3c" metalness={0.6} roughness={0.45} />
				</mesh>
			)))}
			<mesh position={[0, H, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
				<cylinderGeometry args={[0.08, 0.08, 3.0, 12]} />
				<meshStandardMaterial {...steel} color="#8a5a3c" metalness={0.6} roughness={0.45} />
			</mesh>
			<group position={[0, H, 0]} rotation={[a, 0, 0]}>
				{[-0.4, 0.4].map((x) => (
					<mesh key={x} position={[x, -1.6, 0]} castShadow>
						<cylinderGeometry args={[0.025, 0.025, 3.2, 8]} />
						<meshStandardMaterial {...rope} color="#c8b48e" roughness={0.95} />
					</mesh>
				))}
				<mesh position={[0, -3.22, 0]} castShadow>
					<boxGeometry args={[1.0, 0.07, 0.42]} />
					<meshStandardMaterial {...seat} color="#4a2f22" roughness={0.6} />
				</mesh>
			</group>
			{/* the rhythmic push: a warm light that flashes on the seat at the back of every swing */}
			<pointLight position={[0, 1.2, -2.2]} color="#ffb867" intensity={18 * push} distance={6} decay={2} />
		</group>
	);
};

/** A section model of the deck in a wind tunnel: H-shaped girder twisting, airflow streaks peeling off its edges. */
const Section: React.FC<{angle: number; s: number}> = ({angle, s}) => {
	const steel = usePBR('metal', [2, 1]);
	const road = usePBR('concrete', [2, 1]);
	return (
		<group position={[0, 2.2, 0]}>
			<group rotation={[angle, 0, 0]}>
				<mesh castShadow receiveShadow><boxGeometry args={[3.0, 0.08, 2.4]} /><meshStandardMaterial {...road} color="#d2cdc4" roughness={0.8} /></mesh>
				<mesh position={[0, 0.045, 0]}><boxGeometry args={[3.0, 0.005, 0.06]} /><meshStandardMaterial color="#d8c27a" roughness={0.7} /></mesh>
				{[-1, 1].map((z) => (
					<mesh key={z} position={[0, -0.18, z * 1.18]} castShadow><boxGeometry args={[3.0, 0.48, 0.06]} /><meshStandardMaterial {...steel} color="#9aa19d" metalness={0.5} roughness={0.45} /></mesh>
				))}
			</group>
			{/* streaks of air: pass the section, then curl into vortices off the edges as the twist grows */}
			{Array.from({length: 70}, (_, i) => {
				const y0 = (hash(i, 1) - 0.5) * 2.4, x = (hash(i, 2) - 0.5) * 2.8;
				const z = ((hash(i, 3) * 10 + s * 3.2) % 10) - 5;
				const behind = clamp01((z + 0.2) / 2);
				const curl = Math.abs(angle) * 1.4 * behind;
				const y = y0 + Math.sin(z * 2.2 + i) * curl * 0.5 - Math.sign(y0) * curl * 0.3;
				return (
					<mesh key={i} position={[x, y, z]} rotation={[Math.sin(z * 2.2 + i) * curl * 0.8, 0, 0]}>
						<boxGeometry args={[0.015, 0.015, 0.9]} />
						<meshBasicMaterial color={[1.3, 1.5, 1.7] as unknown as THREE.Color} toneMapped={false} transparent opacity={0.55} depthWrite={false} />
					</mesh>
				);
			})}
		</group>
	);
};

/* ------------------------------------------------------------------ HUD */

const HUD: React.FC<{at: number; until: number; wind: (t: number) => number; twist: (t: number) => number; clock?: (t: number) => string; top?: number}> = ({at, until, wind, twist, clock, top = 660}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at - 0.02 || t > until + 0.02) return null;
	const p = interpolate(t, [at, at + 0.3], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const cell = (label: string, value: string, color = '#fff') => (
		<div style={{padding: '14px 22px 10px', background: 'rgba(6,10,14,0.6)', borderTop: `3px solid ${color}`, minWidth: 180}}>
			<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 22, letterSpacing: 3, color: 'rgba(255,255,255,0.65)'}}>{label}</div>
			<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 54, lineHeight: 1.1, color, fontVariantNumeric: 'tabular-nums'}}>{value}</div>
		</div>
	);
	const tw = twist(t);
	const failed = Number.isNaN(tw);
	return (
		<div style={{position: 'absolute', top, left: 90, display: 'flex', gap: 14, opacity: p * out, transform: `translateY(${(1 - p) * 16}px)`}}>
			{cell('WIND', `${Math.round(wind(t))} MPH`)}
			{failed ? cell('DECK', 'FAILED', '#ff4d3d') : cell('TWIST', `${tw >= 0 ? '+' : '−'}${Math.abs(Math.round(tw))}°`, Math.abs(tw) > 30 ? '#ff7a59' : YELLOW)}
			{clock && cell('TIME', clock(t))}
		</div>
	);
};

const Strike: React.FC<{text: string; kicker: string; at: number; strikeAt: number; until: number}> = ({text, kicker, at, strikeAt, until}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at - 0.02 || t > until + 0.02) return null;
	const p = interpolate(t, [at, at + 0.35], [0, 1], {...clamp, easing: ease});
	const s = interpolate(t, [strikeAt, strikeAt + 0.3], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	return (
		<div style={{position: 'absolute', top: 290, left: 90, right: 250, opacity: p * out}}>
			<div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22}}>
				<div style={{width: 64, height: 3, background: YELLOW}} />
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 30, letterSpacing: 5, color: YELLOW}}>{kicker}</div>
			</div>
			<div style={{position: 'relative', display: 'inline-block', fontFamily: INTER, fontWeight: 900, fontSize: 112, letterSpacing: -2.5, color: s > 0.5 ? 'rgba(255,255,255,0.55)' : '#fff', textTransform: 'uppercase'}}>
				{text}
				<div style={{position: 'absolute', left: -10, top: '52%', height: 14, width: `calc(${s * 100}% + ${s * 20}px)`, opacity: s > 0 ? 1 : 0, background: '#ff4d3d', transform: 'rotate(-4deg)'}} />
			</div>
		</div>
	);
};

/* ------------------------------------------------------------------ cameras */

type V = number[];
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]; creep?: number}> = ({t, keys, shake = [0, 0, 0], creep = 0.04}) => {
	const c = camPath(keys, t, creep);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: V, b: V, la: V, lb: V, fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const Q = -L / 2; // quarter span, where the twist is largest
const HOOK_A: V = [Q + 14, DECK + 1.8, 10.5], HOOK_B: V = [Q + 12.5, DECK + 1.6, 9.5];
const HOOK_LOOK: V = [Q - 3, DECK + 0.1, 0];
const C_HOOK = move(HOOK_A, HOOK_B, HOOK_LOOK, HOOK_LOOK, 34, 2.3, 0.03, 0);
const C_WIND = move([Q - 6, DECK + 0.9, 7.5], [Q - 3, DECK + 0.7, 6.0], [Q + 6, DECK + 0.4, 0], [Q + 6, DECK + 0.4, 0], 36, 2.4, -0.04);
const C_EST = move([-25, 42, 95], [-15, 36, 82], [0, 5, 0], [0, 5, 0], 30, 2.0);
const C_TOWER = move([-L + 9, DECK + 2, 11], [-L + 6.5, DECK + 3.5, 8.5], [-L, DECK + 4.5, 0], [-L, DECK + 5.5, 0], 34, 1.4, 0.03);
const C_GAL_SIDE = move([Q - 16, DECK + 3.2, 15], [Q - 13, DECK + 2.8, 13], [Q + 6, DECK, 0], [Q + 8, DECK, 0], 34, 2.4);
const C_GAL_LOW = move([-L + 6, DECK - 1.5, 14], [-L + 9, DECK - 1.0, 12], [Q, DECK, 0], [Q + 3, DECK, 0], 34, 2.0, 0.02);
const C_DECK = move([Q - 9, DECK + 1.3, 0.2], [Q - 7, DECK + 1.1, 0.15], [Q + 10, DECK + 0.2, 0], [Q + 10, DECK + 0.2, 0], 36, 2.4);
const C_DECK2 = move([Q + 9, DECK + 1.0, 2.8], [Q + 7, DECK + 0.9, 2.4], [Q - 3, DECK, 0], [Q - 3, DECK, 0], 36, 2.2, 0.02);
const C_TWIST = move([Q + 16, DECK + 6, 18], [Q + 13, DECK + 5, 15], [Q, DECK, 0], [Q, DECK, 0], 32, 2.4);
const C_EDGEUP = move([Q + 3, DECK + 0.4, 6.0], [Q + 2.2, DECK + 0.6, 5.0], [Q, DECK + 0.6, 0.6], [Q, DECK + 0.8, 0.6], 36, 1.6, 0.04);
const C_EDGEDN = move([Q - 4.2, DECK + 1.9, 4.6], [Q - 3.4, DECK + 1.6, 3.9], [Q + 0.5, DECK - 0.2, -0.3], [Q + 0.5, DECK - 0.3, -0.3], 36, 1.4, -0.04);
const C_ENDON = move([Q - 13, DECK + 2.0, 8.5], [Q - 11.5, DECK + 1.8, 7.8], [Q + 3, DECK, 0], [Q + 3, DECK, 0], 36, 2.4);
const C_CAR = move([Q + 3.0, DECK + 1.0, 2.4], [Q + 2.2, DECK + 0.8, 1.9], [Q, DECK + 0.1, 0.2], [Q, DECK + 0.1, 0.2], 34, 2.2, 0.03);
const C_CRAWL = move([Q + 3, DECK + 3.0, 6.0], [-L + 6, DECK + 3.5, 7.5], [Q - 2, DECK, 0], [-L + 1, DECK + 1.0, 0], 34, 2.0);
const C_FALL = move([10.5, 10.5, 16], [9.5, 9.5, 15], [2, 3.2, 0], [2, 2.4, 0], 40, 2.6);
const C_SPLASH = move([10, 2.4, 20], [8, 2.0, 17], [0, 1.2, 0], [0, 1.0, 0], 36, 1.6, -0.03);
const C_SWING = move([7.2, 3.0, 9.6], [6.4, 2.8, 8.6], [0, 2.0, 0], [0, 2.0, 0], 34, 2.0, 0.03);
const C_SWING2 = move([-11.5, 2.4, 5.0], [-10.5, 2.4, 4.6], [0, 2.1, 0], [0, 2.1, 0], 34, 2.0, -0.03);
const C_SEC = move([4.6, 3.0, 5.6], [3.8, 2.8, 4.6], [0, 2.2, 0], [0, 2.2, 0], 34, 2.0, 0.02);
const C_SEC2 = move([-4.8, 2.4, -0.4], [-4.0, 2.4, -0.3], [0, 2.2, 0], [0, 2.2, 0], 36, 2.0);
const C_SEC3 = move([3.0, 4.6, 5.0], [2.4, 3.8, 4.0], [0, 2.2, 0], [0, 2.2, 0], 34, 2.0, -0.02);
const outKeys = (d: number): CamKey[] => [{t: 0, pos: [Q + 18, DECK + 4.5, 14], look: HOOK_LOOK, fov: 34, roll: -0.02}, {t: 0.02, pos: HOOK_A, look: HOOK_LOOK, fov: 34, dur: Math.max(0.6, d - 0.06), roll: 0}];

/* ------------------------------------------------------------------ the reel */

export const Tacoma030: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const fps = useVideoConfig().fps;
	const t = useCurrentFrame() / fps;
	const raw = anchors(words, [
		['the wind'], ['tacoma'], ['its four', 'it is four', 'four'], ['workers'], ['because'], ['that morning', 'morning'], ['roll'],
		['then'], ['one edge', 'edge'], ['the other', 'other'], ['up to 45', 'up to'], ['a driver', 'driver'], ['crawls'],
		['an hour', 'hour later'], ['falls'], ['you were', 'taught'], ['like'], ['in 1991', '1991'], ['showed'], ['each twist', 'each'],
		['that made', 'made'], ['nothing'],
	]);
	const [aWind, aTacoma, aFour, aWorkers, aBecause, aMorning, aRoll, aThen, aEdge, aOther, aUp, aDriver, aCrawls, aHour, aFalls, aYou, aLike, a1991, aShowed, aEach, aMade, aNothing] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const tilt = (focus: number, bokeh = 2.2, range = 6) => () => ({focus, bokeh, range}); // tilt-shift miniature
	const macro = (focus: number, bokeh = 1.3, range = 2.5) => () => ({focus, bokeh, range});

	const full = (s: number): State => ({s, twist: 45, gal: 0, broke: -1});
	const calm = (s: number): State => ({s, twist: 0, gal: 0, broke: -1});
	const gal = (s: number, a: number): State => ({s, twist: 0, gal: a, broke: -1});
	const BREAK_AT = aFalls - 0.5;
	const twistRamp = (lt: number) => 4 + 30 * smoother(clamp01(lt / 2.8));
	const sectionAngle = (lt: number, d: number) => {
		const g = 0.08 + 0.7 * smoother(clamp01(lt / d));
		return g * Math.sin((2 * Math.PI * lt) / 1.6);
	};

	const shots: Shot[] = [
		// HOOK: frame 1, the bridge already twisting hard, tilt-shift wide
		{start: 0, end: aWind, render: (lt) => (<><Preload /><World st={full(t)} wind={0.18} /><View t={lt} keys={C_HOOK} /></>), lens: tilt(18, 1.6, 8)},
		// the wind was only about 40 mph: low on the deck, streaks of wind blowing across
		{start: aWind, end: aTacoma, render: (lt) => (<><Preload /><World st={full(t)} wind={0.32} /><View t={lt} keys={C_WIND} /></>), lens: macro(10, 1.0, 8)},
		// Tacoma, 1940: calm establishing aerial of the strait
		{start: aTacoma, end: aFour, render: (lt) => (<><Preload /><World st={calm(t)} wind={0} focusX={0} /><View t={lt} keys={C_EST} /></>), lens: tilt(98, 2.6, 22)},
		// four months old: the tower rising, push in
		{start: aFour, end: aWorkers, render: (lt) => (<><Preload /><World st={calm(t)} wind={0} /><View t={lt} keys={C_TOWER} /></>), lens: macro(11, 1.0, 8)},
		// Galloping Gertie: side-on, the deck rising and falling in waves
		{start: aWorkers, end: aBecause, render: (lt) => (<><Preload /><World st={gal(t, 0.28)} wind={0.1} /><View t={lt} keys={C_GAL_SIDE} /></>), lens: tilt(44, 2.4, 12)},
		{start: aBecause, end: aMorning, render: (lt) => (<><Preload /><World st={gal(t, 0.28)} wind={0.1} /><View t={lt} keys={C_GAL_LOW} /></>), lens: macro(16, 1.0, 10)},
		// waves up to 5 feet roll down the deck: driver's-eye view along the road, a car riding them
		{start: aMorning, end: aRoll, render: (lt) => (<><Preload /><World st={gal(t, 0.16)} wind={0.12} car={Q + 2} /><View t={lt} keys={C_DECK} /></>), lens: macro(9, 1.1, 6)},
		{start: aRoll, end: aThen, render: (lt) => (<><Preload /><World st={gal(t, 0.16)} wind={0.12} car={Q - 1} /><View t={lt} keys={C_DECK2} /></>), lens: macro(8, 1.1, 6)},
		// just after ten, it twists: the twist starts and grows
		{start: aThen, end: aEdge, render: (lt) => (<><Preload /><World st={{s: t, twist: twistRamp(lt), gal: 0.04, broke: -1}} wind={0.22} /><View t={lt} keys={C_TWIST} /></>), lens: tilt(21, 2.2, 8)},
		// one edge shoots up / the other drops
		{start: aEdge, end: aOther, render: (lt) => (<><Preload /><World st={full(2.2 + lt)} wind={0.25} /><View t={lt} keys={C_EDGEUP} shake={kicks(lt, [0.1], 0.03)} /></>), lens: macro(5.2, 1.4, 3)},
		{start: aOther, end: aUp, render: (lt) => (<><Preload /><World st={full(-0.3 + lt)} wind={0.25} /><View t={lt} keys={C_EDGEDN} shake={kicks(lt, [0.1], 0.03)} /></>), lens: macro(5.2, 1.4, 3)},
		// up to 45 degrees, every 5 seconds: end-on down the deck
		{start: aUp, end: aDriver, render: (lt) => (<><Preload /><World st={full(-0.6 + lt)} wind={0.2} /><View t={lt} keys={C_ENDON} /></>), lens: tilt(14, 1.4, 8)},
		// a driver abandons his car: the empty car on the tilting deck
		{start: aDriver, end: aCrawls, render: (lt) => (<><Preload /><World st={full(t)} wind={0.2} car={Q} /><View t={lt} keys={C_CAR} /></>), lens: macro(2.9, 1.6, 1.2)},
		// crawls all the way to a tower: the route lights up to the tower
		{start: aCrawls, end: aHour, render: (lt, d) => (<><Preload /><World st={full(t)} wind={0.15} car={Q} trail={smoother(clamp01(lt / (d * 0.9)))} /><View t={lt} keys={C_CRAWL} /></>), lens: tilt(9, 1.6, 6)},
		// an hour later, 600 feet of road falls into the water
		{start: aHour, end: aFalls + 1.0, render: (lt) => (<><Preload /><World st={{...full(t), broke: t - BREAK_AT}} wind={0.15} focusX={2} /><View t={lt} keys={C_FALL} shake={kicks(lt, [BREAK_AT - aHour + 0.05], 0.05)} /></>), lens: macro(17, 0.8, 10)},
		{start: aFalls + 1.0, end: aYou, render: (lt) => (<><Preload /><World st={{...full(t), broke: t - BREAK_AT}} wind={0.12} focusX={0} /><View t={lt} keys={C_SPLASH} shake={kicks(lt, [0.05], 0.04)} /></>), lens: macro(18, 1.0, 10)},
		// the textbook story: resonance, pushing a swing in time
		{start: aYou, end: aLike, render: (lt) => (<><Preload /><StudioBase /><Swing t={t - aYou} /><View t={lt} keys={C_SWING} /></>), lens: macro(7.5, 1.2, 3)},
		{start: aLike, end: a1991, render: (lt) => (<><Preload /><StudioBase /><Swing t={t - aYou} /><View t={lt} keys={C_SWING2} /></>), lens: macro(6, 1.2, 3)},
		// 1991: a section of the deck in a wind tunnel
		{start: a1991, end: aShowed, render: (lt) => (<><Preload /><StudioBase /><Section angle={0.05 * Math.sin(t * 4)} s={t} /><View t={lt} keys={C_SEC} /></>), lens: macro(6.3, 1.2, 3)},
		{start: aShowed, end: aEach, render: (lt) => (<><Preload /><StudioBase /><Section angle={0.05 * Math.sin(t * 4)} s={t} /><View t={lt} keys={C_SEC2} /></>), lens: macro(4.6, 1.0, 3)},
		// each twist caught more wind: the twist feeds itself and grows
		{start: aEach, end: aMade, render: (lt) => (<><Preload /><StudioBase /><Section angle={sectionAngle(t - aEach, aNothing - aEach)} s={t} /><View t={lt} keys={C_SEC3} /></>), lens: macro(5.6, 1.0, 3)},
		{start: aMade, end: aNothing, render: (lt) => (<><Preload /><StudioBase /><Section angle={sectionAngle(t - aEach, aNothing - aEach)} s={t} /><View t={lt} keys={C_SEC2} shake={kicks(lt, [aNothing - aMade - 0.4], 0.02)} /></>), lens: macro(4.6, 1.0, 3)},
		// nothing pushed it in rhythm: glide back to the opening frame, same twist phase (loop)
		{start: aNothing, end: end + 3, render: (lt) => (<><Preload /><World st={full(t - LOOP)} wind={0.18} /><View t={lt} keys={outKeys(LOOP - aNothing)} /></>), lens: tilt(18, 1.6, 8)},
	];

	const twistAt = (s: number, amp: number) => amp * Math.sin(Math.PI * Q / L) * Math.cos((2 * Math.PI * s) / PERIOD) * -1;
	const clock = (from: string, to: string, t0: number, t1: number) => (tt: number) => (tt < (t0 + t1) / 2 ? from : to);

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.45, threshold: 0.86, saturation: 0, contrast: 0.08, grain: 0.07, vignette: 0.62}}
			music={music ? {src: music, bed: 0.3} : undefined}
			leaks={[]}
			sfx={[
				{at: aEdge + 0.05, src: 'sfx/s011_rumble.wav', volume: 0.05, dur: 2.2},
				{at: BREAK_AT, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.05, dur: 1.6},
				{at: BREAK_AT + Math.sqrt((2 * (DECK + 0.4)) / (9.8 * 0.35)), src: 'sfx/s011_splash.wav', volume: 0.07, dur: 2.0},
				{at: aShowed + 0.6, src: 'sfx/impactBell_heavy_001.wav', volume: 0.04, dur: 1.0},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,8,10,0.62) 0%, rgba(6,8,10,0.36) 24%, rgba(6,8,10,0) 40%)'}} />
					<Title kicker="TACOMA NARROWS BRIDGE, 1940" text="Wind: only 40 mph" at={-0.6} until={aWind} size={100} />
					<HUD at={aWind} until={aTacoma} wind={(tt) => 40 + 2 * Math.sin(tt * 3)} twist={(tt) => twistAt(tt, 45)} />
					<Title kicker="7 NOVEMBER 1940" text="Tacoma, Washington" at={aTacoma + 0.05} until={aFour} size={100} />
					<Title kicker="OPENED 1 JULY 1940" text="4 months old" at={aFour + 0.05} until={aWorkers} size={112} />
					<Title kicker="THE WORKERS' NICKNAME" text="Galloping Gertie" at={aWorkers + 0.1} until={aMorning} size={112} />
					<Counter top={560} until={aThen} roll={0.6} stages={[{t: aMorning + 0.3, value: 2, label: 'feet, wave height'}, {t: aRoll + 0.2, value: 5, label: 'feet, wave height'}]} />
					<HUD at={aThen} until={aDriver} wind={(tt) => 42 + 1.5 * Math.sin(tt * 2.6)} twist={(tt) => (tt < aEdge ? twistAt(tt, twistRamp(tt - aThen)) : tt < aOther ? twistAt(2.2 + tt - aEdge, 45) : tt < aUp ? twistAt(-0.3 + tt - aOther, 45) : twistAt(-0.6 + tt - aUp, 45))} clock={clock('10:03 AM', '10:03 AM', aThen, aDriver)} />
					<Title kicker="EVERY 5 SECONDS" text="45 degrees" at={aUp + 0.05} until={aDriver} size={120} />
					<Title kicker="HE CRAWLED OUT" text="To the tower" at={aCrawls + 0.05} until={aHour} size={112} />
					<HUD at={aHour} until={aYou} wind={(tt) => 42 + 1.5 * Math.sin(tt * 2.6)} twist={(tt) => (tt < BREAK_AT ? twistAt(tt, 45) : NaN)} clock={clock('10:03 AM', '11:02 AM', aHour - 1.5, aHour + 0.5)} top={650} />
					<Title kicker="CENTRE SPAN LOST" text="600 feet" at={aFalls + 0.05} until={aYou} size={130} />
					<Strike kicker="THE TEXTBOOK STORY" text="Resonance" at={aYou + 0.05} strikeAt={aShowed + 0.6} until={aEach} />
					<Title kicker="BILLAH & SCANLAN, 1991" text="Wrong" at={aShowed + 0.7} until={aEach} size={130} />
					<Title kicker="TORSIONAL FLUTTER" text="It fed itself" at={aEach + 0.1} until={LOOP - 1.0} size={112} />
					<Counter top={700} until={LOOP - 1.0} roll={0.7} stages={[{t: aEach + 0.3, value: 5, label: 'degrees of twist'}, {t: aEach + 1.6, value: 12, label: 'degrees of twist'}, {t: aMade + 0.2, value: 25, label: 'degrees of twist'}, {t: aMade + 1.3, value: 45, label: 'degrees of twist'}]} unit="°" />
					<Title kicker="TACOMA NARROWS BRIDGE, 1940" text="Wind: only 40 mph" at={LOOP - 0.7} until={end + 3} size={100} />
				</>
			}
		/>
	);
};
