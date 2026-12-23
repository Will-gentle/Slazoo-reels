/**
 * 009 What if your sugar cube actually weighed as much as a mountain on Earth? cinematic-3d family, looped, escalation.
 * Worlds: (1) a sugar cube on a marble kitchen counter (ambientCG marble, Poly Haven kitchen HDR), macro lens; it
 * cracks the counter and turns into glowing neutron-star matter; (2) a neutron star in space: hot blue-white surface
 * shader, dipole magnetic field lines, halo; (3) the star hovering over a procedural night city of the same 20 km width;
 * (4) two Suns (bodies Sun) collapsing into it; a marshmallow falling in and flashing; (5) the pulsar spinning with two
 * beams; (6) a pull-out to a spiral galaxy of flickering points. The last shot is the first shot again: exact loop.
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
import {Flash, Stars, Sun} from '../../three/bodies';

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

const Preload: React.FC = () => {
	usePBR('acg_marble', 3);
	useLoader(HDRLoader, staticFile('assets/hdr_kitchen_warm.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_studio.hdr'), (l) => l.setDataType(THREE.FloatType));
	return null;
};

/* ------------------------------------------------------------------ the sugar cube */

/** sparkly crystal bump texture for the sugar */
const useSugarTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 512;
		const x = c.getContext('2d')!;
		x.fillStyle = '#808080';
		x.fillRect(0, 0, 512, 512);
		for (let i = 0; i < 9000; i++) {
			const v = Math.floor(80 + hash(i, 1) * 175);
			x.fillStyle = `rgb(${v},${v},${v})`;
			const s = 2 + hash(i, 2) * 7;
			x.save();
			x.translate(hash(i, 3) * 512, hash(i, 4) * 512);
			x.rotate(hash(i, 5) * 6.28);
			x.fillRect(-s / 2, -s / 2, s, s * (0.6 + hash(i, 6)));
			x.restore();
		}
		const t = new THREE.CanvasTexture(c);
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		return t;
	}, []);

const CUBE = 0.5;
/** the cube; `glow` 0..1 turns it into neutron-star matter (blue-white, crackling); `sink` pushes it into the counter */
const SugarCube: React.FC<{glow: number; sink: number; t: number}> = ({glow, sink, t}) => {
	const bump = useSugarTex();
	const geo = useMemo(() => new RoundedBoxGeometry(CUBE, CUBE, CUBE, 4, 0.035), []);
	const flick = 0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7.3);
	return (
		<group position={[0, CUBE / 2 - sink, 0]} rotation={[0, 0.5, 0]}>
			<mesh geometry={geo} castShadow receiveShadow>
				<meshPhysicalMaterial color="#d9d5cd" roughness={0.72} bumpMap={bump} bumpScale={1.2}
					emissive={[0.55, 0.75, 1.6] as unknown as THREE.Color} emissiveIntensity={glow * 0.4 * flick} />
			</mesh>
			{/* loose grains around it */}
			{new Array(26).fill(0).map((_, i) => (
				<mesh key={i} position={[(hash(i, 9) - 0.5) * 1.2, -CUBE / 2 + 0.006 + sink, (hash(i, 10) - 0.5) * 1.2]} rotation={[hash(i, 11), hash(i, 12) * 3, 0]} castShadow>
					<boxGeometry args={[0.012, 0.012, 0.012]} />
					<meshPhysicalMaterial color="#ffffff" roughness={0.3} transmission={0.3} thickness={0.02} />
				</mesh>
			))}
		</group>
	);
};

/** cracks spreading out from the cube across the counter (dark thin jagged strips) */
const Cracks: React.FC<{p: number}> = ({p}) => {
	const lines = useMemo(() => {
		const out: {pts: number[][]}[] = [];
		for (let k = 0; k < 11; k++) {
			let a = (k / 11) * Math.PI * 2 + hash(k, 1) * 0.4;
			let x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3;
			const pts: number[][] = [[x, z]];
			for (let s = 0; s < 14; s++) {
				a += (hash(k, s + 2) - 0.5) * 0.9;
				const l = 0.09 + hash(k, s + 30) * 0.08;
				x += Math.cos(a) * l;
				z += Math.sin(a) * l;
				pts.push([x, z]);
			}
			out.push({pts});
		}
		return out;
	}, []);
	if (p <= 0.002) return null;
	return (
		<group position={[0, 0.002, 0]}>
			{lines.map((ln, k) =>
				ln.pts.slice(1).map((q, s) => {
					if (s / ln.pts.length > p) return null;
					const a = ln.pts[s];
					const dx = q[0] - a[0], dz = q[1] - a[1];
					const len = Math.hypot(dx, dz);
					return (
						<mesh key={`${k}-${s}`} position={[(a[0] + q[0]) / 2, 0, (a[1] + q[1]) / 2]} rotation={[-Math.PI / 2, 0, -Math.atan2(dz, dx)]}>
							<planeGeometry args={[len, 0.012 * (1 - s / 16) + 0.003]} />
							<meshBasicMaterial color="#120d0a" transparent opacity={0.85} />
						</mesh>
					);
				}),
			)}
		</group>
	);
};

