/**
 * 063 Could you catch a falling 20-storey skyscraper with chopsticks? Fast reaction reel (Starship Flight 16, 21-22 Dec
 * 2026): the launch tower's two arms caught the Super Heavy booster minutes after launch, and the ship 22.5 h later.
 * cinematic-3d, looped. World units: 1 = 10 m. A stainless booster (72 m) and ship (52 m) built from lathes and
 * cylinders with ambientCG brushed metal, a steel lattice tower (146 m) with two hinged arms, a concrete pad on the
 * coast at dusk (Poly Haven sunset HDRI), engine flames and steam; in space, the ship over the Solar System Scope Earth
 * with a re-entry plasma sheath. The last shot is the first shot again (exact loop).
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Earth, Stars} from '../../three/bodies';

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
const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

/* ------------------------------------------------------------------ layout */
const R = 0.45; // rocket radius (9 m)
const BOOSTER_H = 7.2;
const SHIP_H = 5.2;
const TOWER_H = 14.6;
const TOWER_W = 1.3;
const AX = 2.25; // rocket axis x (beside the tower)
const MOUNT_Y = 1.9; // top of the launch mount
const ARM_Y = 8.6; // arm height for the catches
const SUN_DIR = new THREE.Vector3(-0.8, 0.12, -0.6).normalize();
const HDR_ROT = 2.2;

const Preload: React.FC = () => {
	usePBR('acg_metal_brushed', [2, 6], true);
	usePBR('concrete', 8);
	usePBR('metal', [3, 1]);
	useLoader(HDRLoader, staticFile('assets/hdr_dusk.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_night.hdr'), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/* ------------------------------------------------------------------ soft sprite texture (steam, glows) */
const useSoftTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const x = c.getContext('2d')!;
		const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 128, 128);
		return new THREE.CanvasTexture(c);
	}, []);

const Glow: React.FC<{position: number[]; size: number; o: number; color: string}> = ({position, size, o, color}) => {
	const tex = useSoftTex();
	if (o <= 0.002) return null;
	return (
		<sprite position={position as [number, number, number]} scale={[size, size, 1]}>
			<spriteMaterial map={tex} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
		</sprite>
	);
};

/** billowing steam / exhaust cloud: lit soft sprites that grow and drift outwards */
const Steam: React.FC<{t: number; o: number; center: number[]; spread?: number; n?: number; tint?: string}> = ({t, o, center, spread = 3, n = 46, tint = '#d9c9be'}) => {
	const tex = useSoftTex();
	if (o <= 0.002) return null;
	return (
		<group position={center as [number, number, number]}>
			{new Array(n).fill(0).map((_, i) => {
				const a = hash(i, 1) * Math.PI * 2;
				const age = (hash(i, 2) * 3 + t * 0.35) % 3;
				const r = spread * (0.25 + 0.75 * hash(i, 3)) * (0.5 + age / 3);
				const s = (1.2 + 2.2 * hash(i, 4)) * (0.6 + age / 2.5);
				return (
					<sprite key={i} position={[Math.cos(a) * r, 0.3 + hash(i, 5) * 1.4 + age * 0.25, Math.sin(a) * r]} scale={[s, s, 1]}>
						<spriteMaterial map={tex} color={tint} transparent opacity={o * 0.32 * (1 - age / 3.2)} depthWrite={false} />
					</sprite>
				);
			})}
		</group>
	);
};

/* ------------------------------------------------------------------ engines and flame */
const ENGINES = (() => {
	const out: number[][] = [];
	const ring = (n: number, r: number, off = 0) => {
		for (let i = 0; i < n; i++) out.push([Math.cos((i / n) * Math.PI * 2 + off) * r, Math.sin((i / n) * Math.PI * 2 + off) * r]);
	};
	ring(3, 0.07);
	ring(10, 0.2, 0.3);
	ring(20, 0.37, 0.1);
	return out;
})();

const flameMat = () =>
	new THREE.ShaderMaterial({
		uniforms: {uT: {value: 0}, uO: {value: 1}},
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		side: THREE.DoubleSide,
		vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
		fragmentShader: `uniform float uT; uniform float uO; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
		float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
		float n2(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
		void main(){
		  float along = 1.0 - vUv.y; // 0 at the nozzle, 1 at the tip
		  vec3 V = normalize(cameraPosition - vW);
		  float edge = pow(abs(dot(normalize(vN), V)), 1.4);
		  float fl = n2(vec2(vUv.x*14.0, along*7.0 - uT*22.0))*0.6 + n2(vec2(vUv.x*31.0, along*15.0 - uT*37.0))*0.4;
		  float a = edge * (1.0 - smoothstep(0.15, 1.0, along + 0.25*fl)) * (0.65 + 0.6*fl);
		  vec3 core = vec3(0.75, 0.85, 1.0);
		  vec3 hot = vec3(1.0, 0.62, 0.26);
		  vec3 col = mix(core*3.2, hot*2.4, smoothstep(0.02, 0.35, along));
		  gl_FragColor = vec4(col*a*uO, a*uO);
		}`,
	});

/** the whole plume under the engine section: one wide flame + a white-hot core. `o` 0..1, `len` in units */
const Plume: React.FC<{t: number; o: number; len?: number; width?: number}> = ({t, o, len = 3.2, width = 1}) => {
	const m1 = useMemo(flameMat, []);
	const m2 = useMemo(flameMat, []);
	m1.uniforms.uT.value = t;
	m1.uniforms.uO.value = o;
	m2.uniforms.uT.value = t * 1.3 + 4;
	m2.uniforms.uO.value = o * 0.8;
	if (o <= 0.002) return null;
	return (
		<group>
			<mesh material={m1} position={[0, -len / 2, 0]}>
				<cylinderGeometry args={[R * 1.15 * width, R * 0.85 * width, len, 48, 24, true]} />
			</mesh>
			<mesh material={m2} position={[0, -len * 0.3, 0]}>
				<cylinderGeometry args={[R * 0.6 * width, R * 0.25 * width, len * 0.6, 32, 12, true]} />
			</mesh>
			<Glow position={[0, -0.3, 0]} size={3.2 * width} o={0.9 * o} color="#ffb070" />
			<pointLight position={[0, -0.8, 0]} color="#ffa860" intensity={60 * o} distance={30} decay={1.6} />
		</group>
	);
};

