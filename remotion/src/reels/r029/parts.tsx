import React, {useEffect, useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useLoader, useThree} from '@react-three/fiber';
import {staticFile, useCurrentFrame, useDelayRender} from 'remotion';
import {NOISE} from '../../three/glsl';
import {usePBR} from '../../three/pbr';
import {rng} from '../../three/rand';

const v3 = (a: number[]) => a as [number, number, number];

// ------------------------------------------------------------------ head (generic, stylised x-ray)
/** Push a unit-sphere direction out into a generic human head shape (+z = face, +y = up). */
const headShape = (p: THREE.Vector3, k = 1) => {
	const {x, y, z} = p;
	const g = (cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
	const front = Math.max(0, z) ** 1.5;
	const ss = (e0: number, e1: number, v: number) => {
		const q = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
		return q * q * (3 - 2 * q);
	};
	let r = 1;
	// nose: a ridge that grows from the bridge down to the tip, then tucks under
	const ridge = ss(0.16, -0.24, y) * (1 - ss(-0.3, -0.4, y)) * Math.exp(-((x / (0.07 + 0.06 * ss(0.1, -0.35, y))) ** 2));
	r += 0.3 * k * ridge * front;
	r += 0.05 * k * g(0, 0.24, 0.42, 0.06) * front; // brow
	r -= 0.11 * k * (g(0.29, 0.09, 0.13, 0.08) + g(-0.29, 0.09, 0.13, 0.08)) * front; // eye sockets
	r += 0.05 * k * (g(0.43, -0.08, 0.12, 0.08) + g(-0.43, -0.08, 0.12, 0.08)) * front; // cheekbones
	r -= 0.04 * k * (g(0.36, -0.35, 0.12, 0.12) + g(-0.36, -0.35, 0.12, 0.12)) * front; // cheek hollows
	r += 0.06 * k * g(0, -0.5, 0.17, 0.05) * front; // upper lip
	r += 0.045 * k * g(0, -0.6, 0.15, 0.045) * front; // lower lip
	r -= 0.03 * k * g(0, -0.55, 0.2, 0.02) * front; // mouth line
	r += 0.09 * k * g(0, -0.82, 0.18, 0.09) * front; // chin
	r += 0.08 * g(0, 0.3, 0.7, 0.55) * Math.max(0, -z); // back of the cranium
	const out = p.clone().multiplyScalar(r);
	if (y < -0.1) {
		const j = Math.min(1, (-y - 0.1) / 0.9);
		out.x *= 1 - 0.36 * j;
		out.z = out.z - 0.22 * j * Math.max(0, -z) + 0.06 * j * Math.max(0, z);
		out.y -= 0.1 * j;
	}
	out.x *= 0.78;
	out.y *= 1.1;
	out.z *= 0.98;
	return out;
};

const headGeo = (scale: number, k: number) => {
	const g = new THREE.SphereGeometry(1, 160, 120);
	const pos = g.attributes.position as THREE.BufferAttribute;
	const p = new THREE.Vector3();
	for (let i = 0; i < pos.count; i++) {
		p.fromBufferAttribute(pos, i).normalize();
		const q = headShape(p, k).multiplyScalar(scale);
		pos.setXYZ(i, q.x, q.y, q.z);
	}
	g.computeVertexNormals();
	return g;
};

/** Fresnel x-ray material. uHalf dims and cools the face's left side (+x) for the paralysis beat. */
const xray = (color: number[], power: number, base: number, intensity: number) =>
	new THREE.ShaderMaterial({
		uniforms: {uC: {value: new THREE.Vector3(...color)}, uP: {value: power}, uB: {value: base}, uI: {value: intensity}, uHalf: {value: 0}, uT: {value: 0}, uBurn: {value: 0}, uA: {value: new THREE.Vector3()}, uBdir: {value: new THREE.Vector3(0, 0, 1)}},
		vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vL;
		void main(){ vL = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
		fragmentShader: `${NOISE}
		varying vec3 vN; varying vec3 vW; varying vec3 vL; uniform vec3 uC; uniform float uP; uniform float uB; uniform float uI; uniform float uHalf; uniform float uT; uniform float uBurn; uniform vec3 uA; uniform vec3 uBdir;
		void main(){
			vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
			float f = pow(1.0 - abs(dot(n, V)), uP);
			float scan = 0.88 + 0.12 * sin(vL.y * 90.0 - uT * 6.0);
			vec3 Lk = normalize(vec3(0.5, 0.7, 0.6));
			float lam = max(dot(n, Lk), 0.0);
			float face = gl_FrontFacing ? 1.0 : 0.3;
			float a = (uB + f + lam * uB * 5.0) * uI * scan * face;
			vec3 c = uC;
			// paralysed side: colder, dimmer, still
			float side = smoothstep(-0.05, 0.15, vL.x) * smoothstep(-0.2, 0.3, vL.z);
			c = mix(c, vec3(0.35, 0.42, 0.55), side * uHalf);
			a *= 1.0 - 0.55 * side * uHalf;
			// burn trace along the beam path
			vec3 d = vL - uA; float along = dot(d, uBdir); float dist = length(d - uBdir * along);
			c += vec3(1.6, 0.55, 0.15) * uBurn * smoothstep(0.16, 0.0, dist) * smoothstep(-0.1, 0.05, along) * smoothstep(2.45, 2.25, along) * 3.0;
			gl_FragColor = vec4(c * a, 1.0);
		}`,
		blending: THREE.AdditiveBlending,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
	});

/** Beam entry (back of the head, left) and exit (left of the nose), in head-local units. */
export const BEAM_IN = new THREE.Vector3(0.44, 0.06, -1.12);
export const BEAM_OUT = new THREE.Vector3(0.12, -0.16, 1.12);
export const BEAM_DIR = BEAM_OUT.clone().sub(BEAM_IN).normalize();

export const Head: React.FC<{t: number; half?: number; burn?: number; alive?: number; earDim?: number; position?: number[]; rotation?: number[]; glow?: number}> = ({t, half = 0, burn = 0, alive = 0.5, earDim = 0, position = [0, 0, 0], rotation = [0, 0, 0], glow = 1}) => {
	const skin = useMemo(() => headGeo(1, 1), []);
	const skull = useMemo(() => headGeo(0.88, 0.45), []);
	const mats = useMemo(() => ({
		skin: xray([0.35, 0.85, 1.25], 2.2, 0.045, 1.0),
		skull: xray([1.25, 1.05, 0.8], 3.2, 0.015, 0.75),
		brain: new THREE.ShaderMaterial({
			uniforms: {uT: {value: 0}, uAlive: {value: 0.5}},
			vertexShader: `${NOISE} varying vec3 vN; varying vec3 vW; varying float vF; uniform float uT;
			void main(){ float f = (1.0 - abs(snoise(position*5.0))) * 0.7 + (1.0 - abs(snoise(position*11.0))) * 0.3; vF = f; vec3 p = position*(1.0 + 0.05*f);
			vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
			fragmentShader: `varying vec3 vN; varying vec3 vW; varying float vF; uniform float uT; uniform float uAlive;
			void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW); float fr = pow(1.0-abs(dot(n,V)), 2.0);
			float folds = smoothstep(0.55, 0.95, vF);
			float pulse = 0.6 + 0.4 * sin(uT*5.0 + vW.y*6.0 + vF*8.0);
			vec3 c = mix(vec3(0.55,0.22,0.4), vec3(1.3,0.75,0.95), folds) * (0.1 + fr*0.7) * (0.35 + uAlive * pulse * 0.8);
			gl_FragColor = vec4(c, 1.0); }`,
			blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
		}),
		eye: xray([0.5, 0.85, 1.2], 2.2, 0.01, 0.4),
		ear: xray([0.35, 0.85, 1.25], 2.0, 0.05, 1.0),
		neck: xray([0.35, 0.85, 1.25], 2.2, 0.045, 1.0),
	}), []);
	for (const m of [mats.skin, mats.skull, mats.eye]) {
		m.uniforms.uT.value = t;
		m.uniforms.uHalf.value = half;
		m.uniforms.uBurn.value = burn;
		m.uniforms.uA.value.copy(BEAM_IN);
		m.uniforms.uBdir.value.copy(BEAM_DIR);
	}
	mats.skin.uniforms.uI.value = glow;
	mats.ear.uniforms.uI.value = 1 - 0.75 * earDim;
	mats.ear.uniforms.uT.value = t;
	mats.neck.uniforms.uT.value = t;
	mats.neck.uniforms.uI.value = glow;
	mats.brain.uniforms.uT.value = t;
	mats.brain.uniforms.uAlive.value = alive;
	return (
		<group position={v3(position)} rotation={v3(rotation)}>
			<mesh geometry={skin} material={mats.skin} />
			<mesh geometry={skull} material={mats.skull} />
			<mesh position={[0, 0.24, -0.1]} scale={[0.56, 0.48, 0.66]} material={mats.brain}>
				<sphereGeometry args={[1, 128, 96]} />
			</mesh>
			{[-1, 1].map((s) => (
				<group key={s} position={[0.76 * s, 0.0, -0.05]} rotation={[0, s * (Math.PI / 2 - 0.35), 0]}>
					<mesh scale={[0.13, 0.22, 0.13]} rotation={[0, 0, 0.15 * s]} material={s > 0 ? mats.ear : mats.neck}>
						<torusGeometry args={[1, 0.28, 24, 64, Math.PI * 1.55]} />
					</mesh>
					<mesh scale={[0.09, 0.15, 0.05]} material={s > 0 ? mats.ear : mats.neck}>
						<sphereGeometry args={[1, 32, 24]} />
					</mesh>
				</group>
			))}
			{/* neck */}
			<mesh position={[0, -1.25, -0.2]} rotation={[-0.12, 0, 0]} material={mats.neck}>
				<cylinderGeometry args={[0.4, 0.5, 1.1, 96, 1, true]} />
			</mesh>
		</group>
	);
};

// ------------------------------------------------------------------ the beam
/** A hair-thin proton beam from a to b: white-hot core plus a soft additive halo. `p` reveals it from a. */
export const Beam: React.FC<{a: number[]; b: number[]; p?: number; width?: number; intensity?: number; color?: number[]}> = ({a, b, p = 1, width = 0.006, intensity = 1, color = [0.7, 0.95, 1.6]}) => {
	const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
	const end = A.clone().lerp(B, Math.max(0.0001, p));
	const mid = A.clone().add(end).multiplyScalar(0.5);
	const len = A.distanceTo(end);
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
	return (
		<group position={mid.toArray()} quaternion={q}>
			<mesh>
				<cylinderGeometry args={[width, width, len, 12, 1, true]} />
				<meshBasicMaterial color={new THREE.Color(color[0] * 4 * intensity, color[1] * 4 * intensity, color[2] * 4 * intensity)} toneMapped={false} />
			</mesh>
			<mesh>
				<cylinderGeometry args={[width * 6, width * 6, len, 16, 1, true]} />
				<meshBasicMaterial color={new THREE.Color(color[0] * 0.35 * intensity, color[1] * 0.35 * intensity, color[2] * 0.35 * intensity)} toneMapped={false} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
			</mesh>
			<mesh position={[0, len / 2, 0]}>
				<sphereGeometry args={[width * 5, 16, 12]} />
				<meshBasicMaterial color={new THREE.Color(color[0] * 6 * intensity, color[1] * 6 * intensity, color[2] * 6 * intensity)} toneMapped={false} />
			</mesh>
		</group>
	);
};

/** Soft glowing billboard sprite (flare / flash core). */
export const Glow: React.FC<{position: number[]; size: number; color?: number[]; intensity?: number; rays?: number; rot?: number}> = ({position, size, color = [1, 0.95, 0.85], intensity = 1, rays = 0, rot = 0}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uC: {value: new THREE.Vector3()}, uI: {value: 1}, uR: {value: 0}, uRot: {value: 0}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.0,0.0,0.0,1.0); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); mv.xy += position.xy * s; gl_Position = projectionMatrix*mv; }`,
				fragmentShader: `varying vec2 vUv; uniform vec3 uC; uniform float uI; uniform float uR; uniform float uRot;
				void main(){ vec2 q = vUv*2.0-1.0; float r = length(q); float a = atan(q.y,q.x) + uRot;
				float core = exp(-r*r*18.0)*3.0 + exp(-r*5.0)*0.6;
				float ray = uR * pow(abs(cos(a*6.0)), 40.0) * exp(-r*2.2) + uR*0.5*pow(abs(cos(a*13.0+0.4)), 60.0)*exp(-r*3.0);
				float v = (core + ray) * smoothstep(1.0, 0.6, r);
				gl_FragColor = vec4(uC * v * uI, 1.0); }`,
				blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
			}),
		[],
	);
	mat.uniforms.uC.value.set(color[0], color[1], color[2]);
	mat.uniforms.uI.value = intensity;
	mat.uniforms.uR.value = rays;
	mat.uniforms.uRot.value = rot;
	return (
		<mesh position={v3(position)} scale={size} material={mat} renderOrder={10}>
			<planeGeometry args={[2, 2]} />
		</mesh>
	);
};

// ------------------------------------------------------------------ the accelerator tunnel
const LINE_X = -1.05, LINE_Y = 1.15;
export const BEAMLINE = (z: number) => [LINE_X, LINE_Y, z];

/** One straight stretch of the U-70 ring tunnel along -z: concrete shell, blue dipoles and red
 * quadrupoles on the beam line, cable trays, ceiling lights and rotating warning beacons. */
export const Tunnel: React.FC<{t: number; beacons?: number; lights?: number; status?: 'red' | 'green' | 'amber'; from?: number; to?: number; hatch?: number}> = ({t, beacons = 0, lights = 1, status = 'amber', from = 14, to = -110, hatch = 0}) => {
	const floor = usePBR('concrete', [3, 40]);
	const wall = usePBR('concrete', [12, 2]);
	const metal = usePBR('metal', [1, 1]);
	const rust = usePBR('rustmetal', [1, 4]);
	const len = from - to, cz = (from + to) / 2;
	const mags = useMemo(() => {
		const out: {z: number; kind: 'D' | 'Q'}[] = [];
		for (let z = from - 2; z > to; z -= 3.6) {
			out.push({z, kind: 'D'});
			out.push({z: z - 1.85, kind: 'Q'});
		}
		return out;
	}, [from, to]);
	const lampZs = useMemo(() => {
		const out: number[] = [];
		for (let z = from - 1; z > to; z -= 4) out.push(z);
		return out;
	}, [from, to]);
	const st = status === 'red' ? [3, 0.25, 0.15] : status === 'green' ? [0.3, 2.4, 0.6] : [2.6, 1.5, 0.3];
	return (
		<group>
			<fog attach="fog" args={['#06080b', 6, 70]} />
			{/* floor, walls, ceiling */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, cz]}>
				<planeGeometry args={[6, len]} />
				<meshStandardMaterial {...floor} color="#8a8f94" roughness={0.9} envMapIntensity={0.6} />
			</mesh>
			<mesh rotation={[0, Math.PI / 2, 0]} position={[-2.9, 1.9, cz]}>
				<planeGeometry args={[len, 3.8]} />
				<meshStandardMaterial {...wall} color="#9aa0a6" />
			</mesh>
			<mesh rotation={[0, -Math.PI / 2, 0]} position={[2.9, 1.9, cz]}>
				<planeGeometry args={[len, 3.8]} />
				<meshStandardMaterial {...wall} color="#8f959b" />
			</mesh>
			<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.8, cz]}>
				<planeGeometry args={[6, len]} />
				<meshStandardMaterial {...wall} color="#5d6268" />
			</mesh>
			{/* yellow safety line on the walkway */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.003, cz]}>
				<planeGeometry args={[0.08, len]} />
				<meshStandardMaterial color="#c9a227" roughness={0.6} />
			</mesh>
			{/* beam pipe */}
			<mesh position={[LINE_X, LINE_Y, cz]} rotation={[Math.PI / 2, 0, 0]}>
				<cylinderGeometry args={[0.05, 0.05, len, 24]} />
				<meshStandardMaterial {...metal} color="#c8ccd2" metalness={1} roughness={0.32} />
			</mesh>
			{/* magnets */}
			{mags.map((m, i) =>
				m.kind === 'D' ? (
					<group key={i} position={[LINE_X, LINE_Y, m.z]}>
						<mesh>
							<boxGeometry args={[1.0, 0.9, 2.5]} />
							<meshStandardMaterial color="#2f6ad8" metalness={0.25} roughness={0.5} roughnessMap={rust.roughnessMap} normalMap={rust.normalMap} normalScale={new THREE.Vector2(0.35, 0.35)} envMapIntensity={1.4} />
						</mesh>
						{[-1, 1].map((k) => (
							<mesh key={k} position={[0, 0, k * 1.32]}>
								<boxGeometry args={[1.12, 0.62, 0.16]} />
								<meshStandardMaterial color="#b4692e" metalness={0.85} roughness={0.32} envMapIntensity={1.5} />
							</mesh>
						))}
						<mesh position={[0, 0.47, 0]}>
							<boxGeometry args={[0.5, 0.06, 2.0]} />
							<meshStandardMaterial color="#d8d8d0" metalness={0.2} roughness={0.6} />
						</mesh>
						<mesh position={[0, 0, 0]}>
							<boxGeometry args={[1.04, 0.16, 2.3]} />
							<meshStandardMaterial color="#c79a4a" metalness={0.9} roughness={0.3} envMapIntensity={1.4} />
						</mesh>
						<mesh position={[0, -0.75, 0]}>
							<boxGeometry args={[0.8, 0.6, 1.6]} />
							<meshStandardMaterial {...rust} color="#7c7f84" metalness={0.6} roughness={0.7} />
						</mesh>
					</group>
				) : (
					<group key={i} position={[LINE_X, LINE_Y, m.z]}>
						<mesh>
							<boxGeometry args={[0.85, 0.85, 0.8]} />
							<meshStandardMaterial color="#c0352b" metalness={0.25} roughness={0.5} roughnessMap={rust.roughnessMap} normalMap={rust.normalMap} normalScale={new THREE.Vector2(0.35, 0.35)} envMapIntensity={1.4} />
						</mesh>
						<mesh position={[0, -0.72, 0]}>
							<boxGeometry args={[0.55, 0.6, 0.5]} />
							<meshStandardMaterial {...rust} color="#7c7f84" metalness={0.6} roughness={0.7} />
						</mesh>
					</group>
				),
			)}
			{/* cable trays */}
			{[2.55, 2.9, 3.25].map((y, i) => (
				<mesh key={i} position={[-2.65, y, cz]}>
					<boxGeometry args={[0.35, 0.06, len]} />
					<meshStandardMaterial {...rust} color="#6d7075" metalness={0.7} roughness={0.6} />
				</mesh>
			))}
			{[1.4, 2.2].map((y, i) => (
				<mesh key={i} position={[2.75, y, cz]} rotation={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[0.05, 0.05, len, 12]} />
					<meshStandardMaterial color={i ? '#3d4b3f' : '#4a4038'} roughness={0.6} metalness={0.4} />
				</mesh>
			))}
			{/* ceiling light strips */}
			{lampZs.map((z, i) => (
				<mesh key={i} position={[0.4, 3.72, z]}>
					<boxGeometry args={[0.18, 0.06, 1.4]} />
					<meshBasicMaterial color={new THREE.Color(1.6 * lights, 1.5 * lights, 1.3 * lights)} toneMapped={false} />
				</mesh>
			))}
			{/* a few real lights near the camera end */}
			{[from - 3, from - 13, from - 25, from - 40].map((z, i) => (
				<pointLight key={i} position={[0.4, 3.4, z]} intensity={16 * lights} distance={20} decay={1.5} color="#ffe9cf" />
			))}
			{/* status lamps + warning beacons on the right wall */}
			{lampZs.filter((_, i) => i % 3 === 0).map((z, i) => {
				const spin = t * 7 + i;
				const flick = beacons > 0 ? 0.5 + 0.5 * Math.sign(Math.sin(t * 23 + i * 1.7)) : 1;
				const on = beacons > 0 ? beacons * flick : 0;
				return (
					<group key={i} position={[2.82, 2.7, z]}>
						<mesh>
							<cylinderGeometry args={[0.09, 0.09, 0.08, 16]} />
							<meshStandardMaterial color="#222" metalness={0.6} roughness={0.4} />
						</mesh>
						<mesh position={[-0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
							<sphereGeometry args={[0.08, 16, 12]} />
							<meshBasicMaterial color={new THREE.Color(0.12 + 4 * on, 0.04 + 0.4 * on, 0.03)} toneMapped={false} />
						</mesh>
						{on > 0.01 && (
							<>
								<mesh position={[-0.06, 0, 0]} rotation={[spin, 0, Math.PI / 2]}>
									<coneGeometry args={[0.5, 1.6, 24, 1, true]} />
									<meshBasicMaterial color={new THREE.Color(0.5 * on, 0.04 * on, 0.02 * on)} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
								</mesh>
								<pointLight position={[-0.3, 0, 0]} intensity={6 * on} distance={7} color="#ff2a10" />
							</>
						)}
						<mesh position={[0, -0.32, 0]}>
							<boxGeometry args={[0.06, 0.14, 0.24]} />
							<meshBasicMaterial color={new THREE.Color(st[0], st[1], st[2])} toneMapped={false} />
						</mesh>
					</group>
				);
			})}
			{/* the faulty section: an open magnet with the bare beam pipe exposed */}
			{hatch > 0 && (
				<group position={[LINE_X + 0.55, LINE_Y + 0.4, from - 7.2]} rotation={[0, 0, -1.2 * hatch]}>
					<mesh position={[0.02, -0.4, 0]}>
						<boxGeometry args={[0.04, 0.8, 1.2]} />
						<meshStandardMaterial {...metal} color="#2a5fc4" metalness={0.4} roughness={0.45} />
					</mesh>
				</group>
			)}
		</group>
	);
};

