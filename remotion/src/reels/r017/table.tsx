/**
 * 017 shuffled deck: macro-material family. A card-room table at night: a padded wooden rail around green felt,
 * a warm pendant lamp, real Poly Haven props in the background, and a 52-card deck drawn card by card.
 * 1 unit = 10 cm, so a poker-size card is 0.635 x 0.889 and Poly Haven models sit at scale 10.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {HdrLight, Model} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Block, Contact} from '../r019/cabinet';

export const CARD = {w: 0.635, h: 0.889, t: 0.0032};
export const hash = (i: number, k = 0) => ((Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453) % 1 + 1) % 1;

/* ------------------------------------------------------------------ card art (drawn, original) */

const PX = 512, PY = Math.round((512 * CARD.h) / CARD.w);
const RED = '#b3172b', INK = '#15151a';
const SUITS = ['S', 'H', 'D', 'C'] as const;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** Suit symbols as paths in a 100x100 box, so no font is needed for them. */
const suitPath = (s: string) => {
	const p = new Path2D();
	if (s === 'H') {
		p.moveTo(50, 92);
		p.bezierCurveTo(8, 60, 0, 40, 10, 22);
		p.bezierCurveTo(22, 2, 46, 8, 50, 28);
		p.bezierCurveTo(54, 8, 78, 2, 90, 22);
		p.bezierCurveTo(100, 40, 92, 60, 50, 92);
	} else if (s === 'D') {
		p.moveTo(50, 4);
		p.quadraticCurveTo(70, 30, 88, 50);
		p.quadraticCurveTo(70, 70, 50, 96);
		p.quadraticCurveTo(30, 70, 12, 50);
		p.quadraticCurveTo(30, 30, 50, 4);
	} else if (s === 'S') {
		p.moveTo(50, 4);
		p.bezierCurveTo(92, 40, 100, 58, 88, 72);
		p.bezierCurveTo(76, 84, 58, 78, 53, 68);
		p.quadraticCurveTo(56, 86, 68, 96);
		p.lineTo(32, 96);
		p.quadraticCurveTo(44, 86, 47, 68);
		p.bezierCurveTo(42, 78, 24, 84, 12, 72);
		p.bezierCurveTo(0, 58, 8, 40, 50, 4);
	} else {
		p.arc(50, 28, 20, 0, Math.PI * 2);
		p.moveTo(30, 60);
		p.arc(28, 60, 20, 0, Math.PI * 2);
		p.moveTo(92, 60);
		p.arc(72, 60, 20, 0, Math.PI * 2);
		p.moveTo(46, 60);
		p.quadraticCurveTo(50, 86, 34, 96);
		p.lineTo(66, 96);
		p.quadraticCurveTo(50, 86, 54, 60);
		p.closePath();
	}
	return p;
};

const pip = (x: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, flip = false) => {
	x.save();
	x.translate(cx, cy);
	if (flip) x.rotate(Math.PI);
	x.scale(size / 100, size / 100);
	x.translate(-50, -50);
	x.fill(suitPath(s));
	x.restore();
};

/** Pip layouts in a 0..1 box (classic positions). */
const LAYOUT: Record<string, number[][]> = {
	A: [[0.5, 0.5]],
	'2': [[0.5, 0.12], [0.5, 0.88]],
	'3': [[0.5, 0.12], [0.5, 0.5], [0.5, 0.88]],
	'4': [[0.15, 0.12], [0.85, 0.12], [0.15, 0.88], [0.85, 0.88]],
	'5': [[0.15, 0.12], [0.85, 0.12], [0.5, 0.5], [0.15, 0.88], [0.85, 0.88]],
	'6': [[0.15, 0.12], [0.85, 0.12], [0.15, 0.5], [0.85, 0.5], [0.15, 0.88], [0.85, 0.88]],
	'7': [[0.15, 0.12], [0.85, 0.12], [0.5, 0.31], [0.15, 0.5], [0.85, 0.5], [0.15, 0.88], [0.85, 0.88]],
	'8': [[0.15, 0.12], [0.85, 0.12], [0.5, 0.31], [0.15, 0.5], [0.85, 0.5], [0.5, 0.69], [0.15, 0.88], [0.85, 0.88]],
	'9': [[0.15, 0.12], [0.85, 0.12], [0.15, 0.37], [0.85, 0.37], [0.5, 0.5], [0.15, 0.63], [0.85, 0.63], [0.15, 0.88], [0.85, 0.88]],
	'10': [[0.15, 0.12], [0.85, 0.12], [0.5, 0.25], [0.15, 0.37], [0.85, 0.37], [0.15, 0.63], [0.85, 0.63], [0.5, 0.75], [0.15, 0.88], [0.85, 0.88]],
};