const Kitchen: React.FC<{t: number; glow?: number; sink?: number; crack?: number}> = ({t, glow = 0, sink = 0, crack = 0}) => {
	const marble = usePBR('acg_marble', 3);
	return (
		<>
			<HdrLight name="hdr_kitchen_warm" intensity={0.45} background blur={0.06} rotation={0.6} bgIntensity={0.9} />
			<KeyLight position={[2.5, 4, 2]} intensity={1.6} color="#ffe8cc" size={2} target={[0, 0, 0]} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[12, 12]} />
				<meshPhysicalMaterial {...marble} color="#e9e6e1" roughness={0.25} clearcoat={0.6} clearcoatRoughness={0.15} />
			</mesh>
			<Cracks p={crack} />
			<SugarCube glow={glow} sink={sink} t={t} />
			{glow > 0.01 && <pointLight position={[0, 0.9, 0.3]} color="#9cc4ff" intensity={1.8 * glow} distance={4} decay={2} />}
		</>
	);
};

/* ------------------------------------------------------------------ the neutron star */

const NS_R = 1;
/** hot blue-white surface with moving hotspots, bright rim */
const NeutronStar: React.FC<{t: number; position?: number[]; r?: number; spin?: number; bright?: number; lines?: number}> = ({t, position = [0, 0, 0], r = NS_R, spin = 0, bright = 1, lines = 0.35}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uB: {value: 1}},
				vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: `uniform float uT; uniform float uB; varying vec3 vN; varying vec3 vW; varying vec3 vP;
				float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
				float n3(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f);
				  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
				void main(){ vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
				  float f = 1.0 - max(dot(N,V),0.0);
				  float g = n3(vP*6.0 + vec3(0.0, uT*0.6, 0.0))*0.6 + n3(vP*15.0 - uT*0.4)*0.4;
				  vec3 base = mix(vec3(0.55,0.72,1.0), vec3(1.0,1.0,1.0), smoothstep(0.45, 0.85, g));
				  vec3 col = base*(0.55 + 0.55*g) + vec3(0.4,0.6,1.0)*pow(f,2.5)*1.6;
				  gl_FragColor = vec4(col*uB, 1.0); }`,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uB.value = bright;
	return (
		<group position={position as [number, number, number]} scale={r} rotation={[0.35, spin, 0.2]}>
			<mesh material={mat}>
				<sphereGeometry args={[1, 96, 64]} />
			</mesh>
			<FieldLines t={t} o={lines} />
		</group>
	);
};

/** dipole field lines r = L sin^2(theta), in several planes around the magnetic axis */
const FieldLines: React.FC<{t: number; o?: number}> = ({t, o = 0.35}) => {
	const tubes = useMemo(() => {
		const out: THREE.TubeGeometry[] = [];
		for (const L of [2.0, 3.0, 4.4]) {
			for (let k = 0; k < 6; k++) {
				const phi = (k / 6) * Math.PI * 2;
				const pts: THREE.Vector3[] = [];
				const th0 = Math.asin(Math.sqrt(1 / L));
				for (let i = 0; i <= 60; i++) {
					const th = th0 + (Math.PI - 2 * th0) * (i / 60);
					const r = L * Math.sin(th) ** 2;
					pts.push(new THREE.Vector3(r * Math.sin(th) * Math.cos(phi), r * Math.cos(th), r * Math.sin(th) * Math.sin(phi)));
				}
				out.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.012, 6, false));
			}
		}
		return out;
	}, []);
	return (
		<group rotation={[0, t * 0.1, 0]}>
			{tubes.map((g, i) => (
				<mesh key={i} geometry={g}>
					<meshBasicMaterial color={[0.35, 0.6, 1.6] as unknown as THREE.Color} toneMapped={false} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			))}
		</group>
	);
};

