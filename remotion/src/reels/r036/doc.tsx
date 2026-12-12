import React, {useMemo} from 'react';
import * as THREE from 'three';
import {random} from 'remotion';
import {NOISE} from '../../three/glsl';
import {usePBR} from './tex';

/** Building blocks for 036: a 2008 lab file in an archive (desk, paper, film, CRT, buttons, brain). */

export const INK = '#2a2118';
export const AMBER = '#ffb347';
export const PAPER = '#efe4cc';

/** Canvas texture, drawn once per dependency set. */
export const useCanvasTex = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 1024, h = 1024, deps: unknown[] = []) =>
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

/** Aged paper: base tone, fibres, foxing, soft edge darkening. */
export const paperBase = (c: CanvasRenderingContext2D, w: number, h: number, seed = 1, tone = PAPER) => {
	c.fillStyle = tone;
	c.fillRect(0, 0, w, h);
	const R = (i: number) => random(`p${seed}-${i}`);
	for (let i = 0; i < 5000; i++) {
		c.fillStyle = `rgba(110,80,40,${R(i) * 0.05})`;
		c.fillRect(R(i + 9e4) * w, R(i + 8e4) * h, 1 + R(i + 7e4) * 3, 1 + R(i + 6e4) * 2);
	}
	for (let i = 0; i < 400; i++) {
		c.strokeStyle = `rgba(90,70,40,${0.03 + R(i + 5e4) * 0.05})`;
		c.lineWidth = 0.6;
		c.beginPath();
		const x = R(i + 4e4) * w, y = R(i + 3e4) * h;
		c.moveTo(x, y);
		c.lineTo(x + (R(i + 2e4) - 0.5) * 40, y + (R(i + 1e4) - 0.5) * 40);
		c.stroke();
	}
	for (let i = 0; i < 14; i++) {
		const g = c.createRadialGradient(R(i + 11) * w, R(i + 12) * h, 0, R(i + 11) * w, R(i + 12) * h, 20 + R(i + 13) * 70);
		g.addColorStop(0, 'rgba(150,100,40,0.10)');
		g.addColorStop(1, 'rgba(150,100,40,0)');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
	}
	const e = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
	e.addColorStop(0, 'rgba(120,80,30,0)');
	e.addColorStop(1, 'rgba(120,80,30,0.28)');
	c.fillStyle = e;
	c.fillRect(0, 0, w, h);
};

export const TYPE = '"Courier New", "DejaVu Sans Mono", monospace';
export const SERIF = 'Georgia, "DejaVu Serif", serif';

/** A sheet of paper with a gentle curl (bend along x). */
export const Sheet: React.FC<{tex: THREE.Texture; w: number; h: number; position?: number[]; rotation?: number[]; curl?: number; rough?: number}> = ({tex, w, h, position = [0, 0, 0], rotation = [-Math.PI / 2, 0, 0], curl = 0.03, rough = 0.92}) => {
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(w, h, 24, 24);
		const p = g.attributes.position as THREE.BufferAttribute;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2);
			p.setZ(i, 0.012 + curl * (x * x * 0.6 + Math.max(0, y) ** 3 * 0.8));
		}
		g.computeVertexNormals();
		return g;
	}, [w, h, curl]);
	return (
		<mesh geometry={geo} position={position as [number, number, number]} rotation={rotation as [number, number, number]} receiveShadow>
			<meshStandardMaterial map={tex} roughness={rough} side={THREE.DoubleSide} />
		</mesh>
	);
};

/** Wooden desk top with real Poly Haven wood. */
export const Desk: React.FC<{size?: number; y?: number}> = ({size = 14, y = 0}) => {
	const m = usePBR('wood', [3, 3]);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
			<planeGeometry args={[size, size]} />
			<meshStandardMaterial {...m} color="#b8b0a6" roughness={0.7} />
		</mesh>
	);
};

/** Plaster archive wall behind things. */
export const Wall: React.FC<{z?: number; color?: string}> = ({z = -4, color = '#8a7a66'}) => {
	const m = usePBR('plaster', [4, 3]);
	return (
		<mesh position={[0, 3, z]}>
			<planeGeometry args={[24, 14]} />
			<meshStandardMaterial {...m} color={color} roughness={0.95} />
		</mesh>
	);
};

