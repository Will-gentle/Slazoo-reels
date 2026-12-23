/**
 * 002 What would you notice first if the Moon vanished tonight? cinematic-3d family, looped, timeline what-if.
 * Worlds: (1) a night sea under a low full Moon: a GPU wave ocean whose moonglade is a real specular reflection of the
 * Moon direction, Poly Haven boulders on the shore, star field and gradient sky; (2) the same shore after the Moon is
 * gone, the tide a third as high, mussels and kelp left dry on a rock; (3) a beach of hatchling turtles crawling toward
 * streetlights; (4) Earth and Moon in space (Solar System Scope Earth, NASA SVS Moon), Earth's tilt swinging, the Moon
 * drifting away; (5) a lunar retroreflector panel on grey regolith hit by a green ranging laser; (6) Moon vs Venus.
 * The last shot is the first shot again (same camera, same wave time): an exact loop.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Counter, Readout, Title} from '../../lib/type';
import {type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {camPath, clamp01, kicks, smoother, type CamKey} from '../../lib/motion';
import {YELLOW} from '../../lib/ui';
import {Cam} from '../../three/camera';
import {HdrLight, KeyLight, Model} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Earth, Moon, Stars, useTex} from '../../three/bodies';

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const anchors = (words: Word[], list: string[][]) => {
	const out: number[] = [];
	let from = 0;
	for (const alts of list) {
		let hit = -1;
		for (const a of alts) {
			const toks = a.split(/\s+/).map(norm);
			for (let i = from; i < words.length && hit < 0; i++) if (toks.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) hit = i;
			if (hit >= 0) break;
		}
		if (hit >= 0) {
			out.push(words[hit].s);
			from = hit + 1;
		} else out.push((out[out.length - 1] ?? 0) + 2.6);
	}
	return out;
};
/** mussel shell: a pointed teardrop (lathe), long axis = y, flattened by the mesh scale */
const MUSSEL_GEO = (() => {
	const pts: THREE.Vector2[] = [];
	for (let i = 0; i <= 16; i++) {
		const u = i / 16;
		const r = u < 0.8 ? 0.9 * Math.pow(u / 0.8, 0.65) : 0.9 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.8) / 0.2, 2)));
		pts.push(new THREE.Vector2(Math.max(0.001, r), u * 2 - 1));
	}
	return new THREE.LatheGeometry(pts, 20);
})();
/** kelp blade: a long ribbon with a wavy, draped surface and a ruffled edge */
const KELP_GEO = (() => {
	const g = new THREE.PlaneGeometry(1, 1, 6, 30);
	const a = g.attributes.position as THREE.BufferAttribute;
	for (let i = 0; i < a.count; i++) {
		const x = a.getX(i), y = a.getY(i);
		const taper = 1 - 0.75 * Math.pow(y + 0.5, 2);
		a.setX(i, x * taper);
		a.setZ(i, 0.06 * Math.sin(y * 9) + 0.12 * Math.abs(x) * Math.sin(y * 40 + x * 6));
	}
	g.computeVertexNormals();
	return g;
})();
/** turtle carapace: domed oval (lathe), open at the bottom */
const DOME_GEO = (() => {
	const pts: THREE.Vector2[] = [];
	for (let i = 0; i <= 14; i++) {
		const a = (i / 14) * Math.PI / 2;
		pts.push(new THREE.Vector2(Math.cos(a), Math.pow(Math.sin(a), 0.8) * 0.55));
	}
	return new THREE.LatheGeometry(pts, 32);
})();
const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

/** Everything loads up front so nothing suspends mid-chunk on CI (lesson from 022). */
const Preload: React.FC = () => {
	usePBR('desert', 40);
	usePBR('stone', 30);
	usePBR('rustmetal', 2);
	useTex('earth_day.jpg');
	useTex('earth_night.jpg');
	useTex('earth_clouds.jpg', false);
	useTex('moon.jpg');
	useLoader(HDRLoader, staticFile('assets/hdr_night.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(HDRLoader, staticFile('assets/hdr_studio.hdr'), (l) => l.setDataType(THREE.FloatType));
	useLoader(GLTFLoader, staticFile('assets/models/boulder/boulder.gltf'));
	return null;
};

/* ------------------------------------------------------------------ sky + sea */

/** direction from the viewer to the Moon over the sea: low, straight ahead */
const MOON_DIR = new THREE.Vector3(0.0, 0.085, -1).normalize();
const MOON_DIST = 700;
const DAY_SUN = new THREE.Vector3(0.5, 0.45, -1).normalize();

/** gradient sky dome; `glow` lifts the horizon (moonlit haze) */
const SkyDome: React.FC<{glow: number}> = ({glow}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uGlow: {value: 1}, uMoon: {value: MOON_DIR.clone()}},
				vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
				fragmentShader: `varying vec3 vD; uniform float uGlow; uniform vec3 uMoon;
				void main(){ float h = clamp(vD.y, 0.0, 1.0);
				vec3 zen = vec3(0.004, 0.006, 0.014); vec3 hor = vec3(0.03, 0.05, 0.09);
				vec3 c = mix(hor, zen, pow(h, 0.45));
				float m = max(dot(normalize(vD), uMoon), 0.0);
				c += vec3(0.10, 0.13, 0.18) * pow(m, 18.0) * uGlow + vec3(0.03, 0.04, 0.06) * pow(m, 4.0) * uGlow;
				c *= mix(0.25, 1.0, uGlow);
				gl_FragColor = vec4(c, 1.0); }`,
				side: THREE.BackSide,
				depthWrite: false,
			}),
		[],
	);
	mat.uniforms.uGlow.value = glow;
	return (
		<mesh material={mat} scale={1500} renderOrder={-10}>
			<sphereGeometry args={[1, 64, 32]} />
		</mesh>
	);
};