/** two pulsar beams along the magnetic axis */
const useBeamTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 4;
		c.height = 256;
		const x = c.getContext('2d')!;
		const g = x.createLinearGradient(0, 0, 0, 256);
		g.addColorStop(0, 'rgba(0,0,0,1)');
		g.addColorStop(0.55, 'rgba(90,90,90,1)');
		g.addColorStop(1, 'rgba(255,255,255,1)');
		x.fillStyle = g;
		x.fillRect(0, 0, 4, 256);
		return new THREE.CanvasTexture(c);
	}, []);
const Beams: React.FC<{o: number}> = ({o}) => {
	const grad = useBeamTex();
	return o <= 0.002 ? null : (
		<group>
			{[1, -1].map((s) => (
				<mesh key={s} position={[0, s * 6, 0]} rotation={[s > 0 ? Math.PI : 0, 0, 0]}>
					<coneGeometry args={[1.1, 10, 48, 1, true]} />
					<meshBasicMaterial color={[0.6, 0.8, 2.2] as unknown as THREE.Color} alphaMap={grad} toneMapped={false} transparent opacity={0.35 * o} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
				</mesh>
			))}
		</group>
	);
};

const useHaloTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d')!;
		const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.2, 'rgba(170,200,255,0.5)');
		g.addColorStop(0.5, 'rgba(100,140,255,0.1)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 256, 256);
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);
const Halo: React.FC<{position?: number[]; size: number; o: number; color?: string}> = ({position = [0, 0, 0], size, o, color = '#cfe0ff'}) => {
	const tex = useHaloTex();
	if (o <= 0.002) return null;
	return (
		<sprite position={position as [number, number, number]} scale={[size, size, 1]}>
			<spriteMaterial map={tex} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
		</sprite>
	);
};

const Space: React.FC<{t: number; children?: React.ReactNode}> = ({t, children}) => (
	<>
		<HdrLight name="hdr_studio" intensity={0.05} background="#010207" />
		<Stars t={t} count={8000} radius={900} brightness={0.9} />
		{children}
	</>
);

/** the pulsar on its own: star + halo + optional beams; spin rate in rad/s */
const Pulsar: React.FC<{t: number; rate?: number; beams?: number; bright?: number}> = ({t, rate = 0.3, beams = 0, bright = 1}) => (
	<group>
		<group rotation={[0, t * rate, 0.42]}>
			<NeutronStar t={t} bright={bright} lines={0.35 - 0.2 * beams} />
			<Beams o={beams} />
		</group>
		<Halo size={5} o={0.5 * bright} />
	</group>
);

/** a night city disc of the same width as the star (units: km, diameter 20) */
const City: React.FC<{t: number}> = ({t}) => {
	const {geo, mat, count} = useMemo(() => {
		const n = 2600;
		const g = new THREE.BoxGeometry(1, 1, 1);
		g.translate(0, 0.5, 0);
		const m = new THREE.MeshStandardMaterial({color: '#1a1d24', roughness: 0.8, emissive: new THREE.Color('#ffb860'), emissiveIntensity: 0.0});
		return {geo: g, mat: m, count: n};
	}, []);
	const inst = useMemo(() => {
		const im = new THREE.InstancedMesh(geo, mat, count);
		const d = new THREE.Object3D();
		const c = new THREE.Color();
		for (let i = 0; i < count; i++) {
			const r = 10 * Math.sqrt(hash(i, 1));
			const a = hash(i, 2) * Math.PI * 2;
			const centre = 1 - r / 10;
			d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
			d.scale.set(0.12 + hash(i, 3) * 0.18, 0.05 + hash(i, 4) * (0.15 + 0.9 * centre * centre), 0.12 + hash(i, 5) * 0.18);
			d.rotation.y = Math.round(hash(i, 6) * 4) * (Math.PI / 2) + 0.2;
			d.updateMatrix();
			im.setMatrixAt(i, d.matrix);
			c.setHSL(0.09 + 0.04 * hash(i, 7), 0.7, 0.25 + 0.5 * hash(i, 8));
			im.setColorAt(i, c);
		}
		im.castShadow = true;
		return im;
	}, [geo, mat, count]);
	void t;
	const grid = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 1024;
		const x = c.getContext('2d')!;
		x.fillStyle = '#07070a';
		x.fillRect(0, 0, 1024, 1024);
		for (let i = 0; i < 1024; i += 22 + Math.floor(hash(i, 1) * 18)) {
			x.fillStyle = `rgba(255,170,80,${0.25 + 0.4 * hash(i, 2)})`;
			x.fillRect(i, 0, 2, 1024);
			x.fillRect(0, (i * 7) % 1024, 1024, 2);
		}
		for (let i = 0; i < 5000; i++) {
			x.fillStyle = `rgba(255,${180 + Math.floor(hash(i, 3) * 60)},120,${0.4 + 0.6 * hash(i, 4)})`;
			x.fillRect(hash(i, 5) * 1024, hash(i, 6) * 1024, 2, 2);
		}
		const tx = new THREE.CanvasTexture(c);
		tx.colorSpace = THREE.SRGBColorSpace;
		return tx;
	}, []);
	return (
		<group>
			<primitive object={inst} />
			{/* street-light glow: a warm additive disc under the buildings */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
				<circleGeometry args={[10.5, 96]} />
				<meshBasicMaterial map={grid} color={[1.6, 1.1, 0.6] as unknown as THREE.Color} toneMapped={false} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
				<planeGeometry args={[200, 200]} />
				<meshStandardMaterial color="#05060a" roughness={1} />
			</mesh>
		</group>
	);
};

