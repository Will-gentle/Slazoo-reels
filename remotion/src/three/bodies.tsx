import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {NOISE} from './glsl';
import {rng} from './rand';

export const useTex = (name: string, srgb = true) => {
	const t = useLoader(THREE.TextureLoader, staticFile(`assets/${name}`));
	t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
	t.anisotropy = 8;
	t.wrapS = THREE.RepeatWrapping;
	return t;
};

const v3 = (a: number[]) => new THREE.Vector3(...a);
function billboard(this: THREE.Object3D, _r: unknown, _s: unknown, cam: THREE.Camera) {
	this.quaternion.copy(cam.quaternion);
	this.updateMatrixWorld();
}

// ---------------------------------------------------------------- Stars
export const Stars: React.FC<{t: number; count?: number; radius?: number; brightness?: number; seed?: number}> = ({t, count = 9000, radius = 900, brightness = 1, seed = 3}) => {
	const geo = useMemo(() => {
		const r = rng(seed);
		const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count), ph = new Float32Array(count);
		// a tilted galactic band gets 40% of the stars
		const band = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0.3, 0.5));
		for (let i = 0; i < count; i++) {
			let x: number, y: number, z: number;
			if (i < count * 0.4) {
				const a = r() * Math.PI * 2, h = (r() + r() + r() - 1.5) * 0.18;
				const p = new THREE.Vector3(Math.cos(a), h, Math.sin(a)).normalize().applyQuaternion(band);
				x = p.x; y = p.y; z = p.z;
			} else {
				const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
				x = s * Math.cos(a); y = u; z = s * Math.sin(a);
			}
			pos.set([x * radius, y * radius, z * radius], i * 3);
			const m = Math.pow(r(), 9); // few bright, many faint
			size[i] = 1.2 + m * 7;
			const k = r();
			const c = k < 0.12 ? [1, 0.78, 0.55] : k < 0.3 ? [0.7, 0.82, 1] : [1, 0.97, 0.93];
			const b = 0.35 + m * 2.5 + (i < count * 0.4 ? 0.15 : 0);
			col.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
			ph[i] = r() * 100;
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		g.setAttribute('size', new THREE.BufferAttribute(size, 1));
		g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
		return g;
	}, [count, radius, seed]);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTime: {value: 0}, uB: {value: 1}},
				vertexShader: `attribute float size; attribute float phase; attribute vec3 color; varying vec3 vC; uniform float uTime; uniform float uB;
				void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
				float tw = 0.75+0.25*sin(uTime*2.3+phase)*sin(uTime*1.7+phase*1.3); vC = color*tw*uB; gl_PointSize = size; }`,
				fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d)*2.0; float a = exp(-r*r*4.0); gl_FragColor = vec4(vC*a, 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[],
	);
	mat.uniforms.uTime.value = t;
	mat.uniforms.uB.value = brightness;
	return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-10} />;
};

// ------------------------------------------------- Star streaks (motion blur at speed)
export const StarStreaks: React.FC<{camPos: THREE.Vector3; vel: THREE.Vector3; len: number; count?: number; opacity?: number}> = ({camPos, vel, len, count = 2500, opacity = 1}) => {
	const geo = useMemo(() => {
		const r = rng(11);
		const p = new Float32Array(count * 6), e = new Float32Array(count * 2), b = new Float32Array(count * 2);
		for (let i = 0; i < count; i++) {
			const x = (r() - 0.5) * 120, y = (r() - 0.5) * 120, z = (r() - 0.5) * 120, br = 0.2 + Math.pow(r(), 6) * 2;
			p.set([x, y, z, x, y, z], i * 6); e.set([0, 1], i * 2); b.set([br, br], i * 2);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(p, 3));
		g.setAttribute('endp', new THREE.BufferAttribute(e, 1));
		g.setAttribute('bright', new THREE.BufferAttribute(b, 1));
		return g;
	}, [count]);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uCam: {value: new THREE.Vector3()}, uVel: {value: new THREE.Vector3()}, uLen: {value: 1}, uO: {value: 1}},
				vertexShader: `attribute float endp; attribute float bright; uniform vec3 uCam; uniform vec3 uVel; uniform float uLen; varying float vA;
				void main(){ vec3 p = mod(position - uCam + 60.0, 120.0) - 60.0 + uCam; p -= uVel*uLen*endp; vA = bright*(1.0-endp);
				gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
				fragmentShader: `varying float vA; uniform float uO; void main(){ gl_FragColor = vec4(vec3(0.85,0.9,1.0)*vA*uO, 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[],
	);
	mat.uniforms.uCam.value.copy(camPos);
	mat.uniforms.uVel.value.copy(vel);
	mat.uniforms.uLen.value = len;
	mat.uniforms.uO.value = opacity;
	return <lineSegments geometry={geo} material={mat} frustumCulled={false} />;
};