/** Sparks spitting from the faulty part. */
export const Sparks: React.FC<{t: number; position: number[]; amount?: number; seed?: number}> = ({t, position, amount = 1, seed = 7}) => {
	const pts = useMemo(() => {
		const r = rng(seed);
		return new Array(60).fill(0).map(() => ({d: new THREE.Vector3(r() - 0.5, r() * 0.9, r() - 0.5).normalize(), sp: 0.8 + r() * 1.6, ph: r(), life: 0.3 + r() * 0.4}));
	}, [seed]);
	return (
		<group position={v3(position)}>
			{pts.map((p, i) => {
				const lt = ((t * 1.3 + p.ph) % 1) / p.life;
				if (lt > 1 || amount <= 0) return null;
				const x = p.d.clone().multiplyScalar(p.sp * lt * 0.5);
				x.y -= 0.6 * lt * lt;
				return (
					<mesh key={i} position={x.toArray()}>
						<sphereGeometry args={[0.008, 6, 4]} />
						<meshBasicMaterial color={new THREE.Color(6 * amount, 3 * amount, 0.8 * amount)} toneMapped={false} />
					</mesh>
				);
			})}
		</group>
	);
};

// ------------------------------------------------------------------ aerial: the ring at night
export const RingSite: React.FC<{t: number; trace?: number}> = ({t, trace = 1}) => {
	const ground = usePBR('tundra', [10, 10]);
	const R = 12;
	const pts = useMemo(() => new THREE.EllipseCurve(0, 0, R, R, 0, Math.PI * 2, false, 0).getPoints(400).map((p) => new THREE.Vector3(p.x, 0.32, p.y)), []);
	const tube = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 400, 0.09, 8, true), [pts]);
	const berm = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(0)), true), 400, 0.6, 16, true), [pts]);
	const glowMat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uI: {value: 1}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: `varying vec2 vUv; uniform float uI; void main(){ float d = abs(vUv.y - 0.5) * 2.0; float g = exp(-d*d*9.0); gl_FragColor = vec4(vec3(0.15,0.45,1.0) * g * uI, 1.0); }`,
				blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
			}),
		[],
	);
	glowMat.uniforms.uI.value = 0.55 * trace;
	const trees = useMemo(() => {
		const r = rng(21);
		const out: number[][] = [];
		while (out.length < 3200) {
			const x = (r() - 0.5) * 80, z = (r() - 0.5) * 80;
			const d = Math.hypot(x, z);
			if (d < R + 2.5 || (Math.abs(x - 4) < 9 && Math.abs(z + 20) < 6)) continue;
			out.push([x, z, 0.28 + r() * 0.3, r()]);
		}
		return out;
	}, []);
	const treeMesh = useMemo(() => {
		const a = new THREE.ConeGeometry(0.55, 1.4, 8);
		a.translate(0, 1.0, 0);
		const geo = a;
		const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({color: '#3b5442', roughness: 0.95}), trees.length);
		const o = new THREE.Object3D();
		trees.forEach(([x, z, s], i) => {
			o.position.set(x, 0, z);
			o.scale.set(s, s * (1.1 + (i % 5) * 0.12), s);
			o.updateMatrix();
			m.setMatrixAt(i, o.matrix);
		});
		return m;
	}, [trees]);
	const blds = useMemo(() => {
		const r = rng(11);
		return new Array(18).fill(0).map(() => ({x: 4 + (r() - 0.5) * 16, z: -20 + (r() - 0.5) * 10, w: 0.8 + r() * 2.4, h: 0.4 + r() * 1.6, d: 0.8 + r() * 2}));
	}, []);
	const head = (t * 0.9) % (Math.PI * 2);
	return (
		<group>
			<fog attach="fog" args={['#1a2233', 40, 130]} />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[220, 220]} />
				<meshStandardMaterial {...ground} color="#7b8794" roughness={1} />
			</mesh>
			<primitive object={treeMesh} />
			<mesh geometry={berm} scale={[1, 0.28, 1]}>
				<meshStandardMaterial color="#8d949b" roughness={0.95} />
			</mesh>
			<mesh geometry={tube}>
				<meshBasicMaterial color={new THREE.Color(0.6 * trace, 1.5 * trace, 3 * trace)} toneMapped={false} fog={false} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.35, 0]} material={glowMat}>
				<ringGeometry args={[R - 0.9, R + 0.9, 256, 1]} />
			</mesh>
			{[0, 0.05, 0.1, 0.15, 0.2].map((o, i) => (
				<mesh key={i} position={[Math.cos(head - o) * R, 0.4, Math.sin(head - o) * R]}>
					<sphereGeometry args={[0.32 - i * 0.05, 16, 12]} />
					<meshBasicMaterial color={new THREE.Color(4 - i * 0.6, 5 - i * 0.8, 8 - i)} toneMapped={false} fog={false} />
				</mesh>
			))}
			{blds.map((b, i) => (
				<group key={i} position={[b.x, b.h / 2, b.z]}>
					<mesh>
						<boxGeometry args={[b.w, b.h, b.d]} />
						<meshStandardMaterial color="#59606a" roughness={0.9} />
					</mesh>
					{[-1, 1].map((k) => (
						<mesh key={k} position={[0, 0, (k * b.d) / 2 + k * 0.01]} rotation={[0, k > 0 ? 0 : Math.PI, 0]}>
							<planeGeometry args={[b.w * 0.7, 0.08]} />
							<meshBasicMaterial color={new THREE.Color(2.2, 1.6, 0.8)} toneMapped={false} />
						</mesh>
					))}
				</group>
			))}
			<hemisphereLight args={['#8fa6d6', '#1a1c20', 1.3]} />
			<directionalLight position={[-30, 25, -20]} intensity={1.2} color="#ffb88a" />
		</group>
	);
};