/** a marshmallow: soft rounded cylinder */
const Marshmallow: React.FC<{position: number[]; s: number; rot: number}> = ({position, s, rot}) => (
	<mesh position={position as [number, number, number]} scale={s} rotation={[rot, rot * 0.6, 0.3]}>
		<cylinderGeometry args={[0.5, 0.5, 0.8, 40, 1]} />
		<meshPhysicalMaterial color="#fbf7ef" roughness={0.75} sheen={1} sheenColor="#ffffff" emissive="#fff4e8" emissiveIntensity={0.9} />
	</mesh>
);

/** spiral galaxy of points; a fraction flicker blue (the neutron stars) */
const Galaxy: React.FC<{t: number; flick: number}> = ({t, flick}) => {
	const geo = useMemo(() => {
		const n = 26000;
		const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) {
			const arm = i % 2;
			const r = Math.pow(hash(i, 1), 0.6) * 30;
			const a = r * 0.28 + arm * Math.PI + (hash(i, 2) - 0.5) * (0.9 - r / 60);
			const sp = (hash(i, 3) - 0.5) * (2.5 + r * 0.12);
			pos[i * 3] = Math.cos(a) * r + sp * 0.6;
			pos[i * 3 + 1] = (hash(i, 4) - 0.5) * (1.6 * Math.exp(-r / 8) + 0.3);
			pos[i * 3 + 2] = Math.sin(a) * r + sp * 0.6;
			const core = Math.exp(-r / 6);
			col[i * 3] = 0.8 + 0.4 * core;
			col[i * 3 + 1] = 0.75 + 0.2 * core;
			col[i * 3 + 2] = 0.9 - 0.3 * core;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		return g;
	}, []);
	const pulsars = useMemo(() => new Array(160).fill(0).map((_, i) => {
		const r = Math.pow(hash(i, 21), 0.7) * 26;
		const a = r * 0.28 + (i % 2) * Math.PI + (hash(i, 22) - 0.5) * 0.8;
		return [Math.cos(a) * r, (hash(i, 23) - 0.5) * 0.5, Math.sin(a) * r, hash(i, 24) * 6];
	}), []);
	return (
		<group rotation={[0.5, t * 0.03, 0.1]}>
			<points geometry={geo}>
				<pointsMaterial size={0.09} vertexColors transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation />
			</points>
			<Halo size={16} o={0.45} color="#ffe2b0" />
			{pulsars.map((p, i) => {
				const on = flick * (0.5 + 0.5 * Math.sin(t * 9 + p[3]));
				return on > 0.05 ? <Halo key={i} position={[p[0], p[1], p[2]]} size={0.9} o={on} color="#9cc4ff" /> : null;
			})}
		</group>
	);
};

/* ------------------------------------------------------------------ cameras */

const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

