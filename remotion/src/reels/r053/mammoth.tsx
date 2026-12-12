import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {NOISE} from '../../three/glsl';

/**
 * Procedural woolly mammoth (reel 053). The body is one smooth surface (signed-distance blend of
 * ellipsoids, polygonised with marching cubes); fur is shell texturing: N offset copies of each
 * surface whose fragments keep only "strand" cells, longer and drooping on the flanks (the skirt).
 * Legs swing from the knees for a walk cycle; the trunk sways; tusks are tapered ivory tubes.
 * Everything is driven by `t` (seconds), never by useFrame.
 */

// ---------------------------------------------------------------- body surface
type V3 = [number, number, number];
const sdEll = (p: V3, c: V3, r: V3) => {
	const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
	const k0 = Math.sqrt(x * x + y * y + z * z);
	const k1 = Math.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2);
	return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
};
const sdCap = (p: V3, a: V3, b: V3, r: number) => {
	const pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const h = Math.max(0, Math.min(1, (pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2)));
	return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - r;
};
const smin = (a: number, b: number, k: number) => {
	const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
	return b + (a - b) * h - k * h * (1 - h);
};
// Body plan, metres, facing +x, ground at y = 0. High shoulder hump, sloping back, domed head.
const KNEE_F: V3 = [0.86, 1.15, 0.5], KNEE_B: V3 = [-1.25, 1.12, 0.48];
const bodySdf = (p: V3) => {
	const q: V3 = [p[0], p[1], Math.abs(p[2])];
	let d = sdEll(p, [-0.2, 2.2, 0], [1.55, 1.0, 0.95]);
	d = smin(d, sdEll(p, [0.55, 2.75, 0], [0.95, 0.85, 0.85]), 0.5); // shoulder hump
	d = smin(d, sdEll(p, [-1.15, 1.95, 0], [0.8, 0.85, 0.82]), 0.45); // rump
	d = smin(d, sdEll(p, [1.3, 2.55, 0], [0.62, 0.72, 0.62]), 0.35); // neck
	d = smin(d, sdEll(p, [1.78, 2.72, 0], [0.55, 0.78, 0.52]), 0.3); // head
	d = smin(d, sdEll(p, [1.58, 3.32, 0], [0.42, 0.42, 0.36]), 0.32); // dome
	d = smin(d, sdEll(p, [2.1, 2.45, 0], [0.32, 0.38, 0.34]), 0.2); // trunk root
	d = smin(d, sdCap(q, [0.8, 2.1, 0.48], [KNEE_F[0], KNEE_F[1] + 0.05, 0.5], 0.38), 0.3); // upper legs
	d = smin(d, sdCap(q, [-1.25, 2.0, 0.46], [KNEE_B[0], KNEE_B[1] + 0.05, 0.48], 0.4), 0.3);
	d = smin(d, sdEll(q, [1.62, 2.88, 0.5], [0.08, 0.32, 0.26]), 0.12); // small ears
	return d;
};

let BODY: THREE.BufferGeometry | null = null;
const bodyGeometry = () => {
	if (BODY) return BODY;
	const R = 72, S = 2.4, C: V3 = [0.15, 2.0, 0];
	const mc = new MarchingCubes(R, new THREE.MeshBasicMaterial(), false, false, 120000);
	mc.isolation = 100;
	for (let z = 0; z < R; z++)
		for (let y = 0; y < R; y++)
			for (let x = 0; x < R; x++) {
				const p: V3 = [C[0] + ((x - R / 2) / (R / 2)) * S, C[1] + ((y - R / 2) / (R / 2)) * S, C[2] + ((z - R / 2) / (R / 2)) * S];
				mc.field[x + y * R + z * R * R] = 100 - bodySdf(p) * 120;
			}
	mc.update();
	const n = mc.count;
	const pos = new Float32Array(n * 3);
	for (let i = 0; i < n * 3; i += 3) {
		pos[i] = C[0] + mc.positionArray[i] * S;
		pos[i + 1] = C[1] + mc.positionArray[i + 1] * S;
		pos[i + 2] = C[2] + mc.positionArray[i + 2] * S;
	}
	let g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	g = mergeVertices(g, 1e-4);
	g.computeVertexNormals();
	mc.geometry.dispose();
	BODY = g;
	return g;
};

