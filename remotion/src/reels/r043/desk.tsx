/**
 * 043 first digits: macro-material family. A late-night bookkeeper's desk: a real cash register printing a tape of
 * doublings, coin stacks (one coin = 1%), and redacted cheques. 1 unit = 10 cm, so Poly Haven models sit at scale 10.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HdrLight, Model, modelUrl, nanGuard} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Block, Contact} from '../r019/cabinet';
import {GLYPHS} from './glyphs';

export const YEL = '#FFD23F';
export const hash = (i: number, k = 0) => ((Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453) % 1 + 1) % 1;

/** The warm lamp: a shadow-casting spotlight aimed at the subject. */
const Lamp: React.FC<{at: number[]; from: number[]; intensity: number; angle: number; color?: string}> = ({at, from, intensity, angle, color = '#ffd3a0'}) => {
	const l = useMemo(() => {
		const s = new THREE.SpotLight(color, intensity, 0, angle, 0.85, 2);
		s.castShadow = true;
		s.shadow.mapSize.set(2048, 2048);
		s.shadow.radius = 12;
		s.shadow.bias = -0.0003;
		s.shadow.normalBias = 0.012;
		s.shadow.camera.near = 0.5;
		s.shadow.camera.far = 30;
		return s;
	}, [color, intensity, angle]);
	l.position.set(from[0], from[1], from[2]);
	l.target.position.set(at[0], at[1], at[2]);
	l.target.updateMatrixWorld();
	return <primitive object={l} />;
};

/** Desk, leather blotter, shelf of real encyclopedias behind, warm key, cool rim. */
export const Desk: React.FC<{aim?: number[]; from?: number[]; power?: number; angle?: number; env?: number; books?: number[]; blotter?: number[]}> = ({aim = [0, 0, 0], from = [-3.4, 5.4, 2.4], power = 260, angle = 0.42, env = 0.32, books = [-2.6, 0, -4.6], blotter = [0, 0, 0.4]}) => {
	const leather = usePBR('acg_leather', [3, 2.2]);
	return (
		<>
			<HdrLight name="hdr_interior_warm" intensity={env} background blur={0.35} bgIntensity={0.22} rotation={0.9} clampMax={10} />
			<Lamp at={aim} from={from} intensity={power} angle={angle} />
			<directionalLight position={[4.5, 3.2, -5]} intensity={1.5} color="#9fc2ff" />
			<Block size={[22, 0.5, 14]} at={[0, -0.29, 0]} grain="x" r={0.06} tile={2.6} color="#8a6a52" boost={1.1} seed={3} />
			<mesh position={[blotter[0], -0.02, blotter[2]]} receiveShadow castShadow>
				<boxGeometry args={[7.2, 0.04, 4.8]} />
				<meshPhysicalMaterial normalMap={leather.normalMap} roughnessMap={leather.roughnessMap} color="#123a31" roughness={0.85} normalScale={new THREE.Vector2(0.8, 0.8)} clearcoat={0.12} clearcoatRoughness={0.5} />
			</mesh>
			<Model name="book_set" position={books} scale={10} tint="#b98d6a" />
		</>
	);
};

const Brass: React.FC<{c?: string}> = ({c = '#d9a441'}) => {
	const b = usePBR('acg_metal_brushed', 0.8);
	return <meshPhysicalMaterial color={c} metalness={1} roughness={0.34} roughnessMap={b.roughnessMap} normalMap={b.normalMap} normalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={4.2} clearcoat={0.5} clearcoatRoughness={0.25} />;
};

export const Numeral: React.FC<{n: number; at: number[]; h?: number; turn?: number; color?: string}> = ({n, at, h = 0.24, turn = 0, color}) => {
	const geo = useMemo(() => {
		const path = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${GLYPHS[n]}"/></svg>`).paths[0];
		return new THREE.ExtrudeGeometry(SVGLoader.createShapes(path), {depth: 0.22, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 18});
	}, [n]);
	return (
		<mesh geometry={geo} position={at as [number, number, number]} rotation={[0, turn, 0]} scale={h} castShadow receiveShadow>
			{color ? <meshPhysicalMaterial color={color} roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.2} /> : <Brass />}
		</mesh>
	);
};

