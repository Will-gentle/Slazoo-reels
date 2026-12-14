/**
 * Reel 056 (illustrated family): ink-and-paint 3D. Toon-shaded objects with inked outlines,
 * hand-painted canvas textures and painted backdrops, arranged in depth so the camera gets
 * real parallax. Everything is driven by the Remotion frame (no useFrame).
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {NOISE} from '../../three/glsl';
import {rng} from '../../three/rand';

export const INK = '#140a1e';
export const PAL = {space: '#0b0820', violet: '#3b1d6e', teal: '#1b6f8a', cream: '#f3e6cf', coffee: '#4a2410', steel: '#c9d2dc', panel: '#22336b', warm: '#ff9a3c'};

/** Ironbow thermal palette: 0 = cold black/indigo, 1 = white hot. */
const IRON = ['#07051a', '#2a0a5e', '#7a0f8a', '#c92a4f', '#f0651d', '#ffb21a', '#fff1a8', '#ffffff'].map((c) => new THREE.Color(c));
export const heatColor = (h: number) => {
	const x = Math.min(0.9999, Math.max(0, h)) * (IRON.length - 1);
	const i = Math.floor(x);
	return IRON[i].clone().lerp(IRON[i + 1], x - i);
};
const IRON_GLSL = `
vec3 iron(float h){ h=clamp(h,0.0,1.0)*7.0;
 vec3 c[8]; c[0]=vec3(0.027,0.02,0.1); c[1]=vec3(0.165,0.04,0.37); c[2]=vec3(0.48,0.06,0.54); c[3]=vec3(0.79,0.165,0.31);
 c[4]=vec3(0.94,0.4,0.11); c[5]=vec3(1.0,0.7,0.1); c[6]=vec3(1.0,0.945,0.66); c[7]=vec3(1.0);
 int i=int(floor(h)); float f=h-floor(h); vec3 a=c[0], b=c[1];
 for(int k=0;k<7;k++){ if(k==i){ a=c[k]; b=c[k+1]; } }
 return mix(a,b,f); }`;

/** Three-step toon ramp. */
const useRamp = () =>
	useMemo(() => {
		const d = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
		const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
		t.minFilter = t.magFilter = THREE.NearestFilter;
		t.needsUpdate = true;
		return t;
	}, []);

