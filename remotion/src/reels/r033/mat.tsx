import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {random} from 'remotion';
import {NOISE} from '../../three/glsl';

/** Studio reflections for glass / metal, plus a backdrop colour. */
export const Studio: React.FC<{bg?: string; env?: number}> = ({bg = '#05080c', env = 1}) => {
	const {gl, scene} = useThree();
	const tex = useMemo(() => {
		const pm = new THREE.PMREMGenerator(gl);
		const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
		pm.dispose();
		return t;
	}, [gl]);
	useLayoutEffect(() => {
		scene.environment = tex;
		scene.background = new THREE.Color(bg);
		(scene as unknown as {environmentIntensity: number}).environmentIntensity = env;
		return () => {
			scene.environment = null;
		};
	}, [scene, tex, bg, env]);
	return null;
};

/** Text painted on a canvas, for chalkboards, paper and stone. */
export const useTextTex = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 1024, h = 1024, deps: unknown[] = []) =>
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
	}, deps);

const cupProfile = (r: number, h: number, wall = 0.035) => {
	const pts: THREE.Vector2[] = [];
	pts.push(new THREE.Vector2(0, 0));
	pts.push(new THREE.Vector2(r * 0.86, 0));
	pts.push(new THREE.Vector2(r * 0.9, 0.02));
	pts.push(new THREE.Vector2(r, h));
	pts.push(new THREE.Vector2(r - wall, h));
	pts.push(new THREE.Vector2(r * 0.9 - wall, wall * 1.6));
	pts.push(new THREE.Vector2(0, wall * 1.6));
	return pts;
};

/** A clear glass tumbler with a liquid inside. */
export const Cup: React.FC<{position?: number[]; r?: number; h?: number; fill?: number; liquid?: string; frozen?: number; frost?: number; t: number; seed?: number}> = ({position = [0, 0, 0], r = 0.5, h = 1.15, fill = 0.72, liquid = '#9fd4ff', frozen = 0, frost = 0, t, seed = 1}) => {
	const geo = useMemo(() => new THREE.LatheGeometry(cupProfile(r, h), 96), [r, h]);
	const lr = r * 0.9 - 0.04 + (r - 0.04 - (r * 0.9 - 0.04)) * fill;
	return (
		<group position={position as [number, number, number]}>
			<mesh geometry={geo}>
				<meshPhysicalMaterial color="#ffffff" roughness={0.04 + frost * 0.5} metalness={0} transmission={1 - frost * 0.6} thickness={0.06} ior={1.5} transparent opacity={0.25 + frost * 0.5} envMapIntensity={0.7} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
			</mesh>
			<mesh position={[0, 0.06 + (h * fill) / 2, 0]}>
				<cylinderGeometry args={[lr, r * 0.9 - 0.045, h * fill - 0.02, 96, 1, true]} />
				<meshPhysicalMaterial color={liquid} roughness={0.1} transmission={0.6} thickness={0.6} transparent opacity={0.55} depthWrite={false} envMapIntensity={0.25} />
			</mesh>
			<IceTop position={[0, 0.06 + h * fill - 0.01, 0]} r={lr} p={frozen} t={t} seed={seed} />
		</group>
	);
};