// ---------------------------------------------------------------- tapered tubes (trunk, tusks)
export const taperTube = (pts: THREE.Vector3[], r0: number, r1: number, seg = 64, rad = 20) => {
	const curve = new THREE.CatmullRomCurve3(pts);
	const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
	const p = g.attributes.position as THREE.BufferAttribute;
	const frames = curve.computeFrenetFrames(seg, false);
	for (let i = 0; i <= seg; i++) {
		const u = i / seg;
		const c = curve.getPointAt(u);
		const r = r0 + (r1 - r0) * Math.pow(u, 0.9);
		for (let j = 0; j <= rad; j++) {
			const k = i * (rad + 1) + j;
			const v = new THREE.Vector3(p.getX(k), p.getY(k), p.getZ(k)).sub(c);
			v.multiplyScalar(r);
			p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
		}
	}
	void frames;
	// cap the thick end
	g.computeVertexNormals();
	return g;
};

const legGeometry = (() => {
	let g: THREE.BufferGeometry | null = null;
	return () => {
		if (g) return g;
		const pts: THREE.Vector2[] = [];
		const prof = [[0.0, 0], [0.3, 0], [0.33, 0.06], [0.32, 0.18], [0.28, 0.45], [0.29, 0.8], [0.33, 1.05], [0.34, 1.25], [0.0, 1.3]];
		prof.forEach(([r, y]) => pts.push(new THREE.Vector2(r, y)));
		g = new THREE.LatheGeometry(pts, 40);
		g.translate(0, -1.2, 0); // pivot at the knee
		g.computeVertexNormals();
		return g;
	};
})();

// ---------------------------------------------------------------- fur shader
export type FurLook = {root: string; tip: string; light: V3; lightCol: string; rim: string; amb: string; fog: string; fogDensity: number};
export const DEFAULT_LOOK: FurLook = {root: '#100906', tip: '#6a4429', light: [-0.4, 0.6, 0.5], lightCol: '#e9e1d6', rim: '#dfe8f5', amb: '#3a4048', fog: '#9aa6b2', fogDensity: 0.02};

const furVert = /* glsl */ `
${NOISE}
uniform float uShell, uLen, uDroop, uSkirt, uTime, uWind;
varying vec3 vObj; varying vec3 vN; varying vec3 vW; varying float vShell;
void main(){
	vec3 n = normalize(normal);
	float clump = 0.65 + 0.55 * snoise(position * 2.3);
	float skirt = mix(1.0, uSkirt, smoothstep(0.35, -0.55, n.y));
	float len = uLen * clump * skirt;
	vec3 p = position + n * len * uShell;
	p.y -= uDroop * len * uShell * uShell * (0.6 + 0.8 * skirt);
	p.xz += vec2(0.6, 0.25) * uWind * len * uShell * uShell * (0.7 + 0.3 * sin(uTime * 3.1 + position.y * 4.0 + position.x * 2.0));
	vObj = position; vShell = uShell;
	vec4 w = modelMatrix * vec4(p, 1.0);
	vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
	gl_Position = projectionMatrix * viewMatrix * w;
}`;
const furFrag = /* glsl */ `
uniform float uShell, uDensity, uFogDensity, uGlow;
uniform vec3 uRoot, uTip, uLight, uLightCol, uRim, uAmb, uFog;
varying vec3 vObj; varying vec3 vN; varying vec3 vW; varying float vShell;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
	vec3 q = vObj * uDensity;
	vec3 cell = floor(q);
	float r = h3(cell);
	float d = length(fract(q) - 0.5);
	if (uShell > 0.001) {
		if (r < uShell * 0.95) discard;
		if (d > 0.5 - uShell * 0.36) discard;
	}
	vec3 N = normalize(vN);
	vec3 V = normalize(cameraPosition - vW);
	vec3 L = normalize(uLight);
	float wrap = max(0.0, (dot(N, L) + 0.6) / 1.6);
	float ao = mix(0.28, 1.0, pow(uShell, 0.7));
	float patchy = h3(floor(vObj * 6.0) + 3.1);
	vec3 base = mix(uRoot, uTip, pow(uShell, 0.8)) * (0.6 + 0.6 * r) * (0.8 + 0.35 * patchy);
	base = mix(base, vec3(dot(base, vec3(0.33))), 0.18 * h3(cell + 7.0));
	vec3 col = base * (uAmb + wrap * uLightCol) * ao;
	float rim = pow(1.0 - max(0.0, dot(N, V)), 2.5);
	float back = pow(max(0.0, dot(-V, L)), 2.0);
	col += uRim * rim * uShell * (0.12 + 1.1 * back) * uGlow * base * 3.0;
	float dist = length(vW - cameraPosition);
	float f = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
	gl_FragColor = vec4(mix(col, uFog, f), 1.0);
}`;

