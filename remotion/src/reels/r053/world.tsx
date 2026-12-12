import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {usePBR} from '../../three/pbr';
import {rng} from '../../three/rand';
import {NOISE} from '../../three/glsl';
import {taperTube} from './mammoth';

/** Scene fog + background colour (applies to all standard materials). */
export const Atmos: React.FC<{color: string; density: number; bg?: string}> = ({color, density, bg}) => {
	const {scene} = useThree();
	useLayoutEffect(() => {
		scene.fog = new THREE.FogExp2(color, density);
		scene.background = new THREE.Color(bg ?? color);
		return () => {
			scene.fog = null;
			scene.background = null;
		};
	}, [scene, color, density, bg]);
	return null;
};

// smooth value noise for terrain heights (CPU)
const hash2 = (x: number, y: number) => {
	const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
const vnoise = (x: number, y: number) => {
	const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
	const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
	const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
export const fbm2 = (x: number, y: number, oct = 5) => {
	let s = 0, a = 0.5, f = 1;
	for (let i = 0; i < oct; i++) {
		s += a * vnoise(x * f, y * f);
		f *= 2.03;
		a *= 0.5;
	}
	return s;
};

/** Rolling snow plain with real snow PBR maps. */
export const SnowField: React.FC<{size?: number; amp?: number; tint?: string; repeat?: number; flatten?: number}> = ({size = 260, amp = 1.6, tint = '#d9e1ec', repeat = 70, flatten = 18}) => {
	const pbr = usePBR('snow', repeat);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(size, size, 220, 220);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), z = p.getZ(i);
			const r = Math.hypot(x, z);
			const k = Math.min(1, Math.max(0, (r - flatten * 0.4) / flatten));
			p.setY(i, (fbm2(x * 0.035, z * 0.035) - 0.5) * amp * 2 * k + (fbm2(x * 0.4, z * 0.4) - 0.5) * 0.12);
		}
		g.computeVertexNormals();
		return g;
	}, [size, amp, flatten]);
	return (
		<mesh geometry={geo}>
			<meshStandardMaterial {...pbr} color={tint} roughness={0.9} normalScale={new THREE.Vector2(0.8, 0.8)} envMapIntensity={0.6} />
		</mesh>
	);
};

/** Wind-driven snow around the camera: soft round flakes, streaked by motion. */
export const Blizzard: React.FC<{t: number; center: number[]; count?: number; spread?: number; wind?: number[]; size?: number; opacity?: number; seed?: number}> = ({t, center, count = 5000, spread = 22, wind = [-4, -2.2, 1.2], size = 4, opacity = 0.7, seed = 7}) => {
	const {geo, mat} = useMemo(() => {
		const r = rng(seed);
		const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
		for (let i = 0; i < count; i++) {
			pos[i * 3] = r();
			pos[i * 3 + 1] = r();
			pos[i * 3 + 2] = r();
			rnd[i] = r();
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
		const m = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			uniforms: {uT: {value: 0}, uC: {value: new THREE.Vector3()}, uS: {value: spread}, uW: {value: new THREE.Vector3()}, uSize: {value: size}, uOp: {value: opacity}},
			vertexShader: /* glsl */ `
				uniform float uT, uS, uSize; uniform vec3 uC, uW; attribute float rnd; varying float vA;
				void main(){
					vec3 p = position * uS;
					p += uW * uT * (0.6 + 0.8 * rnd);
					p.x += sin(uT * 1.7 + rnd * 40.0) * 0.4;
					p = mod(p - uC + uS * 0.5, uS) - uS * 0.5 + uC;
					vec4 mv = modelViewMatrix * vec4(p, 1.0);
					float d = -mv.z;
					gl_PointSize = uSize * (0.4 + rnd) * 30.0 / max(d, 0.5);
					vA = smoothstep(0.3, 2.0, d) * (1.0 - smoothstep(uS * 0.35, uS * 0.5, d));
					gl_Position = projectionMatrix * mv;
				}`,
			fragmentShader: /* glsl */ `
				uniform float uOp; varying float vA;
				void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)); gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a * vA * uOp, 1.0); }`,
		});
		return {geo: g, mat: m};
	}, [count, spread, size, opacity, seed]);
	mat.uniforms.uT.value = t;
	mat.uniforms.uC.value.set(center[0], center[1], center[2]);
	mat.uniforms.uW.value.set(wind[0], wind[1], wind[2]);
	return <points geometry={geo} material={mat} frustumCulled={false} />;
};

