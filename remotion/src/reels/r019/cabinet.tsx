/**
 * 019 three doors: diorama-3d family. A hand-sized mahogany cabinet with three painted doors on a table in a
 * real room (Poly Haven HDR), with a real duck and covered car (Poly Haven) behind the doors. 1 unit = about 10 cm.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js';
import {useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HdrLight, KeyLight, modelUrl, nanGuard} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {GLYPHS} from './glyphs';

export const YEL = '#FFD23F';
export const PITCH = 1.12; // door to door
export const DOOR = {w: 0.9, h: 2.2, d: 0.09};
export const BASE = 0.2; // plinth height: floor of the rooms
const DEPTH = 1.9;
const STAGE = 1.15; // the plinth runs forward as a little stage, so things can roll out of the doors
const W = PITCH * 3 + 0.14;
export const doorX = (i: number) => (i - 1) * PITCH;

/** Rounded box with world-scale UVs (so the wood grain keeps one size on every part). `grain` = axis the grain runs along. */
const useBlock = (w: number, h: number, d: number, r: number, grain: 'x' | 'y', tile: number, seed: number) =>
	useMemo(() => {
		const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
		const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
		for (let i = 0; i < p.count; i++) {
			const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
			const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
			let a: number, b: number; // a across the grain, b along it
			if (az >= ax && az >= ay) [a, b] = grain === 'y' ? [x, y] : [y, x];
			else if (ax >= ay) [a, b] = grain === 'y' ? [z, y] : [y, z];
			else [a, b] = grain === 'y' ? [x, z] : [z, x];
			uv.setXY(i, a / tile + seed * 0.37, b / tile + seed * 0.61);
		}
		return g;
	}, [w, h, d, r, grain, tile, seed]);

type Finish = 'wood' | 'paint' | 'plaster';
export const Block: React.FC<{size: [number, number, number]; at: number[]; r?: number; grain?: 'x' | 'y'; finish?: Finish; color?: string; tile?: number; seed?: number; boost?: number}> = ({size, at, r = 0.015, grain = 'y', finish = 'wood', color, tile = 0.9, seed = 0, boost = 1}) => {
	const geo = useBlock(size[0], size[1], size[2], r, grain, tile, seed);
	const wood = usePBR('wood', 1);
	const tint = useMemo(() => new THREE.Color(color ?? '#e8c2a0').multiplyScalar(boost), [color, boost]);
	return (
		<mesh geometry={geo} position={at as [number, number, number]} castShadow receiveShadow>
			{finish === 'wood' ? (
				<meshPhysicalMaterial {...wood} color={tint} normalScale={new THREE.Vector2(0.6, 0.6)} clearcoat={0.25} clearcoatRoughness={0.35} />
			) : finish === 'paint' ? (
				<meshPhysicalMaterial normalMap={wood.normalMap} roughnessMap={wood.roughnessMap} normalScale={new THREE.Vector2(0.35, 0.35)} color={color ?? '#1d5b5c'} roughness={0.72 + 0.05 * ((seed * 7) % 3)} clearcoat={0.12} clearcoatRoughness={0.45} />
			) : (
				<meshStandardMaterial color={color ?? '#d9c7a6'} roughness={0.95} />
			)}
		</mesh>
	);
};

const Brass: React.FC = () => <meshStandardMaterial color="#d9a441" metalness={1} roughness={0.24} envMapIntensity={1.3} />;

const Numeral: React.FC<{n: string; h: number; z: number; y: number}> = ({n, h, z, y}) => {
	const geo = useMemo(() => {
		const path = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${GLYPHS[n]}"/></svg>`).paths[0];
		const shapes = SVGLoader.createShapes(path);
		return new THREE.ExtrudeGeometry(shapes, {depth: 0.06, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 16});
	}, [n]);
	return (
		<mesh geometry={geo} position={[0, y - h / 2, z]} scale={h} castShadow>
			<Brass />
		</mesh>
	);
};

const Knob: React.FC<{x: number; y: number; z: number}> = ({x, y, z}) => {
	const geo = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.062, 0], [0.062, 0.008], [0.05, 0.016], [0.02, 0.022], [0.016, 0.05], [0.03, 0.062], [0.05, 0.08], [0.056, 0.1], [0.046, 0.124], [0.022, 0.136], [0, 0.138]].map(([a, b]) => new THREE.Vector2(a, b)), 40), []);
	return (
		<mesh geometry={geo} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
			<Brass />
		</mesh>
	);
};