const outlineMat = (w: number, color: string) =>
	new THREE.ShaderMaterial({
		uniforms: {uW: {value: w}, uC: {value: new THREE.Color(color)}},
		vertexShader: `uniform float uW; void main(){ vec3 p = position + normal*uW; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
		fragmentShader: `uniform vec3 uC; void main(){ gl_FragColor = vec4(uC,1.0); }`,
		side: THREE.BackSide,
	});

/** A toon-shaded mesh with an inked outline. heat (0..1) overrides colour with the thermal palette and makes it glow. */
export const Ink: React.FC<{
	geo: THREE.BufferGeometry;
	color?: string;
	map?: THREE.Texture;
	heat?: number;
	glow?: number;
	emissive?: string;
	emissiveMap?: THREE.Texture;
	line?: number;
	lineColor?: string;
	position?: number[];
	rotation?: number[];
	scale?: number | number[];
	opacity?: number;
	side?: THREE.Side;
}> = ({geo, color = '#ffffff', map, heat, glow = 0, emissive, emissiveMap, line = 0.012, lineColor = INK, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, opacity = 1, side = THREE.FrontSide}) => {
	const ramp = useRamp();
	const om = useMemo(() => outlineMat(line, lineColor), [line, lineColor]);
	const hot = heat !== undefined;
	const col = hot ? heatColor(heat!) : new THREE.Color(color);
	const em = hot ? heatColor(heat!).multiplyScalar(0.25 + 1.6 * heat! * heat!) : emissive ? new THREE.Color(emissive).multiplyScalar(glow) : new THREE.Color(0, 0, 0);
	const s = (Array.isArray(scale) ? scale : [scale, scale, scale]) as [number, number, number];
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={s}>
			{hot ? (
				<mesh geometry={geo}>
					{/* thermal-camera look: flat false colour, keeps the painted detail */}
					<meshBasicMaterial color={heatColor(heat!).multiplyScalar(0.55 + 0.9 * heat!)} map={map ?? null} toneMapped={false} side={side} />
				</mesh>
			) : (
				<mesh geometry={geo}>
					<meshToonMaterial color={col} map={map ?? null} gradientMap={ramp} emissive={em} emissiveMap={emissiveMap ?? null} transparent={opacity < 1} opacity={opacity} side={side} />
				</mesh>
			)}
			{line > 0 && opacity > 0.5 && <mesh geometry={geo} material={om} />}
		</group>
	);
};

export const rbox = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, r);

/** Painted canvas texture. */
export const usePaint = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 1024, h = 1024, key = '') =>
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
	}, [key, w, h]);

/** Brush-like noise strokes over a canvas (paper/gouache feel). */
export const brush = (c: CanvasRenderingContext2D, w: number, h: number, seed: number, n = 900, alpha = 0.06, light = true) => {
	const r = rng(seed);
	for (let i = 0; i < n; i++) {
		c.save();
		c.translate(r() * w, r() * h);
		c.rotate((r() - 0.5) * 0.6);
		c.fillStyle = light ? `rgba(255,250,240,${r() * alpha})` : `rgba(10,5,20,${r() * alpha})`;
		c.fillRect(0, 0, 30 + r() * 140, 2 + r() * 7);
		c.restore();
	}
};

// ------------------------------------------------------------------ Painted space backdrop
/** Huge inverted sphere with a posterised gouache nebula and painted stars. */
export const PaintedSpace: React.FC<{t: number; a?: string; b?: string; c?: string; seed?: number; stars?: number; heat?: number}> = ({t, a = '#0a0722', b = '#3b1d6e', c = '#1b6f8a', seed = 1, stars = 1, heat = 0}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uA: {value: new THREE.Color()}, uB: {value: new THREE.Color()}, uC: {value: new THREE.Color()}, uSeed: {value: 0}, uT: {value: 0}, uStars: {value: 1}, uHeat: {value: 0}},
				vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: `${NOISE} ${IRON_GLSL}
				uniform vec3 uA,uB,uC; uniform float uSeed,uT,uStars,uHeat; varying vec3 vD;
				float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
				void main(){
				  vec3 d = normalize(vD);
				  float n = fbm(d*2.2 + uSeed) * 0.5 + 0.5;
				  float m = fbm(d*4.5 - uSeed*1.7 + vec3(0.0, uT*0.01, 0.0)) * 0.5 + 0.5;
				  // posterise into painted bands, with a brushy wobble on the band edges
				  float wob = snoise(d*40.0 + uSeed)*0.035;
				  float q = floor((n + wob) * 5.0) / 5.0;
				  vec3 col = mix(uA, uB, smoothstep(0.35, 0.8, q));
				  col = mix(col, uC, smoothstep(0.55, 0.9, floor((m + wob) * 4.0) / 4.0) * 0.55);
				  // dust lanes
				  col *= 0.75 + 0.25 * smoothstep(0.3, 0.7, fbm(d*9.0 + 3.0)*0.5+0.5);
				  // painted stars: chunky dots with a cross glint on the brightest
				  vec3 g = d*260.0; vec3 id = floor(g); vec3 f = fract(g)-0.5;
				  float h = hash(id + uSeed);
				  float star = step(0.985, h) * (1.0 - smoothstep(0.0, 0.32, length(f))) * (0.6 + 0.4*sin(uT*2.0 + h*60.0));
				  vec3 g2 = d*70.0; vec3 id2 = floor(g2); vec3 f2 = fract(g2)-0.5; float h2 = hash(id2 + uSeed*3.0);
				  float big = step(0.993, h2) * ((1.0 - smoothstep(0.0, 0.2, length(f2))) + (1.0-smoothstep(0.0,0.05,abs(f2.x)))*(1.0-smoothstep(0.0,0.4,abs(f2.y)))*0.6 + (1.0-smoothstep(0.0,0.05,abs(f2.y)))*(1.0-smoothstep(0.0,0.4,abs(f2.x)))*0.6);
				  col += vec3(1.0,0.95,0.85) * (star*0.9 + big*1.6) * uStars;
				  col = mix(col, iron(n*0.55) , uHeat);
				  gl_FragColor = vec4(col, 1.0);
				}`,
				side: THREE.BackSide,
				depthWrite: false,
			}),
		[],
	);
	const u = mat.uniforms;
	u.uA.value.set(a);
	u.uB.value.set(b);
	u.uC.value.set(c);
	u.uSeed.value = seed;
	u.uT.value = t;
	u.uStars.value = stars;
	u.uHeat.value = heat;
	return (
		<mesh material={mat} renderOrder={-10}>
			<sphereGeometry args={[400, 64, 32]} />
		</mesh>
	);
};

/** Flat painted card (backdrop layer) facing +z. */
export const Card: React.FC<{tex: THREE.Texture; w: number; h: number; position?: number[]; rotation?: number[]; opacity?: number; additive?: boolean; color?: string}> = ({tex, w, h, position = [0, 0, 0], rotation = [0, 0, 0], opacity = 1, additive, color = '#ffffff'}) => (
	<mesh position={position as [number, number, number]} rotation={rotation as [number, number, number]}>
		<planeGeometry args={[w, h]} />
		<meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} toneMapped={false} blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending} color={color} />
	</mesh>
);

/** Soft additive glow sprite. */
export const Glow: React.FC<{position?: number[]; size: number; color: string; intensity?: number}> = ({position = [0, 0, 0], size, color, intensity = 1}) => {
	const tex = usePaint((c, w, h) => {
		const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
	}, 256, 256, 'glow');
	const col = new THREE.Color(color).multiplyScalar(intensity);
	return (
		<sprite position={position as [number, number, number]} scale={[size, size, 1]}>
			<spriteMaterial map={tex} color={col} blending={THREE.AdditiveBlending} depthWrite={false} transparent toneMapped={false} />
		</sprite>
	);
};

// ------------------------------------------------------------------ Thermometer
export const Thermometer: React.FC<{level: number; heat?: number; frost?: number}> = ({level, frost = 0}) => {
	const tube = useMemo(() => rbox(0.34, 3.2, 0.34, 0.16), []);
	const bulb = useMemo(() => new THREE.SphereGeometry(0.36, 48, 24), []);
	const board = useMemo(() => rbox(1.15, 3.9, 0.12, 0.08), []);
	const scale = usePaint((c, w, h) => {
		c.fillStyle = '#efe4cc';
		c.fillRect(0, 0, w, h);
		brush(c, w, h, 7, 500, 0.12, false);
		c.fillStyle = '#2a1b2e';
		c.font = 'bold 92px "JetBrains Mono", monospace';
		const marks = [100, 0, -100, -200, -270];
		marks.forEach((m) => {
			const y = 120 + ((100 - m) / 370) * (h - 520);
			c.fillStyle = m === -270 ? '#1b6fd0' : '#2a1b2e';
			c.fillRect(150, y - 5, 80, 10);
			c.fillText(`${m === -270 ? '−270' : m < 0 ? '−' + -m : m}`, 245, y + 32);
		});
		c.fillStyle = '#2a1b2e';
		for (let i = 0; i <= 37; i++) c.fillRect(150, 120 + (i / 37) * (h - 520) - 1.5, i % 5 === 0 ? 50 : 26, 3);
	}, 512, 2048, 'thermo');
	// liquid column top lines up with the painted scale: level 0 = −270 mark, 1 = +100 mark
	const colH = (-0.99 + 2.91 * level) + 1.6;
	return (
		<group>
			<Ink geo={board} color="#ffffff" map={scale} position={[0.32, 0.2, -0.22]} line={0.018} />
			<Ink geo={tube} color="#e6f3ff" opacity={0.35} line={0.016} />
			<mesh position={[0, -1.6 + colH / 2, 0]}>
				<boxGeometry args={[0.16, colH, 0.16]} />
				<meshBasicMaterial color={new THREE.Color('#1aa8ff').multiplyScalar(1.6)} toneMapped={false} />
			</mesh>
			<Ink geo={bulb} color="#8fe0ff" emissive="#4fc6ff" glow={0.9} position={[0, -1.85, 0]} line={0.018} />
			{frost > 0 && <Glow position={[0, -1.85, 0.2]} size={1.8} color="#7fd0ff" intensity={0.6 * frost} />}
		</group>
	);
};

// ------------------------------------------------------------------ Laptop
export const Laptop: React.FC<{open?: number; heat?: number; screen?: number; t: number}> = ({open = 1.85, heat, screen = 1, t}) => {
	const base = useMemo(() => rbox(2.4, 0.12, 1.6, 0.05), []);
	const lid = useMemo(() => rbox(2.4, 1.6, 0.08, 0.05), []);
	const screenTex = usePaint((c, w, h) => {
		const g = c.createLinearGradient(0, 0, w, h);
		g.addColorStop(0, '#1d2b6b');
		g.addColorStop(1, '#5a2a86');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		c.fillStyle = 'rgba(255,255,255,0.85)';
		c.font = 'bold 54px "JetBrains Mono", monospace';
		c.fillText('training_run.py', 60, 110);
		c.font = '34px "JetBrains Mono", monospace';
		for (let i = 0; i < 9; i++) {
			c.fillStyle = `rgba(160,220,255,${0.4 + 0.5 * ((i * 37) % 10) / 10})`;
			c.fillRect(60, 170 + i * 52, 160 + ((i * 173) % 520), 20);
		}
		c.fillStyle = '#ffb21a';
		c.fillRect(60, 650, 780, 30);
		c.fillStyle = '#ff5a3a';
		c.fillRect(60, 650, 700, 30);
		c.fillStyle = 'rgba(255,255,255,0.9)';
		c.fillText('GPU 100%', 60, 740);
		brush(c, w, h, 3, 300, 0.05);
	}, 1024, 800, 'screen');
	const keys = usePaint((c, w, h) => {
		c.fillStyle = '#b9c3cf';
		c.fillRect(0, 0, w, h);
		c.fillStyle = '#2b3140';
		for (let r = 0; r < 5; r++) for (let k = 0; k < 13; k++) c.fillRect(60 + k * 70, 60 + r * 70, 58, 56);
		c.fillStyle = '#9aa5b3';
		c.fillRect(360, 440, 300, 160);
		brush(c, w, h, 9, 300, 0.08, false);
	}, 1024, 680, 'keys');
	const h = heat;
	return (
		<group>
			<Ink geo={base} color={PAL.steel} map={keys} heat={h} line={0.02} />
			<group position={[0, 0.06, -0.78]} rotation={[-(Math.PI - open), 0, 0]}>
				<group position={[0, 0.8, 0]}>
					<Ink geo={lid} color={PAL.steel} heat={h} line={0.02} />
					<mesh position={[0, 0, 0.045]}>
						<planeGeometry args={[2.2, 1.42]} />
						<meshBasicMaterial map={screenTex} color={new THREE.Color(1, 1, 1).multiplyScalar(screen * (0.9 + 0.1 * Math.sin(t * 9)))} toneMapped={false} />
					</mesh>
				</group>
			</group>
		</group>
	);
};

/** Heat shimmer: wobbly translucent ribbons rising off a hot object. */
export const Shimmer: React.FC<{t: number; amount: number; width?: number; height?: number; position?: number[]; color?: string}> = ({t, amount, width = 2, height = 2.5, position = [0, 0, 0], color = '#ff7a2a'}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uA: {value: 0}, uC: {value: new THREE.Color()}},
				vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE} uniform float uT,uA; uniform vec3 uC; varying vec2 vUv;
				void main(){ float n = snoise(vec3(vUv.x*5.0, vUv.y*3.0 - uT*1.6, uT*0.4));
				 float band = smoothstep(0.55, 0.75, abs(sin((vUv.x + n*0.15)*18.0)));
				 float a = band * (1.0 - vUv.y) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(0.0,0.2,vUv.x)*(1.0-smoothstep(0.8,1.0,vUv.x)) * uA * 0.35;
				 gl_FragColor = vec4(uC*a, 1.0); }`,
				blending: THREE.AdditiveBlending,
				transparent: true,
				depthWrite: false,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uA.value = amount;
	mat.uniforms.uC.value.set(color);
	return (
		<mesh position={position as [number, number, number]} material={mat}>
			<planeGeometry args={[width, height]} />
		</mesh>
	);
};

// ------------------------------------------------------------------ Earth (painted)
export const PaintedEarth: React.FC<{radius: number; position?: number[]; spin: number; sunDir: THREE.Vector3}> = ({radius, position = [0, 0, 0], spin, sunDir}) => {
	const day = useLoader(THREE.TextureLoader, staticFile('assets/earth_day.jpg'));
	const mat = useMemo(() => {
		day.colorSpace = THREE.SRGBColorSpace;
		return new THREE.ShaderMaterial({
			uniforms: {uDay: {value: day}, uSun: {value: new THREE.Vector3()}},
			vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vUv=uv; vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
			fragmentShader: `${NOISE} uniform sampler2D uDay; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vO;
			void main(){
			  vec3 c = texture2D(uDay, vUv).rgb;
			  // posterise colours into gouache-like flats, with brush wobble
			  float w = snoise(vO*90.0)*0.04;
			  c = floor((c + w) * 6.0) / 6.0;
			  float land = smoothstep(0.08, 0.16, c.g - c.b + 0.1);
			  vec3 ocean = mix(vec3(0.06,0.22,0.48), vec3(0.1,0.42,0.62), c.b);
			  vec3 col = mix(ocean, c*1.15 + vec3(0.03,0.04,0.0), land);
			  // painted cloud swirls
			  float cl = smoothstep(0.58, 0.64, fbm(vO*3.2 + vec3(2.0))*0.5+0.5 + w);
			  col = mix(col, vec3(0.96,0.95,0.92), cl*0.75);
			  float d = dot(normalize(vN), normalize(uSun));
			  float lit = d > 0.25 ? 1.0 : d > -0.05 ? 0.62 : 0.22; // toon terminator
			  col *= lit;
			  vec3 V = normalize(cameraPosition - vW);
			  float rim = pow(1.0 - max(dot(V, normalize(vN)), 0.0), 3.0);
			  col += vec3(0.35,0.7,1.0) * rim * 1.2 * smoothstep(-0.3, 0.4, d);
			  gl_FragColor = vec4(col, 1.0);
			}`,
		});
	}, [day]);
	mat.uniforms.uSun.value.copy(sunDir).normalize();
	return (
		<group position={position as [number, number, number]}>
			<group rotation={[-(Math.PI / 2 - 0.55), 0, 0.25]}>
				<mesh material={mat} rotation={[0, spin, 0]}>
					<sphereGeometry args={[radius, 128, 64]} />
				</mesh>
			</group>
			<mesh>
				<sphereGeometry args={[radius * 1.035, 96, 48]} />
				<meshBasicMaterial color={new THREE.Color(0.25, 0.55, 1.0)} transparent opacity={0.22} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
			</mesh>
		</group>
	);
};

// ------------------------------------------------------------------ Satellite
const solarTex = (c: CanvasRenderingContext2D, w: number, h: number) => {
	c.fillStyle = '#d9dee8';
	c.fillRect(0, 0, w, h);
	const cols = 3, rows = 7;
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < cols; x++) {
			const x0 = 14 + x * ((w - 28) / cols), y0 = 14 + y * ((h - 28) / rows);
			const cw = (w - 28) / cols - 10, ch = (h - 28) / rows - 10;
			const g = c.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
			g.addColorStop(0, '#3d63d6');
			g.addColorStop(0.55, '#203a9a');
			g.addColorStop(1, '#2d4fc0');
			c.fillStyle = g;
			c.fillRect(x0, y0, cw, ch);
			c.strokeStyle = 'rgba(190,215,255,0.5)';
			c.lineWidth = 2;
			for (let k = 1; k < 4; k++) {
				c.beginPath();
				c.moveTo(x0 + (k * cw) / 4, y0);
				c.lineTo(x0 + (k * cw) / 4, y0 + ch);
				c.stroke();
			}
			// painted sheen
			c.fillStyle = 'rgba(255,255,255,0.18)';
			c.beginPath();
			c.moveTo(x0, y0 + ch * 0.2);
			c.lineTo(x0 + cw * 0.45, y0);
			c.lineTo(x0 + cw * 0.65, y0);
			c.lineTo(x0, y0 + ch * 0.45);
			c.fill();
		}
	brush(c, w, h, 21, 200, 0.07);
};
const radTex = (c: CanvasRenderingContext2D, w: number, h: number) => {
	c.fillStyle = '#cfd8e4';
	c.fillRect(0, 0, w, h);
	// panel seams
	c.fillStyle = 'rgba(70,85,110,0.35)';
	c.fillRect(w / 2 - 4, 0, 8, h);
	c.fillRect(0, h / 2 - 4, w, 8);
	// fluid loop: serpentine pipe
	c.strokeStyle = '#5d6a80';
	c.lineWidth = 26;
	c.lineJoin = 'round';
	c.beginPath();
	const n = 7;
	for (let i = 0; i < n; i++) {
		const x = 80 + (i * (w - 160)) / (n - 1);
		if (i === 0) c.moveTo(x, 60);
		c.lineTo(x, i % 2 ? 60 : h - 60);
		if (i < n - 1) c.lineTo(80 + ((i + 1) * (w - 160)) / (n - 1), i % 2 ? 60 : h - 60);
	}
	c.stroke();
	c.strokeStyle = 'rgba(255,255,255,0.55)';
	c.lineWidth = 6;
	c.stroke();
	brush(c, w, h, 31, 250, 0.08, false);
};
const radEmit = (c: CanvasRenderingContext2D, w: number, h: number) => {
	c.fillStyle = '#000';
	c.fillRect(0, 0, w, h);
	c.strokeStyle = '#ffffff';
	c.lineWidth = 30;
	c.lineJoin = 'round';
	c.beginPath();
	const n = 7;
	for (let i = 0; i < n; i++) {
		const x = 80 + (i * (w - 160)) / (n - 1);
		if (i === 0) c.moveTo(x, 60);
		c.lineTo(x, i % 2 ? 60 : h - 60);
		if (i < n - 1) c.lineTo(80 + ((i + 1) * (w - 160)) / (n - 1), i % 2 ? 60 : h - 60);
	}
	c.stroke();
	c.fillStyle = 'rgba(255,255,255,0.12)';
	c.fillRect(0, 0, w, h);
};