/** Low sun seen through cloud/fog: a soft additive disc and halo, always facing the camera. */
export const SunGlow: React.FC<{position: number[]; size?: number; color?: number[]; intensity?: number}> = ({position, size = 30, color = [1.0, 0.86, 0.68], intensity = 1}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				fog: false,
				uniforms: {uC: {value: new THREE.Vector3()}, uI: {value: 1}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
				fragmentShader: `uniform vec3 uC; uniform float uI; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float core = smoothstep(0.12,0.07,r); float halo = exp(-r*3.2)*0.55 + exp(-r*9.0)*0.6; gl_FragColor = vec4(uC*(core*1.4+halo)*uI,1.0);} `,
			}),
		[],
	);
	mat.uniforms.uC.value.set(color[0], color[1], color[2]);
	mat.uniforms.uI.value = intensity;
	return (
		<mesh position={position as [number, number, number]} material={mat} onBeforeRender={function (this: THREE.Mesh, _r, _s, cam) { this.quaternion.copy(cam.quaternion); }}>
			<planeGeometry args={[size, size]} />
		</mesh>
	);
};

/** Sky dome: vertical gradient with a warm band toward the sun. */
export const SkyDome: React.FC<{top: string; horizon: string; sunDir?: number[]; sunCol?: string; sunAmt?: number}> = ({top, horizon, sunDir = [0, 0.1, -1], sunCol = '#ffd9a8', sunAmt = 0.5}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				side: THREE.BackSide,
				depthWrite: false,
				fog: false,
				uniforms: {uTop: {value: new THREE.Color(top)}, uHor: {value: new THREE.Color(horizon)}, uSun: {value: new THREE.Vector3(...sunDir).normalize()}, uSunC: {value: new THREE.Color(sunCol)}, uAmt: {value: sunAmt}},
				vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
				fragmentShader: `${NOISE} uniform vec3 uTop,uHor,uSun,uSunC; uniform float uAmt; varying vec3 vD; void main(){ float h = clamp(vD.y,0.0,1.0); vec3 c = mix(uHor,uTop,pow(h,0.55)); float s = max(0.0,dot(normalize(vD),uSun)); c += uSunC*(pow(s,8.0)*0.6+pow(s,60.0)*0.8)*uAmt; c *= 1.0 + 0.05*snoise(vD*6.0); gl_FragColor = vec4(c,1.0);} `,
			}),
		[top, horizon, sunDir, sunCol, sunAmt],
	);
	return (
		<mesh material={mat} renderOrder={-1} frustumCulled={false}>
			<sphereGeometry args={[1800, 48, 24]} />
		</mesh>
	);
};