export const COIN = {r: 0.17, h: 0.034};
/** A coin with a raised rim and a stepped inner field; the edge is reeded with a normal map. */
const useCoin = () =>
	useMemo(() => {
		const {r, h} = COIN, b = 0.004;
		const half = [[0, h / 2 - 0.005], [r * 0.5, h / 2 - 0.005], [r * 0.52, h / 2 - 0.002], [r * 0.56, h / 2 - 0.002], [r * 0.58, h / 2 - 0.006], [r * 0.84, h / 2 - 0.006], [r * 0.87, h / 2], [r - b, h / 2], [r, h / 2 - b]];
		const pts = [...half.map(([x, y]) => [x, -y]), ...half.slice().reverse()].map(([x, y]) => new THREE.Vector2(x, y));
		const g = new THREE.LatheGeometry(pts, 72);
		const c = document.createElement('canvas');
		c.width = 8;
		c.height = 64;
		const x = c.getContext('2d')!;
		const im = x.createImageData(8, 64);
		for (let i = 0; i < 512; i++) {
			const row = Math.floor(i / 8), s = row > 28 && row < 35 ? Math.sin(((i % 8) / 8) * Math.PI * 2) : 0;
			im.data.set([128 + 110 * s, 128, 200, 255], i * 4);
		}
		x.putImageData(im, 0, 0);
		const n = new THREE.CanvasTexture(c);
		n.wrapS = n.wrapT = THREE.RepeatWrapping;
		n.repeat.set(90, 1);
		n.anisotropy = 8;
		return {g, n};
	}, []);

/** A stack of `count` coins; `grow` 0..1 drops them on one at a time. */
export const Stack: React.FC<{count: number; at: number[]; seed?: number; grow?: number; color?: string; hop?: number}> = ({count, at, seed = 0, grow = 1, hop = 0.5, color = '#d8a647'}) => {
	const {g, n} = useCoin();
	const brushed = usePBR('acg_metal_brushed', 2);
	const shown = grow * count;
	return (
		<group position={at as [number, number, number]}>
			{new Array(count).fill(0).map((_, i) => {
				if (i >= shown) return null;
				const fall = Math.max(0, 1 - (shown - i)) ** 2 * hop;
				const dx = (hash(i, seed) - 0.5) * 0.02, dz = (hash(i, seed + 9) - 0.5) * 0.02;
				const tone = new THREE.Color(color).multiplyScalar(0.78 + 0.34 * hash(i, seed + 4));
				return (
					<mesh key={i} geometry={g} position={[dx, COIN.h * (i + 0.5) + fall, dz]} rotation={[0, hash(i, seed + 2) * 6, 0]} castShadow receiveShadow>
						<meshPhysicalMaterial color={tone} metalness={1} roughness={0.3 + 0.16 * hash(i, seed + 6)} normalMap={n} normalScale={new THREE.Vector2(0.55, 0.55)} roughnessMap={brushed.roughnessMap} envMapIntensity={1.9} />
					</mesh>
				);
			})}
			<Contact at={[0, 0, 0]} w={0.6} d={0.6} o={0.8} />
		</group>
	);
};

/** Loose coins on the blotter: one leaning on another. */
export const Loose: React.FC<{at: number[]}> = ({at}) => {
	const {g, n} = useCoin();
	const lay: [number[], number[]][] = [[[0, 0.017, 0], [0, 0.4, 0]], [[0.14, 0.051, 0.05], [0, 1, 0]], [[-0.42, 0.017, 0.2], [0, 2, 0]]];
	return (
		<group position={at as [number, number, number]}>
			{lay.map(([p, r], i) => (
				<React.Fragment key={i}>
					<mesh geometry={g} position={p as [number, number, number]} rotation={r as [number, number, number]} castShadow receiveShadow>
						<meshPhysicalMaterial color="#a87c34" metalness={1} roughness={0.5} normalMap={n} normalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={1.5} />
					</mesh>
					<Contact at={[p[0], 0.001, p[2]]} w={0.46} d={0.46} o={0.7} />
				</React.Fragment>
			))}
		</group>
	);
};