const EngineBay: React.FC<{n: number}> = ({n}) => (
	<group>
		<mesh position={[0, -0.04, 0]}>
			<cylinderGeometry args={[R * 0.98, R * 0.98, 0.08, 48]} />
			<meshStandardMaterial color="#1b1c1f" roughness={0.6} metalness={0.6} />
		</mesh>
		{ENGINES.slice(0, n).map((e, i) => (
			<mesh key={i} position={[e[0], -0.13, e[1]]}>
				<cylinderGeometry args={[0.028, 0.048, 0.12, 16, 1, true]} />
				<meshStandardMaterial color="#5a4a42" roughness={0.35} metalness={0.9} side={THREE.DoubleSide} />
			</mesh>
		))}
	</group>
);

/* ------------------------------------------------------------------ booster and ship */
const useSteel = () => {
	const pbr = usePBR('acg_metal_brushed', [2, 6], true);
	// brushed-metal normal + roughness detail only; the albedo map read too dark for polished stainless
	return useMemo(() => new THREE.MeshPhysicalMaterial({normalMap: pbr.normalMap, roughnessMap: pbr.roughnessMap, color: new THREE.Color('#e4e7eb'), metalness: 0.92, roughness: 0.26, clearcoat: 0.35, clearcoatRoughness: 0.2, envMapIntensity: 1.6}), [pbr]);
};

/** Super Heavy: base at local y=0. `burn` engine plume 0..1, `fins` grid-fin deploy */
const Booster: React.FC<{t: number; burn?: number; plumeLen?: number; frost?: number}> = ({t, burn = 0, plumeLen = 3, frost = 0.4}) => {
	const steel = useSteel();
	const frostMat = useMemo(() => new THREE.MeshStandardMaterial({color: '#eef1f4', roughness: 0.85, transparent: true, opacity: 0.6}), []);
	frostMat.opacity = frost * 0.75;
	return (
		<group>
			<mesh material={steel} position={[0, BOOSTER_H / 2, 0]} castShadow receiveShadow>
				<cylinderGeometry args={[R, R, BOOSTER_H, 72, 1]} />
			</mesh>
			{/* frost band over the cryogenic tanks (lower two thirds) */}
			{frost > 0.01 && (
				<mesh material={frostMat} position={[0, 2.4, 0]}>
					<cylinderGeometry args={[R * 1.004, R * 1.004, 3.6, 72, 1, true]} />
				</mesh>
			)}
			{/* weld rings */}
			{new Array(14).fill(0).map((_, i) => (
				<mesh key={i} position={[0, 0.45 + i * 0.5, 0]}>
					<torusGeometry args={[R * 1.002, 0.006, 6, 72]} />
					<meshStandardMaterial color="#8d9198" metalness={1} roughness={0.4} />
				</mesh>
			))}
			{/* forward dome closing the top */}
			<mesh position={[0, BOOSTER_H + 0.27, 0]} scale={[1, 0.28, 1]}>
				<sphereGeometry args={[R * 0.98, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
				<meshStandardMaterial color="#9aa0a7" metalness={0.9} roughness={0.35} />
			</mesh>
			{/* hot-stage ring at the top */}
			<mesh position={[0, BOOSTER_H + 0.14, 0]}>
				<cylinderGeometry args={[R, R, 0.28, 72, 1, true]} />
				<meshStandardMaterial color="#2a2b2f" roughness={0.5} metalness={0.8} side={THREE.DoubleSide} />
			</mesh>
			{/* 4 grid fins */}
			{[0, 1, 2, 3].map((k) => (
				<group key={k} rotation={[0, (k * Math.PI) / 2 + Math.PI / 4, 0]}>
					<group position={[R + 0.16, BOOSTER_H - 0.35, 0]}>
						{[-0.12, -0.04, 0.04, 0.12].map((u) => (
							<mesh key={u} position={[u, 0, 0]} castShadow>
								<boxGeometry args={[0.015, 0.34, 0.05]} />
								<meshStandardMaterial color="#55585e" metalness={0.9} roughness={0.4} />
							</mesh>
						))}
						{[-0.12, -0.04, 0.04, 0.12].map((u) => (
							<mesh key={'h' + u} position={[0, u, 0]} castShadow>
								<boxGeometry args={[0.32, 0.015, 0.05]} />
								<meshStandardMaterial color="#55585e" metalness={0.9} roughness={0.4} />
							</mesh>
						))}
						<mesh>
							<boxGeometry args={[0.34, 0.36, 0.02]} />
							<meshStandardMaterial color="#2b2d31" metalness={0.8} roughness={0.5} transparent opacity={0.55} />
						</mesh>
					</group>
				</group>
			))}
			{/* chines / hardpoints (what the arms catch) */}
			{[-1, 1].map((s) => (
				<mesh key={s} position={[0, BOOSTER_H - 0.8, s * (R + 0.04)]}>
					<boxGeometry args={[0.18, 0.12, 0.1]} />
					<meshStandardMaterial color="#2b2c30" metalness={0.8} roughness={0.5} />
				</mesh>
			))}
			<EngineBay n={33} />
			<Plume t={t} o={burn} len={plumeLen} />
		</group>
	);
};

const useTileTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 512;
		c.height = 1024;
		const x = c.getContext('2d')!;
		x.fillStyle = '#121214';
		x.fillRect(0, 0, 512, 1024);
		const s = 16;
		for (let row = 0; row < 1024 / (s * 0.86) + 2; row++)
			for (let col = 0; col < 512 / s + 2; col++) {
				const cx = col * s + (row % 2) * (s / 2), cy = row * s * 0.86;
				const v = 18 + Math.floor(hash(row * 97 + col, 3) * 16);
				x.fillStyle = `rgb(${v},${v},${v + 2})`;
				x.beginPath();
				for (let k = 0; k < 6; k++) {
					const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
					x.lineTo(cx + Math.cos(a) * s * 0.5, cy + Math.sin(a) * s * 0.5);
				}
				x.fill();
			}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(1, 1.2);
		return t;
	}, []);

const NOSE = (() => {
	const pts: THREE.Vector2[] = [];
	const L = 1.55;
	for (let i = 0; i <= 32; i++) {
		const y = (i / 32) * L;
		const r = R * Math.sqrt(Math.max(0, 1 - Math.pow(y / L, 2.1)));
		pts.push(new THREE.Vector2(Math.max(r, 0.0001), y));
	}
	return new THREE.LatheGeometry(pts, 72);
})();