// ------------------------------------------------------------------ dose columns (5 vs 2,000 vs 3,000 Gy)
/** Columns to scale: 1 Gy = 0.012 units. The 5 Gy lethal block is a sliver next to the others. */
export const DOSE_K = 0.006;
export const Doses: React.FC<{t: number; grow: number}> = ({t, grow}) => {
	const floor = usePBR('concrete', [6, 6]);
	const cols: [number, number, number[]][] = [
		[-1.3, 5, [3.2, 0.25, 0.2]],
		[0, 2000, [2.6, 1.4, 0.35]],
		[1.3, 3000, [3, 0.7, 0.2]],
	];
	return (
		<group>
			<fog attach="fog" args={['#05060a', 8, 60]} />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[60, 60]} />
				<meshStandardMaterial {...floor} color="#3c4147" roughness={0.35} metalness={0.2} />
			</mesh>
			{cols.map(([x, gy, c], i) => {
				const h = Math.max(0.02, gy * DOSE_K * (i === 0 ? 1 : grow));
				return (
					<group key={i} position={[x, 0, 0]}>
						<mesh position={[0, h / 2, 0]}>
							<boxGeometry args={[0.8, h, 0.8]} />
							<meshStandardMaterial color="#0d0f12" emissive={new THREE.Color(c[0] * 0.09, c[1] * 0.09, c[2] * 0.09)} metalness={0.3} roughness={0.25} />
						</mesh>
						{/* glowing edges */}
						{[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([ex, ez], k) => (
							<mesh key={k} position={[ex, h / 2, ez]}>
								<boxGeometry args={[0.02, h, 0.02]} />
								<meshBasicMaterial color={new THREE.Color(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7)} toneMapped={false} />
							</mesh>
						))}
						<mesh position={[0, h + 0.01, 0]}>
							<boxGeometry args={[0.84, 0.03, 0.84]} />
							<meshBasicMaterial color={new THREE.Color(c[0] * 0.9, c[1] * 0.9, c[2] * 0.9)} toneMapped={false} />
						</mesh>
					</group>
				);
			})}
			{/* ruler ticks every 500 Gy */}
			{new Array(13).fill(0).map((_, i) => (
				<mesh key={i} position={[-2.2, i * 500 * DOSE_K + 0.01, -0.4]}>
					<boxGeometry args={[0.5, 0.015, 0.015]} />
					<meshBasicMaterial color={new THREE.Color(0.8, 0.85, 0.9)} toneMapped={false} />
				</mesh>
			))}
			<pointLight position={[0, 6, 6]} intensity={30} distance={40} color="#ffffff" />
			<hemisphereLight args={['#8090a8', '#050505', 0.4]} />
		</group>
	);
};