const roundRect = (x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) => {
	x.beginPath();
	x.moveTo(a + r, b);
	x.arcTo(a + w, b, a + w, b + h, r);
	x.arcTo(a + w, b + h, a, b + h, r);
	x.arcTo(a, b + h, a, b, r);
	x.arcTo(a, b, a + w, b, r);
	x.closePath();
};

/** Paper speckle so the card stock isn't a flat fill. */
const stock = (x: CanvasRenderingContext2D, base: string, seed: number) => {
	x.fillStyle = base;
	x.fillRect(0, 0, PX, PY);
	for (let i = 0; i < 2600; i++) {
		x.fillStyle = `rgba(${hash(i, seed) > 0.5 ? '255,255,255' : '60,40,20'},${0.025 + 0.03 * hash(i, seed + 1)})`;
		x.fillRect(hash(i, seed + 2) * PX, hash(i, seed + 3) * PY, 1.5, 1.5);
	}
};

const faceCanvas = (card: number) => {
	const c = document.createElement('canvas');
	c.width = PX;
	c.height = PY;
	const x = c.getContext('2d')!;
	const s = SUITS[Math.floor(card / 13)], r = RANKS[card % 13];
	stock(x, '#f6f1e6', card);
	x.fillStyle = s === 'H' || s === 'D' ? RED : INK;
	// corner indices, both ends
	for (const flip of [false, true]) {
		x.save();
		if (flip) {
			x.translate(PX, PY);
			x.rotate(Math.PI);
		}
		x.font = `800 ${r === '10' ? 70 : 84}px "DejaVu Sans", Arial, sans-serif`;
		x.textAlign = 'center';
		x.textBaseline = 'alphabetic';
		x.fillText(r, 56, 96);
		pip(x, s, 52, 128, 50);
		x.restore();
	}
	const box = {x: 120, y: 120, w: PX - 240, h: PY - 240};
	if (r === 'J' || r === 'Q' || r === 'K') {
		// court cards: an original framed monogram, not traditional court art
		x.save();
		x.strokeStyle = x.fillStyle as string;
		x.lineWidth = 6;
		roundRect(x, box.x, box.y, box.w, box.h, 18);
		x.stroke();
		x.lineWidth = 2;
		roundRect(x, box.x + 14, box.y + 14, box.w - 28, box.h - 28, 12);
		x.stroke();
		x.globalAlpha = 0.12;
		for (let i = -12; i < 24; i++) {
			x.beginPath();
			x.moveTo(box.x + i * 26, box.y + 14);
			x.lineTo(box.x + i * 26 + box.h, box.y + box.h - 14);
			x.stroke();
		}
		x.globalAlpha = 1;
		x.font = `700 200px "DejaVu Serif", Georgia, serif`;
		x.textAlign = 'center';
		x.textBaseline = 'middle';
		x.fillText(r, PX / 2, PY / 2 - 30);
		pip(x, s, PX / 2, PY / 2 + 120, 90);
		x.restore();
	} else {
		const pts = LAYOUT[r];
		const size = r === 'A' ? (s === 'S' ? 210 : 150) : 86;
		pts.forEach(([u, v]) => pip(x, s, box.x + u * box.w, box.y + v * box.h, size, v > 0.55));
	}
	return c;
};

const backCanvas = () => {
	const c = document.createElement('canvas');
	c.width = PX;
	c.height = PY;
	const x = c.getContext('2d')!;
	stock(x, '#f3eee2', 99);
	const m = 26;
	x.fillStyle = '#7d1420';
	roundRect(x, m, m, PX - 2 * m, PY - 2 * m, 16);
	x.fill();
	x.save();
	x.clip();
	// fine diamond lattice
	x.strokeStyle = 'rgba(240,214,170,0.55)';
	x.lineWidth = 2;
	for (let i = -40; i < 40; i++) {
		x.beginPath();
		x.moveTo(i * 22, 0);
		x.lineTo(i * 22 + PY, PY);
		x.stroke();
		x.beginPath();
		x.moveTo(i * 22, PY);
		x.lineTo(i * 22 + PY, 0);
		x.stroke();
	}
	x.restore();
	x.strokeStyle = '#f0d6aa';
	x.lineWidth = 5;
	roundRect(x, m + 14, m + 14, PX - 2 * m - 28, PY - 2 * m - 28, 10);
	x.stroke();
	// centre medallion
	x.fillStyle = '#7d1420';
	x.beginPath();
	x.ellipse(PX / 2, PY / 2, 92, 120, 0, 0, Math.PI * 2);
	x.fill();
	x.stroke();
	x.fillStyle = '#f0d6aa';
	pip(x, 'S', PX / 2, PY / 2 - 6, 120);
	return c;
};

