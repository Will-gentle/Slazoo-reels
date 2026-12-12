import React, {useMemo} from 'react';
import * as THREE from 'three';
import {rng} from '../../three/rand';

/* ------------------------------------------------------------------ textures */

const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) => {
	const cv = document.createElement('canvas');
	cv.width = w;
	cv.height = h;
	draw(cv.getContext('2d')!, w, h);
	const t = new THREE.CanvasTexture(cv);
	t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.anisotropy = 8;
	return t;
};

/** Paper fibres: warm off-white base, thousands of thin curved fibres, fine mottling. */
const drawFibres = (c: CanvasRenderingContext2D, w: number, h: number, base: string, ink: string, n = 9000, seed = 7) => {
	const r = rng(seed);
	c.fillStyle = base;
	c.fillRect(0, 0, w, h);
	for (let i = 0; i < 2600; i++) {
		c.fillStyle = `rgba(120,100,70,${r() * 0.035})`;
		const s = 6 + r() * 40;
		c.fillRect(r() * w, r() * h, s, s);
	}
	c.lineCap = 'round';
	for (let i = 0; i < n; i++) {
		const x = r() * w, y = r() * h, a = r() * Math.PI * 2, len = 8 + r() ** 2 * 60;
		c.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${0.15 + r() * 0.35})` : ink.replace('A', String(0.04 + r() * 0.1));
		c.lineWidth = 0.6 + r() * 1.3;
		c.beginPath();
		c.moveTo(x, y);
		c.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.5, y + Math.sin(a + 0.6) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
		c.stroke();
	}
};

export const usePaperTex = (tint = '#f4efe4') =>
	useMemo(() => {
		const map = canvasTex(1024, 1024, (c, w, h) => drawFibres(c, w, h, tint, 'rgba(140,120,90,A)'));
		const bump = canvasTex(1024, 1024, (c, w, h) => drawFibres(c, w, h, '#808080', 'rgba(20,20,20,A)', 12000, 9), false);
		return {map, bump};
	}, [tint]);

/** Crinkled foil: low-frequency dents plus fine creases, used as a bump map. */
export const useFoilBump = () =>
	useMemo(
		() =>
			canvasTex(
				1024,
				1024,
				(c, w, h) => {
					const r = rng(21);
					c.fillStyle = '#808080';
					c.fillRect(0, 0, w, h);
					for (let i = 0; i < 260; i++) {
						const x = r() * w, y = r() * h, rad = 30 + r() * 160;
						const g = c.createRadialGradient(x, y, 0, x, y, rad);
						const v = r() < 0.5 ? 255 : 0;
						g.addColorStop(0, `rgba(${v},${v},${v},${0.08 + r() * 0.12})`);
						g.addColorStop(1, `rgba(${v},${v},${v},0)`);
						c.fillStyle = g;
						c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
					}
					for (let i = 0; i < 320; i++) {
						c.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)';
						c.lineWidth = 0.8 + r() * 1.6;
						c.beginPath();
						let x = r() * w, y = r() * h;
						c.moveTo(x, y);
						for (let k = 0; k < 4; k++) {
							x += (r() - 0.5) * 160;
							y += (r() - 0.5) * 160;
							c.lineTo(x, y);
						}
						c.stroke();
					}
				},
				false,
			),
		[],
	);

/** Text / drawing on paper (worksheet, equation, labels). Drawn once. */
export const useDrawTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, key: string) =>
	// eslint-disable-next-line react-hooks/exhaustive-deps
	useMemo(() => canvasTex(w, h, draw), [key]);

/* ------------------------------------------------------------------ folding slab */

/**
 * A thick sheet (or stack of `layers` sheets) whose right half (x > hinge) folds up and over
 * to the left around a cylinder. Every layer bends at its own radius, so outer layers spend
 * more length in the curve: exactly the paper Gallivan's equation accounts for.
 * Local frame: x along the length (centred), y up through the thickness (centred), z across.
 */
type SlabProps = {
	length: number;
	width: number;
	thick: number;
	theta: number;
	layers?: number;
	hinge?: number;
	radius?: number;
	glow?: number;
	glowColor?: string;
	kind?: 'paper' | 'gold' | 'tissue';
	segs?: number;
	position?: number[];
	rotation?: number[];
	stripe?: number;
	perf?: number;
};

export const FoldSlab: React.FC<SlabProps> = ({length, width, thick, theta, layers = 1, hinge = 0, radius, glow = 0, glowColor = '#ffb24a', kind = 'paper', segs = 320, position = [0, 0, 0], rotation = [0, 0, 0], stripe = 1, perf = 0}) => {
	const paper = usePaperTex(kind === 'tissue' ? '#f7f5f0' : '#f3eee2');
	const foil = useFoilBump();
	const U = useMemo(
		() => ({
			uTheta: {value: 0},
			uHinge: {value: 0},
			uR: {value: 0.01},
			uT: {value: 0.01},
			uLayers: {value: 1},
			uGlow: {value: 0},
			uGlowC: {value: new THREE.Color(glowColor)},
			uStripe: {value: 1},
			uPerf: {value: 0},
			uLen: {value: 1},
		}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);
	U.uTheta.value = theta;
	U.uHinge.value = hinge;
	U.uR.value = radius ?? Math.max(thick * 0.6, 0.002);
	U.uT.value = thick;
	U.uLayers.value = layers;
	U.uGlow.value = glow;
	(U.uGlowC.value as THREE.Color).set(glowColor);
	U.uStripe.value = stripe;
	U.uPerf.value = perf;
	U.uLen.value = length;

	const mat = useMemo(() => {
		const m =
			kind === 'gold'
				? new THREE.MeshPhysicalMaterial({color: '#e8b04a', metalness: 1, roughness: 0.22, bumpMap: foil, bumpScale: 2.2, clearcoat: 0.3, clearcoatRoughness: 0.3})
				: new THREE.MeshPhysicalMaterial({color: '#ffffff', map: paper.map, bumpMap: paper.bump, bumpScale: 0.9, roughness: 0.86, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff6e6')});
		m.side = THREE.DoubleSide;
		m.onBeforeCompile = (sh) => {
			Object.assign(sh.uniforms, U);
			const head = /* glsl */ `
uniform float uTheta; uniform float uHinge; uniform float uR; uniform float uT; uniform float uLayers; uniform float uGlow; uniform float uStripe; uniform float uPerf; uniform float uLen; uniform vec3 uGlowC;
varying float vY0; varying float vSide; varying float vCurve; varying float vX;
float bendPhi(vec3 p){ float s = p.x - uHinge; if (s <= 0.0) return 0.0; float y0 = p.y + uT*0.5; float d = uR + (uT - y0); return min(s/d, uTheta); }
`;
			sh.vertexShader = head + sh.vertexShader;
			sh.vertexShader = sh.vertexShader
				.replace(
					'#include <beginnormal_vertex>',
					`vec3 objectNormal = vec3(normal);
{ float ph = bendPhi(position); float c0 = cos(ph), s0 = sin(ph); objectNormal = vec3(objectNormal.x*c0 - objectNormal.y*s0, objectNormal.x*s0 + objectNormal.y*c0, objectNormal.z); }
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif`,
				)
				.replace(
					'#include <begin_vertex>',
					`vec3 transformed = vec3(position);
float y0 = position.y + uT*0.5;
vY0 = clamp(y0 / max(uT, 1e-6), 0.0, 1.0);
vSide = abs(normal.y) < 0.5 ? 1.0 : 0.0;
vX = position.x;
vCurve = 0.0;
{ float s = position.x - uHinge;
  if (s > 0.0 && uTheta > 0.0) {
    float d = uR + (uT - y0);
    vec2 ax = vec2(uHinge, uT*0.5 + uR);
    float phi = min(s/d, uTheta);
    vec2 p = ax + d*vec2(sin(phi), -cos(phi));
    if (s/d > uTheta) { p += (s - d*uTheta)*vec2(cos(uTheta), sin(uTheta)); }
    else { vCurve = 1.0; }
    transformed.x = p.x; transformed.y = p.y;
  } }`,
				);
			sh.fragmentShader = head + sh.fragmentShader;
			sh.fragmentShader = sh.fragmentShader
				.replace(
					'#include <map_fragment>',
					`#include <map_fragment>
{ float q = vY0 * uLayers; float f = fract(q); float aa = fwidth(q);
  float line = 1.0 - smoothstep(0.0, max(0.12, aa*1.5), min(f, 1.0-f));
  float shade = mix(1.0, 0.45, line * uStripe);
  shade = mix(shade, 0.82, smoothstep(0.35, 1.2, aa));
  diffuseColor.rgb *= mix(1.0, shade, vSide);
  if (uPerf > 0.0) { float pf = fract(vX / uPerf); float hole = 1.0 - smoothstep(0.0, 0.006 / uPerf, min(pf, 1.0 - pf)); diffuseColor.rgb *= 1.0 - 0.18 * hole * (1.0 - vSide); }
}`,
				)
				.replace(
					'#include <emissivemap_fragment>',
					`#include <emissivemap_fragment>
totalEmissiveRadiance += uGlowC * uGlow * vCurve;`,
				);
		};
		m.customProgramCacheKey = () => 'fold015-' + kind;
		return m;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [kind]);
	const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1, segs, 1, 1), [segs]);
	// scale must not distort the bend, so bake dimensions into the geometry
	const sized = useMemo(() => {
		const g = geo.clone();
		g.scale(length, thick, width);
		return g;
	}, [geo, length, thick, width]);
	return <mesh geometry={sized} material={mat} position={position as [number, number, number]} rotation={rotation as [number, number, number]} castShadow receiveShadow />;
};

/* ------------------------------------------------------------------ fold sequence */

const easeFold = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Fold state after p folds (fractional part = progress of the current fold). Single direction
 * (alt = false: always halves the length, like Gallivan's long strip) or alternating (alt = true:
 * halves length, then width, like folding a sheet of A4). The near-left corner stays pinned. */
export const foldState = (p: number, L0: number, T0: number, W0 = 1, alt = false) => {
	const k = Math.max(0, Math.floor(p + 1e-6));
	const f = p - k;
	const kx = alt ? Math.ceil(k / 2) : k, kz = alt ? Math.floor(k / 2) : 0;
	const Lx = L0 / 2 ** kx, Lz = W0 / 2 ** kz, T = T0 * 2 ** k;
	const alongZ = alt && k % 2 === 1;
	return {k, f, Lx, Lz, L: Lx, T, layers: 2 ** k, theta: Math.PI * easeFold(f), alongZ, cx: -L0 / 2 + Lx / 2, cz: -W0 / 2 + Lz / 2, size: Math.max(Lx, Lz)};
};

export const FoldSeq: React.FC<{p: number; L0: number; T0: number; width: number; alt?: boolean; kind?: 'paper' | 'gold' | 'tissue'; glow?: number; spring?: number}> = ({p, L0, T0, width, alt = false, kind = 'paper', glow = 0, spring = 0}) => {
	const s = foldState(p, L0, T0, width, alt);
	return (
		<group position={[s.cx, s.T / 2, alt ? s.cz : 0]} rotation={[0, s.alongZ ? -Math.PI / 2 : 0, 0]}>
			<FoldSlab length={s.alongZ ? s.Lz : s.Lx} width={s.alongZ ? s.Lx : alt ? s.Lz : width} thick={s.T} layers={s.layers} theta={spring || s.theta} kind={kind} glow={glow} radius={Math.max(s.T * 0.5, 0.002)} />
		</group>
	);
};

/** A finished folded block of given size, sitting on y = 0. */
export const Block: React.FC<{size: number[]; layers: number; position?: number[]; kind?: 'paper' | 'gold' | 'tissue'; rotation?: number}> = ({size, layers, position = [0, 0, 0], kind = 'tissue', rotation = 0}) => (
	<group position={position as [number, number, number]} rotation={[0, rotation, 0]}>
		<group position={[0, size[1] / 2, 0]}>
			<FoldSlab length={size[0]} width={size[2]} thick={size[1]} layers={layers} theta={0} kind={kind} segs={8} />
		</group>
	</group>
);

/* ------------------------------------------------------------------ toilet roll */

export const Roll: React.FC<{radius: number; core?: number; width: number; spin: number; position?: number[]}> = ({radius, core = 0.022, width, spin, position = [0, 0, 0]}) => {
	const paper = usePaperTex('#f7f5f0');
	const side = useMemo(
		() =>
			canvasTex(512, 512, (c, w, h) => {
				c.fillStyle = '#efece6';
				c.fillRect(0, 0, w, h);
				for (let r = 10; r < w / 2; r += 2.2) {
					c.strokeStyle = `rgba(150,140,125,${0.15 + 0.15 * Math.sin(r)})`;
					c.lineWidth = 1;
					c.beginPath();
					c.arc(w / 2, h / 2, r, 0, Math.PI * 2);
					c.stroke();
				}
			}),
		[],
	);
	return (
		<group position={position as [number, number, number]} rotation={[0, 0, 0]}>
			<group rotation={[spin, 0, 0]}>
				<mesh rotation={[0, 0, Math.PI / 2]} castShadow>
					<cylinderGeometry args={[radius, radius, width, 96, 1, true]} />
					<meshPhysicalMaterial map={paper.map} bumpMap={paper.bump} bumpScale={0.8} roughness={0.9} sheen={0.5} sheenColor="#ffffff" side={THREE.DoubleSide} />
				</mesh>
				{[-1, 1].map((sgn) => (
					<mesh key={sgn} position={[(sgn * width) / 2, 0, 0]} rotation={[0, (sgn * Math.PI) / 2, 0]}>
						<ringGeometry args={[core, radius, 96]} />
						<meshStandardMaterial map={side} roughness={0.95} side={THREE.DoubleSide} />
					</mesh>
				))}
				<mesh rotation={[0, 0, Math.PI / 2]}>
					<cylinderGeometry args={[core, core, width * 1.002, 48, 1, true]} />
					<meshStandardMaterial color="#9a7a55" roughness={0.9} side={THREE.DoubleSide} />
				</mesh>
			</group>
		</group>
	);
};