/** Generic AI satellite: compute bus, solar wings (blue), radiator wings (white, unfold, glow with heat). */
export const Satellite: React.FC<{heat?: number; unfold?: number; radHeat?: number; t: number; rack?: number; solar?: number}> = ({heat, unfold = 1, radHeat = 0, t, rack = 0, solar = 1}) => {
	const bus = useMemo(() => rbox(1.15, 1.4, 1.15, 0.07), []);
	const wing = useMemo(() => rbox(1.5, 0.05, 1.05, 0.02), []);
	const rad = useMemo(() => rbox(1.45, 0.04, 1.5, 0.012), []);
	const dish = useMemo(() => new THREE.CylinderGeometry(0.32, 0.05, 0.16, 40, 1, true), []);
	const solarT = usePaint(solarTex, 512, 1024, 'solar');
	const radT = usePaint(radTex, 1024, 720, 'rad');
	const radE = usePaint(radEmit, 1024, 720, 'radE');
	const foil = usePaint((c, w, h) => {
		const g = c.createLinearGradient(0, 0, w, h);
		g.addColorStop(0, '#f2c14e');
		g.addColorStop(0.5, '#d68a1f');
		g.addColorStop(1, '#f5d27a');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		const r = rng(5);
		for (let i = 0; i < 120; i++) {
			c.strokeStyle = `rgba(${r() < 0.5 ? '255,240,200' : '120,60,10'},${0.25 * r()})`;
			c.lineWidth = 2 + r() * 5;
			c.beginPath();
			c.moveTo(r() * w, r() * h);
			c.lineTo(r() * w, r() * h);
			c.stroke();
		}
	}, 512, 512, 'foil');
	// radiators: 3 panels per side, accordion-unfolding
	const panels = (side: number) =>
		[0, 1].map((i) => {
			const p = Math.min(1, Math.max(0, unfold * 2 - i));
			return (
				<group key={i} position={[0, -0.2, side * (0.55 + i * 1.56 * p)]} rotation={[side * (1 - p) * 1.45, 0, 0]}>
					<Ink geo={rad} color="#ffffff" map={radT} position={[0, 0, side * 0.78]} line={0.012} emissive="#ff5a0a" emissiveMap={radE} glow={radHeat * 5} opacity={p > 0.02 ? 1 : 0} />
				</group>
			);
		});
	return (
		<group>
			<Ink geo={bus} map={foil} color="#ffffff" heat={heat} line={0.02} />
			<group position={[0, 0.45, 0]}>
				<Ink geo={wing} map={solarT} color="#ffffff" position={[-1.3 * solar, 0, 0]} scale={[solar, 1, 1]} line={0.012} />
				<Ink geo={wing} map={solarT} color="#ffffff" position={[1.3 * solar, 0, 0]} scale={[solar, 1, 1]} line={0.012} />
				<mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
					<cylinderGeometry args={[0.03, 0.03, 1.2, 12]} />
					<meshToonMaterial color="#8b93a3" />
				</mesh>
			</group>
			{panels(1)}
			{panels(-1)}
			<Ink geo={dish} color="#e9eef5" position={[0.25, 0.86, 0.2]} rotation={[0.5, 0, 0.3]} line={0.01} side={THREE.DoubleSide} />
			{rack > 0 && <Rack p={rack} t={t} />}
		</group>
	);
};