/** Wrangel-style island: tundra lowland with snow on the ridges; the sea rises around it. */
export const Island: React.FC<{sea: number; t: number}> = ({sea, t}) => {
	const seaU = useMemo(() => ({value: 0}), []);
	const tundra = usePBR('tundra', 14);
	const snow = usePBR('snow', 24);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(240, 240, 260, 260);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position as THREE.BufferAttribute;
		const col = new Float32Array(p.count * 3);
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), z = p.getZ(i);
			// island: an elongated blob; mainland: rising ground along the far left edge; a low bridge between
			const isl = 1 - Math.hypot(x / 52, z / 30);
			const main = (-x - 70) / 30;
			const bridge = Math.max(0, 1 - Math.abs(z + 6) / 12) * Math.max(0, 1 - Math.abs(x + 62) / 22) * 0.35;
			let h = Math.max(isl * 1.2, main, bridge);
			h += (fbm2(x * 0.03 + 3, z * 0.03) - 0.5) * 1.1;
			const ridge = Math.pow(Math.max(0, fbm2(x * 0.05, z * 0.05 + 9) - 0.45), 1.6) * 30;
			const y = h * 6 + ridge * Math.max(0, h) - 2.5;
			p.setY(i, y);
			const s = THREE.MathUtils.smoothstep(y, 2.0, 5.5) * (0.6 + 0.4 * fbm2(x * 0.08, z * 0.08));
			col[i * 3] = s;
		}
		g.setAttribute('snowmix', new THREE.BufferAttribute(col, 3));
		g.computeVertexNormals();
		return g;
	}, []);
	const mat = useMemo(() => {
		const m = new THREE.MeshStandardMaterial({...tundra, roughness: 0.95, color: '#c9c7b6'});
		m.onBeforeCompile = (sh) => {
			sh.uniforms.snowMap = {value: snow.map};
			sh.uniforms.uSea = seaU;
			sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 snowmix; varying float vSnow; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = snowmix.x; vY = position.y;');
			sh.fragmentShader = sh.fragmentShader
				.replace('#include <common>', '#include <common>\nuniform sampler2D snowMap; uniform float uSea; varying float vSnow; varying float vY;')
				.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec4 sc = texture2D(snowMap, vMapUv * 1.7); diffuseColor.rgb = mix(diffuseColor.rgb, sc.rgb * 1.05, clamp(vSnow, 0.0, 1.0)); float h = vY - uSea; diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.5, h)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 1.0), (1.0 - smoothstep(0.0, 0.35, h)) * 0.8); }');
		};
		return m;
	}, [tundra, snow, seaU]);
	seaU.value = sea;
	return (
		<>
			<mesh geometry={geo} material={mat} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, sea, 0]}>
				<planeGeometry args={[900, 900, 1, 1]} />
				<meshPhysicalMaterial color="#071a24" roughness={0.28} metalness={0.0} clearcoat={0.6} clearcoatRoughness={0.3 + 0.05 * Math.sin(t)} envMapIntensity={0.6} />
			</mesh>
		</>
	);
};

/** Desert floor with dunes. */
export const Desert: React.FC<{size?: number}> = ({size = 900}) => {
	const pbr = usePBR('desert', 90);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(size, size, 200, 200);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), z = p.getZ(i);
			const k = Math.min(1, Math.max(0, (Math.hypot(x, z) - 40) / 80));
			p.setY(i, (fbm2(x * 0.012, z * 0.02) - 0.5) * 9 * k);
		}
		g.computeVertexNormals();
		return g;
	}, [size]);
	return (
		<mesh geometry={geo}>
			<meshStandardMaterial {...pbr} color="#f0d6a8" roughness={1} />
		</mesh>
	);
};

/** The Great Pyramid as finished: polished white limestone casing with faint courses (1 unit = 1 m). */
export const Pyramid: React.FC<{position?: number[]; base?: number; height?: number}> = ({position = [0, 0, 0], base = 230, height = 146}) => {
	const blocks = usePBR('sandstone', 1);
	const geo = useMemo(() => {
		const h = base / 2, slant = Math.hypot(h, height);
		const corners = [[-h, -h], [h, -h], [h, h], [-h, h]];
		const pos: number[] = [], uv: number[] = [];
		const rep = [base / 9, slant / 9];
		for (let i = 0; i < 4; i++) {
			const [x0, z0] = corners[i], [x1, z1] = corners[(i + 1) % 4];
			pos.push(x1, 0, z1, x0, 0, z0, 0, height, 0);
			uv.push(0, 0, rep[0], 0, rep[0] / 2, rep[1]);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.computeVertexNormals();
		return g;
	}, [base, height]);
	const mat = useMemo(() => {
		const n = blocks.normalMap.clone(); n.needsUpdate = true;
		const r = blocks.roughnessMap.clone(); r.needsUpdate = true;
		const m = blocks.map.clone(); m.needsUpdate = true;
		return new THREE.MeshStandardMaterial({color: '#f3e7cf', map: m, roughness: 0.5, roughnessMap: r, normalMap: n, normalScale: new THREE.Vector2(0.9, 0.9), side: THREE.DoubleSide});
	}, [blocks]);
	useMemo(() => {
		// the casing was smooth: wash most of the block colour out, keep a hint of the courses
		mat.onBeforeCompile = (sh) => {
			sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuse, diffuseColor.rgb * 1.25, 0.35);');
		};
	}, [mat]);
	return <mesh geometry={geo} material={mat} position={position as [number, number, number]} />;
};