/** soft additive halo around a bright point (camera-facing sprite) */
const useHaloTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d')!;
		const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.12, 'rgba(220,230,255,0.55)');
		g.addColorStop(0.4, 'rgba(160,180,230,0.12)');
		g.addColorStop(1, 'rgba(0,0,0,0)');
		x.fillStyle = g;
		x.fillRect(0, 0, 256, 256);
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);
const Halo: React.FC<{position: number[]; size: number; o: number; color?: string}> = ({position, size, o, color = '#dfe8ff'}) => {
	const tex = useHaloTex();
	if (o <= 0.002) return null;
	return (
		<sprite position={position as [number, number, number]} scale={[size, size, 1]}>
			<spriteMaterial map={tex} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
		</sprite>
	);
};

/** The Moon in the sky over the sea: lit full-face, with a halo. `m` 1 = there, 0 = gone. */
const SkyMoon: React.FC<{m: number}> = ({m}) => {
	if (m <= 0.002) return null;
	const p = MOON_DIR.clone().multiplyScalar(MOON_DIST);
	return (
		<group>
			<group scale={0.85 + 0.15 * m}>
				<Moon radius={34} position={[p.x, p.y, p.z]} sunDir={MOON_DIR.clone().negate().add(new THREE.Vector3(0.25, 0.1, 0)).normalize()} lit={1.25 * m} spin={-1.2} />
			</group>
			<Halo position={[p.x, p.y, p.z + 40]} size={300} o={0.5 * m} />
		</group>
	);
};

/** GPU wave ocean. Moonglade = specular reflection of MOON_DIR on the wave normals, with glitter. `level` = sea height. */
const Ocean: React.FC<{t: number; moon: number; level?: number; amp?: number; day?: number}> = ({t, moon, level = 0, amp = 1, day = 0}) => {
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(900, 900, 600, 600);
		g.rotateX(-Math.PI / 2);
		return g;
	}, []);
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uT: {value: 0}, uMoon: {value: 1}, uDir: {value: MOON_DIR.clone()}, uAmp: {value: 1}, uDay: {value: 0}},
				vertexShader: `uniform float uT; uniform float uAmp; varying vec3 vW; varying vec3 vN;
				const int K = 7;
				void main(){
				  vec3 p = (modelMatrix*vec4(position,1.0)).xyz;
				  float fade = uAmp * (1.0 - smoothstep(30.0, 260.0, length(p.xz - cameraPosition.xz)));
				  vec2 d[7]; float L[7]; float A[7];
				  d[0]=normalize(vec2(0.3,1.0)); L[0]=9.0; A[0]=0.16;
				  d[1]=normalize(vec2(-0.6,1.0)); L[1]=5.3; A[1]=0.09;
				  d[2]=normalize(vec2(0.9,0.6)); L[2]=3.1; A[2]=0.05;
				  d[3]=normalize(vec2(-0.2,1.0)); L[3]=1.9; A[3]=0.03;
				  d[4]=normalize(vec2(0.7,-0.3)); L[4]=1.2; A[4]=0.018;
				  d[5]=normalize(vec2(-0.9,0.4)); L[5]=0.75; A[5]=0.01;
				  d[6]=normalize(vec2(0.1,0.8)); L[6]=14.0; A[6]=0.22;
				  float h = 0.0; vec2 grad = vec2(0.0);
				  for (int i=0;i<K;i++){ float k = 6.2831/L[i]; float w = sqrt(9.8*k); float ph = k*dot(d[i], p.xz) + w*uT*0.8 + float(i)*1.7;
				    h += A[i]*sin(ph); grad += A[i]*k*cos(ph)*d[i]; }
				  h *= fade; grad *= fade;
				  p.y += h;
				  vN = normalize(vec3(-grad.x, 1.0, -grad.y));
				  vW = p;
				  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
				}`,
				fragmentShader: `uniform float uMoon; uniform vec3 uDir; uniform float uT; uniform float uDay; varying vec3 vW; varying vec3 vN;
				float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
				void main(){
				  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
				  float dist = length(vW.xz - cameraPosition.xz);
				  // flatten the far normals (no aliasing sparkle at the horizon)
				  N = normalize(mix(N, vec3(0.0,1.0,0.0), smoothstep(60.0, 400.0, dist)*0.6));
				  vec3 R = reflect(-V, N);
				  float fres = 0.02 + 0.98*pow(1.0 - max(dot(N, V), 0.0), 5.0);
				  float h = clamp(R.y, 0.0, 1.0);
				  vec3 sky = mix(vec3(0.03,0.05,0.09), vec3(0.004,0.006,0.014), pow(h,0.45)) * mix(0.25, 1.0, uMoon);
				  float m = max(dot(R, uDir), 0.0);
				  float glint = pow(m, 1400.0)*9.0 + pow(m, 220.0)*0.9 + pow(m, 28.0)*0.06;
				  float rip = sin(vW.x*11.0 + uT*2.3) * sin(vW.z*13.0 - uT*1.9) + 0.5*sin((vW.x+vW.z)*23.0 + uT*3.1) + 0.6*sin(vW.x*7.3 - vW.z*17.9 + uT*1.3) + 0.4*(hash(floor(vW.xz*3.0)) - 0.5);
				  glint *= 0.55 + 0.9*smoothstep(0.2, 1.2, rip);
				  vec3 deep = vec3(0.003, 0.010, 0.018) * mix(0.35, 1.0, uMoon);
				  vec3 dsky = mix(vec3(0.62,0.68,0.74), vec3(0.32,0.45,0.62), pow(h,0.6));
				  sky = mix(sky, dsky*0.55, uDay); deep = mix(deep, vec3(0.012,0.05,0.06), uDay);
				  vec3 col = deep + sky*fres*1.4 + vec3(0.85,0.9,1.0)*glint*max(uMoon, uDay*0.5);
				  col = mix(col, mix(vec3(0.03,0.05,0.09)*mix(0.25,1.0,uMoon), vec3(0.6,0.66,0.72), uDay), smoothstep(150.0, 450.0, dist));
				  gl_FragColor = vec4(col, 1.0);
				}`,
			}),
		[],
	);
	mat.uniforms.uT.value = t;
	mat.uniforms.uMoon.value = moon;
	mat.uniforms.uAmp.value = amp;
	mat.uniforms.uDay.value = day;
	mat.uniforms.uDir.value.copy(day > 0.5 ? DAY_SUN : MOON_DIR);
	return <mesh geometry={geo} material={mat} position={[0, level, 0]} />;
};