/** Server rack glimpsed through the satellite (cutaway): blinking blade lights. */
const Rack: React.FC<{p: number; t: number}> = ({p, t}) => {
	const blade = useMemo(() => rbox(0.8, 0.09, 0.08, 0.015), []);
	return (
		<group position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, p, 1]}>
			{new Array(10).fill(0).map((_, i) => (
				<group key={i} position={[0, -0.55 + i * 0.12, 0]}>
					<Ink geo={blade} color="#2b2f45" line={0.006} />
					{[0, 1, 2, 3].map((k) => {
						const on = Math.sin(t * 7 + i * 1.7 + k * 2.3) > 0.1;
						return (
							<mesh key={k} position={[-0.3 + k * 0.08, 0, 0.045]}>
								<planeGeometry args={[0.035, 0.035]} />
								<meshBasicMaterial color={on ? new THREE.Color(0.4, 2.2, 1.4) : new THREE.Color(0.05, 0.2, 0.15)} toneMapped={false} />
							</mesh>
						);
					})}
				</group>
			))}
		</group>
	);
};

/** A swarm of tiny satellites in orbital shells (instanced), glinting in sunlight. */
export const Swarm: React.FC<{t: number; count?: number; radius: number; center?: number[]; reveal?: number; speed?: number}> = ({t, count = 6000, radius, center = [0, 0, 0], reveal = 1, speed = 0.03}) => {
	const data = useMemo(() => {
		const r = rng(77);
		const planes: {q: THREE.Quaternion; rr: number; ph: number; w: number}[] = [];
		const np = 40;
		for (let i = 0; i < np; i++) {
			const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 2.2, r() * Math.PI * 2, 0));
			planes.push({q, rr: radius * (1.04 + r() * 0.12), ph: r() * 6.28, w: 0.7 + r() * 0.6});
		}
		const items = new Array(count).fill(0).map((_, i) => ({pl: i % np, a: r() * Math.PI * 2, k: r()}));
		return {planes, items};
	}, [count, radius]);
	const geo = useMemo(() => {
		const g = new THREE.BoxGeometry(1, 0.15, 0.3);
		return g;
	}, []);
	const ref = useMemo(() => new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({color: new THREE.Color(2.2, 1.9, 1.4), toneMapped: false}), count), [geo, count]);
	const m = new THREE.Matrix4();
	const v = new THREE.Vector3();
	const s = new THREE.Vector3();
	const q = new THREE.Quaternion();
	const n = Math.floor(count * reveal);
	data.items.forEach((it, i) => {
		const pl = data.planes[it.pl];
		const a = it.a + t * speed * pl.w * 6;
		v.set(Math.cos(a) * pl.rr, 0, Math.sin(a) * pl.rr).applyQuaternion(pl.q).add(new THREE.Vector3(center[0], center[1], center[2]));
		const sc = i < n ? radius * 0.0045 * (0.7 + it.k * 0.6) : 0;
		s.set(sc, sc, sc);
		q.copy(pl.q);
		m.compose(v, q, s);
		ref.setMatrixAt(i, m);
	});
	ref.instanceMatrix.needsUpdate = true;
	return <primitive object={ref} frustumCulled={false} />;
};