/** One panelled door. `open` 0..1 swings it out to about 115 degrees; `side` is the hinge side. */
const Door: React.FC<{i: number; open: number; side: -1 | 1; color: string}> = ({i, open, side, color}) => {
	const {w, h, d} = DOOR, st = 0.15, panelW = w - 2 * st;
	const mid = h * 0.4, lowH = mid - st - 0.06, topH = h - mid - st - 0.06;
	const p = {finish: 'paint' as const, color};
	return (
		<group position={[doorX(i) + (side * w) / 2, BASE + 0.012, 0]} rotation={[0, side * open * 2.0, 0]}>
			<group position={[(-side * w) / 2, 0, 0]}>
				<Block {...p} size={[w - 0.04, h - 0.04, d * 0.45]} at={[0, h / 2, 0]} seed={i} />
				{[-1, 1].map((s) => <Block key={s} {...p} size={[st, h, d]} at={[(s * (w - st)) / 2, h / 2, 0]} seed={i + s * 0.3} />)}
				{[st / 2, mid, h - st / 2].map((y, k) => <Block key={k} {...p} size={[panelW + 0.01, k === 1 ? 0.12 : st, d * 0.97]} at={[0, y, 0]} grain="x" seed={i + k} />)}
				<Block {...p} size={[panelW - 0.09, lowH - 0.09, d * 0.86]} r={0.028} at={[0, st + lowH / 2, 0]} seed={i + 0.5} />
				<Block {...p} size={[panelW - 0.09, topH - 0.09, d * 0.86]} r={0.028} at={[0, mid + 0.06 + topH / 2, 0]} seed={i + 0.7} />
				<Numeral n={String(i + 1)} h={0.46} y={mid + 0.06 + topH / 2} z={d * 0.43 + 0.012} />
				<Knob x={(-side * (w - st)) / 2} y={mid + 0.02} z={d / 2} />
				{[0.35, h - 0.35].map((y) => (
					<mesh key={y} position={[(side * w) / 2, y, d / 2]} castShadow>
						<cylinderGeometry args={[0.018, 0.018, 0.18, 16]} />
						<Brass />
					</mesh>
				))}
			</group>
		</group>
	);
};

/** The cabinet: plinth, posts, rooms, cornice, doors. `glow[i]` is the warm light inside room i. */
export const Cabinet: React.FC<{open?: [number, number, number]; glow?: [number, number, number]; paint?: string; lining?: string}> = ({open = [0, 0, 0], glow = [1, 1, 1], paint = '#1d5b5c', lining = '#7a3524'}) => {
	const H = DOOR.h + 0.025, zc = -DEPTH / 2;
	return (
		<group>
			<Block size={[W + 0.24, BASE, DEPTH + STAGE]} at={[0, BASE / 2, zc + 0.02 + STAGE / 2]} grain="x" r={0.03} seed={1} />
			<mesh position={[0, BASE - 0.045, STAGE + 0.02]} castShadow>
				<boxGeometry args={[W + 0.2, 0.022, 0.016]} />
				<Brass />
			</mesh>
			{[0, 1, 2, 3].map((k) => <Block key={k} size={[PITCH - DOOR.w - 0.02, H, DEPTH]} at={[(k - 1.5) * PITCH, BASE + H / 2, zc + 0.05]} seed={k * 1.3} />)}
			<Block size={[W, H, 0.06]} at={[0, BASE + H / 2, -DEPTH]} finish="plaster" color={lining} />
			<Block size={[W, 0.26, DEPTH]} at={[0, BASE + H + 0.13, zc + 0.05]} grain="x" seed={2.2} />
			<Block size={[W + 0.12, 0.07, DEPTH + 0.1]} at={[0, BASE + H + 0.2, zc + 0.05]} grain="x" r={0.03} seed={3.1} />
			<Block size={[W + 0.26, 0.09, DEPTH + 0.22]} at={[0, BASE + H + 0.3, zc + 0.05]} grain="x" r={0.04} seed={4.7} />
			{/* door stop: hides the lit gap above closed doors */}
			<Block size={[W, 0.09, 0.05]} at={[0, BASE + H - 0.04, -0.09]} grain="x" seed={6} />
			{[0, 1, 2].map((i) => (
				<React.Fragment key={i}>
					<Door i={i} open={open[i]} side={i === 0 ? -1 : 1} color={paint} />
					{glow[i] > 0.01 && <pointLight position={[doorX(i), BASE + 1.85, -1.25]} color="#ffb765" intensity={2 * glow[i]} distance={4} decay={2} />}
				</React.Fragment>
			))}
		</group>
	);
};