/** high-water line: a thin glowing dashed line at the old tide height across the rocks */
const TideLine: React.FC<{y: number; o: number}> = ({y, o}) =>
	o <= 0.002 ? null : (
		<group>
			{new Array(26).fill(0).map((_, i) => (
				<mesh key={i} position={[-13 + i * 1.0, y, -3.5 + 0.5 * Math.sin(i)]}>
					<boxGeometry args={[0.55, 0.025, 0.025]} />
					<meshBasicMaterial color={[4, 3.2, 0.8] as unknown as THREE.Color} toneMapped={false} transparent opacity={o} />
				</mesh>
			))}
		</group>
	);

/** A sloping rock shelf in the band the old tide used to cover: mussel beds and kelp straps lying on it, drying out. */
const ShoreLife: React.FC<{t: number; dry: number}> = ({t, dry}) => {
	const rock = usePBR('stone', [3, 2]);
	const mussels = useMemo(() => {
		const out: {x: number; y: number; r: number; s: number}[] = [];
		for (let i = 0; i < 260; i++) {
			// clumped beds: pick one of 5 bed centres, scatter around it
			const c = Math.floor(hash(i, 40) * 5);
			const cx = [-0.7, -0.2, 0.35, 0.8, 0.05][c], cy = [0.05, -0.25, 0.1, -0.15, 0.3][c];
			out.push({x: cx + (hash(i, 1) - 0.5) * 0.45, y: cy + (hash(i, 2) - 0.5) * 0.3, r: hash(i, 4) * Math.PI * 2, s: 0.7 + hash(i, 5) * 0.6});
		}
		return out;
	}, []);
	const kelp = useMemo(() => new Array(11).fill(0).map((_, i) => ({x: (hash(i, 7) - 0.5) * 2.0, y: (hash(i, 8) - 0.5) * 0.6, len: 0.45 + hash(i, 9) * 0.45, w: 0.05 + hash(i, 10) * 0.04, r: (hash(i, 11) - 0.5) * 1.2})), []);
	const wet = 1 - 0.8 * dry;
	return (
		<group>
			<mesh receiveShadow>
				<planeGeometry args={[2.8, 1.3]} />
				<meshPhysicalMaterial {...rock} color="#6d6a64" roughness={0.9 - 0.5 * wet} clearcoat={0.6 * wet} clearcoatRoughness={0.3} />
			</mesh>
			{mussels.map((m, i) => (
				<mesh key={i} geometry={MUSSEL_GEO} position={[m.x, m.y, 0.011 * m.s]} rotation={[0.25 * (hash(i, 41) - 0.5), 0, m.r]} scale={[0.022 * m.s, 0.045 * m.s, 0.007 * m.s]} castShadow>
					<meshPhysicalMaterial color={hash(i, 42) > 0.7 ? '#1b2130' : '#0b0e15'} roughness={0.25 + 0.45 * dry} clearcoat={wet} clearcoatRoughness={0.1} metalness={0.1} />
				</mesh>
			))}
			{kelp.map((k, i) => {
				const sway = (1 - dry) * 0.06 * Math.sin(t * 1.3 + i);
				return (
					<mesh key={`k${i}`} geometry={KELP_GEO} position={[k.x, k.y, 0.03]} rotation={[0, 0, k.r + sway]} scale={[k.w * 1.1, k.len, 0.35]} castShadow>
						<meshPhysicalMaterial color={dry > 0.5 ? '#1c1707' : '#231c08'} roughness={0.35 + 0.5 * dry} clearcoat={0.4 * wet} clearcoatRoughness={0.3} side={THREE.DoubleSide} envMapIntensity={0.4} />
					</mesh>
				);
			})}
		</group>
	);
};

const ROCKS = [
	[-3.2, -6, 2.4, 0.3], [2.8, -9, 3.0, 1.9], [-7.5, -12, 3.6, 4.1], [6.5, -14, 2.6, 2.6], [0.4, -2.4, 1.3, 5.2], [-1.8, -18, 4.2, 0.9],
];

/** The shore world. `moon` 0..1 (light), `level` = sea height (0 = normal high tide, below = lower tide). */
const Shore: React.FC<{t: number; moon: number; level?: number; tideLine?: number; life?: number; dry?: number; amp?: number; day?: boolean}> = ({t, moon, level = 0, tideLine = 0, life = 0, dry = 0, amp = 1, day = false}) => {
	const lit = 0.45 + moon;
	const m = MOON_DIR.clone().multiplyScalar(60);
	return (
		<>
			{day ? (
				<>
					<HdrLight name="hdr_overcast" intensity={1.2} background blur={0.03} rotation={1.4} />
					<KeyLight position={[10, 14, 6]} intensity={4.4} color="#ffe6c4" size={8} target={[0, -0.5, -2]} />
				</>
			) : (
				<>
					<HdrLight name="hdr_night" intensity={0.10 + 0.06 * moon} background="#02030a" />
					<SkyDome glow={moon} />
					<Stars t={t} count={7000} radius={900} brightness={0.6 + 0.6 * (1 - moon)} />
					<SkyMoon m={moon} />
					<KeyLight position={[m.x + 8, m.y + 6, m.z]} intensity={1.6 * lit} color="#b9c9ff" size={14} target={[0, 0, -4]} />
					<directionalLight position={[6, 7, 9]} intensity={0.55 + 0.4 * (1 - moon)} color="#8ea4d6" />
					<directionalLight position={[-14, 6, -30]} intensity={0.9 * moon} color="#c8d6ff" />
				</>
			)}
			<Ocean t={t} moon={moon} level={level} amp={amp} day={day ? 1 : 0} />
			{/* the sea floor near shore, revealed when the tide is lower */}
			<mesh rotation={[-Math.PI / 2 + 0.06, 0, 0]} position={[0, -1.3, -6]} receiveShadow>
				<planeGeometry args={[80, 40]} />
				<meshStandardMaterial color={day ? "#4a4438" : "#1a1c20"} roughness={0.7} />
			</mesh>
			{ROCKS.map((r, i) => <Model key={i} name="boulder" position={[r[0], -0.9, r[1]]} rotation={[0, r[3], 0]} scale={r[2]} tint="#5b5f66" />)}
			<TideLine y={0.02} o={tideLine} />
			{life > 0 && (
				<group position={[0.4, -0.45, -1.6]} rotation={[-1.05, 0.15, 0]}>
					<ShoreLife t={t} dry={dry} />
				</group>
			)}
		</>
	);
};