/** Benford shares, rounded to whole coins (one coin = 1%). */
export const SHARE = [30, 18, 12, 10, 8, 7, 6, 5, 5];

/** Printed till tape: powers of two, first digit set apart, the leading 1s marked with a highlighter. */
const useTape = (from: number, rows: number, mark: number) =>
	useMemo(() => {
		const W = 640, R = 122;
		const c = document.createElement('canvas');
		c.width = W;
		c.height = rows * R;
		const x = c.getContext('2d')!;
		x.fillStyle = '#e9e2d2';
		x.fillRect(0, 0, W, c.height);
		for (let i = 0; i < rows * 260; i++) {
			x.fillStyle = `rgba(${hash(i) > 0.5 ? '120,100,70' : '255,255,255'},0.05)`;
			x.fillRect(hash(i, 1) * W, hash(i, 2) * c.height, 2 + 5 * hash(i, 3), 1.4);
		}
		x.textBaseline = 'middle';
		for (let k = 0; k < rows; k++) {
			const s = String(2 ** (from + k)), y = k * R + R / 2, one = s[0] === '1';
			if (one && k < mark) {
				// highlighter: one felt stroke back and forth, round ends, then dry streaks
				x.lineCap = x.lineJoin = 'round';
				x.strokeStyle = '#ffd84a';
				x.lineWidth = 46;
				x.beginPath();
				x.moveTo(66 + 8 * hash(k, 1), y - 30);
				x.lineTo(128 + 12 * hash(k, 2), y - 34);
				x.lineTo(70 + 8 * hash(k, 3), y + 4);
				x.lineTo(130 + 12 * hash(k, 4), y + 2);
				x.lineTo(68 + 8 * hash(k, 5), y + 34);
				x.lineTo(126 + 10 * hash(k, 6), y + 32);
				x.stroke();
				for (let q = 0; q < 9; q++) {
					x.strokeStyle = q % 2 ? 'rgba(240,186,20,0.3)' : 'rgba(255,240,170,0.35)';
					x.lineWidth = 2 + 3 * hash(k, q);
					x.beginPath();
					x.moveTo(58, y - 48 + q * 12);
					x.lineTo(136, y - 51 + q * 12);
					x.stroke();
				}
			}
			x.fillStyle = '#15120e';
			x.font = "800 104px 'JetBrains Mono'";
			x.fillText(s[0], 68, y + 5);
			x.fillStyle = 'rgba(24,20,15,0.86)';

			const rest = Number(s).toLocaleString('en-GB').slice(1);
			x.font = `700 ${Math.min(66, Math.floor((66 * 11) / rest.length))}px 'JetBrains Mono'`; // long numbers print smaller
			x.fillText(rest, 136, y + 14);
			// worn print head: thin pale streaks and speckle through the ink
			for (let i = 0; i < 46; i++) {
				x.fillStyle = `rgba(233,226,210,${0.12 + 0.4 * hash(i, k + 3)})`;
				x.fillRect(60 + 500 * hash(i, k), y - 46 + 96 * hash(i, k + 1), 3 + 26 * hash(i, k + 2), 1.6);
			}
		}
		// paper fibres and a red "end of roll" edge line
		for (let i = 0; i < rows * 40; i++) {
			x.strokeStyle = `rgba(110,90,60,${0.05 + 0.12 * hash(i, 11)})`;
			x.lineWidth = 1;
			const a = W * hash(i, 12), b = c.height * hash(i, 13), q = hash(i, 14) * 6.3;
			x.beginPath();
			x.moveTo(a, b);
			x.quadraticCurveTo(a + 9 * Math.cos(q), b + 9 * Math.sin(q), a + 18 * Math.cos(q + 0.6), b + 18 * Math.sin(q + 0.6));
			x.stroke();
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 16;
		return t;
	}, [from, rows, mark]);

/** The tape as a ribbon along a curve: path points are [y, z] pairs (it runs towards the camera), width along x. */
export const Tape: React.FC<{path: number[][]; at?: number[]; width?: number; from?: number; rows?: number; mark?: number; turn?: number; curl?: number; phase?: number; show?: number}> = ({path, at = [0, 0, 0], width = 0.8, from = 10, rows = 24, mark = 99, turn = 0, curl = 0.03, phase = 0, show = rows}) => {
	const map = useTape(from, rows, mark);
	// `phase` feeds the paper through by that many rows (the tape prints and scrolls)
	map.wrapT = THREE.RepeatWrapping;
	map.repeat.y = show / rows; // `show` rows fit along the ribbon, however long the roll is
	map.offset.y = 1 - show / rows + phase / rows;
	const paper = usePBR('acg_paper', [1, 4]);
	const geo = useMemo(() => {
		const cv = new THREE.CatmullRomCurve3(path.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
		const N = 220, M = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
		const P = cv.getSpacedPoints(N);
		for (let i = 0; i <= N; i++) {
			const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], T = b.clone().sub(a).normalize();
			const nrm = new THREE.Vector3(0, T.z, -T.y);
			for (let j = 0; j <= M; j++) {
				const u = j / M - 0.5, lift = curl * (u * u * 4) * (0.6 + 0.4 * Math.sin(i * 0.05));
				const sway = 0.05 * Math.sin(i * 0.017);
				pos.push(u * width + sway, P[i].y + nrm.y * lift, P[i].z + nrm.z * lift);
				uv.push(j / M, 1 - i / N);
				if (i < N && j < M) {
					const q = i * (M + 1) + j;
					idx.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2);
				}
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setIndex(idx);
		g.computeVertexNormals();
		return g;
	}, [JSON.stringify(path), width, curl]); // eslint-disable-line react-hooks/exhaustive-deps
	return (
		<mesh geometry={geo} position={at as [number, number, number]} rotation={[0, turn, 0]} castShadow receiveShadow>
			<meshStandardMaterial map={map} normalMap={paper.normalMap} normalScale={new THREE.Vector2(1.1, 1.1)} roughness={0.92} side={THREE.DoubleSide} />
		</mesh>
	);
};

/** A cheque: only the first digit is legible, everything else is blacked out (we don't have or invent the real ones). */
const chequeTexture = (digit: number, seed: number, ring: number) => {
	const W = 1400, H = 620;
	const c = document.createElement('canvas');
	c.width = W;
	c.height = H;
	const x = c.getContext('2d')!;
	const g = x.createLinearGradient(0, 0, W, H);
	g.addColorStop(0, '#dfe9d8');
	g.addColorStop(1, '#cfdfcf');
	x.fillStyle = g;
	x.fillRect(0, 0, W, H);
	// security pattern: fine interfering sine lines
	x.lineWidth = 1.1;
	for (let k = 0; k < 60; k++) {
		x.strokeStyle = `rgba(40,104,78,${0.26 + 0.16 * (k % 2)})`;
		x.beginPath();
		for (let i = 0; i <= W; i += 10) x.lineTo(i, k * 11 + 16 * Math.sin(i * 0.011 + k * 0.35) * Math.cos(i * 0.0041 - k * 0.2));
		x.stroke();
	}
	// guilloche rosette, like real security print
	x.strokeStyle = 'rgba(34,104,76,0.4)';
	x.lineWidth = 1.2;
	for (let q = 0; q < 16; q++) {
		x.beginPath();
		for (let i = 0; i <= 360; i += 2) {
			const a = (i / 180) * Math.PI, r = 118 + 46 * Math.sin(a * 9 + q * 0.39) + q * 2;
			x.lineTo(500 + 1.6 * r * Math.cos(a), 330 + r * Math.sin(a));
		}
		x.stroke();
	}
	x.strokeStyle = 'rgba(28,74,58,0.85)';
	x.lineWidth = 5;
	x.strokeRect(26, 26, W - 52, H - 52);
	x.lineWidth = 1.5;
	x.strokeRect(38, 38, W - 76, H - 76);
	const ink = '#1c2b26', bar = (a: number, b: number, w: number, h: number) => {
		// felt-tip redaction: overlapping strokes with ragged ends and streaks
		const n = Math.max(2, Math.round(h / 17));
		x.lineCap = 'round';
		for (let i = 0; i < n; i++) {
			const y = b + (h * (i + 0.5)) / n, e = 14 * hash(i + a, seed), f = 22 * hash(i + b, seed + 3);
			x.strokeStyle = `rgba(18,19,22,${0.86 + 0.12 * hash(i, a)})`;
			x.lineWidth = (h / n) * 1.3;
			x.beginPath();
			x.moveTo(a + e, y + 4 * (hash(i, seed + 5) - 0.5));
			x.quadraticCurveTo(a + w / 2, y + 7 * (hash(i, seed + 6) - 0.5), a + w - f, y + 5 * (hash(i, seed + 7) - 0.5));
			x.stroke();
		}
		// dry-marker streaks where the paper shows through
		for (let i = 0; i < 12; i++) {
			x.strokeStyle = `rgba(150,160,150,${0.1 + 0.25 * hash(i, b)})`;
			x.lineWidth = 1 + 1.6 * hash(i, 2);
			const u = a + w * 0.7 * hash(i, seed + 9), v = b + h * (0.08 + 0.84 * hash(i, seed + 10));
			x.beginPath();
			x.moveTo(u, v);
			x.lineTo(u + w * 0.3 * hash(i, 4), v + 1.5);
			x.stroke();
		}
		x.fillStyle = ink;
	};
	x.fillStyle = ink;
	x.textBaseline = 'alphabetic';
	x.font = "800 34px 'JetBrains Mono'";
	x.fillText('CHEQUE', 76, 104);
	x.font = "700 24px 'JetBrains Mono'";
	x.fillText(`NO. ${String(seed + 1).padStart(2, '0')} OF 23`, 76, 142);
	x.fillText('PAY', 76, 262);
	bar(150, 232, 560 - 120 * hash(seed, 1), 40);
	x.fillRect(150, 282, 620, 2);
	x.fillStyle = ink;
	x.fillText('THE SUM OF', 76, 362);
	bar(250, 332, 420 - 90 * hash(seed, 2), 40);
	x.fillRect(250, 382, 520, 2);
	// amount box
	x.fillStyle = 'rgba(250,250,240,0.92)';
	x.fillRect(812, 196, 520, 180);
	x.strokeStyle = ink;
	x.lineWidth = 4;
	x.strokeRect(812, 196, 520, 180);
	x.fillStyle = ink;
	x.font = "800 92px 'JetBrains Mono'";
	x.fillText('$', 828, 318);
	x.font = "800 150px 'JetBrains Mono'";
	x.fillStyle = '#111';
	x.fillText(String(digit), 921, 338);
	bar(1062, 246, 244, 84);
	// signature: joined-up loops of changing size, then a flourish
	x.strokeStyle = '#1d2f6b';
	x.lineCap = x.lineJoin = 'round';
	let px = 884, py = 500;
	for (let i = 0; i < 11; i++) {
		const tall = i === 0 || i === 5 ? 104 : 10 + 52 * hash(i, seed + 1) ** 2, w = i === 0 || i === 5 ? 52 : 16 + 34 * hash(i, seed + 2);
		x.lineWidth = 3 + 2.4 * hash(i, seed + 8);
		x.beginPath();
		x.moveTo(px, py);
		const ny = 498 + 8 * (hash(i, seed + 4) - 0.5);
		x.bezierCurveTo(px + w * 1.3, py - tall * 0.5, px + w * 0.9, py - tall * 1.25, px + w * 0.25, py - tall * 0.8);
		x.bezierCurveTo(px - w * 0.1, py - tall * 0.3, px + w * 0.4, ny + 8, px + w, ny);
		x.stroke();
		px += w;
		py = ny;
	}
	x.beginPath();
	x.moveTo(px, py);
	x.bezierCurveTo(px + 70, py - 46, px - 60, py + 34, 930, py + 22);
	x.stroke();
	x.fillStyle = ink;
	x.fillRect(850, 526, 470, 2);
	if (ring > 0) {
		// one pencil loop per cheque, each a different size, tilt and overshoot, round the digit only
		const a0 = -2.4 + 1.6 * hash(seed, 21), rx = 62 + 8 * hash(seed, 22), ry = 88 + 14 * hash(seed, 23), tilt = 0.35 * (hash(seed, 24) - 0.5), turns = 1.08 + 0.16 * hash(seed, 25);
		for (let i = 0; i < 90 * ring; i++) {
			const at = (k: number) => {
				const q = k / 90, a = a0 + q * turns * Math.PI * 2, r = 0.94 + 0.13 * q + 0.04 * Math.sin(a * 2 + seed);
				const u = rx * r * Math.cos(a), v = ry * r * Math.sin(a);
				return [966 + u * Math.cos(tilt) - v * Math.sin(tilt), 284 + u * Math.sin(tilt) + v * Math.cos(tilt)];
			};
			x.strokeStyle = `rgba(206,34,24,${0.82 + 0.18 * hash(i, seed)})`;
			x.lineWidth = 8 + 5 * Math.sin((i / 90) * Math.PI) + 2 * hash(i, 31);
			x.beginPath();
			x.moveTo(at(i)[0], at(i)[1]);
			x.lineTo(at(i + 1)[0], at(i + 1)[1]);
			x.stroke();
		}
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
};

export const DIGITS = [8, 9, 7, 9, 8, 9, 8, 7, 9, 8, 1, 9, 8, 7, 9, 8, 9, 3, 9, 8, 7, 9, 8]; // 21 of 23 = 91% ("over 90%")
export const Cheque: React.FC<{i: number; at: number[]; turn?: number; ring?: boolean | number; bend?: number; tilt?: number; w?: number}> = ({i, at, turn = 0, ring = false, bend = 0.05, tilt = 0, w = 1.75}) => {
	const drawn = Math.round(Number(ring) * 15) / 15; // the ring can draw itself on (15 steps)
	const map = useMemo(() => chequeTexture(DIGITS[i % 23], i, drawn), [i, drawn]);
	const paper = usePBR('acg_paper', [2, 1]);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(w, w * (620 / 1400), 96, 24);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position;
		for (let k = 0; k < p.count; k++) {
			const u = p.getX(k) / w, v = p.getZ(k) / w;
			p.setY(k, bend * (4 * u * u * 0.7 + 4.5 * Math.max(0, u + v - 0.35) ** 2 + 3 * Math.max(0, -u - v - 0.4) ** 2 + 0.12 * Math.sin(u * 7 + i) * Math.cos(v * 9)));
		}
		g.computeVertexNormals();
		return g;
	}, [w, bend, i]);
	return (
		<mesh geometry={geo} position={at as [number, number, number]} rotation={[tilt, turn, 0]} castShadow receiveShadow>
			<meshStandardMaterial map={map} normalMap={paper.normalMap} normalScale={new THREE.Vector2(0.9, 0.9)} roughness={0.88} side={THREE.DoubleSide} />
		</mesh>
	);
};

export const Register: React.FC<{at: number[]; turn?: number; s?: number}> = ({at, turn = 0, s = 10}) => <Model name="cash_register" position={at} rotation={[0, turn, 0]} scale={s} envBoost={1.3} />;

/** One item from the Poly Haven stationery set. */
export const Pen: React.FC<{node?: string; at: number[]; turn?: number; s?: number}> = ({node = 'stationery_supplies_pen_red', at, turn = 0, s = 10}) => {
	const gltf = useLoader(GLTFLoader, modelUrl('stationery'));
	const o = useMemo(() => {
		const k = gltf.scene.getObjectByName(node)!.clone(true);
		k.position.set(0, 0, 0);
		k.traverse((c) => {
			const m = c as THREE.Mesh;
			if (m.isMesh) {
				m.castShadow = m.receiveShadow = true;
				nanGuard(m.material as THREE.Material);
			}
		});
		return k;
	}, [gltf, node]);
	return (
		<group position={at as [number, number, number]} rotation={[0, turn, 0]} scale={s}>
			<primitive object={o} />
		</group>
	);
};

/** A desk globe: NASA-based Earth map on a glossy ball, brass meridian ring and turned base. */
export const Globe: React.FC<{at: number[]; spin?: number; r?: number}> = ({at, spin = 0, r = 0.95}) => {
	const [day, nor] = useLoader(THREE.TextureLoader, [staticFile('assets/earth_day.jpg'), staticFile('assets/earth_normal.jpg')]);
	const map = useMemo(() => {
		const t = day.clone();
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 16;
		t.needsUpdate = true;
		return t;
	}, [day]);
	const base = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.64, 0.04], [0.6, 0.09], [0.4, 0.13], [0.16, 0.2], [0.09, 0.32], [0.12, 0.4], [0.07, 0.47], [0, 0.48]].map(([x, y]) => new THREE.Vector2(x, y)), 64), []);
	const cy = r * 1.08 + 0.46;
	return (
		<group position={at as [number, number, number]}>
			<mesh geometry={base} castShadow receiveShadow><Brass /></mesh>
			<group position={[0, cy, 0]} rotation={[0, 0, -0.41]}>
				<mesh rotation={[0, spin, 0]} castShadow receiveShadow>
					<sphereGeometry args={[r, 96, 64]} />
					<meshPhysicalMaterial map={map} normalMap={nor} normalScale={new THREE.Vector2(1.4, 1.4)} color="#fff0d8" roughness={0.7} clearcoat={0.3} clearcoatRoughness={0.55} envMapIntensity={1.2} />
				</mesh>
				<mesh castShadow><torusGeometry args={[r * 1.08, 0.028, 20, 120]} /><Brass /></mesh>
				{[1, -1].map((d) => <mesh key={d} position={[0, d * r * 1.05, 0]} castShadow><cylinderGeometry args={[0.04, 0.04, 0.14, 24]} /><Brass /></mesh>)}
			</group>
			<Contact at={[0, 0.002, 0]} w={1.9} d={1.9} o={0.85} />
		</group>
	);
};