/** Stonehenge-like sarsen circle with lintels and inner trilithons (procedurally roughened stones). */
const roughBox = (w: number, h: number, d: number, seed: number) => {
	const g = new THREE.BoxGeometry(w, h, d, 6, 12, 6);
	const p = g.attributes.position as THREE.BufferAttribute;
	const r = rng(seed);
	const o = [r() * 10, r() * 10];
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
		const n = fbm2(x * 1.3 + o[0] + z, y * 0.9 + o[1]) - 0.5;
		const taper = 1 - (y / h + 0.5) * 0.12;
		// round off the box: pull corners in
		const cx = Math.abs(x) / (w / 2), cz = Math.abs(z) / (d / 2), cy = Math.abs(y) / (h / 2);
		const round = 1 - 0.22 * Math.pow(Math.min(1, cx * cz), 2) - 0.08 * Math.pow(cy, 6);
		p.setXYZ(i, x * taper * round * (1 + n * 0.3), y * (1 - 0.05 * Math.pow(Math.max(cx, cz), 4)), z * taper * round * (1 + n * 0.3));
	}
	g.computeVertexNormals();
	return g;
};
export const Stonehenge: React.FC = () => {
	const stone = usePBR('stone', 0.6);
	const sarsen = useMemo(() => {
		const m = new THREE.MeshStandardMaterial({...stone, color: '#c9c6bc', roughness: 1});
		m.onBeforeCompile = (sh) => {
			sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float l = dot(diffuseColor.rgb, vec3(0.3,0.55,0.15)); diffuseColor.rgb = mix(vec3(l) * vec3(0.95, 0.98, 0.92), diffuseColor.rgb, 0.3); }');
		};
		return m;
	}, [stone]);
	const parts = useMemo(() => {
		const out: {g: THREE.BufferGeometry; pos: number[]; rot: number}[] = [];
		const N = 30, R = 15;
		for (let i = 0; i < N; i++) {
			if (i === 7 || i === 19 || i === 20) continue; // fallen gaps
			const a = (i / N) * Math.PI * 2;
			out.push({g: roughBox(2.1, 4.1, 1.1, i + 1), pos: [Math.cos(a) * R, 2.05, Math.sin(a) * R], rot: -a});
			if (i % 2 === 0 && i !== 6 && i !== 18) {
				const b = ((i + 0.5) / N) * Math.PI * 2;
				out.push({g: roughBox(3.2, 0.8, 1.0, i + 50), pos: [Math.cos(b) * R, 4.5, Math.sin(b) * R], rot: -b});
			}
		}
		[-2, -1, 0, 1, 2].forEach((k, j) => {
			const a = Math.PI * 0.5 + k * 0.55;
			const r = 8 - Math.abs(k) * 0.6;
			const h = 6 + (2 - Math.abs(k)) * 0.8;
			out.push({g: roughBox(2.0, h, 1.2, 100 + j), pos: [Math.cos(a - 0.12) * r, h / 2, Math.sin(a - 0.12) * r], rot: -a});
			out.push({g: roughBox(2.0, h, 1.2, 120 + j), pos: [Math.cos(a + 0.12) * r, h / 2, Math.sin(a + 0.12) * r], rot: -a});
			out.push({g: roughBox(4.2, 1.0, 1.2, 140 + j), pos: [Math.cos(a) * r, h + 0.5, Math.sin(a) * r], rot: -a + Math.PI / 2});
		});
		return out;
	}, []);
	return (
		<>
			{parts.map((p, i) => (
				<mesh key={i} geometry={p.g} position={p.pos as [number, number, number]} rotation={[0, p.rot + Math.PI / 2, 0]}>
					<primitive object={sarsen} attach="material" />
				</mesh>
			))}
		</>
	);
};