/** Soft contact shadow (ambient occlusion) that seats an object on its surface. */
export const Contact: React.FC<{at: number[]; w: number; d: number; turn?: number; o?: number}> = ({at, w, d, turn = 0, o = 0.75}) => {
	const tex = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
		g.addColorStop(0, 'rgba(0,0,0,1)');
		g.addColorStop(0.55, 'rgba(0,0,0,0.6)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 128, 128);
		return new THREE.CanvasTexture(c);
	}, []);
	return (
		<group position={[at[0], at[1] + 0.004, at[2]]} rotation={[0, turn, 0]}>
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[w, d]} />
				<meshBasicMaterial map={tex} transparent opacity={o} depthWrite={false} />
			</mesh>
		</group>
	);
};

/** Phong tessellation: splits every triangle in four and bulges the new points onto the smooth surface,
 * so a game-resolution scan has a round outline in close-up. */
const smoothMesh = (src: THREE.BufferGeometry, passes: number) => {
	let g = src.index ? src.toNonIndexed() : src.clone();
	for (let k = 0; k < passes; k++) {
		const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
		const pos: number[] = [], nor: number[] = [], uv: number[] = [];
		const v = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i);
		for (let i = 0; i < P.count; i += 3) {
			const p = [0, 1, 2].map((j) => v(P, i + j)), n = [0, 1, 2].map((j) => v(N, i + j).normalize());
			const t = [0, 1, 2].map((j) => [U.getX(i + j), U.getY(i + j)]);
			const mid = (a: number, b: number) => {
				const m = p[a].clone().add(p[b]).multiplyScalar(0.5);
				const proj = (c: number) => m.clone().sub(n[c].clone().multiplyScalar(m.clone().sub(p[c]).dot(n[c])));
				const q = proj(a).add(proj(b)).multiplyScalar(0.5);
				return {p: m.lerp(q, 0.75), n: n[a].clone().add(n[b]).normalize(), t: [(t[a][0] + t[b][0]) / 2, (t[a][1] + t[b][1]) / 2]};
			};
			const c = [0, 1, 2].map((j) => ({p: p[j], n: n[j], t: t[j]}));
			const m = [mid(0, 1), mid(1, 2), mid(2, 0)];
			for (const q of [c[0], m[0], m[2], m[0], c[1], m[1], m[2], m[1], c[2], m[0], m[1], m[2]]) {
				pos.push(q.p.x, q.p.y, q.p.z);
				nor.push(q.n.x, q.n.y, q.n.z);
				uv.push(q.t[0], q.t[1]);
			}
		}
		g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	}
	return g;
};

/** A Poly Haven prop re-finished for close-ups: rounder mesh, brighter base colour, optional clear coat. */
const Prop: React.FC<{name: string; at: number[]; s: number; turn: number; smooth?: number; boost?: [number, number, number]; gloss?: number; cloth?: string}> = ({name, cloth, at, s, turn, smooth = 0, boost = [1, 1, 1], gloss = 0}) => {
	const gltf = useLoader(GLTFLoader, modelUrl(name));
	const obj = useMemo(() => {
		const o = gltf.scene.clone(true);
		o.traverse((c) => {
			const m = c as THREE.Mesh;
			if (!m.isMesh) return;
			m.castShadow = m.receiveShadow = true;
			if (smooth) m.geometry = smoothMesh(m.geometry, smooth);
			const src = m.material as THREE.MeshStandardMaterial;
			const k = new THREE.MeshPhysicalMaterial({map: src.map, normalMap: src.normalMap, normalScale: src.normalScale, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, roughness: src.roughness, metalness: src.metalness, clearcoat: gloss, clearcoatRoughness: 0.22});
			k.color.setRGB(...boost);
			if (cloth && !/wheel/.test(m.name)) {
				// clean new dust sheet: drop the dirty colour map, keep the scanned folds, add a soft cloth sheen
				k.map = null;
				k.color.set(cloth);
				k.normalScale = new THREE.Vector2(1.7, 1.7);
				k.roughness = 0.85;
				k.sheen = 0.6;
				k.sheenRoughness = 0.5;
			}
			nanGuard(k);
			m.material = k;
		});
		return o;
	}, [gltf, smooth, gloss, boost.join()]); // eslint-disable-line react-hooks/exhaustive-deps
	return <primitive object={obj} position={at as [number, number, number]} rotation={[0, turn, 0]} scale={s} />;
};