/* ------------------------------------------------------------------ turtle beach */

const useShellTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d')!;
		x.fillStyle = '#3a2f22';
		x.fillRect(0, 0, 256, 256);
		x.strokeStyle = '#1c150e';
		x.lineWidth = 7;
		for (let r = 0; r < 3; r++)
			for (let k = 0; k < 6; k++) {
				const cx = 40 + k * 36 + (r % 2) * 18, cy = 60 + r * 60;
				x.beginPath();
				for (let a = 0; a < 6; a++) x.lineTo(cx + 24 * Math.cos((a * Math.PI) / 3), cy + 24 * Math.sin((a * Math.PI) / 3));
				x.closePath();
				x.stroke();
			}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		return t;
	}, []);

/** stylised hatchling (about 5 cm): domed scuted carapace, pale plastron, head on a short neck, long front flippers
 * swept back and paddling, small rear flippers; a dragged track behind it in the sand */
const Turtle: React.FC<{p: number[]; heading: number; t: number; ph: number; track: number}> = ({p, heading, t, ph, track}) => {
	const shell = useShellTex();
	const f = Math.sin(t * 7 + ph);
	return (
		<group position={p as [number, number, number]} rotation={[0, heading, 0]} scale={0.05}>
			<mesh geometry={DOME_GEO} position={[0, 0.18, 0]} scale={[0.72, 0.9, 1]} castShadow>
				<meshStandardMaterial map={shell} roughness={0.45} color="#6b5a46" side={THREE.DoubleSide} />
			</mesh>
			{/* centre ridge (keel) */}
			<mesh position={[0, 0.66, 0]} scale={[0.05, 0.05, 0.85]}>
				<sphereGeometry args={[1, 12, 8]} />
				<meshStandardMaterial color="#3a3026" roughness={0.5} />
			</mesh>
			<mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.7, 0.98, 1]}>
				<circleGeometry args={[1, 28]} />
				<meshStandardMaterial color="#b8ab92" roughness={0.7} />
			</mesh>
			<group position={[0, 0.3, 0.95]} rotation={[0.25 + 0.08 * f, 0, 0]}>
				<mesh position={[0, 0, 0.22]} scale={[0.26, 0.22, 0.34]} castShadow>
					<sphereGeometry args={[1, 20, 14]} />
					<meshStandardMaterial color="#2a241d" roughness={0.5} />
				</mesh>
				{[-1, 1].map((sx) => (
					<mesh key={sx} position={[sx * 0.16, 0.08, 0.38]} scale={0.045}>
						<sphereGeometry args={[1, 10, 8]} />
						<meshStandardMaterial color="#050505" roughness={0.15} />
					</mesh>
				))}
			</group>
			{[-1, 1].map((sx) => (
				<group key={`f${sx}`} position={[sx * 0.62, 0.2, 0.45]} rotation={[0, sx * (0.9 + 0.5 * f * sx), 0]}>
					<mesh position={[sx * 0.55, -0.04, -0.1]} rotation={[0, sx * -0.5, sx * -0.15]} scale={[0.62, 0.035, 0.17]} castShadow>
						<sphereGeometry args={[1, 18, 10]} />
						<meshStandardMaterial color="#26201a" roughness={0.55} />
					</mesh>
				</group>
			))}
			{[-1, 1].map((sx) => (
				<mesh key={`r${sx}`} position={[sx * 0.45, 0.15, -0.8]} rotation={[0, sx * (0.5 - 0.3 * f * sx), 0]} scale={[0.25, 0.03, 0.12]} castShadow>
					<sphereGeometry args={[1, 12, 8]} />
					<meshStandardMaterial color="#26201a" roughness={0.55} />
				</mesh>
			))}
			{track > 0.01 && (
				<mesh position={[0, 0.004 / 0.05, -1 - (track / 0.05) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
					<planeGeometry args={[1.5, track / 0.05]} />
					<meshStandardMaterial color="#3d3326" roughness={1} transparent opacity={0.55} />
				</mesh>
			)}
		</group>
	);
};

const LAMPS = [[-4, -9], [0.5, -10], [5, -9.5], [9.5, -10.5]];
const StreetLamp: React.FC<{x: number; z: number}> = ({x, z}) => (
	<group position={[x, 0, z]}>
		<mesh position={[0, 2.2, 0]} castShadow>
			<cylinderGeometry args={[0.06, 0.08, 4.4, 12]} />
			<meshStandardMaterial color="#2b2d31" metalness={0.7} roughness={0.4} />
		</mesh>
		<mesh position={[0.35, 4.35, 0]}>
			<boxGeometry args={[0.8, 0.08, 0.2]} />
			<meshStandardMaterial color="#2b2d31" metalness={0.7} roughness={0.4} />
		</mesh>
		<mesh position={[0.65, 4.28, 0]}>
			<boxGeometry args={[0.32, 0.05, 0.16]} />
			<meshBasicMaterial color={[6, 3.6, 1.2] as unknown as THREE.Color} toneMapped={false} />
		</mesh>
		<pointLight position={[0.65, 4.1, 0]} color="#ffb060" intensity={40} distance={30} decay={1.6} />
		<Halo position={[0.65, 4.25, 0.05]} size={2.4} o={0.7} color="#ffb070" />
	</group>
);