/** The liquid's top surface; as p rises, dendritic ice grows in from the rim. */
export const IceTop: React.FC<{position: number[]; r: number; p: number; t: number; seed?: number}> = ({position, r, p, t, seed = 1}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				transparent: true,
				depthWrite: false,
				uniforms: {uP: {value: 0}, uT: {value: 0}, uSeed: {value: seed}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE}
				uniform float uP; uniform float uT; uniform float uSeed; varying vec2 vUv;
				void main(){
					vec2 q = vUv*2.0-1.0; float rr = length(q); if(rr>1.0) discard;
					float a = atan(q.y,q.x);
					// six-fold dendrites + noise: ice grows inward from the rim
					float arms = pow(abs(cos(3.0*a + snoise(vec3(q*3.0, uSeed))*1.4)), 6.0);
					float branch = pow(abs(cos(18.0*rr + a*6.0 + snoise(vec3(q*7.0, uSeed+3.0))*2.0)), 8.0);
					float n = snoise(vec3(q*5.0, uSeed*2.0))*0.5+0.5;
					float front = 1.0 - rr;
					float grow = smoothstep(uP*1.25 - 0.25, uP*1.25, front + (arms*0.35 + n*0.25)*0.6);
					float ice = 1.0 - grow;
					float edges = clamp(arms*0.6 + branch*0.5, 0.0, 1.0);
					vec3 water = vec3(0.55,0.75,0.9);
					vec3 icec = mix(vec3(0.78,0.9,1.0), vec3(1.0), edges);
					float spec = pow(max(0.0, 1.0 - length(q - vec2(-0.35,0.35))*1.8), 3.0);
					vec3 col = mix(water*0.6 + spec*0.6, icec, ice);
					float alpha = mix(0.35 + spec*0.4, 0.92, ice);
					gl_FragColor = vec4(col, alpha);
				}`,
			}),
		[seed],
	);
	mat.uniforms.uP.value = p;
	mat.uniforms.uT.value = t;
	return (
		<mesh position={position as [number, number, number]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
			<circleGeometry args={[r, 96]} />
		</mesh>
	);
};

/** Soft rising steam: billboards of noise. */
export const Steam: React.FC<{position: number[]; t: number; amount?: number; width?: number; seed?: number}> = ({position, t, amount = 1, width = 0.45, seed = 2}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				side: THREE.DoubleSide,
				uniforms: {uT: {value: 0}, uA: {value: 1}, uSeed: {value: seed}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE}
				uniform float uT; uniform float uA; uniform float uSeed; varying vec2 vUv;
				void main(){
					vec2 p = vUv; float y = p.y;
					float x = (p.x-0.5)*(1.6 - y*0.6) + snoise(vec3(y*2.0, uT*0.5, uSeed))*0.18*y;
					float body = exp(-x*x*16.0) * smoothstep(0.0,0.12,y) * (1.0-smoothstep(0.55,1.0,y));
					float n = snoise(vec3(p.x*3.0, y*4.0 - uT*0.9, uT*0.2+uSeed))*0.5+0.5;
					float n2 = snoise(vec3(p.x*7.0, y*9.0 - uT*1.6, uSeed+5.0))*0.5+0.5;
					float a = body * pow(clamp(n*0.7+n2*0.3,0.0,1.0), 2.2) * uA * 0.55;
					gl_FragColor = vec4(vec3(0.92,0.96,1.0)*a, a);
				}`,
			}),
		[seed],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uA.value = amount;
	return (
		<group position={position as [number, number, number]}>
			{[0, 1, 2].map((i) => (
				<mesh key={i} position={[0, 0.9 * width * 2, 0]} rotation={[0, (i * Math.PI) / 3, 0]} material={mat}>
					<planeGeometry args={[width * 2.4, width * 4]} />
				</mesh>
			))}
		</group>
	);
};

/** Bubbles rising (dissolved gas). */
export const Bubbles: React.FC<{position: number[]; t: number; r: number; h: number; n?: number; seed?: number}> = ({position, t, r, h, n = 60, seed = 4}) => {
	const items = useMemo(() => new Array(n).fill(0).map((_, i) => ({a: random(`ba${seed}${i}`) * 6.28, d: Math.sqrt(random(`bd${seed}${i}`)) * r * 0.85, sp: 0.15 + random(`bs${seed}${i}`) * 0.3, s: 0.008 + random(`bz${seed}${i}`) * 0.02, o: random(`bo${seed}${i}`)})), [n, r, seed]);
	return (
		<group position={position as [number, number, number]}>
			{items.map((b, i) => {
				const y = ((b.o + t * b.sp) % 1) * h;
				return (
					<mesh key={i} position={[Math.cos(b.a) * b.d + 0.01 * Math.sin(t * 3 + i), 0.08 + y, Math.sin(b.a) * b.d]}>
						<sphereGeometry args={[b.s, 12, 8]} />
						<meshPhysicalMaterial color="#ffffff" roughness={0} transmission={0.9} thickness={0.02} transparent opacity={0.7} envMapIntensity={2} />
					</mesh>
				);
			})}
		</group>
	);
};

