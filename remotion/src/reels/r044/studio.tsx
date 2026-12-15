/**
 * 044 rope round the Earth: studio-3d family. A dark navy cyclorama, warm key + cool rim,
 * real CC0 assets (Poly Haven football + concrete cat statue, ambientCG Rope001), the shared Earth.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HdrLight, KeyLight, modelUrl, nanGuard} from '../../three/assets';
import {usePBR} from '../../three/pbr';

export const YEL = '#FFD23F';
export const ROPE_R = 0.012; // a 2.4 cm rope

/** Seamless cyclorama: floor, cove and back wall in one surface (no visible corner). */
export const Cyc: React.FC<{color?: string; width?: number; cove?: number; back?: number}> = ({color = '#1b2236', width = 80, cove = 4, back = -9}) => {
	const geo = useMemo(() => {
		const prof: [number, number][] = [];
		for (let z = 40; z > back + cove; z -= 2) prof.push([0, z]);
		for (let i = 0; i <= 24; i++) {
			const a = (Math.PI / 2) * (i / 24); // floor -> wall, centre of the cove at (y=cove, z=back+cove)
			prof.push([cove - cove * Math.cos(a), back + cove - cove * Math.sin(a)]);
		}
		for (let y = cove + 2; y < 40; y += 2) prof.push([y, back]);
		const cols = 2, pos: number[] = [], uv: number[] = [], idx: number[] = [];
		prof.forEach(([y, z], r) => {
			for (let c = 0; c < cols; c++) {
				const x = -width / 2 + (width * c) / (cols - 1);
				pos.push(x, y, z);
				uv.push((x + width / 2) / 4, r / 6);
			}
		});
		for (let r = 0; r < prof.length - 1; r++) {
			const a = r * cols, b = (r + 1) * cols;
			idx.push(a, b, a + 1, a + 1, b, b + 1);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setIndex(idx);
		g.computeVertexNormals();
		return g;
	}, [width, cove, back]);
	const pbr = usePBR('plaster', [24, 24]);
	return (
		<mesh geometry={geo} receiveShadow>
			<meshStandardMaterial map={pbr.map} normalMap={pbr.normalMap} normalScale={new THREE.Vector2(0.25, 0.25)} color={color} roughness={0.92} metalness={0} envMapIntensity={0.35} side={THREE.DoubleSide} />
		</mesh>
	);
};

/** Studio light rig: real studio HDR for reflections, warm soft key with shadows, cool rim from behind. */
export const Rig: React.FC<{fog?: [number, number]; keyPos?: number[]; keyI?: number; rim?: number[]; rimI?: number; env?: number; size?: number; target?: number[]; pool?: number[]; poolI?: number}> = ({
	keyPos: k = [3.5, 5, 3],
	keyI = 2.4,
	rim = [-3, 3, -5],
	rimI = 1.6,
	env = 0.35,
	size = 4,
	target = [0, 0, 0],
	pool,
	poolI = 40,
	fog,
}) => (
	<>
		{fog && <fog attach="fog" args={['#0b1020', fog[0], fog[1]]} />}
		{pool && <Pool at={pool} intensity={poolI} />}
		<HdrLight name="hdr_studio" intensity={env} background="#0b1020" />
		<KeyLight position={k} intensity={keyI} color="#ffe6c8" size={size} target={target} />
		<directionalLight position={rim as [number, number, number]} intensity={rimI} color="#9cc4ff" />
		<hemisphereLight args={['#33415f', '#0a0d16', env * 0.6]} />
	</>
);

/** Soft pool of light on the backdrop behind the subject (a spotlight with full penumbra). */
const Pool: React.FC<{at: number[]; intensity: number}> = ({at, intensity}) => {
	const l = useMemo(() => {
		const s = new THREE.SpotLight('#7d93c4', intensity, 0, 0.3, 1, 2);
		return s;
	}, [intensity]);
	l.position.set(at[0], at[1] + 0.6, at[2] + 7); // nearly level, so the cone lands on the wall, not the floor
	l.target.position.set(at[0], at[1], at[2]);
	l.target.updateMatrixWorld();
	return <primitive object={l} />;
};

/** A real rope (ambientCG Rope001) along any curve. Texture tiles so the strand pitch stays the same at any length. */
export const Rope: React.FC<{curve: THREE.Curve<THREE.Vector3>; length: number; r?: number; segs?: number; closed?: boolean; tint?: string; glow?: number; opacity?: number}> = ({curve, length, r = ROPE_R, segs = 600, closed = false, tint = '#e8d2ad', glow = 0, opacity = 1}) => {
	const rep = Math.max(1, Math.round(length / (2 * Math.PI * r * 1.6)));
	const pbr = usePBR('acg_rope', [rep, 1]);
	const geo = useMemo(() => new THREE.TubeGeometry(curve, segs, r, 14, closed), [curve, segs, r, closed]);
	return (
		<mesh geometry={geo} castShadow={opacity > 0.9} receiveShadow>
			<meshStandardMaterial {...pbr} color={tint} roughness={0.9} emissive={YEL} emissiveIntensity={glow} transparent={opacity < 1} opacity={opacity} depthWrite={opacity > 0.9} />
		</mesh>
	);
};

/** Circle curve (part or whole) of radius R in the XZ plane at height y. */
export class Arc extends THREE.Curve<THREE.Vector3> {
	constructor(public R: number, public y = 0, public a0 = 0, public a1 = Math.PI * 2) {
		super();
	}
	getPoint(u: number, target = new THREE.Vector3()) {
		const a = this.a0 + (this.a1 - this.a0) * u;
		return target.set(this.R * Math.cos(a), this.y, -this.R * Math.sin(a));
	}
}

/** Ring of rope round a sphere's equator: `progress` draws it on, `lift` raises it evenly off the surface. */
export const RopeRing: React.FC<{R: number; lift?: number; progress?: number; r?: number; start?: number; tint?: string; glow?: number; opacity?: number}> = ({R, lift = 0, progress = 1, r = ROPE_R, start = 0, tint, glow, opacity}) => {
	const p = Math.max(0.002, Math.min(1, Math.round(progress * 400) / 400));
	const curve = useMemo(() => new Arc(R + r + lift, 0, start, start + p * Math.PI * 2), [R, r, lift, p, start]);
	return <Rope curve={curve} length={(R + lift) * Math.PI * 2 * p} r={r} segs={Math.max(24, Math.round(720 * p))} closed={p >= 1} tint={tint} glow={glow} opacity={opacity} />;
};

/** Dimension line in 3D (perspective-correct): a yellow rod with disc end caps and a short floor foot. */
export const Bracket: React.FC<{a: number[]; b: number[]; w?: number; tick?: number; o?: number}> = ({a, b, w = 0.004, tick = 0.03, o = 1}) => {
	const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
	const mid = A.clone().add(B).multiplyScalar(0.5), len = A.distanceTo(B);
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
	const m = <meshStandardMaterial color={YEL} emissive={YEL} emissiveIntensity={0.9} roughness={0.4} transparent opacity={o} />;
	return (
		<group position={mid} quaternion={q}>
			<pointLight color={YEL} intensity={0.06 * o} distance={len * 1.5} decay={2} />
			<mesh>
				<cylinderGeometry args={[w / 2, w / 2, len, 12]} />
				{m}
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[0, (s * len) / 2, 0]}>
					<cylinderGeometry args={[tick / 2, tick / 2, w * 0.6, 32]} />
					{m}
				</mesh>
			))}
		</group>
	);
};