/** Warm desk lamp key with shadows + cool fill. */
export const Lamp: React.FC<{pos?: number[]; target?: number[]; power?: number; fill?: number}> = ({pos = [2.5, 4.5, 2], target = [0, 0, 0], power = 60, fill = 0.35}) => {
	const tgt = useMemo(() => new THREE.Object3D(), []);
	tgt.position.set(target[0], target[1], target[2]);
	return (
		<>
			<primitive object={tgt} />
			<spotLight position={pos as [number, number, number]} target={tgt} intensity={power} angle={0.65} penumbra={0.8} distance={20} decay={1.6} color="#ffd9a8" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.04} />
			<directionalLight position={[-4, 3, -2]} intensity={fill} color="#9fb6d8" />
		</>
	);
};

/** Floating dust in the lamp beam. */
export const Dust: React.FC<{t: number; center?: number[]; spread?: number; n?: number; seed?: number}> = ({t, center = [0, 1, 0], spread = 3, n = 500, seed = 3}) => {
	const geo = useMemo(() => {
		const g = new THREE.BufferGeometry();
		const a = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) {
			a[i * 3] = (random(`d${seed}x${i}`) - 0.5) * spread;
			a[i * 3 + 1] = (random(`d${seed}y${i}`) - 0.5) * spread;
			a[i * 3 + 2] = (random(`d${seed}z${i}`) - 0.5) * spread;
		}
		g.setAttribute('position', new THREE.BufferAttribute(a, 3));
		return g;
	}, [n, spread, seed]);
	return (
		<points geometry={geo} position={[center[0] + Math.sin(t * 0.3) * 0.05, center[1] + t * 0.03, center[2]]} rotation={[0, t * 0.04, 0]}>
			<pointsMaterial size={0.012} color="#ffe2b8" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
		</points>
	);
};

// ------------------------------------------------------------------ brain
const BRAIN_V = /* glsl */ `
${NOISE}
uniform float uT;
varying vec3 vN; varying vec3 vP; varying vec3 vW; varying float vR;
void main(){
  vec3 p = position;
  // brain-ish shaping: flatter underside, temporal lobe bulge low at the side-front
  if (p.y < 0.0) p.y *= 0.72;
  p.y -= 0.18 * smoothstep(0.1, 0.9, -p.z) * smoothstep(0.0, -0.6, p.y + 0.2);
  p.x *= 1.0 + 0.12 * smoothstep(0.2, -0.5, p.y);
  // domain-warped ridged noise = winding gyri / sulci
  vec3 q = p * 4.6;
  q += 0.55 * vec3(snoise(p * 1.7 + 3.1), snoise(p * 1.7 + 7.7), snoise(p * 1.7 + 1.3));
  float r = 1.0 - abs(snoise(q));
  r = pow(r, 3.0);
  float r2 = 1.0 - abs(snoise(q * 2.1 + 4.0));
  float d = r * 0.07 + r2 * r2 * 0.015;
  p += normal * d;
  vR = r;
  vP = position;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BRAIN_F = /* glsl */ `