/** Rounded-corner alpha, shared by every card. */
const alphaCanvas = () => {
	const c = document.createElement('canvas');
	c.width = PX;
	c.height = PY;
	const x = c.getContext('2d')!;
	x.fillStyle = '#000';
	x.fillRect(0, 0, PX, PY);
	x.fillStyle = '#fff';
	roundRect(x, 1, 1, PX - 2, PY - 2, 30);
	x.fill();
	return c;
};

const tex = (c: HTMLCanvasElement, srgb = true) => {
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
	t.anisotropy = 16;
	return t;
};

/** The same art mirrored across the long axis (cards turn over about their long side), for the underside of the sheet (so text never reads backwards). */
const mirror = (t: THREE.Texture) => {
	const m = t.clone();
	m.wrapT = THREE.RepeatWrapping;
	m.repeat.y = -1;
	m.offset.y = 1;
	m.needsUpdate = true;
	return m;
};
type Art = {faces: THREE.Texture[]; facesM: THREE.Texture[]; back: THREE.Texture; backM: THREE.Texture; alpha: THREE.Texture};
let cache: Art | null = null;
const getArt = () => {
	if (!cache) {
		const faces = new Array(52).fill(0).map((_, i) => tex(faceCanvas(i))), back = tex(backCanvas());
		cache = {faces, facesM: faces.map(mirror), back, backM: mirror(back), alpha: tex(alphaCanvas(), false)};
	}
	return cache;
};

/* ------------------------------------------------------------------ cards */

/** A flat card mesh, long side along X, lying in XZ; `bend` lifts the +X end by that height (a thumb riffle). */
const cardGeo = (bend: number, curl: number) => {
	const g = new THREE.PlaneGeometry(CARD.h, CARD.w, 28, 1);
	g.rotateX(-Math.PI / 2);
	const p = g.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const u = (p.getX(i) / CARD.h + 0.5); // 0 at the held end, 1 at the lifted end
		p.setY(i, bend * u * u + curl * Math.sin(Math.PI * u) * 0.5);
	}
	g.computeVertexNormals();
	return g;
};
const geoCache = new Map<string, THREE.BufferGeometry>();
const useCardGeo = (bend: number, curl: number) => {
	const k = `${bend.toFixed(3)}:${curl.toFixed(3)}`;
	let g = geoCache.get(k);
	if (!g) {
		g = cardGeo(Math.round(bend * 1000) / 1000, Math.round(curl * 1000) / 1000);
		geoCache.set(k, g);
	}
	return g;
};

export type CardPose = {pos: number[]; rot?: number[]; bend?: number; curl?: number; card: number; up?: boolean};

/** One card: face and back are separate sides of the same bent sheet. */
export const Card: React.FC<CardPose & {shadow?: boolean; core?: boolean; matte?: boolean}> = ({pos, rot = [0, 0, 0], bend = 0, curl = 0, card, up = false, shadow = true, core = true, matte = false}) => {
	const rough = matte ? 0.62 : 0.42, coat = matte ? 0.08 : 0.35;
	const art = getArt();
	const g = useCardGeo(bend, curl);
	const k = ((card % 52) + 52) % 52;
	return (
		<group position={pos as [number, number, number]} rotation={rot as [number, number, number]}>
			{/* upper side of the sheet (face when up), then the underside */}
			<mesh geometry={g} castShadow={shadow} receiveShadow>
				<meshPhysicalMaterial map={up ? art.faces[k] : art.back} alphaMap={art.alpha} alphaTest={0.5} alphaToCoverage roughness={rough} clearcoat={coat} clearcoatRoughness={0.3} side={THREE.FrontSide} />
			</mesh>
			<mesh geometry={g} castShadow={false} receiveShadow>
				<meshPhysicalMaterial map={up ? art.backM : art.facesM[k]} alphaMap={art.alpha} alphaTest={0.5} alphaToCoverage roughness={rough} clearcoat={coat} clearcoatRoughness={0.3} side={THREE.BackSide} />
			</mesh>
			{/* paper thickness: a slightly smaller, darker core just under the sheet fills the gap seen edge-on */}
			{core && <mesh geometry={g} position={[0, -CARD.t * 0.55, 0]} scale={[0.985, 1, 0.975]}>
				<meshStandardMaterial color="#cfc3a8" alphaMap={art.alpha} alphaTest={0.5} alphaToCoverage roughness={0.85} side={THREE.DoubleSide} />
			</mesh>}
		</group>
	);
};