/** One named node from a Poly Haven glTF (the football file holds an inflated and a deflated ball). */
export const Node: React.FC<{name: string; node: string; position?: number[]; rotation?: number[]; scale?: number; center?: boolean; soft?: number}> = ({name, node, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, center = true, soft = 1}) => {
	const gltf = useLoader(GLTFLoader, modelUrl(name));
	const obj = useMemo(() => {
		const src = gltf.scene.getObjectByName(node) ?? gltf.scene;
		const o = src.clone(true);
		o.position.set(0, 0, 0);
		if (center) {
			const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3());
			o.position.sub(c);
		}
		o.traverse((c) => {
			const m = c as THREE.Mesh;
			if (!m.isMesh) return;
			m.castShadow = m.receiveShadow = true;
			const k = (m.material as THREE.MeshStandardMaterial).clone();
			if (k.normalScale) k.normalScale.multiplyScalar(soft);
			nanGuard(k);
			m.material = k;
		});
		return o;
	}, [gltf, node, center, soft]);
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={scale}>
			<primitive object={obj} />
		</group>
	);
};

/** Invisible sphere that only casts a shadow (the Earth shader doesn't). */
export const ShadowBall: React.FC<{r: number; position: number[]}> = ({r, position}) => (
	<mesh castShadow position={position as [number, number, number]}>
		<sphereGeometry args={[r, 48, 48]} />
		<meshBasicMaterial colorWrite={false} depthWrite={false} />
	</mesh>
);