// ------------------------------------------------------------------ sound rings from the left ear
export const EarRings: React.FC<{t: number; fade: number; position: number[]}> = ({t, fade, position}) => (
	<group position={v3(position)} rotation={[0, Math.PI / 2, 0]}>
		{[0, 1, 2, 3, 4].map((i) => {
			const ph = (t * 0.9 + i / 5) % 1;
			const r = 0.15 + ph * 1.4;
			const a = (1 - ph) * (1 - fade) * 1.2;
			if (a < 0.01) return null;
			return (
				<mesh key={i}>
					<torusGeometry args={[r, 0.008, 8, 96]} />
					<meshBasicMaterial color={new THREE.Color(0.5 * a, 1.2 * a, 2.0 * a)} toneMapped={false} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
				</mesh>
			);
		})}
	</group>
);

// ------------------------------------------------------------------ painted canvas textures
export const useCanvasTex = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 1024, h = 1024) =>
	useMemo(() => {
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = h;
		draw(cv.getContext('2d')!, w, h);
		const t = new THREE.CanvasTexture(cv);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 8;
		return t;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

/** A bound typed dissertation (generic, no names) on a desk. */
export const Thesis: React.FC<{t: number; open?: number}> = ({t, open = 0}) => {
	const desk = usePBR('wood', [2, 2]);
	const cover = useCanvasTex((c, w, h) => {
		c.fillStyle = '#1e3b2c';
		c.fillRect(0, 0, w, h);
		for (let i = 0; i < 2500; i++) {
			c.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`;
			c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
		}
		c.strokeStyle = 'rgba(214,180,100,0.9)';
		c.lineWidth = 6;
		c.strokeRect(50, 50, w - 100, h - 100);
		c.fillStyle = '#d8bb6a';
		c.textAlign = 'center';
		c.font = 'bold 30px Georgia, serif';
		c.fillText('ИНСТИТУТ ФИЗИКИ ВЫСОКИХ ЭНЕРГИЙ', w / 2, 200);
		c.font = 'bold 84px Georgia, serif';
		c.fillText('ДИССЕРТАЦИЯ', w / 2, 560);
		c.font = '34px Georgia, serif';
		c.fillText('на соискание учёной степени', w / 2, 650);
		c.fillText('кандидата физико-математических наук', w / 2, 700);
		c.font = '32px Georgia, serif';
		c.fillText('ПРОТВИНО', w / 2, 1180);
	}, 1024, 1400);
	return (
		<group>
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[8, 8]} />
				<meshStandardMaterial {...desk} color="#a08060" roughness={0.6} />
			</mesh>
			<group position={[0, 0.06, 0]} rotation={[0, 0.12, 0]}>
				{/* page block */}
				<mesh position={[0, 0, 0]}>
					<boxGeometry args={[1.5, 0.1, 2.05]} />
					<meshStandardMaterial color="#efe8d6" roughness={0.9} />
				</mesh>
				{/* cover */}
				<group position={[-0.76, 0.055, 0]} rotation={[0, 0, open * 0.0]}>
					<mesh position={[0.76, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
						<planeGeometry args={[1.54, 2.1]} />
						<meshStandardMaterial map={cover} roughness={0.75} />
					</mesh>
				</group>
				<mesh position={[-0.77, 0, 0]}>
					<boxGeometry args={[0.04, 0.12, 2.1]} />
					<meshStandardMaterial color="#173023" roughness={0.7} />
				</mesh>
			</group>
			{/* pen */}
			<mesh position={[1.2, 0.03, 0.5]} rotation={[0, 0.7, Math.PI / 2]}>
				<cylinderGeometry args={[0.025, 0.025, 1.0, 16]} />
				<meshStandardMaterial color="#111" metalness={0.8} roughness={0.25} />
			</mesh>
			<pointLight position={[-1.5, 2.2, 1.2]} intensity={26} distance={9} color="#ffcc88" />
			<hemisphereLight args={['#334', '#110a05', 0.35]} />
		</group>
	);
};

/** Control room console: rows of lamps, switches and three green CRT monitors showing the ring. */
export const Console: React.FC<{t: number}> = ({t}) => {
	const metal = usePBR('metal', [3, 1]);
	const floor = usePBR('concrete', [4, 4]);
	const crt = useCanvasTex((c, w, h) => {
		c.fillStyle = '#021208';
		c.fillRect(0, 0, w, h);
		c.strokeStyle = 'rgba(80,255,140,0.9)';
		c.lineWidth = 6;
		c.beginPath();
		c.arc(w / 2, h / 2 + 20, 300, 0, Math.PI * 2);
		c.stroke();
		c.lineWidth = 2;
		for (let i = 0; i < 24; i++) {
			const a = (i / 24) * Math.PI * 2;
			c.beginPath();
			c.moveTo(w / 2 + Math.cos(a) * 280, h / 2 + 20 + Math.sin(a) * 280);
			c.lineTo(w / 2 + Math.cos(a) * 320, h / 2 + 20 + Math.sin(a) * 320);
			c.stroke();
		}
		c.fillStyle = 'rgba(80,255,140,0.9)';
		c.font = 'bold 44px monospace';
		c.fillText('У-70  76 ГэВ', 60, 90);
		for (let i = 0; i < 12; i++) c.fillRect(60, 820 + (i % 4) * 40, 120 + ((i * 97) % 300), 14);
		for (let y = 0; y < h; y += 4) {
			c.fillStyle = 'rgba(0,0,0,0.25)';
			c.fillRect(0, y, w, 2);
		}
	});
	const lamps = useMemo(() => {
		const r = rng(5);
		return new Array(120).fill(0).map((_, i) => ({x: -2.6 + (i % 30) * 0.18, y: Math.floor(i / 30), c: r() < 0.6 ? [0.3, 2.4, 0.6] : r() < 0.8 ? [2.6, 1.6, 0.3] : [0.4, 0.9, 2.6], ph: r() * 10}));
	}, []);
	return (
		<group>
			<fog attach="fog" args={['#05080a', 4, 22]} />
			<mesh rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[20, 20]} />
				<meshStandardMaterial {...floor} color="#5a5e62" roughness={0.8} />
			</mesh>
			{/* desk */}
			<mesh position={[0, 0.85, 0.3]} rotation={[-0.35, 0, 0]}>
				<boxGeometry args={[6, 0.08, 1.1]} />
				<meshStandardMaterial {...metal} color="#6f8a86" metalness={0.5} roughness={0.5} />
			</mesh>
			<mesh position={[0, 0.42, 0.45]}>
				<boxGeometry args={[6, 0.84, 0.9]} />
				<meshStandardMaterial {...metal} color="#5b726f" metalness={0.5} roughness={0.55} />
			</mesh>
			{/* upright panel */}
			<mesh position={[0, 1.6, -0.3]}>
				<boxGeometry args={[6, 1.6, 0.2]} />
				<meshStandardMaterial {...metal} color="#617a77" metalness={0.5} roughness={0.5} />
			</mesh>
			{lamps.map((l, i) => {
				const on = 0.55 + 0.45 * Math.sin(t * 2.5 + l.ph) ** 2;
				return (
					<mesh key={i} position={[l.x + 0.04, 0.95 + l.y * 0.07, 0.56 - l.y * 0.025]} rotation={[-0.35, 0, 0]}>
						<boxGeometry args={[0.07, 0.02, 0.04]} />
						<meshBasicMaterial color={new THREE.Color(l.c[0] * on, l.c[1] * on, l.c[2] * on)} toneMapped={false} />
					</mesh>
				);
			})}
			{[-1.9, 0, 1.9].map((x, i) => (
				<group key={i} position={[x, 1.7, -0.15]}>
					<mesh>
						<boxGeometry args={[1.25, 1.0, 0.1]} />
						<meshStandardMaterial color="#2b302f" metalness={0.4} roughness={0.5} />
					</mesh>
					<mesh position={[0, 0, 0.06]}>
						<planeGeometry args={[1.05, 0.82]} />
						<meshBasicMaterial map={crt} color={new THREE.Color(1.6, 1.6, 1.6)} toneMapped={false} />
					</mesh>
					<pointLight position={[0, 0, 0.6]} intensity={2.5} distance={3} color="#5dff9a" />
				</group>
			))}
			<pointLight position={[0, 3.2, 2.5]} intensity={10} distance={10} color="#ffe2c0" />
			<hemisphereLight args={['#46525a', '#0a0c0e', 0.4]} />
		</group>
	);
};

// ------------------------------------------------------------------ image-based lighting
/** Equirect HDRI JPG as scene.environment (three converts it to a PMREM itself). The shared HdriEnv
 * rendered black frames here, so this reel uses its own minimal version. */
export const Env: React.FC<{name: string; intensity?: number; bg?: string}> = ({name, intensity = 0.3, bg = '#020509'}) => {
	const {scene} = useThree();
	const src = useLoader(THREE.TextureLoader, staticFile(`assets/${name}.jpg`));
	useLayoutEffect(() => {
		src.mapping = THREE.EquirectangularReflectionMapping;
		src.colorSpace = THREE.SRGBColorSpace;
		scene.environment = src;
		(scene as unknown as {environmentIntensity: number}).environmentIntensity = intensity;
		scene.background = new THREE.Color(bg);
		return () => {
			scene.environment = null;
		};
	}, [scene, src, intensity, bg]);
	return null;
};

/** Mounted inside each shot. With KHR_parallel_shader_compile, three skips drawing objects whose
 * shaders are still compiling, so a shot's first frames could come out black. Wait for every program
 * in the scene to finish compiling (compileAsync), then advance, before the frame is captured. */
export const ShotKick: React.FC = () => {
	const {advance, gl, scene, camera} = useThree();
	const frame = useCurrentFrame();
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const handle = delayRender('shot shaders compiling');
		let alive = true;
		const done = () => {
			if (!alive) return;
			advance(performance.now());
			requestAnimationFrame(() => {
				advance(performance.now());
				continueRender(handle);
			});
		};
		gl.compileAsync(scene, camera).then(done, done);
		return () => {
			alive = false;
			continueRender(handle);
		};
	}, [advance, continueRender, delayRender, gl, scene, camera]);
	useEffect(() => {
		advance(performance.now());
	}, [frame, advance]);
	return null;
};