/** Card edges seen from the side: fine cream stripes, one per card. */
const useEdgeTex = () =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 16;
		c.height = 256;
		const x = c.getContext('2d')!;
		for (let i = 0; i < 256; i++) {
			const v = 214 + 30 * hash(i, 5) - (i % 5 === 0 ? 40 : 0);
			x.fillStyle = `rgb(${v},${v - 8},${v - 22})`;
			x.fillRect(0, i, 16, 1);
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		return t;
	}, []);

/** A squared pile of `n` cards (block with striped edges) with a real top card. */
export const Pile: React.FC<{n: number; at: number[]; turn?: number; top?: number; up?: boolean}> = ({n, at, turn = 0, top = 0, up = false}) => {
	const edge = useEdgeTex();
	const h = Math.max(0.001, (n - 1) * CARD.t);
	const e = useMemo(() => {
		const t = edge.clone();
		t.repeat.set(1, n / 256);
		t.needsUpdate = true;
		return t;
	}, [edge, n]);
	return (
		<group position={at as [number, number, number]} rotation={[0, turn, 0]}>
			{n > 1 && (
				<mesh position={[0, h / 2, 0]} castShadow receiveShadow>
					<boxGeometry args={[CARD.h - 0.012, h, CARD.w - 0.012]} />
					<meshStandardMaterial map={e} roughness={0.8} />
				</mesh>
			)}
			<Card pos={[0, h + 0.0012, 0]} card={top} up={up} />
			<Contact at={[0, 0, 0]} w={CARD.h * 1.5} d={CARD.w * 1.6} o={0.7} />
		</group>
	);
};

/* ------------------------------------------------------------------ the room */

const Lamp: React.FC<{at: number[]; from: number[]; intensity: number; angle: number; color?: string}> = ({at, from, intensity, angle, color = '#ffd6a6'}) => {
	const l = useMemo(() => {
		const s = new THREE.SpotLight(color, intensity, 0, angle, 0.75, 2);
		s.castShadow = true;
		s.shadow.mapSize.set(2048, 2048);
		s.shadow.radius = 10;
		s.shadow.bias = -0.0002;
		s.shadow.normalBias = 0.008;
		s.shadow.camera.near = 0.5;
		s.shadow.camera.far = 30;
		return s;
	}, [color, intensity, angle]);
	l.position.set(from[0], from[1], from[2]);
	l.target.position.set(at[0], at[1], at[2]);
	l.target.updateMatrixWorld();
	return <primitive object={l} />;
};

/** Felt with a fine fabric weave, a padded leather rail and a wood edge; props far behind for the bokeh. */
export const Table: React.FC<{aim?: number[]; from?: number[]; power?: number; angle?: number; env?: number; hdr?: string; props?: boolean; hdrRot?: number; rim?: number[]; rimPower?: number}> = ({aim = [0, 0, 0], from = [-1.6, 6.5, 1.2], power = 260, angle = 0.5, env = 0.28, hdr = 'hdr_billiard', props = true, hdrRot = 2.2, rim = [2.5, 1.6, -4], rimPower = 22}) => {
	const felt = usePBR('fabric', [42, 42]);
	const leather = usePBR('acg_leather', [6, 1]);
	return (
		<>
			<HdrLight name={hdr} intensity={env} background blur={0.4} bgIntensity={0.07} rotation={hdrRot} clampMax={10} />
			<Lamp at={aim} from={from} intensity={power} angle={angle} />
			<directionalLight position={[5, 2.6, -5]} intensity={0.8} color="#a9c6ff" />
			{/* warm rim from behind, low, to separate card edges from the felt */}
			<spotLight position={rim as [number, number, number]} angle={0.5} penumbra={0.9} intensity={rimPower} distance={12} decay={2} color="#ffc98a" />
			{/* felt */}
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
				<planeGeometry args={[16, 12]} />
				<meshPhysicalMaterial color="#1f6a47" normalMap={felt.normalMap} roughnessMap={felt.roughnessMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughness={0.95} sheen={1} sheenRoughness={0.55} sheenColor="#4fae7c" />
			</mesh>
			{/* padded rail, far side */}
			<mesh position={[0, 0.14, -3.6]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
				<capsuleGeometry args={[0.2, 15, 8, 24]} />
				<meshPhysicalMaterial color="#2a1710" normalMap={leather.normalMap} roughnessMap={leather.roughnessMap} roughness={0.55} clearcoat={0.4} clearcoatRoughness={0.35} />
			</mesh>
			<Block size={[16, 0.18, 0.5]} at={[0, -0.02, -4.0]} grain="x" r={0.05} tile={2} color="#7a4a2e" boost={0.9} seed={2} />
			{props && (
				<>
					<Model name="book_set" position={[-3.2, 0, -6.4]} scale={10} tint="#a07a5a" />
					<Model name="bottle" position={[2.8, 0, -6.0]} scale={10} />
				</>
			)}
		</>
	);
};