/** Night beach, no Moon: dark sea behind (+z), streetlights inland (-z); hatchlings crawl toward the lamps. */
const Beach: React.FC<{t: number; crawl: number}> = ({t, crawl}) => {
	const sand = usePBR('desert', 40);
	const turtles = useMemo(() => new Array(18).fill(0).map((_, i) => ({x: (hash(i, 21) - 0.5) * 1.2, z: 1.0 + hash(i, 22) * 1.0, ph: hash(i, 23) * 6, sp: 0.6 + hash(i, 24) * 0.5})), []);
	return (
		<>
			<HdrLight name="hdr_night" intensity={0.22} background="#010207" />
			<SkyDome glow={0} />
			<Stars t={t} count={7000} radius={900} brightness={1.1} />
			<KeyLight position={[1.5, 3.2, -8]} intensity={3.8} color="#ffae5c" size={5} target={[0, 0, 1.5]} />
			<directionalLight position={[-2, 6, 10]} intensity={0.5} color="#a9b8e8" />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[200, 200]} />
				<meshStandardMaterial {...sand} roughness={1} color="#8a8070" />
			</mesh>
			<group position={[0, -0.3, 470]}>
				<Ocean t={t} moon={0} level={0} amp={0.6} />
			</group>
			{LAMPS.map(([x, z], i) => <StreetLamp key={i} x={x} z={z} />)}
			<Halo position={[2, 0.5, -70]} size={90} o={0.3} color="#ff9a4a" />
			{turtles.map((tu, i) => {
				const d = crawl * tu.sp;
				return <Turtle key={i} p={[tu.x + d * 0.15, 0, tu.z - d]} heading={Math.PI + (hash(i, 25) - 0.5) * 0.5} t={t} ph={tu.ph} track={0.15 + d} />;
			})}
		</>
	);
};

/* ------------------------------------------------------------------ Earth and Moon in space */

const R = 6;
const SUN = new THREE.Vector3(0.85, 0.25, 0.45).normalize();
/** Earth with a glowing spin axis; `tilt` radians; `frost` 0..1 (ice age look) */
const Space: React.FC<{t: number; tilt?: number; frost?: number; moonX?: number; moonOn?: number; axis?: number; orbit?: number; gap?: number; laser?: number}> = ({t, tilt = 0.41, frost = 0, moonX = 26, moonOn = 1, axis = 0, orbit = 0, gap = 0, laser = 0}) => (
	<>
		<HdrLight name="hdr_studio" intensity={0.03} background="#02030a" />
		<Stars t={t} count={7000} radius={900} brightness={0.9} />
		<Earth radius={R} tilt={tilt} sunDir={SUN} lit={1} city={1.1} frost={frost} spin={t * 0.15} t={t * 6} spec={0.6} />
		{axis > 0.002 && (
			<group rotation={[0, 0, tilt]}>
				<mesh>
					<cylinderGeometry args={[0.04, 0.04, R * 2.9, 12]} />
					<meshBasicMaterial color={[4, 3.2, 0.8] as unknown as THREE.Color} toneMapped={false} transparent opacity={axis} />
				</mesh>
			</group>
		)}
		{moonOn > 0.002 && <Moon radius={R * 0.273} position={[moonX, 0.5, -4]} sunDir={SUN} lit={1.2 * moonOn} spin={t * 0.05} />}
		{orbit > 0.002 && (
			<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.5, -4]}>
				<torusGeometry args={[moonX, 0.03, 8, 256]} />
				<meshBasicMaterial color="#8fa6d8" transparent opacity={0.35 * orbit} toneMapped={false} />
			</mesh>
		)}
		{gap > 0.002 && (
			// the extra distance: a yellow bracket growing from the old orbit to the Moon
			<mesh position={[26 + (moonX - 26) / 2, -1.6, -4]}>
				<boxGeometry args={[Math.max(0.01, moonX - 26), 0.08, 0.08]} />
				<meshBasicMaterial color={[4, 3.2, 0.8] as unknown as THREE.Color} toneMapped={false} transparent opacity={gap} />
			</mesh>
		)}
		{laser > 0.002 && (
			<mesh position={[(R + moonX) / 2, 0.45, -2]} rotation={[0, Math.atan2(2, moonX - R), Math.PI / 2]}>
				<cylinderGeometry args={[0.035, 0.035, moonX - R, 8]} />
				<meshBasicMaterial color={[0.6, 5, 0.9] as unknown as THREE.Color} toneMapped={false} transparent opacity={laser} blending={THREE.AdditiveBlending} />
			</mesh>
		)}
	</>
);

/* ------------------------------------------------------------------ lunar retroreflector */