/** Starship upper stage: base at local y=0, belly (heat-shield side) faces -x. `flap` 0 = folded, 1 = out (belly flop) */
const Ship: React.FC<{t: number; burn?: number; plumeLen?: number; flap?: number; heat?: number}> = ({t, burn = 0, plumeLen = 2.2, flap = 1, heat = 0}) => {
	const steel = useSteel();
	const tiles = useTileTex();
	const body = SHIP_H - 1.55;
	return (
		<group>
			{/* steel (leeward) half and tiled (windward) half */}
			<mesh material={steel} position={[0, body / 2, 0]} castShadow>
				<cylinderGeometry args={[R, R, body, 72, 1, true, 0, Math.PI]} />
			</mesh>
			<mesh position={[0, body / 2, 0]} castShadow>
				<cylinderGeometry args={[R * 1.003, R * 1.003, body, 72, 1, true, Math.PI, Math.PI]} />
				<meshStandardMaterial map={tiles} roughness={0.85} metalness={0.05} side={THREE.DoubleSide} emissive="#ff6a2a" emissiveMap={tiles} emissiveIntensity={heat * 14} />
			</mesh>
			<mesh geometry={NOSE} material={steel} position={[0, body, 0]} castShadow />
			<mesh position={[0, body, 0]}>
				<latheGeometry args={[NOSE.parameters.points.map((p) => new THREE.Vector2(p.x * 1.004, p.y)), 72, Math.PI, Math.PI]} />
				<meshStandardMaterial map={tiles} roughness={0.85} metalness={0.05} side={THREE.DoubleSide} />
			</mesh>
			{/* flaps: forward pair near the nose, aft pair near the base, hinged on the sides (+-z) */}
			{[-1, 1].map((s) => (
				<group key={s}>
					<group position={[0, body + 0.55, s * R * 0.9]} rotation={[s * (0.15 + 0.35 * flap), 0, 0]}>
						<mesh position={[0, 0, s * 0.18]} castShadow>
							<boxGeometry args={[0.07, 0.75, 0.38]} />
							<meshStandardMaterial map={tiles} roughness={0.85} />
						</mesh>
					</group>
					<group position={[0, 0.9, s * R * 0.92]} rotation={[s * (0.1 + 0.3 * flap), 0, 0]}>
						<mesh position={[0, 0, s * 0.27]} castShadow>
							<boxGeometry args={[0.08, 1.2, 0.56]} />
							<meshStandardMaterial map={tiles} roughness={0.85} />
						</mesh>
					</group>
				</group>
			))}
			<EngineBay n={9} />
			<Plume t={t} o={burn} len={plumeLen} width={0.75} />
		</group>
	);
};

/* ------------------------------------------------------------------ tower, arms, pad, coast */
const Tower: React.FC<{armY: number; open: number}> = ({armY, open}) => {
	const inst = useMemo(() => {
		const g = new THREE.BoxGeometry(1, 1, 1);
		const m = new THREE.MeshStandardMaterial({color: '#2e3034', roughness: 0.55, metalness: 0.7});
		const beams: {p: number[]; s: number[]; r: number[]}[] = [];
		const w = TOWER_W / 2;
		const corners = [[-w, -w], [w, -w], [w, w], [-w, w]];
		for (const c of corners) beams.push({p: [c[0], TOWER_H / 2, c[1]], s: [0.12, TOWER_H, 0.12], r: [0, 0, 0]});
		const step = 0.9;
		for (let y = step; y < TOWER_H; y += step) {
			beams.push({p: [0, y, -w], s: [TOWER_W, 0.06, 0.06], r: [0, 0, 0]});
			beams.push({p: [0, y, w], s: [TOWER_W, 0.06, 0.06], r: [0, 0, 0]});
			beams.push({p: [-w, y, 0], s: [0.06, 0.06, TOWER_W], r: [0, 0, 0]});
			beams.push({p: [w, y, 0], s: [0.06, 0.06, TOWER_W], r: [0, 0, 0]});
			const diag = Math.hypot(TOWER_W, step);
			const ang = Math.atan2(step, TOWER_W);
			beams.push({p: [0, y - step / 2, -w], s: [diag, 0.04, 0.04], r: [0, 0, ang]});
			beams.push({p: [0, y - step / 2, w], s: [diag, 0.04, 0.04], r: [0, 0, -ang]});
			beams.push({p: [-w, y - step / 2, 0], s: [0.04, 0.04, diag], r: [ang, 0, 0]});
			beams.push({p: [w, y - step / 2, 0], s: [0.04, 0.04, diag], r: [-ang, 0, 0]});
		}
		const im = new THREE.InstancedMesh(g, m, beams.length);
		const d = new THREE.Object3D();
		beams.forEach((b, i) => {
			d.position.set(b.p[0], b.p[1], b.p[2]);
			d.rotation.set(b.r[0], b.r[1], b.r[2]);
			d.scale.set(b.s[0], b.s[1], b.s[2]);
			d.updateMatrix();
			im.setMatrixAt(i, d.matrix);
		});
		im.castShadow = true;
		im.receiveShadow = true;
		return im;
	}, []);
	const ARM_L = 3.0;
	const metal = usePBR('metal', [3, 1]);
	const armMat = useMemo(() => new THREE.MeshPhysicalMaterial({...metal, color: new THREE.Color('#6d727a'), metalness: 0.85, roughness: 0.42, clearcoat: 0.15}), [metal]);
	const armGeo = useMemo(() => new RoundedBoxGeometry(ARM_L, 0.42, 0.16, 3, 0.035), []);
	const carGeo = useMemo(() => new RoundedBoxGeometry(0.25, 0.7, TOWER_W + 0.5, 3, 0.04), []);
	return (
		<group>
			<primitive object={inst} />
			{/* top cap, lightning mast, warning lights */}
			<mesh position={[0, TOWER_H + 0.1, 0]}>
				<boxGeometry args={[TOWER_W + 0.1, 0.2, TOWER_W + 0.1]} />
				<meshStandardMaterial color="#2a2c30" roughness={0.6} metalness={0.6} />
			</mesh>
			<mesh position={[0, TOWER_H + 1.0, 0]}>
				<cylinderGeometry args={[0.03, 0.05, 1.6, 8]} />
				<meshStandardMaterial color="#3a3c40" metalness={0.8} roughness={0.5} />
			</mesh>
			<Glow position={[0, TOWER_H + 1.85, 0]} size={0.6} o={0.9} color="#ff3030" />
			{/* carriage + the two arms ("chopsticks") */}
			<group position={[TOWER_W / 2 + 0.08, armY, 0]}>
				<mesh castShadow geometry={carGeo} material={armMat} />
				{[-1, 1].map((s) => (
					<group key={s} position={[0.1, 0, s * (R + 0.18)]} rotation={[0, -s * (0.04 + 0.5 * open), 0]}>
						<mesh position={[ARM_L / 2, 0, 0]} castShadow geometry={armGeo} material={armMat} />
						{/* truss holes look: dark stripes on the arm face */}
						{new Array(7).fill(0).map((_, k) => (
							<mesh key={k} position={[0.3 + k * 0.4, 0, -s * 0.081]}>
								<boxGeometry args={[0.2, 0.26, 0.005]} />
								<meshStandardMaterial color="#121315" roughness={0.9} />
							</mesh>
						))}
						{/* catch rail on top of the arm */}
						<mesh position={[ARM_L / 2 + 0.35, 0.24, -s * 0.03]}>
							<boxGeometry args={[ARM_L - 0.8, 0.06, 0.1]} />
							<meshStandardMaterial color="#c9a53a" roughness={0.5} metalness={0.6} />
						</mesh>
					</group>
				))}
			</group>
		</group>
	);
};