/** Grass plain (tundra texture, greener tint). */
export const Grass: React.FC<{tint?: string; size?: number; repeat?: number}> = ({tint = '#9fa77a', size = 600, repeat = 60}) => {
	const pbr = usePBR('tundra', repeat);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(size, size, 160, 160);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), z = p.getZ(i);
			const k = Math.min(1, Math.max(0, (Math.hypot(x, z) - 30) / 60));
			p.setY(i, (fbm2(x * 0.01, z * 0.01) - 0.5) * 14 * k);
		}
		g.computeVertexNormals();
		return g;
	}, [size]);
	return (
		<mesh geometry={geo}>
			<meshStandardMaterial {...pbr} color={tint} roughness={1} />
		</mesh>
	);
};

/** Ziggurat of Ur: three battered mud-brick terraces, a triple stair, and a shrine on top. */
const Frustum: React.FC<{w: number; d: number; h: number; batter?: number; y: number; z?: number; mat: THREE.Material}> = ({w, d, h, batter = 0.86, y, z = 0, mat}) => {
	const geo = useMemo(() => {
		const g = new THREE.CylinderGeometry(batter * Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, false);
		g.rotateY(Math.PI / 4);
		g.computeVertexNormals();
		return g.toNonIndexed();
	}, [batter]);
	useMemo(() => geo.computeVertexNormals(), [geo]);
	return <mesh geometry={geo} material={mat} position={[0, y + h / 2, z]} scale={[w, h, d]} />;
};
const Stair: React.FC<{x: number; w: number; z0: number; z1: number; y1: number; mat: THREE.Material}> = ({x, w, z0, z1, y1, mat}) => {
	const n = Math.round(y1 / 0.45);
	const run = (z0 - z1) / n, rise = y1 / n;
	return (
		<group>
			{new Array(n).fill(0).map((_, i) => (
				<mesh key={i} material={mat} position={[x, ((i + 1) * rise) / 2, z0 - (i + 0.5) * run]} scale={[w, (i + 1) * rise, run]}>
					<boxGeometry args={[1, 1, 1]} />
				</mesh>
			))}
		</group>
	);
};
export const Ziggurat: React.FC = () => {
	const brick = usePBR('brick', [16, 2]);
	const mat = useMemo(() => {
		const m = new THREE.MeshStandardMaterial({...brick, color: '#d7b58e', roughness: 1});
		m.onBeforeCompile = (sh) => {
			sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float l = dot(diffuseColor.rgb, vec3(0.3,0.55,0.15)); diffuseColor.rgb = mix(vec3(l) * vec3(1.15, 0.95, 0.72), diffuseColor.rgb, 0.25); }');
		};
		return m;
	}, [brick]);
	return (
		<group>
			<Frustum w={62} d={43} h={11} y={0} mat={mat} />
			<Frustum w={40} d={28} h={7} y={11} z={-3} mat={mat} />
			<Frustum w={24} d={16} h={5} y={18} z={-5} mat={mat} />
			<Frustum w={10} d={8} h={4} y={23} z={-5} batter={0.97} mat={mat} />
			{/* central stair to the second terrace, two side stairs to the first, built step by step */}
			<Stair x={0} w={7} z0={44} z1={11} y1={18} mat={mat} />
			<Stair x={-13} w={5} z0={46} z1={21.5} y1={11} mat={mat} />
			<Stair x={13} w={5} z0={46} z1={21.5} y1={11} mat={mat} />
		</group>
	);
};

/** One tusk lying half buried in snow. */
export const BuriedTusk: React.FC = () => {
	const g = useMemo(
		() => taperTube([new THREE.Vector3(-1.6, -0.25, 0), new THREE.Vector3(-0.6, 0.05, 0.2), new THREE.Vector3(0.6, 0.22, 0.45), new THREE.Vector3(1.5, 0.12, 0.2), new THREE.Vector3(1.9, -0.15, -0.3)], 0.13, 0.04, 80, 24),
		[],
	);
	return (
		<mesh geometry={g}>
			<meshPhysicalMaterial color="#d8c8a6" roughness={0.5} clearcoat={0.3} />
		</mesh>
	);
};