/** a 10x10 array of corner-cube reflectors in an aluminium tray on grey regolith; Earth in the black sky; green laser */
const Mirror: React.FC<{t: number; laser: number; hit: number}> = ({t, laser, hit}) => {
	const ground = usePBR('stone', 30);
	const cells = useMemo(() => {
		const out: number[][] = [];
		for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) out.push([-0.27 + i * 0.06, -0.27 + j * 0.06]);
		return out;
	}, []);
	const beamTop = [-1.6, 3.4, -12];
	const target = [0, 0.18, 0];
	const dir = new THREE.Vector3(target[0] - beamTop[0], target[1] - beamTop[1], target[2] - beamTop[2]);
	const len = dir.length();
	const mid = [(beamTop[0] + target[0]) / 2, (beamTop[1] + target[1]) / 2, (beamTop[2] + target[2]) / 2];
	const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
	return (
		<>
			<HdrLight name="hdr_studio" intensity={0.12} background="#000000" />
			<Stars t={t} count={4000} radius={900} brightness={0.5} />
			<KeyLight position={[8, 3.5, 4]} intensity={4.2} color="#fff6ea" size={4} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={[120, 120]} />
				<meshStandardMaterial {...ground} roughness={1} color="#8d8c8a" />
			</mesh>
			{/* footprints of boots in the dust, a few shallow dark ovals */}
			{new Array(8).fill(0).map((_, i) => (
				<mesh key={i} rotation={[-Math.PI / 2, 0, 0.3]} position={[1.0 + i * 0.32, 0.004, 0.9 - i * 0.18 + (i % 2) * 0.18]}>
					<circleGeometry args={[0.07, 20]} />
					<meshStandardMaterial color="#4a4946" roughness={1} transparent opacity={0.8} />
				</mesh>
			))}
			<group position={[0, 0.14, 0]} rotation={[0.45, 0.3, 0]}>
				<mesh castShadow receiveShadow>
					<boxGeometry args={[0.66, 0.04, 0.66]} />
					<meshStandardMaterial color="#cfd2d6" metalness={0.95} roughness={0.28} />
				</mesh>
				{cells.map(([x, z], i) => (
					<mesh key={i} position={[x, 0.035, z]} rotation={[0, 0, 0]}>
						<cylinderGeometry args={[0.025, 0.025, 0.02, 28]} />
						<meshPhysicalMaterial color="#9fb2c8" metalness={1} roughness={0.05} envMapIntensity={2.2} emissive={[0.2, 2.0, 0.4] as unknown as THREE.Color} emissiveIntensity={hit * 0.015 * hash(i, 31)} />
					</mesh>
				))}
				{/* legs */}
				{[[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].map(([x, z], i) => (
					<mesh key={`l${i}`} position={[x, -0.08, z]}>
						<cylinderGeometry args={[0.012, 0.012, 0.16, 8]} />
						<meshStandardMaterial color="#b9b6b0" metalness={0.9} roughness={0.3} />
					</mesh>
				))}
			</group>
			{/* Earth hanging in the black sky */}
			<Earth radius={1.15} position={[-1.6, 3.4, -12]} tilt={0.41} sunDir={new THREE.Vector3(1, 0.2, 0.4).normalize()} lit={1} city={0.6} frost={0} spin={t * 0.1} t={t * 6} spec={0.5} />
			{laser > 0.002 && (
				<mesh position={mid as [number, number, number]} quaternion={q}>
					<cylinderGeometry args={[0.008, 0.008, len, 8]} />
					<meshBasicMaterial color={[0.25, 3.2, 0.5] as unknown as THREE.Color} toneMapped={false} transparent opacity={laser} blending={THREE.AdditiveBlending} />
				</mesh>
			)}
			<Halo position={[0, 0.25, 0]} size={0.7} o={0.45 * hit} color="#7dff9a" />
		</>
	);
};

/* ------------------------------------------------------------------ Moon vs Venus */

const Compare: React.FC<{t: number; moonO: number; venusO: number}> = ({t, moonO, venusO}) => (
	<>
		<HdrLight name="hdr_studio" intensity={0.02} background="#010207" />
		<SkyDome glow={0.2} />
		<Stars t={t} count={6000} radius={900} brightness={0.8} />
		{moonO > 0.002 && (
			<group>
				<Moon radius={0.95} position={[-0.25, 0.6, 0]} sunDir={new THREE.Vector3(0.1, 0.05, 1).normalize()} lit={1.4 * moonO} spin={-1.2} />
				<Halo position={[-0.25, 0.6, 0.5]} size={9} o={0.8 * moonO} />
			</group>
		)}
		<mesh position={[0.9, -1.9, 0]}>
			<sphereGeometry args={[0.035, 16, 12]} />
			<meshBasicMaterial color={[3, 3, 2.6] as unknown as THREE.Color} toneMapped={false} transparent opacity={venusO} />
		</mesh>
		<Halo position={[0.9, -1.9, 0.1]} size={0.6} o={0.6 * venusO} color="#fff3d8" />
	</>
);

/* ------------------------------------------------------------------ cameras */

const View: React.FC<{t: number; keys: CamKey[]; shake?: number[]}> = ({t, keys, shake = [0, 0, 0]}) => {
	const c = camPath(keys, t, 0.05);
	return <Cam t={t} pos={c.pos.map((v, i) => v + shake[i])} look={c.look} fov={c.fov} roll={c.roll} />;
};
const move = (a: number[], b: number[], la: number[], lb: number[], fov: number, dur = 2.2, roll = 0, roll0 = 0): CamKey[] => [{t: 0, pos: a, look: la, fov, roll: roll0}, {t: 0.08, pos: b, look: lb, fov, dur, roll}];

// the sea (Moon straight ahead at -z, low)
const S_HOOK = move([0, 1.5, 6], [0, 1.4, 3.5], [0, 4.6, -40], [0, 4.8, -40], 46, 3.2);
const S_UP = move([0, 1.6, 3.5], [0.4, 1.5, 3.2], [0, 6, -30], [0.5, 30, -20], 52, 1.4);
const S_SEA = move([1.5, 0.9, 1.2], [0.6, 0.6, -0.4], [-1, -0.4, -8], [-1, -0.2, -10], 46, 2.0, -0.04);
const S_TIDE = move([7, 1.4, 4], [5.5, 1.1, 3], [0, -0.4, -4], [0, -0.6, -4], 44, 3.0, 0.03);
const S_LIFE = move([1.05, 0.5, -0.15], [0.9, 0.42, -0.35], [0.35, -0.5, -1.65], [0.42, -0.52, -1.65], 40, 2.6);
const S_DARK = move([-2, 2.2, 7], [-1.2, 2.0, 5.5], [0, 2.0, -40], [0, 2.4, -40], 52, 2.4);
const C_A = move([0, 0, 9], [0, 0, 8], [0, 0, 0], [0, 0, 0], 40, 3.0);
const B_LOW = move([0.1, 0.75, 2.0], [0.05, 0.62, 1.7], [0, 0, 0.9], [0, 0, 0.7], 42, 2.0);
const B_WIDE = move([0.3, 0.55, 3.0], [0.25, 0.5, 2.7], [0, 0.6, -6], [0, 0.7, -7], 46, 2.2, 0.03);
const E_TILT = move([0, 1, 33], [2, 1, 29], [0, 0, 0], [0, 0, 0], 44, 3.0);
const E_ICE = move([10, 4, 28], [8, 3, 25], [0, 0, 0], [0, 0, 0], 44, 2.0, -0.03);
const E_WIDE = move([16, 7, 62], [16, 6, 57], [14, 0, -2], [15, 0, -2], 44, 2.2);
const E_LEAVE = move([18, 5, 50], [22, 5, 52], [15, 0, -3], [18, 0, -3], 46, 2.4);
const M_PANEL = move([1.1, 0.85, 1.6], [0.85, 0.7, 1.3], [-0.1, 0.25, 0], [-0.1, 0.25, 0], 40, 2.2);
const M_BEAM = move([1.5, 0.75, 2.1], [1.3, 0.68, 1.85], [-0.3, 0.45, -0.9], [-0.25, 0.42, -0.9], 46, 1.8, 0.04);
const E_GAP = move([18, 4, 56], [20, 4, 53], [16, 0, -3], [18, 0, -3], 44, 2.4);