// ---------------------------------------------------------------- Sun
export const Sun: React.FC<{t: number; radius: number; position: number[]; scale?: number; bright?: number}> = ({t, radius, position, scale = 1, bright = 1}) => {
	const surf = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTime: {value: 0}, uB: {value: 1}},
				vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + `varying vec3 vP; varying vec3 vN; varying vec3 vW; uniform float uTime; uniform float uB;
				void main(){ vec3 p = normalize(vP);
				float big = fbm(p*2.2 + vec3(0.0,0.0,uTime*0.05));
				float gran = snoise(p*38.0 + vec3(uTime*0.25));
				float spots = smoothstep(0.62, 0.72, fbm(p*3.1 + 7.0));
				vec3 c = mix(vec3(1.0,0.32,0.04), vec3(1.0,0.78,0.38), smoothstep(-0.5,0.6,big + gran*0.25));
				c = mix(c, vec3(0.35,0.08,0.0), spots*0.8);
				float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
				c *= 0.35 + 0.75*pow(mu, 0.45);
				gl_FragColor = vec4(c*uB*3.2, 1.0); }`,
			}),
		[],
	);
	const corona = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTime: {value: 0}, uB: {value: 1}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: NOISE + `varying vec2 vUv; uniform float uTime; uniform float uB;
				void main(){ vec2 d = vUv-0.5; float r = length(d)*2.0; float a = atan(d.y,d.x);
				float rays = fbm(vec3(cos(a)*2.5, sin(a)*2.5, uTime*0.08 + r*0.6))*0.5+0.5;
				float g = exp(-max(r-0.12,0.0)*9.0)*1.6 + exp(-max(r-0.12,0.0)*3.2)*0.55*rays + exp(-r*1.6)*0.12;
				g *= smoothstep(1.0, 0.6, r);
				gl_FragColor = vec4(vec3(1.0,0.62,0.28)*g*uB, 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[],
	);
	surf.uniforms.uTime.value = t; surf.uniforms.uB.value = bright;
	corona.uniforms.uTime.value = t; corona.uniforms.uB.value = bright * Math.min(1, scale * 3);
	if (scale <= 0.001) return null;
	return (
		<group position={v3(position)}>
			<mesh material={surf} scale={radius * scale}>
				<sphereGeometry args={[1, 96, 96]} />
			</mesh>
			<mesh material={corona} scale={radius * 8 * Math.max(scale, 0.25)} onBeforeRender={billboard as never} renderOrder={2}>
				<planeGeometry args={[1, 1]} />
			</mesh>
		</group>
	);
};

// Flash + expanding ring when the Sun vanishes (camera-facing sprite)
export const Flash: React.FC<{p: number; position: number[]; size: number}> = ({p, position, size}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uP: {value: 0}},
				vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: `varying vec2 vUv; uniform float uP; void main(){ float r = length(vUv-0.5)*2.0;
				float core = exp(-r*r*30.0)*(1.0-smoothstep(0.0,0.35,uP))*12.0;
				float ring = exp(-pow((r-uP*0.95)/0.025,2.0))*(1.0-uP)*3.0;
				float haze = exp(-r*3.0)*(1.0-smoothstep(0.0,0.6,uP))*1.5;
				gl_FragColor = vec4(vec3(1.0,0.85,0.65)*(core+ring+haze)*smoothstep(1.0, 0.75, r), 1.0); }`,
				blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
			}),
		[],
	);
	mat.uniforms.uP.value = p;
	if (p <= 0 || p >= 1) return null;
	return (
		<mesh material={mat} position={v3(position)} scale={size} onBeforeRender={billboard as never} renderOrder={3}>
			<planeGeometry args={[1, 1]} />
		</mesh>
	);
};

// ---------------------------------------------------------------- Earth
export type EarthLook = {sunDir: THREE.Vector3; lit: number; city: number; frost: number; spin: number; t: number; atmo?: number};
export const Earth: React.FC<EarthLook & {radius: number; position?: number[]; tilt?: number; spec?: number}> = ({radius, position = [0, 0, 0], tilt = 0.41, sunDir, lit, city, frost, spin, t, atmo = 1, spec = 1.4}) => {
	const day = useTex('earth_day.jpg');
	const night = useTex('earth_night.jpg');
	const clouds = useTex('earth_clouds.jpg', false);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uDay: {value: null}, uNight: {value: null}, uClouds: {value: null}, uSun: {value: new THREE.Vector3()}, uLit: {value: 1}, uCity: {value: 1}, uFrost: {value: 0}, uTime: {value: 0}, uSpec: {value: 1.4}},
				vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vL;
				void main(){ vUv = uv; vL = normal; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: NOISE + `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vL;
				uniform sampler2D uDay; uniform sampler2D uNight; uniform sampler2D uClouds; uniform vec3 uSun; uniform float uLit; uniform float uCity; uniform float uFrost; uniform float uTime; uniform float uSpec;
				void main(){
				  vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
				  float d = dot(n, uSun);
				  float day = smoothstep(-0.1, 0.25, d) * uLit;
				  vec3 dc = texture2D(uDay, vUv).rgb;
				  float ocean = smoothstep(0.015, 0.08, dc.b - max(dc.r, dc.g));
				  float cl = texture2D(uClouds, vUv + vec2(uTime*0.0015, 0.0)).r;
				  cl = smoothstep(0.15, 0.85, cl);
				  vec3 col = dc * (0.08 + 1.35*max(d,0.0)) * day;
				  vec3 H = normalize(uSun + V);
				  col += vec3(1.0,0.92,0.8) * pow(max(dot(n,H),0.0), 70.0) * ocean * day * uLit * uSpec * (1.0-cl);
				  col = mix(col, vec3(1.0) * (0.06 + 1.25*max(d,0.0)) * day, cl*0.88);
				  vec3 nl = texture2D(uNight, vUv).rgb;
				  float cityMask = (1.0 - smoothstep(0.0, 0.2, d*uLit + (1.0-uLit)*-1.0)) ;
				  col += pow(nl, vec3(1.6)) * vec3(1.0,0.72,0.42) * 3.2 * uCity * (1.0 - day) * (1.0 - cl*0.75);
				  // frost creeping from the poles
				  vec3 L = normalize(vL);
				  float edge = abs(L.y)*0.85 + 0.28*fbm(L*3.5) + 0.06*snoise(L*20.0);
				  float fm = smoothstep(1.05 - uFrost*1.9, 1.12 - uFrost*1.9, edge);
				  float relief = dot(dc, vec3(0.3,0.5,0.2)); float tex = 0.75 + 0.5*fbm(L*18.0)*0.5 + relief*0.6;
				  vec3 ice = vec3(0.80,0.88,0.97) * tex * (0.035 + 1.1*max(d,0.0)*day) + vec3(0.015,0.025,0.045);
				  ice += vec3(0.9,0.95,1.0)*pow(max(dot(n,H),0.0),30.0)*day*0.35;
				  col = mix(col, ice, fm);
				  col *= 1.0 - fm*0.0;
				  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
				  col += vec3(0.28,0.52,1.0) * fres * (0.04 + 1.1*smoothstep(-0.3, 0.6, d)*uLit) * (1.0 - fm*0.6);
				  gl_FragColor = vec4(col, 1.0);
				}`,
			}),
		[],
	);
	const atmoMat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uSun: {value: new THREE.Vector3()}, uLit: {value: 1}, uA: {value: 1}},
				vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: `varying vec3 vN; varying vec3 vW; uniform vec3 uSun; uniform float uLit; uniform float uA;
				void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
				float f = pow(1.0 - abs(dot(n, V)), 5.0);
				float sd = dot(n, uSun);
				float s = smoothstep(-0.45, 0.35, sd);
				vec3 c = mix(vec3(1.0,0.5,0.25), vec3(0.32,0.58,1.0), smoothstep(-0.25, 0.35, sd));
				gl_FragColor = vec4(c * f * s * uLit * 2.2 * uA, 1.0); }`,
				blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false, transparent: true,
			}),
		[],
	);
	mat.uniforms.uDay.value = day; mat.uniforms.uNight.value = night; mat.uniforms.uClouds.value = clouds;
	mat.uniforms.uSun.value.copy(sunDir).normalize(); mat.uniforms.uLit.value = lit; mat.uniforms.uCity.value = city;
	mat.uniforms.uFrost.value = frost; mat.uniforms.uTime.value = t; mat.uniforms.uSpec.value = spec;
	atmoMat.uniforms.uSun.value.copy(sunDir).normalize(); atmoMat.uniforms.uLit.value = lit; atmoMat.uniforms.uA.value = atmo * (1 - frost * 0.7);
	return (
		<group position={v3(position)} rotation={[0, 0, tilt]}>
			<mesh material={mat} scale={radius} rotation={[0, spin, 0]}>
				<sphereGeometry args={[1, 128, 128]} />
			</mesh>
			<mesh material={atmoMat} scale={radius * 1.022}>
				<sphereGeometry args={[1, 96, 96]} />
			</mesh>
		</group>
	);
};

// ---------------------------------------------------------------- Moon
export const Moon: React.FC<{radius: number; position: number[]; sunDir: THREE.Vector3; lit: number; spin?: number}> = ({radius, position, sunDir, lit, spin = 0}) => {
	const tex = useTex('moon.jpg');
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uTex: {value: null}, uSun: {value: new THREE.Vector3()}, uLit: {value: 1}},
				vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform sampler2D uTex; uniform vec3 uSun; uniform float uLit;
				void main(){ vec3 c = texture2D(uTex, vUv).rgb; float d = max(dot(normalize(vN), uSun), 0.0);
				vec3 col = c * (pow(d, 0.8)*1.5*uLit + 0.012); gl_FragColor = vec4(col, 1.0); }`,
			}),
		[],
	);
	mat.uniforms.uTex.value = tex; mat.uniforms.uSun.value.copy(sunDir).normalize(); mat.uniforms.uLit.value = lit;
	return (
		<mesh material={mat} position={v3(position)} scale={radius} rotation={[0, spin, 0]}>
			<sphereGeometry args={[1, 96, 96]} />
		</mesh>
	);
};

// ------------------------------------------------- The last sunlight: an expanding shell
export const LightShell: React.FC<{center: number[]; r: number; intensity?: number; color?: number[]}> = ({center, r, intensity = 1, color = [1, 0.88, 0.66]}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uI: {value: 1}, uC: {value: new THREE.Color()}},
				vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
				fragmentShader: `varying vec3 vN; varying vec3 vW; uniform float uI; uniform vec3 uC;
				void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
				float a = pow(f, 10.0)*2.4 + pow(f, 3.0)*0.06; gl_FragColor = vec4(uC*a*uI, 1.0); }`,
				blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, transparent: true,
			}),
		[],
	);
	mat.uniforms.uI.value = intensity; mat.uniforms.uC.value.setRGB(color[0], color[1], color[2]);
	if (r <= 0.01) return null;
	return (
		<mesh material={mat} position={v3(center)} scale={r}>
			<sphereGeometry args={[1, 160, 160]} />
		</mesh>
	);
};