const useFurMaterials = (n: number, len: number, density: number, look: FurLook, droop = 1, skirt = 2.4, glow = 1) => {
	// materials are created once per instance; the look (fog, light, colours) only updates uniforms,
	// so per-frame look objects don't allocate new materials
	const mats = useMemo(() => {
		const out: THREE.ShaderMaterial[] = [];
		for (let i = 0; i < n; i++) {
			out.push(
				new THREE.ShaderMaterial({
					vertexShader: furVert,
					fragmentShader: furFrag,
					uniforms: {
						uShell: {value: i / (n - 1)},
						uLen: {value: len},
						uDroop: {value: droop},
						uSkirt: {value: skirt},
						uTime: {value: 0},
						uWind: {value: 0.3},
						uDensity: {value: density},
						uRoot: {value: new THREE.Color()},
						uTip: {value: new THREE.Color()},
						uLight: {value: new THREE.Vector3()},
						uLightCol: {value: new THREE.Color()},
						uRim: {value: new THREE.Color()},
						uAmb: {value: new THREE.Color()},
						uFog: {value: new THREE.Color()},
						uFogDensity: {value: 0},
						uGlow: {value: glow},
					},
				}),
			);
		}
		return out;
	}, [n, len, density, droop, skirt, glow]);
	useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
	for (const m of mats) {
		const u = m.uniforms;
		u.uRoot.value.set(look.root);
		u.uTip.value.set(look.tip);
		u.uLight.value.set(look.light[0], look.light[1], look.light[2]);
		u.uLightCol.value.set(look.lightCol);
		u.uRim.value.set(look.rim);
		u.uAmb.value.set(look.amb);
		u.uFog.value.set(look.fog);
		u.uFogDensity.value = look.fogDensity;
	}
	return mats;
};

const Furry: React.FC<{geo: THREE.BufferGeometry; mats: THREE.ShaderMaterial[]; t: number; wind: number}> = ({geo, mats, t, wind}) => (
	<>
		{mats.map((m, i) => {
			m.uniforms.uTime.value = t;
			m.uniforms.uWind.value = wind;
			return <mesh key={i} geometry={geo} material={m} />;
		})}
	</>
);