const Mount: React.FC = () => (
	<group position={[AX, 0, 0]}>
		{/* six legs and a ring */}
		{new Array(6).fill(0).map((_, i) => {
			const a = (i / 6) * Math.PI * 2;
			return (
				<mesh key={i} position={[Math.cos(a) * 0.75, MOUNT_Y / 2, Math.sin(a) * 0.75]} castShadow>
					<boxGeometry args={[0.22, MOUNT_Y, 0.22]} />
					<meshStandardMaterial color="#3a3a3c" roughness={0.7} metalness={0.4} />
				</mesh>
			);
		})}
		<mesh position={[0, MOUNT_Y - 0.12, 0]} castShadow receiveShadow>
			<torusGeometry args={[0.72, 0.14, 12, 48]} />
			<meshStandardMaterial color="#45464a" roughness={0.6} metalness={0.6} />
		</mesh>
	</group>
);

const Pad: React.FC<{t: number}> = ({t}) => {
	const conc = usePBR('concrete', 8);
	void t;
	return (
		<group>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<circleGeometry args={[40, 128]} />
				<meshStandardMaterial {...conc} color="#b9b1a8" roughness={0.9} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
				<planeGeometry args={[600, 600]} />
				<meshStandardMaterial color="#9c9186" roughness={1} />
			</mesh>
			{/* sea behind the pad, catching the sunset */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -260]}>
				<planeGeometry args={[1400, 440]} />
				<meshPhysicalMaterial color="#1c2a36" roughness={0.12} metalness={0.2} envMapIntensity={1.3} />
			</mesh>
			{/* a low tank farm silhouette */}
			{[[-6, -5], [-7.3, -4.2], [-6.6, -6.4], [-8.4, -5.6]].map(([x, z], i) => (
				<mesh key={i} position={[x, 0.9, z]} castShadow receiveShadow>
					<cylinderGeometry args={[0.55, 0.55, 1.8, 32]} />
					<meshPhysicalMaterial normalMap={conc.normalMap} color="#c4c8cc" roughness={0.38} metalness={0.85} envMapIntensity={1.3} />
				</mesh>
			))}
		</group>
	);
};