// ------------------------------------------------------------------ Fan / chip cutaway
export const Cooler: React.FC<{t: number; spin: number; chipHeat: number}> = ({t, spin, chipHeat}) => {
	const board = useMemo(() => rbox(4.2, 0.1, 2.6, 0.03), []);
	const chip = useMemo(() => rbox(0.9, 0.18, 0.9, 0.04), []);
	const fin = useMemo(() => rbox(0.06, 0.7, 1.2, 0.02), []);
	const hub = useMemo(() => new THREE.CylinderGeometry(0.22, 0.22, 0.22, 40), []);
	const ring = useMemo(() => new THREE.TorusGeometry(0.92, 0.08, 16, 80), []);
	const blade = useMemo(() => {
		const s = new THREE.Shape();
		s.moveTo(0.2, -0.08);
		s.quadraticCurveTo(0.6, -0.25, 0.85, -0.05);
		s.quadraticCurveTo(0.6, 0.12, 0.2, 0.08);
		s.closePath();
		return new THREE.ExtrudeGeometry(s, {depth: 0.03, bevelEnabled: false});
	}, []);
	const pcb = usePaint((c, w, h) => {
		c.fillStyle = '#145c45';
		c.fillRect(0, 0, w, h);
		c.strokeStyle = '#d9b44a';
		c.lineWidth = 4;
		const r = rng(12);
		for (let i = 0; i < 70; i++) {
			c.beginPath();
			let x = r() * w, y = r() * h;
			c.moveTo(x, y);
			for (let k = 0; k < 4; k++) {
				if (r() < 0.5) x += (r() - 0.5) * 300;
				else y += (r() - 0.5) * 300;
				c.lineTo(x, y);
			}
			c.stroke();
		}
		brush(c, w, h, 4, 400, 0.06);
	}, 1024, 640, 'pcb');
	return (
		<group>
			<Ink geo={board} map={pcb} color="#ffffff" line={0.015} />
			<Ink geo={chip} heat={chipHeat} position={[-0.9, 0.14, 0]} line={0.015} />
			{new Array(9).fill(0).map((_, i) => (
				<Ink key={i} geo={fin} color="#c8ced8" heat={chipHeat > 0.5 ? 0.35 + 0.55 * chipHeat : undefined} position={[-1.3 + i * 0.1, 0.6, 0]} line={0.008} />
			))}
			<group position={[1.05, 0.95, 0]} rotation={[0, 0, Math.PI / 2]}>
				<Ink geo={ring} color="#56607e" line={0.012} />
				<group rotation={[0, spin, 0]}>
					<Ink geo={hub} color="#262a38" line={0.01} />
					{new Array(7).fill(0).map((_, i) => (
						<group key={i} rotation={[0, (i / 7) * Math.PI * 2, 0]}>
							<Ink geo={blade} color="#8a95b8" rotation={[Math.PI / 2 - 0.35, 0, 0]} line={0.008} />
						</group>
					))}
				</group>
			</group>
			{chipHeat > 0.7 && <Glow position={[-0.9, 0.4, 0.3]} size={2.6 * chipHeat} color="#ff6a1a" intensity={chipHeat - 0.5} />}
		</group>
	);
};