/** A gift bow (two loops and a knot) so the car reads as the prize. */
const Bow: React.FC<{at: number[]; s: number; turn: number}> = ({at, s, turn}) => {
	const parts = useMemo(() => {
		const strip = (pts: number[][], w: number) => {
			const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), n = 48;
			const pos: number[] = [], idx: number[] = [];
			for (let i = 0; i <= n; i++) {
				const p = c.getPoint(i / n), k = w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.12 + (i / n) * 0.88)));
				pos.push(p.x, p.y, p.z - k, p.x, p.y + 0.012 * Math.sin(i), p.z, p.x, p.y, p.z + k);
				if (i < n) for (const j of [0, 1]) idx.push(i * 3 + j, i * 3 + j + 1, i * 3 + j + 3, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3);
			}
			const g = new THREE.BufferGeometry();
			g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
			g.setIndex(idx);
			g.computeVertexNormals();
			return g;
		};
		return [-1, 1].flatMap((d) => [
			strip([[0, 0.08, 0], [d * 0.3, 0.36, 0], [d * 0.62, 0.36, 0.02], [d * 0.6, 0.1, 0.02], [d * 0.3, 0.04, 0], [0, 0.07, 0]], 0.2),
		]);
	}, []);
	const satin = <meshPhysicalMaterial color="#e8920c" roughness={0.42} sheen={0.8} sheenRoughness={0.3} clearcoat={0.2} side={THREE.DoubleSide} />;
	return (
		<group position={at as [number, number, number]} rotation={[0.75, turn - 0.25, 0]} scale={s}>
			{parts.map((g, i) => <mesh key={i} geometry={g} castShadow receiveShadow>{satin}</mesh>)}
			<mesh position={[0, 0.1, 0]} scale={[1, 0.85, 1.25]} castShadow><sphereGeometry args={[0.11, 24, 24]} />{satin}</mesh>
		</group>
	);
};

/** Warm string lights far behind the set; the lens turns them into soft discs. */
const Bokeh: React.FC = () => (
	<>
		{[[-5.2, 4.9], [-3.4, 5.6], [-1.9, 5.0], [-0.2, 5.7], [1.5, 5.2], [3.0, 5.8], [4.4, 4.6], [5.4, 5.4], [4.9, 2.6], [5.7, 1.7], [6.6, 3.2], [3.9, 3.5], [7.2, 2.1]].map(([x, y], i) => (
			<mesh key={i} position={[x, y, -11 - (i % 3)]}>
				<sphereGeometry args={[0.07 + 0.05 * ((i * 7) % 4), 24, 24]} />
				<meshBasicMaterial color={new THREE.Color(i % 4 ? '#ff9a3c' : '#ffbe6b').multiplyScalar([1.6, 0.7, 2.4, 1.1][i % 4])} />
			</mesh>
		))}
	</>
);

export const Duck: React.FC<{at: number[]; s?: number; turn?: number}> = ({at, s = 2.7, turn = 0}) => (
	<>
		<Prop name="rubber_duck" at={at} s={s} turn={turn} smooth={2} gloss={0.7} />
		<Contact at={at} w={s * 0.28} d={s * 0.36} turn={turn} />
	</>
);
export const Car: React.FC<{at: number[]; turn?: number; s?: number}> = ({at, turn = 0, s = 0.36}) => (
	<>
		<Prop name="covered_car" at={at} s={s} turn={turn} smooth={1} cloth="#b3a488" />
		<Bow at={[at[0], at[1] + s * 1.39, at[2] - s * 0.15]} s={s} turn={turn} />
		<Contact at={at} w={s * 2.5} d={s * 5.2} turn={turn} o={0.9} />
	</>
);

/** A warm soft spotlight from above-left, aimed at one subject. */
export const Spot: React.FC<{at: number[]; from?: number[]; intensity?: number; angle?: number}> = ({at, from = [-2.5, 5, 4.5], intensity = 34, angle = 0.16}) => {
	const l = useMemo(() => new THREE.SpotLight('#ffe6c4', intensity, 0, angle, 0.9, 2), [intensity, angle]);
	l.position.set(from[0], from[1], from[2]);
	l.target.position.set(at[0], at[1], at[2]);
	l.target.updateMatrixWorld();
	return <primitive object={l} />;
};


/** The host's brass key: he knows which door hides the car. */
export const Key: React.FC<{at: number[]; turn?: number; swing?: number; flat?: boolean}> = ({at, turn = 0, swing = 0, flat = false}) => {
	const brass = <meshStandardMaterial color="#d9a441" metalness={1} roughness={0.22} envMapIntensity={1.4} />;
	return (
		<group position={at as [number, number, number]} rotation={[flat ? -Math.PI / 2 : 0, turn, 0]} scale={0.6}>
			<group rotation={[0, 0, swing]}>
				<mesh position={[0, 0.03, 0]} castShadow>
					<torusGeometry args={[0.062, 0.016, 14, 32]} />
					{brass}
				</mesh>
				<mesh position={[0, -0.17, 0]} castShadow>
					<cylinderGeometry args={[0.018, 0.018, 0.34, 18]} />
					{brass}
				</mesh>
				{[0, 1].map((k) => (
					<mesh key={k} position={[0.042, -0.3 + k * 0.07, 0]} castShadow>
						<boxGeometry args={[0.07, 0.035, 0.016]} />
						{brass}
					</mesh>
				))}
			</group>
		</group>
	);
};

