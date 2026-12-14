import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Model, HdrLight, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {NOISE} from '../../three/glsl';

/** Pan sits on the stove's front-left plate. World units are metres (Poly Haven scale). */
export const STOVE_TOP = 0.859;
export const PAN = [-0.11, STOVE_TOP + 0.002, 0.12];
export const PAN_FLOOR = PAN[1] + 0.005; // inside base of the skillet

/** Warm kitchen: real HDR light, soft key with shadows, worktop, stove, brass pan, props. */
export const Kitchen: React.FC<{glow?: number; props?: boolean; bg?: boolean; env?: number; key?: number; envRot?: number}> = ({glow = 1, props = true, bg = true, env = 0.85, key = 2.2, envRot = 1.2}) => {
	const wood = usePBR('acg_marble', [1, 1]);
	return (
		<>
			<HdrLight name="hdr_kitchen_warm" intensity={env} background={bg} blur={0.6} bgIntensity={0.18} rotation={envRot} />
			<BackWall />
			<KeyLight position={[1.2, 2.6, 1.4]} intensity={key} color="#ffd2a4" size={0.7} target={[PAN[0], PAN[1], PAN[2]]} />
			<directionalLight position={[-1.2, 1.2, -2.2]} intensity={1.4} color="#8fb8ff" />
			{/* worktops either side of the stove */}
			{[-0.55, 0.55].map((x) => (
				<mesh key={x} position={[x, 0.88, 0.02]} receiveShadow castShadow>
					<boxGeometry args={[0.6, 0.04, 0.65]} />
					<meshStandardMaterial {...wood} />
				</mesh>
			))}
			<Model name="electric_stove" />
			<Skillet />
			{/* warm bounce from the hot plate (a soft light above, never inside geometry) */}
			<pointLight position={[PAN[0] + 0.15, STOVE_TOP + 0.12, PAN[2] + 0.18]} intensity={glow * 0.08} distance={0.6} decay={2} color="#ff8a4a" />
			{props && (
				<>
					<Model name="cutting_board" position={[0.52, 0.9, 0.0]} rotation={[0, 0.25, 0]} />
					<Model name="onion" position={[0.5, 0.941, 0.02]} />
					<Model name="wooden_spoon" position={[0.42, 0.942, 0.14]} rotation={[0, 0.6, 0]} />
					<Model name="kettle_vintage" position={[-0.6, 0.9, -0.1]} rotation={[0, 0.7, 0]} />
				</>
			)}
		</>
	);
};

const useHeatTint = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 512;
		const g = c.getContext('2d')!;
		const rg = g.createRadialGradient(256, 256, 20, 256, 256, 256);
		rg.addColorStop(0, '#ffffff');
		rg.addColorStop(0.4, '#faf3e8');
		rg.addColorStop(0.6, '#ece2f3');
		rg.addColorStop(0.78, '#e2eaf6');
		rg.addColorStop(1, '#ffffff');
		g.fillStyle = rg;
		g.fillRect(0, 0, 512, 512);
		for (let i = 0; i < 0; i++) {
			g.strokeStyle = `rgba(90,60,40,${0.05 + Math.random() * 0.08})`;
			g.lineWidth = 0.6 + Math.random();
			g.beginPath();
			const a = Math.random() * Math.PI * 2, r0 = Math.random() * 240;
			g.arc(256, 256, r0, a, a + 0.2 + Math.random() * 0.8);
			g.stroke();
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);

/** Steel skillet: lathe profile (flat base, low flared wall, rolled rim) in scanned brushed-metal material, with a handle. */
export const Skillet: React.FC = () => {
	const steel = usePBR('acg_metal_brushed', [5, 5]);
	const geo = useMemo(() => {
		const pts = [
			[0, 0], [0.098, 0], [0.104, 0.002], [0.108, 0.008], [0.118, 0.032], [0.122, 0.038], [0.124, 0.040], [0.121, 0.041], [0.116, 0.034], [0.104, 0.008], [0.099, 0.005], [0, 0.005],
		].map(([x, y]) => new THREE.Vector2(x, y));
		return new THREE.LatheGeometry(pts, 160);
	}, []);
	return (
		<group position={PAN as [number, number, number]}>
			<mesh geometry={geo} castShadow receiveShadow>
				<meshStandardMaterial normalMap={steel.normalMap} roughnessMap={steel.roughnessMap} color="#d08a52" metalness={0.9} roughness={0.42} envMapIntensity={2.2} side={THREE.DoubleSide} />
			</mesh>
			<mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[0.098, 128]} />
				<meshBasicMaterial map={useHeatTint()} transparent depthWrite={false} blending={THREE.MultiplyBlending} premultipliedAlpha />
			</mesh>
			<mesh position={[0.2, 0.038, 0]} rotation={[0, 0, 0.08]} castShadow>
				<boxGeometry args={[0.17, 0.012, 0.026]} />
				<meshStandardMaterial color="#141110" roughness={0.6} />
			</mesh>
		</group>
	);
};

/** Tiled splashback and floor so the frame never shows a void. */
const BackWall: React.FC = () => {
	const tiles = usePBR('acg_tiles_lab', [6, 3]);
	const floor = usePBR('acg_wood_floor', [4, 4]);
	return (
		<>
			<mesh position={[0, 1.3, -0.36]} receiveShadow>
				<planeGeometry args={[4, 2.6]} />
				<meshStandardMaterial {...tiles} color="#5a514a" />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[4, 4]} />
				<meshStandardMaterial {...floor} color="#8a7a6a" />
			</mesh>
		</>
	);
};