// ---------------------------------------------------------------- the animal
export const Mammoth: React.FC<{
	t: number;
	position?: V3;
	rotY?: number;
	scale?: number;
	walk?: number; // cycles per second (0 = standing)
	phase?: number;
	shells?: number;
	look?: FurLook;
	wind?: number;
	headTurn?: number;
	breath?: number;
	tusks?: boolean;
	density?: number;
}> = ({density = 72, t, position = [0, 0, 0], rotY = 0, scale = 1, walk = 0.55, phase = 0, shells = 20, look = DEFAULT_LOOK, wind = 0.4, headTurn = 0, tusks = true}) => {
	const body = bodyGeometry();
	const leg = legGeometry();
	const bodyMats = useFurMaterials(shells, 0.15, density, look, 0.45, 3.2);
	const legMats = useFurMaterials(Math.max(10, Math.round(shells * 0.6)), 0.12, 100, look, 0.6, 1.6);
	const trunkMats = useFurMaterials(Math.max(8, Math.round(shells * 0.4)), 0.04, density * 1.4, look, 0.3, 1.0);
	const w = walk * Math.PI * 2;
	const s = t * w + phase;
	const bob = walk > 0 ? Math.abs(Math.sin(s)) * 0.05 : Math.sin(t * 1.2 + phase) * 0.012;
	// legs: diagonal pairs swing together (lateral-sequence walk, close enough at this speed)
	const legs: [V3, number][] = [
		[[KNEE_F[0], KNEE_F[1], KNEE_F[2]], Math.sin(s) * 0.32],
		[[KNEE_F[0], KNEE_F[1], -KNEE_F[2]], Math.sin(s + Math.PI) * 0.32],
		[[KNEE_B[0], KNEE_B[1], KNEE_B[2]], Math.sin(s + Math.PI * 0.5) * 0.3],
		[[KNEE_B[0], KNEE_B[1], -KNEE_B[2]], Math.sin(s + Math.PI * 1.5) * 0.3],
	];
	const sway = Math.sin(t * 1.3 + phase) * 0.18 + (walk > 0 ? Math.sin(s) * 0.1 : 0);
	const trunkGeo = useMemo(
		() =>
			taperTube(
				[new THREE.Vector3(2.12, 2.55, 0), new THREE.Vector3(2.42, 2.05, 0), new THREE.Vector3(2.52, 1.35, 0), new THREE.Vector3(2.42, 0.75, 0), new THREE.Vector3(2.62, 0.42, 0)],
				0.26,
				0.09,
				48,
				18,
			),
		[],
	);
	useEffect(() => () => trunkGeo.dispose(), [trunkGeo]);
	const tuskGeo = useMemo(
		() => [1, -1].map((side) => taperTube([new THREE.Vector3(2.12, 2.3, 0.24 * side), new THREE.Vector3(2.4, 1.85, 0.36 * side), new THREE.Vector3(2.8, 1.35, 0.62 * side), new THREE.Vector3(3.45, 1.3, 0.86 * side), new THREE.Vector3(3.9, 1.75, 0.7 * side), new THREE.Vector3(3.9, 2.3, 0.36 * side)], 0.16, 0.04, 72, 20)),
		[],
	);
	const skin = useMemo(() => new THREE.MeshStandardMaterial({color: '#1a120d', roughness: 0.8}), []);
	const eye = useMemo(() => new THREE.MeshStandardMaterial({color: '#050302', roughness: 0.15, metalness: 0}), []);
	const ivory = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#d9c49c', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#fff2d8')}), []);
	return (
		<group position={position} rotation={[0, rotY, 0]} scale={scale}>
			<group position={[0, bob, 0]}>
				<group rotation={[headTurn * 0.15, 0, 0]}>
					<Furry geo={body} mats={bodyMats} t={t} wind={wind} />
				</group>
				<group position={[2.12, 2.55, 0]} rotation={[sway * 0.45, 0, sway * 0.12]}>
					<group position={[-2.12, -2.55, 0]}>
						<Furry geo={trunkGeo} mats={trunkMats} t={t} wind={wind * 0.3} />
						<mesh position={[2.62, 0.42, 0]} material={skin}>
							<sphereGeometry args={[0.095, 16, 12]} />
						</mesh>
					</group>
				</group>
				{tusks && tuskGeo.map((g, i) => <mesh key={i} geometry={g} material={ivory} />)}
				{[1, -1].map((sd) => (
					<mesh key={sd} position={[2.08, 2.92, 0.4 * sd]} material={eye}>
						<sphereGeometry args={[0.05, 16, 12]} />
					</mesh>
				))}
			</group>
			{legs.map(([k, a], i) => (
				<group key={i} position={k} rotation={[0, 0, a]}>
					<Furry geo={leg} mats={legMats} t={t} wind={wind} />
				</group>
			))}
		</group>
	);
};
