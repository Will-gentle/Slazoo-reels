import React, {useMemo} from 'react';
import * as THREE from 'three';
import {NOISE} from './glsl';
import {rng} from './rand';

// ---------------------------------------------------------------- Spacetime grid
export const SpacetimeGrid: React.FC<{depth: number; ripple: number; earth: number[]; earthDepth: number; size?: number; lines?: number}> = ({depth, ripple, earth, earthDepth, size = 70, lines = 90}) => {
	const geo = useMemo(() => {
		const seg = 260, pts: number[] = [];
		for (let i = 0; i <= lines; i++) {
			const c = -size / 2 + (size * i) / lines;
			for (let k = 0; k < seg; k++) {
				const a = -size / 2 + (size * k) / seg, b = -size / 2 + (size * (k + 1)) / seg;
				pts.push(a, 0, c, b, 0, c, c, 0, a, c, 0, b);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		return g;
	}, [size, lines]);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uDepth: {value: 0}, uR: {value: 0}, uE: {value: new THREE.Vector3()}, uED: {value: 0}, uSize: {value: size}},
				vertexShader: `uniform float uDepth; uniform float uR; uniform vec3 uE; uniform float uED; varying float vGlow; varying float vFade; varying float vDepth;
				void main(){ vec3 p = position; float r = length(p.xz);
				float well = -uDepth * 9.0 / (1.0 + r*r*0.06);
				float re = length(p.xz - uE.xz); float ew = -uED * 1.6 / (1.0 + re*re*1.8);
				float rip = exp(-pow((r - uR)/1.1, 2.0)) * step(0.01, uR);
				p.y = well + ew + rip*1.1*sin((r-uR)*2.2);
				vGlow = rip; vDepth = -p.y; vFade = 1.0 - smoothstep(18.0, 34.0, r);
				gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
				fragmentShader: `varying float vGlow; varying float vFade; varying float vDepth;
				void main(){ vec3 base = vec3(0.16,0.42,0.95)*0.55 + vec3(0.5,0.25,0.9)*clamp(vDepth*0.06,0.0,0.4);
				vec3 c = base + vec3(0.6,0.85,1.6)*vGlow*1.8; gl_FragColor = vec4(c*vFade, 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[size],
	);
	mat.uniforms.uDepth.value = depth; mat.uniforms.uR.value = ripple; mat.uniforms.uE.value.set(earth[0], earth[1], earth[2]); mat.uniforms.uED.value = earthDepth;
	return <lineSegments geometry={geo} material={mat} frustumCulled={false} />;
};

// Gold ring lying on the grid: the light front, travelling with the gravity ripple
export const Ring: React.FC<{r: number; y?: number; color?: number[]; width?: number; intensity?: number}> = ({r, y = 0.05, color = [1.6, 1.15, 0.6], width = 0.08, intensity = 1}) => {
	const mat = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}), []);
	mat.color.setRGB(color[0] * intensity, color[1] * intensity, color[2] * intensity);
	if (r <= 0.05) return null;
	return (
		<mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
			<ringGeometry args={[Math.max(0, r - width), r + width, 256]} />
		</mesh>
	);
};