/** A growth ruler, 1 to 10, running away from the camera. Each step is as long as steady growth spends on that
 * first digit: log10(1 + 1/d), so "1" takes 30% of it. `p` 0..1 is how far the marker coin has travelled. */
export const RULER = 3.5;
export const Ruler: React.FC<{z0?: number; x?: number; p: number}> = ({z0 = 0.95, x = 0.1, p}) => {
	const {g, n} = useCoin();
	const wood = usePBR('wood', [1, 0.5]);
	const lead = Math.min(9, Math.floor(10 ** Math.min(0.9999, p)));
	return (
		<group position={[x, 0, z0]}>
			{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
				const a = Math.log10(d) * RULER, b = Math.log10(d + 1) * RULER, on = d === lead;
				return (
					<React.Fragment key={d}>
						<mesh position={[0, 0.03, -(a + b) / 2]} castShadow receiveShadow>
							<boxGeometry args={[0.62, 0.06, b - a - 0.025]} />
							<meshPhysicalMaterial {...wood} color={new THREE.Color(on ? '#ffc04a' : d % 2 ? '#ffe9c8' : '#c79f72').multiplyScalar(on ? 4 : 3.4)} normalScale={new THREE.Vector2(0.9, 0.9)} clearcoat={0.3} clearcoatRoughness={0.35} emissive={on ? '#c8780c' : '#000'} emissiveIntensity={0.3} />
						</mesh>
						<Numeral n={d} at={[-0.46, 0.005, -a - 0.1]} h={0.09 + 0.83 * Math.log10(1 + 1 / d)} turn={0.15} color={on ? '#ffd65c' : '#d9cdb4'} />
					</React.Fragment>
				);
			})}
			<mesh geometry={g} position={[0.02, 0.06 + COIN.r, -p * RULER]} rotation={[-p * 30, 0, Math.PI / 2]} castShadow>
				<meshPhysicalMaterial color="#e6b045" metalness={1} roughness={0.32} normalMap={n} normalScale={new THREE.Vector2(0.5, 0.5)} envMapIntensity={2.6} />
			</mesh>
		</group>
	);
};