uniform vec3 uBase; uniform vec3 uGlow; uniform float uPatch; uniform vec3 uPatchPos; uniform float uSpread; uniform float uT;
varying vec3 vN; varying vec3 vP; varying vec3 vW; varying float vR;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float fr = pow(1.0 - abs(dot(normalize(vN), V)), 2.2);
  float groove = smoothstep(0.05, 0.6, vR);
  vec3 col = uBase * (0.10 + 0.30 * groove) + uBase * fr * 0.6;
  float dp = distance(vP, uPatchPos);
  float pulse = 0.82 + 0.18 * sin(uT * 6.0);
  float patchK = smoothstep(0.6 + uSpread, 0.0, dp) * uPatch * pulse;
  col += uGlow * patchK * (1.8 + 1.5 * groove);
  float a = clamp(0.12 + fr * 0.6 + patchK * 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, a);
}`;

/** Translucent specimen brain (two hemispheres), with a glowing frontopolar patch. Front is +z. */
export const Brain: React.FC<{t: number; patch?: number; spread?: number; position?: number[]; rotation?: number[]; scale?: number; base?: string}> = ({t, patch = 0, spread = 0, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, base = '#7c9fbf'}) => {
	const mats = useMemo(
		() =>
			[0, 1].map(
				() =>
					new THREE.ShaderMaterial({
						vertexShader: BRAIN_V,
						fragmentShader: BRAIN_F,
						transparent: true,
						depthWrite: false,
						side: THREE.DoubleSide,
						blending: THREE.AdditiveBlending,
						uniforms: {uT: {value: 0}, uBase: {value: new THREE.Color(base)}, uGlow: {value: new THREE.Color(AMBER).multiplyScalar(1.6)}, uPatch: {value: 0}, uPatchPos: {value: new THREE.Vector3()}, uSpread: {value: 0}},
					}),
			),
		[base],
	);
	const geo = useMemo(() => new THREE.SphereGeometry(1, 160, 110), []);
	mats.forEach((m, i) => {
		m.uniforms.uT.value = t;
		m.uniforms.uPatch.value = patch;
		m.uniforms.uSpread.value = spread;
		// patch at the front pole of each hemisphere (local coords, front = +z, slightly up)
		m.uniforms.uPatchPos.value.set(i === 0 ? 0.35 : -0.35, 0.15, 0.95);
	});
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={scale}>
			{[0, 1].map((i) => (
				<mesh key={i} geometry={geo} material={mats[i]} position={[i === 0 ? 0.42 : -0.42, 0, 0]} scale={[0.5, 0.62, 0.95]} />
			))}
			{/* cerebellum */}
			<mesh geometry={geo} material={mats[0]} position={[0, -0.5, -0.65]} scale={[0.62, 0.3, 0.34]} />
			{patch > 0 && <pointLight position={[0, 0.2, 1.2]} intensity={patch * 3} color={AMBER} distance={4} />}
		</group>
	);
};

// ------------------------------------------------------------------ scan slices
/** Draws a generic procedural axial brain slice (MRI-like greyscale) into a canvas. */
export const drawSlice = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, hot = 0) => {
	c.save();
	c.fillStyle = '#050505';
	c.fillRect(x, y, w, h);
	c.translate(x + w / 2, y + h / 2);
	const rx = w * 0.36 * (0.85 + 0.15 * Math.sin(k * 1.3)), ry = h * 0.42;
	c.fillStyle = '#d8d8d8';
	c.beginPath();
	c.ellipse(0, 0, rx + 8, ry + 8, 0, 0, Math.PI * 2);
	c.fill();
	c.fillStyle = '#3a3a3a';
	c.beginPath();
	c.ellipse(0, 0, rx + 2, ry + 2, 0, 0, Math.PI * 2);
	c.fill();
	// gyri: wobbly concentric contours
	for (let ring = 0; ring < 7; ring++) {
		const s = 1 - ring * 0.12;
		c.beginPath();
		for (let a = 0; a <= 200; a++) {
			const th = (a / 200) * Math.PI * 2;
			const wob = 1 + 0.06 * Math.sin(th * (14 + ring * 3) + k * 2 + ring) + 0.03 * Math.sin(th * 31 + k);
			const px = Math.cos(th) * rx * s * wob, py = Math.sin(th) * ry * s * wob;
			if (a === 0) c.moveTo(px, py);
			else c.lineTo(px, py);
		}
		c.closePath();
		const g = 110 + ring * 18;
		c.fillStyle = `rgb(${g},${g},${g})`;
		c.fill();
	}
	// midline + ventricles
	c.strokeStyle = '#1b1b1b';
	c.lineWidth = 3;
	c.beginPath();
	c.moveTo(0, -ry);
	c.lineTo(0, ry);
	c.stroke();
	c.fillStyle = '#151515';
	for (const sx of [-1, 1]) {
		c.beginPath();
		c.ellipse(sx * rx * 0.13, ry * 0.05, rx * 0.07, ry * 0.22 * (0.6 + 0.4 * Math.sin(k)), sx * 0.25, 0, Math.PI * 2);
		c.fill();
	}
	if (hot > 0) {
		const gr = c.createRadialGradient(rx * 0.25, -ry * 0.72, 0, rx * 0.25, -ry * 0.72, rx * 0.35);
		gr.addColorStop(0, `rgba(255,170,60,${0.95 * hot})`);
		gr.addColorStop(1, 'rgba(255,120,30,0)');
		c.fillStyle = gr;
		c.fillRect(-w / 2, -h / 2, w, h);
	}
	c.restore();
};

/** 35 mm-style film strip of scan slices, laid on a light table. */
export const FilmStrip: React.FC<{frames?: number; position?: number[]; rotation?: number[]; hotFrame?: number}> = ({frames = 12, position = [0, 0, 0], rotation = [-Math.PI / 2, 0, 0], hotFrame = -1}) => {
	const fw = 360, fh = 300;
	const tex = useCanvasTex(
		(c, w, h) => {
			c.fillStyle = '#1a120a';
			c.fillRect(0, 0, w, h);
			for (let i = 0; i < frames; i++) {
				const x = 30 + i * (fw + 40);
				drawSlice(c, x, 70, fw, fh, i * 0.7, i === hotFrame ? 1 : 0);
				c.fillStyle = 'rgba(255,190,90,0.85)';
				c.font = `bold 22px ${TYPE}`;
				c.fillText(`SL ${String(i + 1).padStart(2, '0')}`, x + 4, 400);
			}
			c.fillStyle = 'rgba(255,240,210,0.9)';
			for (let i = 0; i < w / 40; i++) {
				c.fillRect(10 + i * 40, 18, 22, 28);
				c.fillRect(10 + i * 40, h - 46, 22, 28);
			}
		},
		30 + frames * (fw + 40),
		440,
		[frames, hotFrame],
	);
	const W = (30 + frames * (fw + 40)) / 440;
	return (
		<mesh position={position as [number, number, number]} rotation={rotation as [number, number, number]}>
			<planeGeometry args={[W, 1]} />
			<meshStandardMaterial map={tex} emissiveMap={tex} emissive="#fff4dc" emissiveIntensity={0.9} roughness={0.35} transparent opacity={0.97} />
		</mesh>
	);
};

/** Glowing light table surface. */
export const LightTable: React.FC<{w?: number; h?: number; position?: number[]; power?: number}> = ({w = 8, h = 2.4, position = [0, -0.01, 0], power = 1}) => (
	<group position={position as [number, number, number]}>
		<mesh rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[w, h]} />
			<meshStandardMaterial color="#1a1612" emissive="#fff1d6" emissiveIntensity={0.55 * power} roughness={0.3} />
		</mesh>
		<mesh position={[0, -0.06, 0]}>
			<boxGeometry args={[w + 0.25, 0.1, h + 0.25]} />
			<meshStandardMaterial color="#3a3530" metalness={0.6} roughness={0.4} />
		</mesh>
	</group>
);

// ------------------------------------------------------------------ CRT + letters
const LETTERS = 'QWERTZUIOPASDFGHJKLYXCVBNM';
export const letterAt = (t: number) => LETTERS[Math.floor(t * 4) % LETTERS.length];

const screenGeo = (() => {
	const g = new THREE.PlaneGeometry(1.28, 0.98, 32, 32);
	const p = g.attributes.position as THREE.BufferAttribute;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i) / 0.64, y = p.getY(i) / 0.49;
		p.setZ(i, 0.06 * (1 - x * x * 0.5 - y * y * 0.5));
	}
	g.computeVertexNormals();
	return g;
})();
export const CRT: React.FC<{letter: string; boxed?: number; position?: number[]; rotation?: number[]; on?: number}> = ({letter, boxed = 0, position = [0, 0, 0], rotation = [0, 0, 0], on = 1}) => {
	const scr = useCanvasTex(
		(c, w, h) => {
			c.fillStyle = '#031208';
			c.fillRect(0, 0, w, h);
			const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
			g.addColorStop(0, 'rgba(60,255,140,0.18)');
			g.addColorStop(1, 'rgba(0,0,0,0)');
			c.fillStyle = g;
			c.fillRect(0, 0, w, h);
			c.fillStyle = '#7dffb0';
			c.shadowColor = '#5dff9a';
			c.shadowBlur = 30;
			c.font = `bold 300px ${TYPE}`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText(letter, w / 2, h / 2 + 10);
			c.shadowBlur = 0;
			c.font = `bold 26px ${TYPE}`;
			c.textAlign = 'left';
			c.fillStyle = 'rgba(125,255,176,0.7)';
			c.fillText('> STREAM  500 ms', 30, 46);
			c.fillText('> PRESS L / R WHEN READY', 30, h - 30);
			if (boxed > 0) {
				c.strokeStyle = `rgba(255,190,80,${boxed})`;
				c.lineWidth = 10;
				c.strokeRect(w / 2 - 150, h / 2 - 160, 300, 320);
			}
			for (let y = 0; y < h; y += 4) {
				c.fillStyle = 'rgba(0,0,0,0.28)';
				c.fillRect(0, y, w, 2);
			}
		},
		640,
		512,
		[letter, Math.round(boxed * 10)],
	);
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]}>
			{/* beige housing */}
			<mesh position={[0, 0, -0.45]} castShadow>
				<boxGeometry args={[1.7, 1.45, 1.3]} />
				<meshStandardMaterial color="#cdbf9f" roughness={0.6} />
			</mesh>
			<mesh position={[0, 0, 0.21]}>
				<boxGeometry args={[1.7, 1.45, 0.06]} />
				<meshStandardMaterial color="#d8cba9" roughness={0.55} />
			</mesh>
			{/* bezel recess */}
			<mesh position={[0, 0.05, 0.245]}>
				<boxGeometry args={[1.36, 1.06, 0.02]} />
				<meshStandardMaterial color="#2a2620" roughness={0.5} />
			</mesh>
			{/* curved glass screen */}
			<mesh position={[0, 0.05, 0.25]} geometry={screenGeo}>
				<meshStandardMaterial map={scr} emissiveMap={scr} emissive="#ffffff" emissiveIntensity={1.1 * on} roughness={0.12} metalness={0.1} />
			</mesh>
			<mesh position={[0.6, -0.6, 0.26]}>
				<cylinderGeometry args={[0.035, 0.035, 0.03, 24]} />
				<meshStandardMaterial color="#59ff8a" emissive="#59ff8a" emissiveIntensity={2 * on} />
			</mesh>
			<pointLight position={[0, 0, 1.2]} intensity={2.2 * on} color="#6dffa5" distance={4} />
		</group>
	);
};

/** Period push button box with a label on the cap and an LED. */
export const Button: React.FC<{label: string; press?: number; led?: number; position?: number[]}> = ({label, press = 0, led = 0, position = [0, 0, 0]}) => {
	const cap = useCanvasTex(
		(c, w, h) => {
			c.fillStyle = '#e8e2d2';
			c.fillRect(0, 0, w, h);
			c.fillStyle = '#1e1a14';
			c.font = `bold 170px ${SERIF}`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText(label, w / 2, h / 2 + 8);
		},
		256,
		256,
		[label],
	);
	return (
		<group position={position as [number, number, number]}>
			<mesh position={[0, 0.12, 0]} castShadow receiveShadow>
				<boxGeometry args={[0.9, 0.24, 0.9]} />
				<meshStandardMaterial color="#8a8178" metalness={0.3} roughness={0.45} />
			</mesh>
			<mesh position={[0, 0.3 - press * 0.07, 0]} castShadow>
				<cylinderGeometry args={[0.3, 0.32, 0.14, 48]} />
				<meshStandardMaterial color="#e6dfcd" roughness={0.45} />
			</mesh>
			<mesh position={[0, 0.372 - press * 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<circleGeometry args={[0.29, 48]} />
				<meshStandardMaterial map={cap} roughness={0.5} />
			</mesh>
			<mesh position={[0.32, 0.245, 0.32]}>
				<sphereGeometry args={[0.045, 16, 16]} />
				<meshStandardMaterial color="#ff5a3a" emissive="#ff6a3a" emissiveIntensity={0.2 + led * 6} />
			</mesh>
			{led > 0 && <pointLight position={[0.32, 0.4, 0.32]} intensity={led * 1.2} color="#ff6a3a" distance={1.5} />}
		</group>
	);
};

/** Coin: brass disc with relief rim. */
export const Coin: React.FC<{position?: number[]; rotation?: number[]}> = ({position = [0, 0, 0], rotation = [0, 0, 0]}) => {
	const face = useCanvasTex(
		(c, w, h) => {
			const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
			g.addColorStop(0, '#f3d589');
			g.addColorStop(1, '#a87b2c');
			c.fillStyle = g;
			c.fillRect(0, 0, w, h);
			c.strokeStyle = 'rgba(80,50,10,0.6)';
			c.lineWidth = 10;
			c.beginPath();
			c.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
			c.stroke();
			c.fillStyle = 'rgba(80,50,10,0.75)';
			c.font = `bold 210px ${SERIF}`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText('50', w / 2, h / 2 + 10);
		},
		512,
		512,
	);
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]}>
			<mesh castShadow>
				<cylinderGeometry args={[0.5, 0.5, 0.07, 96]} />
				<meshStandardMaterial color="#d8a94a" metalness={0.7} roughness={0.32} emissive="#3a2508" />
			</mesh>
			{[1, -1].map((s) => (
				<mesh key={s} position={[0, s * 0.0355, 0]} rotation={[-s * Math.PI / 2, 0, 0]}>
					<circleGeometry args={[0.49, 96]} />
					<meshStandardMaterial map={face} metalness={0.6} roughness={0.35} emissive="#ffffff" emissiveMap={face} emissiveIntensity={0.12} />
				</mesh>
			))}
		</group>
	);
};

/** Rubber stamp: wooden handle + rubber base. */
export const Stamp: React.FC<{position?: number[]}> = ({position = [0, 0, 0]}) => {
	return (
		<group position={position as [number, number, number]}>
			<pointLight position={[1.2, 2.2, 1.2]} intensity={4} color="#ffe2c0" distance={4} />
			<mesh position={[0, 0.06, 0]} castShadow>
				<boxGeometry args={[1.5, 0.12, 0.7]} />
				<meshStandardMaterial color="#7a1d14" roughness={0.8} />
			</mesh>
			<mesh position={[0, 0.2, 0]} castShadow>
				<boxGeometry args={[1.55, 0.16, 0.75]} />
				<meshStandardMaterial color="#b07a45" roughness={0.55} emissive="#2a1608" />
			</mesh>
			<mesh position={[0, 0.55, 0]} castShadow>
				<cylinderGeometry args={[0.16, 0.22, 0.6, 32]} />
				<meshStandardMaterial color="#9a6535" roughness={0.45} emissive="#2a1608" />
			</mesh>
			<mesh position={[0, 0.92, 0]} castShadow>
				<sphereGeometry args={[0.26, 32, 24]} />
				<meshStandardMaterial color="#9a6535" roughness={0.4} emissive="#2a1608" />
			</mesh>
		</group>
	);
};

/** MRI-style scanner: a thick white ring with a bore, and a patient bed. */
export const Scanner: React.FC<{t: number}> = ({t}) => {
	const shape = useMemo(() => {
		const s = new THREE.Shape();
		s.moveTo(-2.2, -2.2);
		s.lineTo(2.2, -2.2);
		s.lineTo(2.2, 1.9);
		s.quadraticCurveTo(2.2, 2.3, 1.8, 2.3);
		s.lineTo(-1.8, 2.3);
		s.quadraticCurveTo(-2.2, 2.3, -2.2, 1.9);
		s.lineTo(-2.2, -2.2);
		const hole = new THREE.Path();
		hole.absarc(0, 0.35, 0.9, 0, Math.PI * 2, true);
		s.holes.push(hole);
		return new THREE.ExtrudeGeometry(s, {depth: 2.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 96});
	}, []);
	const floor = usePBR('concrete', 4);
	return (
		<group>
			<mesh geometry={shape} position={[0, 0, -1.1]} castShadow receiveShadow>
				<meshStandardMaterial color="#e9e6df" roughness={0.35} />
			</mesh>
			{/* bore lining */}
			<mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
				<cylinderGeometry args={[0.9, 0.9, 2.35, 96, 1, true]} />
				<meshStandardMaterial color="#cfd3d6" roughness={0.3} side={THREE.BackSide} />
			</mesh>
			{/* light ring inside bore */}
			<mesh position={[0, 0.35, 1.0]}>
				<torusGeometry args={[0.89, 0.015, 8, 96]} />
				<meshBasicMaterial color={[1.6, 1.5, 1.3]} toneMapped={false} />
			</mesh>
			{/* front trim rings, seam line, control panel */}
			<mesh position={[0, 0.35, 1.19]}>
				<torusGeometry args={[1.02, 0.07, 16, 128]} />
				<meshStandardMaterial color="#b9b6ae" roughness={0.3} metalness={0.2} />
			</mesh>
			<mesh position={[0, 0.35, 1.2]}>
				<torusGeometry args={[1.32, 0.012, 8, 128]} />
				<meshStandardMaterial color="#6f6b64" roughness={0.6} />
			</mesh>
			<mesh position={[1.45, 1.55, 1.19]}>
				<boxGeometry args={[0.55, 0.32, 0.03]} />
				<meshStandardMaterial color="#1c1f1d" roughness={0.3} />
			</mesh>
			<mesh position={[1.45, 1.55, 1.21]}>
				<planeGeometry args={[0.46, 0.22]} />
				<meshBasicMaterial color={[0.25, 1.1 + 0.15 * Math.sin(t * 5), 0.55]} toneMapped={false} />
			</mesh>
			<mesh position={[-1.5, -1.2, 1.19]}>
				<boxGeometry args={[0.7, 0.06, 0.03]} />
				<meshStandardMaterial color="#8c887f" roughness={0.4} />
			</mesh>
			<mesh position={[0, 2.23, 0]}>
				<boxGeometry args={[4.5, 0.03, 2.4]} />
				<meshStandardMaterial color="#cbc6bb" roughness={0.5} />
			</mesh>
			{/* bed */}
			<mesh position={[0, -0.25, 1.8]} castShadow receiveShadow>
				<boxGeometry args={[0.9, 0.12, 4.2]} />
				<meshStandardMaterial color="#d9d3c8" roughness={0.5} />
			</mesh>
			<mesh position={[0, -0.95, 2.8]}>
				<boxGeometry args={[0.7, 1.3, 1.6]} />
				<meshStandardMaterial color="#bfb8ab" roughness={0.6} />
			</mesh>
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.2, 0]} receiveShadow>
				<planeGeometry args={[30, 30]} />
				<meshStandardMaterial {...floor} color="#8d8579" />
			</mesh>
			<mesh position={[0, 0.35, -1.25]}>
				<circleGeometry args={[0.9, 64]} />
				<meshBasicMaterial color={[0.9 + 0.1 * Math.sin(t * 3), 0.85, 0.7]} toneMapped={false} />
			</mesh>
		</group>
	);
};


/** A loose typed page (background clutter for desk shots). */
export const LoosePage: React.FC<{seed: number; position: number[]; rotation?: number}> = ({seed, position, rotation = 0}) => {
	const tex = useCanvasTex(
		(c, w, h) => {
			paperBase(c, w, h, seed, '#ece2c8');
			c.fillStyle = 'rgba(42,33,24,0.7)';
			c.font = `bold 40px ${TYPE}`;
			c.fillText(`SUBJECT ${String(seed).padStart(2, '0')}`, 70, 110);
			c.fillStyle = 'rgba(42,33,24,0.38)';
			for (let i = 0; i < 18; i++) c.fillRect(70, 180 + i * 52, 760 - ((i * 37 + seed * 13) % 260), 13);
		},
		1024,
		1320,
		[seed],
	);
	return <Sheet tex={tex} w={2.0} h={2.58} position={position} rotation={[-Math.PI / 2, 0, rotation]} curl={0.02} />;
};