// ---------------------------------------------------------------- Frozen surface at night
export const IcePlain: React.FC<{t: number}> = ({t}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTime: {value: 0}},
				vertexShader: NOISE + `varying vec3 vW; varying float vH; varying vec3 vNrm;
				float H(vec2 q){ return fbm(vec3(q*0.035, 0.0))*2.2 + snoise(vec3(q*0.22,1.0))*0.18; }
				void main(){ vec3 p = position; float h = H(p.xy); p.z += h; vH = h;
				float e = 0.4; vec3 n = normalize(vec3(-(H(p.xy+vec2(e,0.0))-h)/e, -(H(p.xy+vec2(0.0,e))-h)/e, 1.0));
				vNrm = normalize(mat3(modelMatrix)*n);
				vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + `varying vec3 vW; varying float vH; varying vec3 vNrm; uniform float uTime;
				void main(){ vec3 n = normalize(vNrm + 0.06*vec3(snoise(vW*1.7), 0.0, snoise(vW*1.9+3.0)));
				vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
				vec3 L = normalize(vec3(-0.4, 0.35, -0.8));
				vec3 base = vec3(0.55,0.66,0.82);
				float diff = max(dot(n, L), 0.0)*0.14 + 0.03;
				float glint = pow(max(snoise(vW*3.2), 0.0), 18.0) * 3.0 * smoothstep(60.0, 5.0, dist);
				float fres = pow(1.0 - max(dot(n,V),0.0), 4.0)*0.12;
				vec3 c = base*diff + vec3(0.6,0.75,1.0)*(glint + fres);
				c = mix(c, vec3(0.03,0.045,0.08), smoothstep(30.0, 170.0, dist));
				gl_FragColor = vec4(c, 1.0); }`,
				extensions: {derivatives: true} as never,
			}),
		[],
	);
	mat.uniforms.uTime.value = t;
	return (
		<mesh material={mat} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[500, 500, 420, 420]} />
		</mesh>
	);
};

// ---------------------------------------------------------------- Under the ice
export const IceCeiling: React.FC<{t: number}> = ({t}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTime: {value: 0}},
				vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + `varying vec3 vW; uniform float uTime;
				// cellular cracks
				vec2 hash2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
				float cells(vec2 x){ vec2 n = floor(x), f = fract(x); float m1 = 8.0, m2 = 8.0;
				  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = vec2(i,j); vec2 o = hash2(n+g); vec2 r = g+o-f; float d = dot(r,r); if(d<m1){m2=m1;m1=d;} else if(d<m2){m2=d;} }
				  return sqrt(m2)-sqrt(m1); }
				void main(){ float dist = length(cameraPosition - vW);
				float c = cells(vW.xz*0.18 + fbm(vec3(vW.xz*0.05, 0.0))*0.6);
				float crack = 1.0 - smoothstep(0.0, 0.06, c);
				float lum = 0.05 + 0.09*fbm(vec3(vW.xz*0.08, 2.0)) + crack*0.35;
				vec3 col = vec3(0.35,0.62,0.85)*lum;
				col = mix(col, vec3(0.004,0.02,0.04), 1.0 - exp(-dist*0.035));
				gl_FragColor = vec4(col, 1.0); }`,
				side: THREE.DoubleSide,
			}),
		[],
	);
	mat.uniforms.uTime.value = t;
	return (
		<mesh material={mat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
			<planeGeometry args={[600, 600, 1, 1]} />
		</mesh>
	);
};

// Drifting particles in water ("marine snow") or glowing specks; field is centred on the camera
export const Particles: React.FC<{t: number; center: THREE.Vector3; count?: number; spread?: number; color?: number[]; size?: number; drift?: number; seed?: number; twinkle?: number}> = ({t, center, count = 2500, spread = 30, color = [0.5, 0.7, 0.9], size = 3, drift = -0.25, seed = 5, twinkle = 0}) => {
	const geo = useMemo(() => {
		const r = rng(seed), p = new Float32Array(count * 3), ph = new Float32Array(count);
		for (let i = 0; i < count; i++) { p.set([(r() - 0.5) * spread, (r() - 0.5) * spread, (r() - 0.5) * spread], i * 3); ph[i] = r() * 50; }
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(p, 3));
		g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
		return g;
	}, [count, spread, seed]);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uC: {value: new THREE.Vector3()}, uS: {value: 30}, uCol: {value: new THREE.Vector3()}, uSize: {value: 3}, uDrift: {value: 0}, uTw: {value: 0}},
				vertexShader: `attribute float phase; uniform float uT; uniform vec3 uC; uniform float uS; uniform float uSize; uniform float uDrift; uniform float uTw; varying float vA;
				void main(){ vec3 p = position + vec3(sin(uT*0.3+phase)*0.4, uT*uDrift, cos(uT*0.25+phase)*0.4);
				p = mod(p - uC + uS*0.5, uS) - uS*0.5 + uC;
				vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
				float d = -mv.z; vA = smoothstep(uS*0.5, uS*0.15, d) * mix(1.0, 0.5+0.5*sin(uT*3.0+phase*7.0), uTw);
				gl_PointSize = uSize * 30.0 / max(d, 1.0); }`,
				fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord-0.5)*2.0; gl_FragColor = vec4(uCol*exp(-r*r*3.0)*vA, 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[],
	);
	const u = mat.uniforms;
	u.uT.value = t; u.uC.value.copy(center); u.uS.value = spread; u.uCol.value.set(color[0], color[1], color[2]); u.uSize.value = size; u.uDrift.value = drift; u.uTw.value = twinkle;
	return <points geometry={geo} material={mat} frustumCulled={false} />;
};

// ---------------------------------------------------------------- Hydrothermal vent
const deepFog = `
vec3 deepFog(vec3 col, float dist){ return mix(col, vec3(0.002,0.012,0.022), 1.0 - exp(-dist*0.085)); }
vec3 ventGlow(vec3 w, vec3 n, vec3 vent){ vec3 d = vent - w; float r = length(d); return vec3(1.0,0.38,0.08) * (max(dot(n, d/r), 0.0)*0.85 + 0.15) * 4.2 / (1.0 + r*r*0.3); }
// documentary ROV lamp: light from the camera, falling off with distance
vec3 rov(vec3 w, vec3 n){ vec3 d = cameraPosition - w; float r = length(d); return vec3(0.55,0.75,0.9) * max(dot(n, d/r), 0.0) * 0.75 / (1.0 + r*r*0.015); }
`;
export const VENT = new THREE.Vector3(0, 5.6, 0);

export const Seafloor: React.FC = () => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uVent: {value: VENT}},
				vertexShader: NOISE + `varying vec3 vW; void main(){ vec3 p = position; float r = length(p.xy);
				p.z += fbm(vec3(p.xy*0.12, 3.0))*1.6 + snoise(vec3(p.xy*0.9, 1.0))*0.12 + 1.2*exp(-r*r*0.04);
				vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + deepFog + `varying vec3 vW; uniform vec3 uVent;
				void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
				float m = fbm(vW*0.6); vec3 rock = mix(vec3(0.05,0.045,0.04), vec3(0.16,0.13,0.1), smoothstep(-0.4,0.5,m));
				rock = mix(rock, vec3(0.55,0.42,0.2), smoothstep(0.35, 0.6, snoise(vW*1.3))*0.25);
				vec3 col = rock * (ventGlow(vW, n, uVent) + rov(vW, n) + vec3(0.03,0.06,0.09));
				gl_FragColor = vec4(deepFog(col, length(cameraPosition - vW)), 1.0); }`,
				extensions: {derivatives: true} as never,
			}),
		[],
	);
	return (
		<mesh material={mat} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[160, 160, 260, 260]} />
		</mesh>
	);
};