/** Glowing outline around one door: the viewer's pick, or the door the host rules out. */
export const DoorMark: React.FC<{i: number; o?: number; color?: string; cross?: number}> = ({i, o = 1, color = YEL, cross = 0}) => {
	const {w, h} = DOOR, z = DOOR.d / 2 + 0.035, b = 0.022;
	const bar = (sx: number, sy: number, x: number, y: number) => (
		<mesh position={[x, y, z]}>
			<boxGeometry args={[sx, sy, b]} />
			<meshBasicMaterial color={color} transparent opacity={o} />
		</mesh>
	);
	return (
		<group position={[doorX(i), BASE + 0.012, 0]}>
			<pointLight position={[0, h / 2, 0.5]} color={color} intensity={0.5 * o} distance={1.6} decay={2} />
			{bar(w + b, b, 0, h)}
			{bar(w + b, b, 0, 0.01)}
			{bar(b, h, (-w - b) / 2, h / 2)}
			{bar(b, h, (w + b) / 2, h / 2)}
			{cross > 0.01 && [1, -1].map((d) => (
				<mesh key={d} position={[0, h / 2, z]} rotation={[0, 0, d * Math.atan2(h, w)]} scale={[cross, 1, 1]}>
					<boxGeometry args={[Math.hypot(w, h), b * 1.6, b]} />
					<meshBasicMaterial color="#ff5a3c" transparent opacity={o} />
				</mesh>
			))}
		</group>
	);
};

/** Readers' letters: real postcard models, dealt onto the table as the count climbs. */
export const Letters: React.FC<{n: number; at: number[]; spread?: number}> = ({n, at, spread = 1.5}) => {
	const gltf = useLoader(GLTFLoader, modelUrl('postcard_set'));
	const cards = useMemo(() => {
		const names = gltf.scene.children.map((c) => c.name).filter((x) => /postcard/.test(x));
		return new Array(44).fill(0).map((_, i) => {
			const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
			const o = gltf.scene.getObjectByName(names[i % names.length])?.clone(true);
			if (o) {
				o.position.set(0, 0, 0);
				o.rotation.set(0, 0, 0);
				o.traverse((c) => {
					const m = c as THREE.Mesh;
					if (m.isMesh) {
						m.castShadow = m.receiveShadow = true;
						m.position.set(0, 0, 0);
						const k = (m.material as THREE.MeshStandardMaterial).clone();
						k.map = null; // postcard pictures would read as holiday snaps, not letters
						k.color.set(i % 7 === 0 ? '#e6dcc6' : '#efe9dc');
						k.roughness = 0.95;
						nanGuard(k);
						m.material = k;
					}
				});
			}
			// a loose heap: mostly flat, a few leaning
			return {o, x: (r(1) - 0.5) * spread * 1.8, z: (r(2) - 0.5) * spread, y: 0.0045 * i, rot: r(3) * Math.PI * 2, tilt: (r(4) - 0.5) * 0.25};
		});
	}, [gltf, spread]);
	return (
		<group position={at as [number, number, number]}>
			{cards.map((c, i) =>
				c.o && i / cards.length < n ? (
					<group key={i} position={[c.x, c.y, c.z]} rotation={[c.tilt, c.rot, c.tilt * 0.6]} scale={1.25}>
						<primitive object={c.o} />
					</group>
				) : null,
			)}
		</group>
	);
};

/** Table, room and lights. */
export const Room: React.FC<{env?: number; keyI?: number; bg?: number; rot?: number}> = ({env = 0.34, keyI = 5, bg = 0.6, rot = 0.4}) => (
	<>
		<HdrLight name="hdr_interior_warm" intensity={env} background blur={0.12} bgIntensity={bg} rotation={rot} clampMax={12} />
		<KeyLight position={[-6.5, 5.6, 5]} intensity={keyI} color="#ffe0b8" size={5} target={[0, 1, 0]} />
		<Bokeh />
		<directionalLight position={[5, 4, -5]} intensity={1.6} color="#a9c8ff" />
		<Block size={[16, 0.4, 16]} at={[0, -0.2, 3.5]} grain="x" r={0.12} tile={1.7} color="#8fb3a6" boost={3.6} seed={5} />
	</>
);