/** Air particles: flow from the fan over the chip; colour shows temperature picked up. */
export const Air: React.FC<{t: number; count?: number; amount: number}> = ({t, count = 900, amount}) => {
	const geo = useMemo(() => {
		const r = rng(9);
		const p = new Float32Array(count * 3);
		const ph = new Float32Array(count);
		for (let i = 0; i < count; i++) {
			p.set([r(), (r() - 0.5) * 1.6, (r() - 0.5) * 2.0], i * 3);
			ph[i] = r();
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(p, 3));
		g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
		return g;
	}, [count]);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uA: {value: 1}},
				vertexShader: `${IRON_GLSL} attribute float ph; uniform float uT; uniform float uA; varying vec3 vC; varying float vA;
				void main(){ float s = fract(position.x + uT*0.45 + ph*0.1); // 0 at fan, 1 far end
				  float x = 1.6 - s*4.4; float y = 0.9 + position.y*0.45 + sin(s*6.0+ph*9.0)*0.08 - smoothstep(0.3,0.6,s)*0.3;
				  vec3 p = vec3(x, y, position.z*0.7);
				  vC = mix(vec3(0.45,0.8,1.0), vec3(1.0,0.55,0.2), smoothstep(0.42, 0.7, s));
				  vA = uA * smoothstep(0.0,0.08,s) * (1.0-smoothstep(0.85,1.0,s));
				  vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = 95.0/(-mv.z); }`,
				fragmentShader: `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord-0.5)*2.0; if(r>1.0) discard; gl_FragColor = vec4(vC*(1.2-r*0.6)*vA, 1.0); }`,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uA.value = amount;
	return <points geometry={geo} material={mat} frustumCulled={false} />;
};