/** Macro stand-in for the pan floor: brushed metal tinted brass, high-res where the 1k model texture would blur. */
export const PanFloor: React.FC<{heat?: number; matte?: boolean}> = ({heat = 1, matte = false}) => {
	const m = usePBR('acg_metal_brushed', [3, 3], !matte);
	return (
		<mesh position={[PAN[0], PAN_FLOOR + 0.0004, PAN[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
			<circleGeometry args={[0.07, 96]} />
			<meshStandardMaterial {...m} color={matte ? "#7a4a22" : "#c8925a"} emissive="#ff5a20" emissiveIntensity={0.015 * heat} roughness={matte ? 0.6 : 0.3} metalness={matte ? 0.6 : 1} />
		</mesh>
	);
};

/** A Leidenfrost drop: clear water, slightly flattened, wobbling. `life` 1 -> 0 shrinks it. */
export const Drop: React.FC<{position: number[]; r?: number; t: number; seed?: number; life?: number; sliver?: number}> = ({position, r = 0.006, t, seed = 1, life = 1, sliver = 0}) => {
	const s = r * Math.max(0.05, life);
	// Leidenfrost puddle: flat base, rounded rim, low dome (profile in units of the radius)
	const base = useMemo(() => {
		const pts: THREE.Vector2[] = [];
		const N = 40;
		for (let i = 0; i <= N; i++) {
			const a = (i / N) * Math.PI; // 0 = bottom centre, PI = top centre
			const x = Math.sin(a);
			const yb = -Math.cos(a);
			const y = yb < 0 ? yb * 0.22 : yb * 0.62; // flatter underside, domed top
			pts.push(new THREE.Vector2(Math.max(0.0001, x * (1 - 0.06 * Math.pow(Math.cos(a), 8))), y));
		}
		return new THREE.LatheGeometry(pts, 96);
	}, []);
	const geo = useMemo(() => base.clone(), [base]);
	// surface ripple: travelling capillary waves on the dome
	const pos = geo.attributes.position as THREE.BufferAttribute;
	const src = base.attributes.position as THREE.BufferAttribute;
	for (let i = 0; i < pos.count; i++) {
		const x = src.getX(i), y = src.getY(i), z = src.getZ(i);
		const ang = Math.atan2(z, x), rad = Math.hypot(x, z);
		const k = 0.035 * Math.sin(ang * 3 + t * 9 + seed) * rad + 0.02 * Math.sin(ang * 5 - t * 13 + seed * 2) * rad;
		pos.setXYZ(i, x * (1 + k), y * (1 + 0.6 * k), z * (1 + k));
	}
	pos.needsUpdate = true;
	geo.computeVertexNormals();
	const shadow = useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d')!;
		const rg = g.createRadialGradient(64, 64, 8, 64, 64, 64);
		rg.addColorStop(0, 'rgba(0,0,0,0.45)');
		rg.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = rg;
		g.fillRect(0, 0, 128, 128);
		return new THREE.CanvasTexture(c);
	}, []);
	const [x, y, z] = position;
	const bottom = y - s * 0.22;
	return (
		<group>
			<mesh geometry={geo} position={[x, y, z]} scale={[s, s, s]} castShadow>
				<meshPhysicalMaterial color="#f4fbff" roughness={0.0} transmission={1} thickness={s * 1.6} ior={1.333} clearcoat={1} clearcoatRoughness={0} envMapIntensity={0.9} attenuationColor="#d6ecff" attenuationDistance={0.04} dispersion={0.2} />
			</mesh>
			{/* contact shadow on the metal */}
			<mesh position={[x, bottom - 0.0012, z]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[s * 3, s * 3]} />
				<meshBasicMaterial map={shadow} transparent depthWrite={false} />
			</mesh>
			{/* the steam gap: a thin bright sliver of light under the rim */}
			{sliver > 0 && (
				<mesh position={[x, bottom - 0.0003, z]} rotation={[-Math.PI / 2, 0, 0]}>
					<ringGeometry args={[s * 0.86, s * 1.0, 128]} />
					<meshBasicMaterial color={new THREE.Color(1.6 * sliver, 1.1 * sliver, 0.7 * sliver)} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
				</mesh>
			)}
		</group>
	);
};

/** The vapour cushion under a drop (shown exaggerated, glowing), for the explainer shots. */
export const Cushion: React.FC<{position: number[]; r: number; t: number; strength?: number}> = ({position, r, t, strength = 1}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {uT: {value: 0}, uS: {value: 1}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE}
				uniform float uT; uniform float uS; varying vec2 vUv;
				void main(){
					vec2 q = vUv*2.0-1.0; float rr = length(q);
					float flow = clamp(snoise(vec3(q*4.0 - q*uT*0.8, uT*0.6))*0.5+0.5, 0.0, 1.0);
					float a = smoothstep(1.0, 0.2, rr) * (0.35 + 0.65*flow) * uS;
					gl_FragColor = vec4(vec3(1.0, 0.62, 0.32)*a, a);
				}`,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uS.value = strength;
	return (
		<mesh position={position as [number, number, number]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
			<circleGeometry args={[r, 64]} />
		</mesh>
	);
};