/** Frosty freezer box: walls with crystalline noise. */
export const Freezer: React.FC<{t: number; light?: number}> = ({light = 1}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				side: THREE.BackSide,
				uniforms: {uL: {value: 1}},
				vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE}
				uniform float uL; varying vec3 vP; varying vec3 vN;
				void main(){
					float n = clamp(snoise(vP*1.6)*0.5+0.5,0.0,1.0); float n2 = clamp(snoise(vP*7.0)*0.5+0.5,0.0,1.0); float n3 = clamp(snoise(vP*22.0)*0.5+0.5,0.0,1.0);
					float frost = smoothstep(0.35,0.9, n*0.5+n2*0.35+n3*0.15);
					float top = smoothstep(-3.0, 3.0, vP.y);
					vec3 base = vec3(0.05,0.1,0.16);
					vec3 col = mix(base, vec3(0.32,0.44,0.56), frost*0.75) * (0.3 + 0.5*top) * uL;
					col += pow(n3, 14.0) * vec3(0.6,0.75,0.9) * frost * uL;
					gl_FragColor = vec4(col,1.0);
				}`,
			}),
		[],
	);
	mat.uniforms.uL.value = light;
	return (
		<>
			<mesh material={mat} position={[0, 2.6, 0]}>
				<boxGeometry args={[12, 6, 16]} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
				<planeGeometry args={[12, 16]} />
				<meshStandardMaterial color="#45596a" roughness={0.45} metalness={0.2} />
			</mesh>
		</>
	);
};

/** A sheet of material with painted texture (chalkboard, paper, marble). */
export const Slab: React.FC<{tex: THREE.Texture; size: number[]; position?: number[]; rotation?: number[]; rough?: number; color?: string; depth?: number; bump?: number}> = ({tex, size, position = [0, 0, 0], rotation = [0, 0, 0], rough = 0.8, color = '#ffffff', depth = 0.04, bump = 0}) => (
	<mesh position={position as [number, number, number]} rotation={rotation as [number, number, number]}>
		<boxGeometry args={[size[0], size[1], depth]} />
		<meshStandardMaterial attach="material-0" color="#222" />
		<meshStandardMaterial attach="material-1" color="#222" />
		<meshStandardMaterial attach="material-2" color="#222" />
		<meshStandardMaterial attach="material-3" color="#222" />
		<meshStandardMaterial attach="material-4" map={tex} roughness={rough} color={color} bumpMap={bump ? tex : null} bumpScale={bump} />
		<meshStandardMaterial attach="material-5" color="#222" />
	</mesh>
);

/** A metal ice-cream tin of warm mix. */
export const Tin: React.FC<{position?: number[]; t: number; steam?: number}> = ({position = [0, 0, 0], t, steam = 1}) => {
	const geo = useMemo(() => new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0.74, 0.03), new THREE.Vector2(0.8, 0.5), new THREE.Vector2(0.84, 0.52), new THREE.Vector2(0.78, 0.52), new THREE.Vector2(0.72, 0.05), new THREE.Vector2(0, 0.05)], 96), []);
	const mix = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}},
				vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE}
				uniform float uT; varying vec2 vUv;
				void main(){
					vec2 q = vUv*2.0-1.0; float a = atan(q.y,q.x), r = length(q);
					float swirl = snoise(vec3(cos(a+r*3.0+uT*0.3)*r*2.0, sin(a+r*3.0+uT*0.3)*r*2.0, uT*0.1))*0.5+0.5;
					vec3 c = mix(vec3(0.93,0.84,0.66), vec3(1.0,0.95,0.84), swirl);
					float spec = pow(max(0.0, 1.0 - length(q-vec2(-0.3,0.4))*2.2), 4.0);
					gl_FragColor = vec4(c*0.85 + spec*0.5, 1.0);
				}`,
			}),
		[],
	);
	mix.uniforms.uT.value = t;
	return (
		<group position={position as [number, number, number]}>
			<mesh geometry={geo}>
				<meshStandardMaterial color="#c9ced3" metalness={1} roughness={0.28} side={THREE.DoubleSide} />
			</mesh>
			<mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mix}>
				<circleGeometry args={[0.79, 96]} />
			</mesh>
			<Steam position={[0, 0.4, 0]} t={t} amount={steam} width={0.7} seed={9} />
		</group>
	);
};