const K_HOOK = move([2.3, 1.2, 3.3], [2.0, 1.05, 2.9], [0, 0.3, 0], [0, 0.3, 0], 36, 3.4);
const K_CAN = move([0.6, 0.42, 2.5], [0.5, 0.38, 2.2], [0, 0.15, 0], [0, 0.12, 0], 40, 1.4, 0.04);
const K_GLOW = move([1.4, 1.9, 2.4], [1.1, 1.5, 2.0], [0, 0.15, 0], [0, 0.15, 0], 38, 2.6, -0.03);
const S_STAR = move([0, 0.5, 9], [0.4, 0.4, 7.6], [0, 0, 0], [0, 0, 0], 40, 2.6);
const S_CITY = move([56, 22, 78], [51, 20, 71], [0, 11, 0], [0, 11, 0], 42, 2.8);
const S_SUNS = move([0, 2, 30], [0, 1.5, 24], [0, 0, 0], [0, 0, 0], 42, 3.0);
const S_MALLOW = move([3.5, 1.5, 6.5], [3.0, 1.2, 5.5], [0, 0.6, 0], [0, 0.3, 0], 40, 2.0, 0.04);
const S_SPIN = move([0, 1.2, 14], [0.5, 0.8, 12], [0, 0, 0], [0, 0, 0], 44, 2.6);
const S_PULL = move([0, 1.2, 12], [0, 40, 70], [0, 0, 0], [0, -2, 0], 44, 2.4);

/* ------------------------------------------------------------------ the reel */