/* ------------------------------------------------------------------ the reel */

export const Moon002: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const raw = anchors(words, [
		['vanished', 'vanish'],
		['not the sky', 'not the', 'not'],
		['youd notice', 'you would notice', 'notice the sea', 'notice'],
		['at the very', 'the very next', 'very next', 'high tide'],
		['and the crabs', 'the crabs', 'crabs'],
		['get stranded', 'stranded'],
		['then the night', 'the night goes', 'night goes'],
		['a full moon', 'full moon', 'full'],
		['baby turtles', 'baby', 'turtles'],
		['and over', 'over a few', 'few hundred'],
		['no seasons', 'seasons at all', 'seasons'],
		['heres the twist', 'here is the twist', 'twist'],
		['the moon is already', 'is already', 'already'],
		['astronauts left', 'astronauts'],
		['and lasers', 'lasers'],
		['drifting', 'almost four', 'almost'],
		['even tonight', 'even'],
	]);
	const [aVan, aNot, aYoud, aAt, aCrabs, aStr, aThen, aFull, aBaby, aOver, aNo, aTwist, aAlr, aAstro, aLas, aDrift, aEven] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const LOOP = voiceEnd + 0.3;
	const mid = (a: number, b: number, f = 0.5) => a + (b - a) * f;
	/** the Moon over the sea during the hook: there, then gone with a quick fade on "vanished" */
	const moonHook = 1 - smoother(clamp01((t - aVan - 0.15) / 0.45));
	const LOW = -0.75; // the new, lower high tide

	const shots: Shot[] = [
		// HOOK: the night sea under a low full Moon; it vanishes on "vanished"
		{start: 0, end: aNot, render: (lt) => (<><Preload /><Shore t={t} moon={moonHook} /><View t={lt} keys={S_HOOK} /></>)},
		// not the sky: the camera tilts up to an empty sky
		{start: aNot, end: aYoud, render: (lt) => (<><Preload /><Shore t={t} moon={0} /><View t={lt} keys={S_UP} /></>)},
		// you'd notice the sea: down to the waves on the rocks
		{start: aYoud, end: aAt, render: (lt) => (<><Preload /><Shore t={t} moon={0.12} /><View t={lt} keys={S_SEA} /></>), lens: () => ({focus: 6, bokeh: 1.2, range: 6})},
		// next high tide, a third as high: the sea drops below the old tide line
		{start: aAt, end: aCrabs, render: (lt) => (<><Preload /><Shore t={t} moon={0} day level={LOW * smoother(clamp01((lt - 0.4) / 1.6))} tideLine={clamp01(lt / 0.4)} amp={0.8} /><View t={lt} keys={S_TIDE} /></>), lens: () => ({focus: 8, bokeh: 0.2, range: 10})},
		// crabs, mussels and kelp, stranded: close on the rock
		{start: aCrabs, end: aThen, render: (lt) => (<><Preload /><Shore t={t} moon={0} day level={LOW} tideLine={1} life={1} dry={smoother(clamp01((t - aStr + 0.3) / 1.0))} amp={0.8} /><View t={lt} keys={S_LIFE} /></>), lens: (lt) => ({focus: 1.5 - 0.08 * clamp01(lt / 2), bokeh: 1.5, range: 0.7})},
		// then the night goes black
		{start: aThen, end: aFull, render: (lt) => (<><Preload /><Shore t={t} moon={0.12 * (1 - clamp01(lt / 0.7))} level={LOW} amp={0.8} /><View t={lt} keys={S_DARK} /></>), lens: () => ({focus: 20, bokeh: 0.05, range: 40})},
		// a full Moon vs Venus
		{start: aFull, end: aBaby, render: (lt) => (<><Preload /><Compare t={t} moonO={smoother(clamp01(lt / 0.4))} venusO={smoother(clamp01((lt - 0.8) / 0.4))} /><View t={lt} keys={C_A} /></>), lens: () => ({focus: 8, bokeh: 0.05, range: 20})},
		// baby turtles crawl toward streetlights
		{start: aBaby, end: mid(aBaby, aOver, 0.55), render: (lt) => (<><Preload /><Beach t={t} crawl={0.3 + lt * 0.18} /><View t={lt} keys={B_LOW} /></>), lens: () => ({focus: 1.05, bokeh: 1.4, range: 0.6})},
		{start: mid(aBaby, aOver, 0.55), end: aOver, render: (lt) => (<><Preload /><Beach t={t} crawl={0.6 + lt * 0.18} /><View t={lt} keys={B_WIDE} /></>), lens: () => ({focus: 1.9, bokeh: 1.0, range: 1.6})},
		// over a few hundred thousand years, Earth's tilt swings
		{start: aOver, end: aNo, render: (lt) => (<><Preload /><Space t={t} moonOn={0} axis={1} tilt={0.41 + 0.5 * Math.sin(lt * 2.2)} /><View t={lt} keys={E_TILT} /></>), lens: () => ({focus: 20, bokeh: 0.05, range: 30})},
		// no seasons, then brutal ones: upright, then far over and frozen
		{start: aNo, end: aTwist, render: (lt, d) => (<><Preload /><Space t={t} moonOn={0} axis={1} tilt={smoother(clamp01((lt - d * 0.45) / 0.5)) * 1.05} frost={smoother(clamp01((lt - d * 0.5) / 0.6))} /><View t={lt} keys={E_ICE} /></>), lens: () => ({focus: 16, bokeh: 0.05, range: 30})},
		// here's the twist: the Moon is back, wide shot of Earth and Moon
		{start: aTwist, end: aAlr, render: (lt) => (<><Preload /><Space t={t} moonOn={1} orbit={clamp01(lt / 0.5)} /><View t={lt} keys={E_WIDE} shake={kicks(lt, [0.05], 0.04)} /></>), lens: () => ({focus: 40, bokeh: 0.05, range: 60})},
		// the Moon is already leaving
		{start: aAlr, end: aAstro, render: (lt) => (<><Preload /><Space t={t} moonOn={1} orbit={1} moonX={26 + 3 * smoother(clamp01(lt / 1.6))} gap={clamp01(lt / 0.5)} /><View t={lt} keys={E_LEAVE} /></>), lens: () => ({focus: 34, bokeh: 0.05, range: 60})},
		// astronauts left mirrors up there
		{start: aAstro, end: aLas, render: (lt) => (<><Preload /><Mirror t={t} laser={0} hit={0} /><View t={lt} keys={M_PANEL} /></>), lens: () => ({focus: 1.4, bokeh: 1.6, range: 0.8})},
		// lasers bounced off them
		{start: aLas, end: aDrift, render: (lt) => (<><Preload /><Mirror t={t} laser={clamp01(lt / 0.25)} hit={clamp01((lt - 0.2) / 0.2)} /><View t={lt} keys={M_BEAM} /></>), lens: () => ({focus: 2.6, bokeh: 1.0, range: 2.5})},
		// drifting almost 4 cm a year: the gap grows
		{start: aDrift, end: aEven, render: (lt) => (<><Preload /><Space t={t} moonOn={1} orbit={1} moonX={29 + 1.5 * smoother(clamp01(lt / 2))} gap={1} laser={0.7} /><View t={lt} keys={E_GAP} /></>), lens: () => ({focus: 34, bokeh: 0.05, range: 60})},
		// even tonight: back to the opening frame (same camera keys, same wave time) = exact loop
		{start: aEven, end: end + 3, render: (lt) => (<><Preload /><Shore t={t - LOOP} moon={1} /><View t={Math.max(0, lt - (LOOP - aEven))} keys={S_HOOK} /></>)},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			msaa={4}
			grade={{bloom: 0.9, threshold: 0.72, saturation: 0, grain: 0.12, vignette: 0.7}}
			music={music ? {src: music, bed: 0.3} : undefined}
			sfx={[
				{at: aVan + 0.15, src: 'sfx/forceField_000.wav', volume: 0.05, dur: 1.2},
				{at: aAt + 0.4, src: 'sfx/engineCircular_002.wav', volume: 0.03, dur: 1.4},
				{at: aTwist + 0.02, src: 'sfx/impactBell_heavy_001.wav', volume: 0.05, dur: 1.0},
				{at: aLas + 0.05, src: 'sfx/forceField_002.wav', volume: 0.04, dur: 0.8},
			]}
			overlays={
				<>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,6,0.5) 0%, rgba(4,4,6,0.22) 22%, rgba(4,4,6,0) 38%)'}} />
					<Title kicker="WHAT IF" text="The Moon vanished tonight" at={0} until={aNot} size={112} />
					<Title kicker="FIRST SIGN" text="Not the sky" at={aNot + 0.05} until={aYoud} size={130} />
					<Counter unit=" H" top={250} until={aAt + 1.2} roll={Math.max(0.6, aAt - aYoud - 0.2)}
						stages={[
							{t: aYoud, value: 0, label: 'Moon gone'},
							{t: aAt, value: 12, label: 'next high tide'},
						]}
					/>
					<Title kicker="NEXT HIGH TIDE" text="A third as high" at={aAt + 1.25} until={aCrabs} size={112} />
					<Title kicker="MUSSELS AND KELP" text="Left stranded" at={aCrabs + 0.05} until={aThen} size={124} />
					<Title kicker="TONIGHT" text="Night goes black" at={aThen + 0.05} until={aFull} size={120} />
					<Readout label="FULL MOON VS VENUS" value=">1,000x" at={aFull + 0.3} until={aBaby} color="#cfe0ff" top={250} />
					<Title kicker="HATCHING SEASON" text="Lost turtles" at={aBaby + 0.05} until={aOver} size={124} />
					<Counter unit=" YRS" top={250} until={aTwist} log roll={Math.max(0.8, aNo - aOver - 0.3)}
						stages={[
							{t: aOver, value: 1, label: 'tilt holds'},
							{t: aNo, value: 300000, label: 'tilt swings'},
						]}
					/>
					<Title kicker="BUT" text="The twist" at={aTwist + 0.05} until={aAlr} size={140} />
					<Title kicker="RIGHT NOW" text="Already leaving" at={aAlr + 0.05} until={aAstro} size={124} />
					<Title kicker="LEFT BY ASTRONAUTS" text="Mirrors on the Moon" at={aAstro + 0.05} until={aDrift} size={112} />
					<Readout label="DRIFTING AWAY" value="3.8 CM / YEAR" at={aDrift + 0.2} until={aEven} color={YELLOW} top={250} />
				</>
			}
		/>
	);
};