/** wireframe 20-storey building (72 m), for scale next to the booster */
const Building: React.FC<{o: number; position: number[]}> = ({o, position}) => {
	if (o <= 0.002) return null;
	return (
		<group position={position as [number, number, number]}>
			<mesh position={[0, BOOSTER_H / 2, 0]}>
				<boxGeometry args={[1.6, BOOSTER_H, 1.6]} />
				<meshBasicMaterial color="#ffd23f" transparent opacity={0.03 * o} depthWrite={false} side={THREE.FrontSide} />
			</mesh>
			{new Array(21).fill(0).map((_, i) => (
				<mesh key={i} position={[0, (i * BOOSTER_H) / 20, 0]}>
					<boxGeometry args={[1.62, 0.018, 1.62]} />
					<meshBasicMaterial color="#ffd23f" transparent opacity={0.65 * o} toneMapped={false} />
				</mesh>
			))}
			{[[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].map(([x, z], i) => (
				<mesh key={i} position={[x, BOOSTER_H / 2, z]}>
					<boxGeometry args={[0.025, BOOSTER_H, 0.025]} />
					<meshBasicMaterial color="#ffd23f" transparent opacity={0.8 * o} toneMapped={false} />
				</mesh>
			))}
		</group>
	);
};

/** The launch site at dusk. `children` are placed in world space. */
const Site: React.FC<{t: number; armY?: number; open?: number; children?: React.ReactNode}> = ({t, armY = ARM_Y, open = 0.8, children}) => (
	<>
		<HdrLight name="hdr_dusk" intensity={0.5} background blur={0.015} rotation={HDR_ROT} bgIntensity={0.34} />
		<KeyLight position={[SUN_DIR.x * 30, 6, SUN_DIR.z * 30]} intensity={1.7} color="#ffb27a" size={12} target={[AX, 4, 0]} />
		<ambientLight intensity={0.05} color="#8aa0c0" />
		<pointLight position={[AX - 6, 9, -8]} color="#ffb98a" intensity={160} distance={40} decay={1.4} />
		<Pad t={t} />
		<Tower armY={armY} open={open} />
		<Mount />
		{children}
	</>
);

/* ------------------------------------------------------------------ space and re-entry */
const ER = 60;
const SPACE_SUN = new THREE.Vector3(-0.7, 0.35, 0.6).normalize();

const plasmaMat = () =>
	new THREE.ShaderMaterial({
		uniforms: {uT: {value: 0}, uO: {value: 1}, uDir: {value: new THREE.Vector3(-1, 0, 0)}},
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		side: THREE.DoubleSide,
		vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
		fragmentShader: `uniform float uT; uniform float uO; uniform vec3 uDir; varying vec3 vN; varying vec3 vW; varying vec3 vP;
		float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
		float n3(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
		  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
		void main(){
		  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
		  float wind = max(dot(N, normalize(uDir)), 0.0);
		  float rim = pow(1.0 - abs(dot(N, V)), 2.0);
		  float fl = n3(vP*5.0 + vec3(uT*6.0, 0.0, 0.0))*0.6 + n3(vP*13.0 - vec3(uT*9.0))*0.4;
		  float face = pow(abs(dot(N, V)), 1.6);
		  float a = (0.1 + 1.2*wind) * face * (0.4 + 0.8*fl) * 0.6;
		  vec3 col = mix(vec3(1.0, 0.42, 0.65), vec3(1.0, 0.75, 0.45), wind*fl);
		  gl_FragColor = vec4(col*a*uO*2.6, a*uO);
		}`,
	});

/** pink-orange plasma sheath around the ship, strongest on the windward (belly, -x) side, with a trailing wake */
const Plasma: React.FC<{t: number; o: number}> = ({t, o}) => {
	const m1 = useMemo(plasmaMat, []);
	const m2 = useMemo(plasmaMat, []);
	m1.uniforms.uT.value = t;
	m1.uniforms.uO.value = o;
	m2.uniforms.uT.value = t * 1.4 + 2;
	m2.uniforms.uO.value = o * 0.55;
	if (o <= 0.002) return null;
	return (
		<group>
			<mesh material={m1} position={[-0.05, SHIP_H / 2, 0]} scale={[1, 1, 1]}>
				<capsuleGeometry args={[R * 1.35, SHIP_H * 0.85, 16, 48]} />
			</mesh>
			{/* wake: a fading trail of glows streaming away from the belly (+x), flickering */}
			{new Array(9).fill(0).map((_, i) => (
				<Glow key={i} position={[0.6 + i * 0.75, SHIP_H / 2 + (hash(i, 1) - 0.5) * 1.2, (hash(i, 2) - 0.5) * 0.6]} size={3.2 + i * 0.7} o={o * 0.42 * (1 - i / 9) * (0.75 + 0.25 * Math.sin(t * 17 + i * 2.1))} color={i < 3 ? '#ffb27a' : '#ff6fa0'} />
			))}
			<Glow position={[-0.5, SHIP_H / 2, 0]} size={6} o={0.6 * o} color="#ffa070" />
			<pointLight position={[-1.2, SHIP_H / 2, 0]} color="#ff8a7a" intensity={30 * o} distance={20} decay={1.6} />
		</group>
	);
};

const Space: React.FC<{t: number; children?: React.ReactNode; city?: number}> = ({t, children, city = 0.7}) => (
	<>
		<HdrLight name="hdr_dusk" intensity={0.22} background="#01020a" rotation={0.8} />
		<Stars t={t} count={7000} radius={900} brightness={0.9} />
		<directionalLight position={SPACE_SUN.clone().multiplyScalar(50).toArray()} intensity={2.4} color="#fff4e6" />
		<ambientLight intensity={0.04} />
		<Earth radius={ER} position={[0, -ER - 2.2, -10]} tilt={0.3} sunDir={SPACE_SUN} lit={1} city={city} frost={0} spin={1.9 + t * 0.012} t={t * 6} spec={0.7} />
		{children}
	</>
);

/* ------------------------------------------------------------------ cameras */
const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

// booster (or ship) base height when its hardpoints sit on the arms
const CAUGHT_B = ARM_Y - (BOOSTER_H - 0.8) - 0.15;
const CAUGHT_S = ARM_Y - (SHIP_H - 1.9) - 0.15;

/** hook / loop shot: booster dropping into the open arms, low angle, sunset behind */
const HOOK_DUR = 3.2;
const K_HOOK = move([11.5, 4.2, 10.5], [10.8, 4.4, 9.8], [AX - 1.2, 8.4, 0], [AX - 1.2, 8.2, 0], 42, HOOK_DUR + 0.6, 0.02, -0.02);
const hookY = (lt: number) => CAUGHT_B + 1.2 + 3.2 * (1 - smoother(clamp01(lt / (HOOK_DUR + 1.5)))) + Math.max(0, -lt) * 1.1;

/* ------------------------------------------------------------------ the reel */
export const Catch063: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['spacex just', 'spacex', 'just did'],
		['twice'],
		['on monday', 'monday'],
		['minutes after', 'minutes'],
		['the towers two', 'towers two', 'steel arms', 'snapped'],
		['in midair', 'in mid', 'mid air', 'midair'],
		['then the', 'came home', 'ship came'],
		['it hit the air', 'hit the air', 'it hit'],
		['the heat', 'heat around'],
		['hotter than lava', 'hotter'],
		['youd think', 'you would think', 'think'],
		['but 22', 'but twenty', 'but'],
		['the same arms', 'same arms'],
		['heres the twist', 'here is the twist', 'twist'],
		['it landed', 'landed on', 'landed'],
		['and musk', 'musk says', 'musk'],
		['so next time', 'next time'],
	]);
	const [aSpaceX, aTwice, aMonday, aMinutes, aArms, aMid, aShip, aHit, aHeat, aLava, aThink, aBut, aSame, aTwist, aLanded, aMusk, aNext] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;
	const aHook2 = Math.min(2.4, aSpaceX - 0.9);
	const aDrop2 = mid(aMonday, aMinutes, 0.5);
	const aShip2 = mid(aShip, aHit, 0.5);
	const aHeat2 = mid(aHeat, aLava, 0.5);
	const aNext2 = Math.max(aNext + 1.2, LOOP - 3.2);

	const hookWorld = (lt: number) => {
		const y = hookY(lt);
		return (
			<Site t={t} open={0.85}>
				<group position={[AX, y, 0]}><Booster t={lt + 3} burn={0.95} plumeLen={3.4} frost={0.25} /></group>
				<Steam t={lt} o={0.5} center={[AX, 0, 0]} spread={4} />
			</Site>
		);
	};
	const caughtBooster = (lt: number, steam = 0.5, open = 0) => (
		<Site t={t} open={open}>
			<group position={[AX, CAUGHT_B, 0]}><Booster t={lt} burn={0} frost={0.2} /></group>
			<Steam t={lt} o={steam} center={[AX, 0, 0]} spread={5} />
		</Site>
	);
	const caughtShip = (lt: number, open = 0, burn = 0, face = -Math.PI / 4) => (
		<Site t={t} open={open}>
			<group position={[AX, CAUGHT_S, 0]} rotation={[0, face, 0]}><Ship t={lt} burn={burn} flap={0.6} /></group>
		</Site>
	);
	const reentry = (lt: number, o: number) => (
		<Space t={t}>
			<group rotation={[0.1, 0.4, Math.PI / 2 - 0.25]}>
				<group position={[0, -SHIP_H / 2, 0]}>
					<Ship t={lt} flap={1} heat={o} />
					<Plasma t={lt} o={o} />
				</group>
			</group>
		</Space>
	);

	const shots: Shot[] = [
		// HOOK: a skyscraper falling into a pair of chopsticks
		{start: 0, end: aHook2, render: () => (<><Preload />{hookWorld(t)}<View t={t} keys={K_HOOK} /></>), lens: () => ({focus: 11, bokeh: 0.4, range: 6})},
		// ...with chopsticks: close on the open arms, the booster's flame coming down onto them
		{start: aHook2, end: aSpaceX, render: (lt, d) => (<><Preload />{hookWorld(t)}<View t={lt} keys={move([5.6, 7.4, 4.6], [5.1, 7.6, 4.2], [AX - 0.6, ARM_Y + 0.6, 0], [AX - 0.6, ARM_Y + 0.9, 0], 40, d + 0.3, 0.04)} /></>), lens: () => ({focus: 5, bokeh: 1.2, range: 2})},
		// SpaceX just did it: wide, booster held in the arms, steam on the pad
		{start: aSpaceX, end: aTwice, render: (lt) => (<><Preload />{caughtBooster(lt, 0.7)}<View t={lt} keys={move([16, 4.5, 15], [14.5, 5, 13.5], [AX - 0.5, 6.5, 0], [AX - 0.5, 6.6, 0], 42, 2.2)} /></>), lens: () => ({focus: 20, bokeh: 0.2, range: 10})},
		// Twice: the ship in the same arms, close and low
		{start: aTwice, end: aMonday, render: (lt) => (<><Preload />{caughtShip(lt, 0, 0, -1.1)}<View t={lt} keys={move([5.5, 6.2, 6.5], [5.0, 6.8, 5.9], [AX, 9.2, 0], [AX, 9.4, 0], 40, 1.4, -0.03)} /></>), lens: () => ({focus: 7, bokeh: 0.6, range: 3})},
		// a 72-metre booster dropping out of the sky, next to a 20-storey building
		{start: aMonday, end: aDrop2, render: (lt, d) => {
			const y = CAUGHT_B + 14 - 9 * smoother(clamp01(lt / (2 * d + 1.5)));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX, y, 0]}><Booster t={lt} burn={0.9} plumeLen={3.2} frost={0.25} /></group>
				<Building o={smoother(clamp01((lt - 0.2) / 0.5))} position={[AX + 2.4, y, 0]} />
			</Site><View t={lt} keys={move([12, y + 3.5, 11], [11, y + 2.5, 10], [AX + 1.2, y + 3.6, 0], [AX + 1.2, y + 3.4, 0], 40, d + 0.4)} /></>);
		}, lens: () => ({focus: 14, bokeh: 0.2, range: 8})},
		// ...dropped back out of the sky: from the pad, looking straight up at it coming down beside the building
		{start: aDrop2, end: aMinutes, render: (lt, d) => {
			const y = CAUGHT_B + 9.5 - 3 * smoother(clamp01(lt / (d + 1)));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX, y, 0]}><Booster t={lt + 2} burn={0.95} plumeLen={3.4} frost={0.25} /></group>
				<Building o={1} position={[AX + 2.4, y, 0]} />
			</Site><View t={lt} keys={move([AX + 5.5, 0.6, 5.5], [AX + 5.2, 0.6, 5.0], [AX + 0.8, y + 4, 0], [AX + 0.8, y + 3.6, 0], 50, d + 0.3, -0.05, -0.03)} /></>);
		}},
		// minutes after launch: looking down past the tower top as it falls toward the arms
		{start: aMinutes, end: aArms, render: (lt, d) => {
			const y = CAUGHT_B + 6 - 4.2 * smoother(clamp01(lt / (d + 0.8)));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX, y, 0]}><Booster t={lt} burn={1} plumeLen={3.6} frost={0.25} /></group>
				<Steam t={lt} o={0.6} center={[AX, 0, 0]} spread={4.5} />
			</Site><View t={lt} keys={move([-1.5, 17.5, 4.5], [-1.0, 17.0, 4.0], [AX, 6, 0], [AX, 5.5, 0], 46, d + 0.4, 0.05, 0.02)} /></>);
		}},
		// the arms snap shut around it
		{start: aArms, end: aMid, render: (lt, d) => {
			const shut = smoother(clamp01((lt - 0.15) / 0.45));
			const y = CAUGHT_B + 0.9 * (1 - smoother(clamp01(lt / 0.7)));
			return (<><Preload /><Site t={t} open={0.85 * (1 - shut)}>
				<group position={[AX, y, 0]}><Booster t={lt} burn={0.8 * (1 - clamp01((lt - 0.6) / 0.4))} plumeLen={3} frost={0.2} /></group>
				<Steam t={lt} o={0.6} center={[AX, 0, 0]} spread={4.5} />
			</Site><View t={lt} keys={move([7.6, 10.4, 6.4], [7.0, 10.1, 5.8], [AX - 0.4, ARM_Y + 0.2, 0], [AX - 0.4, ARM_Y + 0.1, 0], 40, d + 0.3, 0.02)} shake={kicks(lt, [0.6], 0.09)} /></>);
		}, lens: () => ({focus: 7.5, bokeh: 1.0, range: 2.5})},
		// In mid-air: wide, it hangs there
		{start: aMid, end: aShip, render: (lt) => (<><Preload />{caughtBooster(lt, 0.8)}<View t={lt} keys={move([-9, 3, 12], [-8, 3.4, 11], [AX, 7, 0], [AX, 7.2, 0], 40, 1.6, -0.02)} /></>), lens: () => ({focus: 14, bokeh: 0.3, range: 8})},
		// Then the 52-metre ship came home from orbit
		{start: aShip, end: aShip2, render: (lt, d) => (<><Preload /><Space t={t}>
			<group position={[0, 0, 0]} rotation={[0.25, 0.6 + lt * 0.05, -Math.PI / 2 + 0.2]}><group position={[0, -SHIP_H / 2, 0]}><Ship t={lt} flap={0.8} /></group></group>
		</Space><View t={lt} keys={move([3.5, 3.2, 9.5], [2.8, 2.5, 8.4], [0, -0.6, 0], [0, -0.8, 0], 42, d + 0.4)} /></>)},
		// ...from orbit: wide, the ship tiny over the curve of the Earth
		{start: aShip2, end: aHit, render: (lt, d) => (<><Preload /><Space t={t}>
			<group rotation={[0.25, 0.9 + lt * 0.05, -Math.PI / 2 + 0.2]}><group position={[0, -SHIP_H / 2, 0]}><Ship t={lt} flap={0.8} /></group></group>
		</Space><View t={lt} keys={move([-6, 1.0, 18], [-5.4, 1.2, 16.5], [0, -2.2, 0], [0, -2.4, 0], 44, d + 0.3, -0.03)} /></>)},
		// It hit the air at 8 km a second: the plasma lights up
		{start: aHit, end: aHeat, render: (lt) => (<><Preload />{reentry(lt, smoother(clamp01(lt / 0.8)) * 0.8)}<View t={lt} keys={move([7.5, 2.6, 9.5], [6.6, 2.2, 8.5], [0, 0, 0], [0, 0, 0], 40, 1.8, 0.04)} shake={kicks(lt, [0.3, 0.9], 0.03)} /></>)},
		// The heat around it hit 1,400 degrees: close on the belly
		{start: aHeat, end: aHeat2, render: (lt) => (<><Preload />{reentry(lt + 2, 1)}<View t={lt} keys={move([-3.6, 1.6, 5.0], [-3.2, 1.4, 4.5], [0, -0.5, 0], [0, -0.55, 0], 40, 1.6, -0.05)} shake={kicks(lt, [0.1], 0.03)} /></>), lens: () => ({focus: 3.6, bokeh: 1.0, range: 1.4})},
		// ...1,400 degrees: from below, the glowing belly and the trail
		{start: aHeat2, end: aLava, render: (lt, d) => (<><Preload />{reentry(lt + 3, 1)}<View t={lt} keys={move([1.5, -3.6, 4.5], [1.2, -3.2, 4.0], [0, 0, 0], [0.2, 0, 0], 42, d + 0.3, 0.06)} shake={kicks(lt, [0.05], 0.03)} /></>)},
		// Hotter than lava: wide, a streak over the night side of Earth
		{start: aLava, end: aThink, render: (lt) => (<><Preload />{reentry(lt + 4, 1)}<View t={lt} keys={move([9, 4.5, 15], [8, 4, 13.5], [0, -1.5, 0], [0, -1.6, 0], 44, 1.6)} /></>)},
		// You'd think it couldn't happen twice: the ship falls belly-first through the dusk sky toward the tower
		{start: aThink, end: aBut, render: (lt, d) => {
			const y = 24 - 6 * clamp01(lt / (d + 2));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX + 1.5, y, 0]} rotation={[0, 0.3, Math.PI / 2]}><group position={[0, -SHIP_H / 2, 0]}><Ship t={lt} flap={1} /></group></group>
			</Site><View t={lt} keys={move([12, 6, 16], [11, 6.5, 15], [AX + 1, y - 2, 0], [AX + 1, y - 2.3, 0], 40, d + 0.5)} /></>);
		}},
		// but 22.5 hours after launch: the flip, engines lit
		{start: aBut, end: aSame, render: (lt, d) => {
			const flip = smoother(clamp01(lt / Math.max(0.8, d * 0.55)));
			const y = CAUGHT_S + 5.5 - 4.5 * smoother(clamp01(lt / (d + 0.6)));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX + 0.6 * (1 - flip), y, 0]} rotation={[0, 0.3 * (1 - flip) - 0.94 * flip, (Math.PI / 2) * (1 - flip)]}><group position={[0, 0, 0]}><Ship t={lt} flap={1 - 0.5 * flip} burn={clamp01((lt - 0.25) / 0.3)} plumeLen={2.4} /></group></group>
				<Steam t={lt} o={0.35} center={[AX, 0, 0]} spread={4} />
			</Site><View t={lt} keys={move([9.5, 9.5, 10], [8.5, 9.2, 9], [AX, y + 2, 0], [AX, CAUGHT_S + 3, 0], 40, d + 0.3)} /></>);
		}, lens: () => ({focus: 13, bokeh: 0.3, range: 7})},
		// the same arms caught the ship too
		{start: aSame, end: aTwist, render: (lt, d) => {
			const shut = smoother(clamp01((lt - 0.2) / 0.45));
			const y = CAUGHT_S + 0.7 * (1 - smoother(clamp01(lt / 0.75)));
			return (<><Preload /><Site t={t} open={0.85 * (1 - shut)}>
				<group position={[AX, y, 0]} rotation={[0, -2.28, 0]}><Ship t={lt} flap={0.5} burn={0.8 * (1 - clamp01((lt - 0.6) / 0.35))} plumeLen={2.2} /></group>
				<Steam t={lt} o={0.4} center={[AX, 0, 0]} spread={4} />
			</Site><View t={lt} keys={move([-2.2, 9.4, 5.2], [-1.9, 9.2, 4.7], [AX, ARM_Y + 0.3, 0], [AX, ARM_Y + 0.2, 0], 38, d + 0.3, -0.02)} shake={kicks(lt, [0.65], 0.09)} /></>);
		}, lens: () => ({focus: 5.5, bokeh: 1.3, range: 2})},
		// Here's the twist: big pull back
		{start: aTwist, end: aLanded, render: (lt, d) => (<><Preload />{caughtShip(lt)}<View t={lt} keys={move([6, 9, 7], [22, 7, 26], [AX, 9, 0], [AX - 1, 7, 0], 40, d + 0.2)} /></>)},
		// It landed on the very tower it launched from: the whole stack back on the mount
		{start: aLanded, end: aMusk, render: (lt, d) => (<><Preload /><Site t={t} open={0} armY={MOUNT_Y + BOOSTER_H + SHIP_H - 1.9}>
			<group position={[AX, MOUNT_Y, 0]}><Booster t={lt} frost={0.6} /></group>
			<group position={[AX, MOUNT_Y + BOOSTER_H + 0.28, 0]} rotation={[0, -0.75, 0]}><Ship t={lt} flap={0} /></group>
			<Steam t={lt} o={0.25} center={[AX, 0, 0]} spread={3} tint="#e8e2dc" />
		</Site><View t={lt} keys={move([19, 3, 17], [18, 3.4, 16], [AX + 1.5, 6.2, 0], [AX + 1.5, 6.6, 0], 42, d + 0.3)} /></>), lens: () => ({focus: 24, bokeh: 0.2, range: 10})},
		// and both will fly again: ignition and liftoff
		{start: aMusk, end: aNext, render: (lt, d) => {
			const rise = Math.pow(clamp01((lt - 0.5) / (d + 1.5)), 2) * 6;
			return (<><Preload /><Site t={t} open={0.85} armY={MOUNT_Y + BOOSTER_H + SHIP_H - 1.9}>
				<group position={[AX, MOUNT_Y + rise, 0]}><Booster t={lt} burn={smoother(clamp01(lt / 0.4))} plumeLen={3.2 + rise * 0.4} frost={0.6} /></group>
				<group position={[AX, MOUNT_Y + BOOSTER_H + 0.28 + rise, 0]} rotation={[0, -2.33, 0]}><Ship t={lt} flap={0} /></group>
				<Steam t={lt * 1.6} o={smoother(clamp01(lt / 0.6))} center={[AX, 0, 0]} spread={6 + lt * 2} n={60} tint="#e7dcd2" />
			</Site><View t={lt} keys={move([-10, 1.5, 13], [-10.5, 1.4, 13.8], [AX, 6 + rise * 0.6, 0], [AX, 8 + rise, 0], 42, d + 0.3)} shake={[0.03 * Math.sin(lt * 61) * clamp01(lt / 0.4), 0.03 * Math.sin(lt * 47) * clamp01(lt / 0.4), 0]} /></>);
		}},
		// So next time...: high above, the booster falling back toward the tiny tower
		{start: aNext, end: aNext2, render: (lt, d) => {
			const y = CAUGHT_B + 30 - 8 * clamp01(lt / (d + 1));
			return (<><Preload /><Site t={t} open={0.85}>
				<group position={[AX, y, 0]}><Booster t={lt} burn={0.9} plumeLen={3.4} frost={0.25} /></group>
			</Site><View t={lt} keys={move([AX - 3, y + 9, 6], [AX - 2.6, y + 8, 5.4], [AX, y - 6, 0], [AX, y - 6.5, 0], 44, d + 0.3, 0.03)} /></>);
		}},
		// ...with chopsticks: the opening shot again (exact loop)
		{start: aNext2, end: end + 3, render: () => {
			const lt = t - LOOP + 0;
			return (<><Preload />{hookWorld(lt)}<View t={Math.max(0, lt)} keys={K_HOOK} /></>);
		}, lens: () => ({focus: 11, bokeh: 0.4, range: 6})},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots.map((sh) => (sh.lens ? sh : {...sh, lens: () => ({focus: 20, bokeh: 0.02, range: 12})}))}
			msaa={4}
			grade={{bloom: 0.8, threshold: 0.8, saturation: 0, contrast: 0.12, grain: 0.12, vignette: 0.75}}
			music={music ? {src: music, bed: 0.3} : undefined}
			sfx={[
				{at: 0.05, src: 'sfx/spaceEngineLow_000.wav', volume: 0.045, dur: 2.6},
				{at: aArms + 0.6, src: 'sfx/impactBell_heavy_001.wav', volume: 0.06, dur: 1.2},
				{at: aHit + 0.1, src: 'sfx/forceField_000.wav', volume: 0.045, dur: 1.4},
				{at: aBut + 0.25, src: 'sfx/spaceEngineLow_000.wav', volume: 0.04, dur: 1.6},
				{at: aSame + 0.65, src: 'sfx/impactBell_heavy_001.wav', volume: 0.06, dur: 1.2},
				{at: aMusk + 0.1, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.05, dur: 2.0},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.5) 0%, rgba(4,4,6,0.2) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="ROCKET VS CHOPSTICKS" text="Catch it?" at={0} until={aSpaceX} size={120} />
					<Title kicker="21 DEC 2026" text="SpaceX did it" at={aSpaceX + 0.05} until={aTwice} size={116} />
					<Title kicker="NOT ONCE" text="Twice" at={aTwice + 0.02} until={aMonday} size={150} />
					<Readout label="SUPER HEAVY · 20 STOREYS TALL" value="72 METRES" at={aMonday + 0.2} until={aArms} color="#ffd23f" top={250} />
					<Title kicker="THE TOWER'S ARMS" text="Caught in mid-air" at={aMid + 0.02} until={aShip} size={108} />
					<Readout label="STARSHIP, BACK FROM ORBIT" value="52 M" at={aShip + 0.2} until={aHit} color="#ffffff" top={250} />
					<Readout label="RE-ENTRY SPEED" value="8 KM / SECOND" at={aHit + 0.15} until={aHeat} color="#ff9ac0" top={250} />
					<Readout label="PLASMA AROUND THE HULL" value="1,400 °C" at={aHeat + 0.1} until={aLava} color="#ffb070" top={250} />
					<Title kicker="1,400 °C" text="Hotter than lava" at={aLava + 0.02} until={aThink} size={116} />
					<Counter unit=" H" decimals={1} top={250} until={aTwist} roll={Math.max(0.6, aSame - aBut - 0.25)}
						stages={[
							{t: aThink + 0.1, value: 0, label: 'since launch'},
							{t: aSame, value: 22.5, label: 'ship caught'},
						]}
					/>
					<Title kicker="BUT" text="The twist" at={aTwist + 0.05} until={aLanded} size={140} />
					<Title kicker="LANDED ON" text="Its launch tower" at={aLanded + 0.05} until={aMusk} size={104} />
					<Title kicker="MUSK: BOTH" text="Will fly again" at={aMusk + 0.05} until={aNext} size={116} />
				</>
			}
		/>
	);
};