// ------------------------------------------------------------------ Vacuum flask (cutaway)
const half = (pts: THREE.Vector2[]) => new THREE.LatheGeometry(pts, 96, Math.PI * 0.5, Math.PI * 1.5);
export const Flask: React.FC<{t: number; cut?: number; steam?: number; gapGlow?: number}> = ({t, steam = 1, gapGlow = 0}) => {
	const outer = useMemo(() => half([new THREE.Vector2(0, -1.6), new THREE.Vector2(0.95, -1.6), new THREE.Vector2(1.0, -1.45), new THREE.Vector2(1.0, 1.25), new THREE.Vector2(0.78, 1.55), new THREE.Vector2(0.62, 1.6), new THREE.Vector2(0.62, 1.75)]), []);
	const inner = useMemo(() => half([new THREE.Vector2(0, -1.36), new THREE.Vector2(0.7, -1.36), new THREE.Vector2(0.78, -1.2), new THREE.Vector2(0.78, 1.15), new THREE.Vector2(0.5, 1.48), new THREE.Vector2(0.5, 1.72)]), []);
	const coffee = useMemo(() => half([new THREE.Vector2(0, -1.3), new THREE.Vector2(0.72, -1.3), new THREE.Vector2(0.74, -1.15), new THREE.Vector2(0.74, 0.85), new THREE.Vector2(0, 0.85)]), []);
	// the cut faces (rings drawn as flat quads on the cut plane)
	const cutTex = usePaint((c, w, h) => {
		c.clearRect(0, 0, w, h);
	}, 16, 16, 'cut');
	void cutTex;
	const cap = useMemo(() => rbox(1.32, 0.42, 1.32, 0.12), []);
	return (
		<group>
			<Ink geo={outer} color="#2f9aa8" line={0.02} side={THREE.DoubleSide} />
			{/* vacuum gap: dark violet with sparse painted 'nothing' dots */}
			<mesh position={[0, 0, 0]}>
				<latheGeometry args={[[new THREE.Vector2(0.79, -1.4), new THREE.Vector2(0.98, -1.4), new THREE.Vector2(0.98, 1.2), new THREE.Vector2(0.79, 1.2)], 96, Math.PI * 0.5, Math.PI * 1.5]} />
				<meshBasicMaterial color={new THREE.Color('#1a0c38').lerp(new THREE.Color('#6a4cff'), gapGlow * 0.4)} side={THREE.DoubleSide} toneMapped={false} />
			</mesh>
			<Ink geo={inner} color="#e8eef5" line={0.014} side={THREE.DoubleSide} />
			<Ink geo={coffee} color="#8a4a22" line={0.008} side={THREE.DoubleSide} emissive="#c65a22" glow={0.9} />
			{/* coffee surface */}
			<mesh position={[0, 0.85, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[0.74, 64, Math.PI * 0.5, Math.PI * 1.5]} />
				<meshToonMaterial color="#6b3818" emissive={new THREE.Color('#ff7a2a').multiplyScalar(0.15 + 0.05 * Math.sin(t * 3))} />
			</mesh>
			<Ink geo={cap} color="#1f5f6b" position={[1.9, 2.6, -0.6]} rotation={[0.5, 0.3, -0.6]} line={0.02} />
			{steam > 0 && <Steam t={t} amount={steam} position={[0, 1.75, 0]} />}
		</group>
	);
};

/** Infrared emission: glowing rings expanding out from a hot body. */
export const IRWaves: React.FC<{t: number; amount: number; position?: number[]; scale?: number; speed?: number}> = ({t, amount, position = [0, 0, 0], scale = 1, speed = 1}) => (
	<group position={position as [number, number, number]}>
		{new Array(6).fill(0).map((_, i) => {
			const p = (t * 0.45 * speed + i / 6) % 1;
			const r = (0.9 + p * 4.5) * scale;
			return (
				<mesh key={i} rotation={[0, 0, 0]}>
					<ringGeometry args={[r, r + 0.06 * scale * (1 + p), 128]} />
					<meshBasicMaterial color={heatColor(0.75 - p * 0.35).multiplyScalar(2.2 * amount * (1 - p) * (1 - p))} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
				</mesh>
			);
		})}
	</group>
);

/** Painted steam: soft noisy wisps rising (camera-facing). */
export const Steam: React.FC<{t: number; amount: number; position?: number[]; width?: number; height?: number}> = ({t, amount, position = [0, 0, 0], width = 1.3, height = 2.6}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uA: {value: 0}},
				vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE} uniform float uT,uA; varying vec2 vUv;
				void main(){ vec2 p = vUv; float sway = snoise(vec3(p.y*2.0 - uT*0.6, uT*0.2, 1.0))*0.12*p.y;
				 float x = (p.x - 0.5 - sway) / (0.18 + p.y*0.3);
				 float n = fbm(vec3(p.x*3.0, p.y*2.5 - uT*0.9, uT*0.15))*0.5+0.5;
				 float body = exp(-x*x*2.5) * smoothstep(0.0, 0.12, p.y) * (1.0 - smoothstep(0.45, 1.0, p.y));
				 float a = smoothstep(0.45, 0.75, n*body + body*0.25) * uA * 0.6;
				 gl_FragColor = vec4(vec3(1.0,0.97,0.93)*a, a); }`,
				transparent: true,
				depthWrite: false,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uA.value = amount;
	return (
		<mesh position={[position[0], position[1] + height / 2, position[2]]} material={mat} onBeforeRender={function (this: THREE.Mesh, _r, _s, cam) { this.quaternion.copy(cam.quaternion); }}>
			<planeGeometry args={[width, height]} />
		</mesh>
	);
};