export const Chimney: React.FC<{t: number}> = ({t}) => {
	const geo = useMemo(() => {
		const pts: THREE.Vector2[] = [];
		const r = rng(9);
		for (let i = 0; i <= 40; i++) {
			const y = (i / 40) * 5.6;
			const base = 1.9 - (i / 40) * 1.35 + Math.sin(i * 0.9) * 0.08 + (r() - 0.5) * 0.18;
			pts.push(new THREE.Vector2(Math.max(0.35, base), y));
		}
		pts.push(new THREE.Vector2(0.3, 5.6));
		return new THREE.LatheGeometry(pts, 96);
	}, []);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uVent: {value: VENT}, uT: {value: 0}},
				vertexShader: NOISE + `varying vec3 vW; varying vec3 vL; void main(){ vec3 p = position; vL = p;
				p += normal * (fbm(p*1.4)*0.35 + snoise(p*5.0)*0.06);
				vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + deepFog + `varying vec3 vW; varying vec3 vL; uniform vec3 uVent; uniform float uT;
				void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
				float m = fbm(vL*2.0);
				vec3 rock = mix(vec3(0.03,0.028,0.026), vec3(0.12,0.1,0.085), smoothstep(-0.3,0.6,m));
				rock = mix(rock, vec3(0.45,0.3,0.12), smoothstep(0.45,0.7, snoise(vL*3.0))*0.35);
				float hot = smoothstep(0.55, 0.75, snoise(vL*2.6 + vec3(0.0, uT*0.05, 0.0))) * smoothstep(1.5, 5.4, vL.y);
				vec3 col = rock*(ventGlow(vW, n, uVent)*0.8 + rov(vW, n) + vec3(0.03,0.06,0.09)) + vec3(1.0,0.35,0.05)*hot*2.6;
				gl_FragColor = vec4(deepFog(col, length(cameraPosition - vW)), 1.0); }`,
				extensions: {derivatives: true} as never,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	return <mesh geometry={geo} material={mat} />;
};

export const Plume: React.FC<{t: number}> = ({t}) => {
	const count = 2200;
	const geo = useMemo(() => {
		const r = rng(21), p = new Float32Array(count * 3), ph = new Float32Array(count);
		for (let i = 0; i < count; i++) { p.set([r(), r(), r()], i * 3); ph[i] = r(); }
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(p, 3));
		g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
		return g;
	}, []);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uV: {value: VENT}},
				vertexShader: NOISE + `attribute float phase; uniform float uT; uniform vec3 uV; varying float vLife; varying float vHot;
				void main(){ float life = fract(phase + uT*0.16); vLife = life;
				float h = life*14.0; float spread = 0.25 + life*2.6;
				vec3 jitter = vec3(snoise(vec3(phase*40.0, uT*0.4, 0.0)), 0.0, snoise(vec3(0.0, uT*0.4, phase*40.0)));
				vec3 p = uV + vec3((position.x-0.5)*spread, h, (position.z-0.5)*spread) + jitter*spread*0.6;
				vHot = 1.0 - smoothstep(0.0, 0.18, life);
				vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
				gl_PointSize = (40.0 + life*260.0) / max(-mv.z, 1.0) * 6.0; }`,
				fragmentShader: `varying float vLife; varying float vHot; void main(){ float r = length(gl_PointCoord-0.5)*2.0; float a = exp(-r*r*2.5) * (1.0 - vLife) * 0.12;
				vec3 c = mix(vec3(0.05,0.05,0.06), vec3(1.4,0.5,0.12), vHot);
				gl_FragColor = vec4(c, a); }`,
				transparent: true, depthWrite: false,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	return <points geometry={geo} material={mat} frustumCulled={false} />;
};

// Tube worms: bent white tubes with feathery red plumes, swaying (all frame-driven)
export const Worms: React.FC<{t: number; center: number[]; n?: number; seed?: number}> = ({t, center, n = 46, seed = 33}) => {
	const worms = useMemo(() => {
		const r = rng(seed);
		return new Array(n).fill(0).map(() => {
			const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 2.6;
			return {x: Math.cos(a) * d, z: Math.sin(a) * d, h: 0.5 + r() * 1.1, ph: r() * 6.28, lx: (r() - 0.5) * 0.5, lz: (r() - 0.5) * 0.5, w: 0.028 + r() * 0.025};
		});
	}, [n, seed]);
	const mats = useMemo(
		() =>
			worms.map(() => {
				const tube = new THREE.ShaderMaterial({
					uniforms: {uVent: {value: VENT}, uBend: {value: new THREE.Vector2()}, uH: {value: 1}},
					vertexShader: `uniform vec2 uBend; uniform float uH; varying vec3 vW; varying vec3 vN; varying float vY;
					void main(){ vec3 p = position; float k = (p.y + uH*0.5)/uH; vY = k; p.xz += uBend * k*k * uH;
					vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
					fragmentShader: deepFog + `varying vec3 vW; varying vec3 vN; varying float vY; uniform vec3 uVent;
					void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
					vec3 base = mix(vec3(0.55,0.5,0.42), vec3(0.92,0.9,0.85), smoothstep(0.0, 0.5, vY));
					float rings = 0.9 + 0.1*sin(vY*120.0);
					vec3 c = base*rings*(ventGlow(vW, n, uVent) + rov(vW, n) + vec3(0.04,0.07,0.1));
					c += vec3(0.25,0.4,0.5)*pow(1.0 - max(dot(n,V),0.0), 3.0)*0.35;
					gl_FragColor = vec4(deepFog(c, length(cameraPosition - vW)), 1.0); }`,
				});
				const plume = new THREE.ShaderMaterial({
					uniforms: {uVent: {value: VENT}, uT: {value: 0}},
					vertexShader: NOISE + `uniform float uT; varying vec3 vW; varying vec3 vN; varying float vF;
					void main(){ vec3 p = position; float f = snoise(vec3(normal*5.0) + vec3(0.0, uT*0.6, 0.0)); vF = f;
					p += normal * (0.16*f + 0.1*snoise(normal*16.0)); vN = normalize(mat3(modelMatrix)*normal);
					vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
					fragmentShader: deepFog + `varying vec3 vW; varying vec3 vN; varying float vF; uniform vec3 uVent;
					void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
					vec3 c = mix(vec3(0.55,0.02,0.03), vec3(1.0,0.12,0.1), smoothstep(-0.3,0.6,vF)) * (ventGlow(vW, n, uVent)*1.1 + rov(vW, n) + vec3(0.06,0.03,0.04));
					c += vec3(1.0,0.2,0.15)*pow(1.0 - max(dot(n,V),0.0), 2.0)*0.25;
					gl_FragColor = vec4(deepFog(c, length(cameraPosition - vW)), 1.0); }`,
				});
				return {tube, plume};
			}),
		[worms],
	);
	return (
		<group position={[center[0], center[1], center[2]]}>
			{worms.map((w, i) => {
				const bx = w.lx + Math.sin(t * 1.2 + w.ph) * 0.08, bz = w.lz + Math.cos(t * 0.9 + w.ph) * 0.06;
				mats[i].tube.uniforms.uBend.value.set(bx, bz);
				mats[i].tube.uniforms.uH.value = w.h;
				mats[i].plume.uniforms.uT.value = t + w.ph;
				return (
					<group key={i} position={[w.x, 0, w.z]}>
						<mesh material={mats[i].tube} position={[0, w.h / 2, 0]}>
							<cylinderGeometry args={[w.w * 0.85, w.w * 1.15, w.h, 18, 24, true]} />
						</mesh>
						<mesh material={mats[i].plume} position={[bx * w.h, w.h + w.w * 2.4, bz * w.h]} scale={[w.w * 1.7, w.w * 3.6, w.w * 1.7]}>
							<sphereGeometry args={[1, 40, 32]} />
						</mesh>
					</group>
				);
			})}
		</group>
	);
};