export const Sugar009: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['it can', 'can'],
		['make it out', 'neutron star', 'neutron'],
		['nasa says', 'nasa', 'billion tonnes', 'billion'],
		['the whole star', 'whole star', 'whole'],
		['thats a city', 'that is a city', 'walk across', 'walk'],
		['yet it crams', 'crams', 'two suns'],
		['a marshmallow', 'marshmallow'],
		['and the fastest', 'fastest'],
		['thats twice', 'that is twice', 'twice'],
		['heres the twist', 'here is the twist', 'twist'],
		['there could be', 'could be', 'billion of them'],
		['each one', 'each'],
	]);
	const [aCan, aMake, aNasa, aWhole, aCity, aCrams, aMallow, aFast, aTwice, aTwist, aThere, aEach] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;

	const shots: Shot[] = [
		// HOOK: a sugar cube on a kitchen counter, macro
		{start: 0, end: aCan, render: () => (<><Preload /><Kitchen t={t} /><View t={t} keys={K_HOOK} /></>), lens: () => ({focus: 3.4, bokeh: 2.0, range: 1.0})},
		// it can: the cube punches into the counter, cracks spread
		{start: aCan, end: aMake, render: (lt) => (<><Preload /><Kitchen t={t} sink={0.06 * smoother(clamp01(lt / 0.15))} crack={smoother(clamp01(lt / 0.5))} /><View t={lt} keys={K_CAN} shake={kicks(lt, [0.02], 0.06)} /></>), lens: () => ({focus: 2.4, bokeh: 2.0, range: 0.8})},
		// made of neutron star: it glows blue-white; a billion tonnes
		{start: aMake, end: aWhole, render: (lt) => (<><Preload /><Kitchen t={t} sink={0.06} crack={1} glow={smoother(clamp01(lt / 0.6))} /><View t={lt} keys={K_GLOW} /></>), lens: () => ({focus: 2.7, bokeh: 1.6, range: 1.0})},
		// the whole star: 20 km across
		{start: aWhole, end: aCity, render: (lt) => (<><Preload /><Space t={t}><Pulsar t={t} /></Space><View t={lt} keys={S_STAR} /></>)},
		// a city you could walk across: the star over a city of the same width
		{start: aCity, end: aCrams, render: (lt) => (<><Preload /><Space t={t}><City t={t} /><group position={[0, 24, 0]} scale={10}><Pulsar t={t} bright={0.9} /></group><pointLight position={[0, 9, 0]} color="#9cc4ff" intensity={140} distance={60} decay={1.5} /></Space><View t={lt} keys={S_CITY} /></>)},
		// two Suns crammed in: two Suns shrink into the star
		{start: aCrams, end: aMallow, render: (lt, d) => {
			const p = smoother(clamp01(lt / d));
			return (<><Preload /><Space t={t}>
				{p < 0.98 && <Sun t={t} radius={4} position={[-5 * (1 - p), 0, 0]} scale={Math.max(0.02, 1 - p)} bright={1} />}
				{p < 0.98 && <Sun t={t + 3} radius={4} position={[5 * (1 - p), 0, 0]} scale={Math.max(0.02, 1 - p)} bright={1} />}
				<group scale={0.4 + 1.2 * p}><Pulsar t={t} bright={p} /></group>
			</Space><View t={lt} keys={S_SUNS} /></>);
		}},
		// a marshmallow dropped on it: falls, flashes
		{start: aMallow, end: aFast, render: (lt, d) => {
			const hitAt = d * 0.6;
			const y = 2.6 - 1.6 * smoother(clamp01(lt / hitAt));
			const fp = clamp01((lt - hitAt) / 0.8);
			return (<><Preload /><Space t={t}>
				<Pulsar t={t} />
				{lt < hitAt && <Marshmallow position={[0.2, y, 0.2]} s={0.35} rot={lt * 3} />}
				{fp > 0 && <Flash p={fp} position={[0.15, 1.0, 0.2]} size={5} />}
			</Space><View t={lt} keys={S_MALLOW} shake={kicks(lt, [hitAt], 0.08)} /></>);
		}},
		// the fastest spins 43,000 times a minute: beams sweeping fast
		{start: aFast, end: aTwist, render: (lt) => (<><Preload /><Space t={t}><Pulsar t={t} rate={4 + 14 * smoother(clamp01(lt / 1.5))} beams={clamp01(lt / 0.3)} /></Space><View t={lt} keys={S_SPIN} /></>)},
		// here's the twist: pull out
		{start: aTwist, end: aThere, render: (lt) => (<><Preload /><Space t={t}><Pulsar t={t} rate={18} beams={1} /></Space><View t={lt} keys={S_PULL} /></>)},
		// a billion of them in the Milky Way
		{start: aThere, end: aEach, render: (lt) => (<><Preload /><Space t={t}><Galaxy t={t} flick={clamp01((lt - 0.3) / 0.8)} /></Space><View t={lt} keys={move([0, 30, 46], [0, 26, 40], [0, 0, 0], [0, 0, 0], 46, 2.6)} /></>)},
		// each one a city where every sugar cube...: back on the counter = the opening frame (loop)
		{start: aEach, end: end + 3, render: () => (<><Preload /><Kitchen t={t - LOOP} /><View t={Math.max(0, t - LOOP)} keys={K_HOOK} /></>), lens: () => ({focus: 3.4, bokeh: 2.0, range: 1.0})},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.9, threshold: 0.74, saturation: 0, grain: 0.12, vignette: 0.65}}
			music={music ? {src: music, bed: 0.3} : undefined}
			sfx={[
				{at: aCan + 0.02, src: 'sfx/impactBell_heavy_001.wav', volume: 0.06, dur: 1.2},
				{at: aMake + 0.1, src: 'sfx/forceField_000.wav', volume: 0.05, dur: 1.2},
				{at: aCrams + 0.1, src: 'sfx/spaceEngineLow_000.wav', volume: 0.04, dur: 1.6},
				{at: mid(aMallow, aFast, 0.6), src: 'sfx/impactGlass_heavy_002.wav', volume: 0.05, dur: 1.0},
				{at: aFast + 0.05, src: 'sfx/engineCircular_002.wav', volume: 0.04, dur: 1.6},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.5) 0%, rgba(4,4,6,0.22) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="WHAT IF" text="A sugar cube = a mountain?" at={0} until={aCan} size={108} />
					<Title kicker="IT CAN" text="Made of neutron star" at={aMake + 0.05} until={aNasa} size={108} />
					<Title kicker="ONE SUGAR CUBE (NASA)" text="1 billion tonnes" at={aNasa + 0.3} until={aWhole} size={112} />
					<Readout label="THE WHOLE STAR" value="20 KM ACROSS" at={aWhole + 0.2} until={aCity} color="#9cc4ff" top={250} />
					<Title kicker="ABOUT 4 HOURS ON FOOT" text="The size of a city" at={aCity + 0.05} until={aCrams} size={108} />
					<Title kicker="INSIDE THAT CITY" text="Up to 2 Suns" at={aCrams + 0.05} until={aMallow} size={124} />
					<Title kicker="DROP A MARSHMALLOW" text="1,000 hydrogen bombs" at={aMallow + 0.05} until={aFast} size={104} />
					<Counter unit=" / MIN" top={250} until={aTwist} roll={Math.max(0.6, aTwice - aFast - 0.2)}
						stages={[
							{t: aFast, value: 0, label: 'fastest known'},
							{t: aTwice, value: 43000, label: '2x your blender'},
						]}
					/>
					<Title kicker="BUT" text="The twist" at={aTwist + 0.05} until={aThere} size={140} />
					<Title kicker="IN THE MILKY WAY" text="Maybe a billion" at={aThere + 0.05} until={aEach} size={124} />
				</>
			}
		/>
	);
};
