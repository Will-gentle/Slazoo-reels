/**
 * 043 first digits: macro-material family. A late-night bookkeeper's desk: a real cash register printing a tape of
 * doublings, coin stacks (one coin = 1%), and redacted cheques. 1 unit = 10 cm, so Poly Haven models sit at scale 10.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js';
import {useLoader} from '@react-three/fiber';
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
		s.shadow.radius = 7;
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
export const Desk: React.FC<{aim?: number[]; from?: number[]; power?: number; angle?: number; env?: number; books?: number[]; blotter?: number[]}> = ({aim = [0, 0, 0], from = [-3.4, 5.4, 2.4], power = 260, angle = 0.42, env = 0.22, books = [-2.6, 0, -4.6], blotter = [0, 0, 0.4]}) => {
	const leather = usePBR('acg_leather', [3, 2.2]);
	return (
		<>
			<HdrLight name="hdr_interior_warm" intensity={env} background blur={0.35} bgIntensity={0.16} rotation={0.9} clampMax={10} />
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

const Brass: React.FC<{c?: string}> = ({c = '#d9a441'}) => <meshStandardMaterial color={c} metalness={1} roughness={0.26} envMapIntensity={1.8} />;

export const Numeral: React.FC<{n: number; at: number[]; h?: number; turn?: number; color?: string}> = ({n, at, h = 0.24, turn = 0, color}) => {
	const geo = useMemo(() => {
		const path = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${GLYPHS[n]}"/></svg>`).paths[0];
		return new THREE.ExtrudeGeometry(SVGLoader.createShapes(path), {depth: 0.22, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 18});
	}, [n]);
	return (
		<mesh geometry={geo} position={at as [number, number, number]} rotation={[0, turn, 0]} scale={h} castShadow receiveShadow>
			<Brass c={color} />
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
		c.height = 4;
		const x = c.getContext('2d')!;
		const im = x.createImageData(8, 4);
		for (let i = 0; i < 32; i++) {
			const s = Math.sin(((i % 8) / 8) * Math.PI * 2);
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
export const Stack: React.FC<{count: number; at: number[]; seed?: number; grow?: number; color?: string}> = ({count, at, seed = 0, grow = 1, color = '#d8a647'}) => {
	const {g, n} = useCoin();
	const brushed = usePBR('acg_metal_brushed', 2);
	const shown = grow * count;
	return (
		<group position={at as [number, number, number]}>
			{new Array(count).fill(0).map((_, i) => {
				if (i >= shown) return null;
				const fall = Math.max(0, 1 - (shown - i)) ** 2 * 0.5;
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

/** Benford shares, rounded to whole coins (one coin = 1%). */
export const SHARE = [30, 18, 12, 10, 8, 7, 6, 5, 5];

/** Printed till tape: powers of two, first digit set apart, the leading 1s marked with a highlighter. */
const useTape = (from: number, rows: number, mark: number) =>
	useMemo(() => {
		const W = 640, R = 104;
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
				x.fillStyle = 'rgba(255,205,40,0.92)';
				x.beginPath();
				x.roundRect(44, y - 46, 84, 92, 14);
				x.fill();
			}
			x.fillStyle = '#15120e';
			x.font = "800 84px 'JetBrains Mono'";
			x.fillText(s[0], 60, y + 4);
			x.fillStyle = 'rgba(24,20,15,0.86)';
			x.font = "700 50px 'JetBrains Mono'";
			const rest = Number(s).toLocaleString('en-GB').slice(1);
			x.fillText(rest.length > 15 ? rest.slice(0, 14) + '…' : rest, 136, y + 8);
		}
		const t = new THREE.CanvasTexture(c);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 16;
		return t;
	}, [from, rows, mark]);

/** The tape as a ribbon along a curve: path points are [y, z] pairs (it runs towards the camera), width along x. */
export const Tape: React.FC<{path: number[][]; at?: number[]; width?: number; from?: number; rows?: number; mark?: number; turn?: number; curl?: number}> = ({path, at = [0, 0, 0], width = 0.8, from = 10, rows = 24, mark = 99, turn = 0, curl = 0.03}) => {
	const map = useTape(from, rows, mark);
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
			<meshStandardMaterial map={map} normalMap={paper.normalMap} normalScale={new THREE.Vector2(0.25, 0.25)} roughness={0.92} side={THREE.DoubleSide} />
		</mesh>
	);
};

/** A cheque: only the first digit is legible, everything else is blacked out (we don't have or invent the real ones). */
const chequeTexture = (digit: number, seed: number, ring: boolean) => {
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
		x.strokeStyle = `rgba(52,110,86,${0.12 + 0.08 * (k % 2)})`;
		x.beginPath();
		for (let i = 0; i <= W; i += 10) x.lineTo(i, k * 11 + 16 * Math.sin(i * 0.011 + k * 0.35) * Math.cos(i * 0.0041 - k * 0.2));
		x.stroke();
	}
	x.strokeStyle = 'rgba(28,74,58,0.85)';
	x.lineWidth = 5;
	x.strokeRect(26, 26, W - 52, H - 52);
	x.lineWidth = 1.5;
	x.strokeRect(38, 38, W - 76, H - 76);
	const ink = '#1c2b26', bar = (a: number, b: number, w: number, h: number) => { x.fillStyle = '#16181a'; x.fillRect(a, b, w, h); };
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
	x.fillText('$', 836, 318);
	x.font = "800 150px 'JetBrains Mono'";
	x.fillStyle = '#111';
	x.fillText(String(digit), 908, 338);
	bar(1012, 246, 296, 84);
	// signature
	x.strokeStyle = '#1d2f6b';
	x.lineWidth = 4;
	x.beginPath();
	for (let i = 0; i < 70; i++) x.lineTo(880 + i * 5.4, 486 + 30 * Math.sin(i * 0.55 + seed) * Math.cos(i * 0.13 + seed) - i * 0.3);
	x.stroke();
	x.fillStyle = ink;
	x.fillRect(850, 526, 470, 2);
	bar(76, 506, 520, 30);
	if (ring) {
		x.strokeStyle = '#d4281c';
		x.lineWidth = 13;
		x.lineCap = 'round';
		x.beginPath();
		for (let i = 0; i <= 66; i++) {
			const a = -2.1 + (i / 60) * Math.PI * 2, r = 1 + 0.07 * Math.sin(i * 0.11) + i * 0.0012;
			x.lineTo(953 + 84 * r * Math.cos(a), 286 + 108 * r * Math.sin(a));
		}
		x.stroke();
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 16;
	return t;
};

export const DIGITS = [8, 9, 7, 9, 8, 9, 8, 7, 9, 8, 1, 9, 8, 7, 9, 8, 9, 3, 9, 8, 7, 9, 8]; // 21 of 23 = 91% ("over 90%")
export const Cheque: React.FC<{i: number; at: number[]; turn?: number; ring?: boolean; bend?: number; tilt?: number; w?: number}> = ({i, at, turn = 0, ring = false, bend = 0.05, tilt = 0, w = 1.75}) => {
	const map = useMemo(() => chequeTexture(DIGITS[i % 23], i, ring), [i, ring]);
	const paper = usePBR('acg_paper', [2, 1]);
	const geo = useMemo(() => {
		const g = new THREE.PlaneGeometry(w, w * (620 / 1400), 28, 12);
		g.rotateX(-Math.PI / 2);
		const p = g.attributes.position;
		for (let k = 0; k < p.count; k++) {
			const u = p.getX(k) / w, v = p.getZ(k) / w;
			p.setY(k, bend * (4 * u * u * 0.7 + 0.5 * Math.max(0, u * (hash(i, 5) > 0.5 ? 1 : -1) + v) ** 2));
		}
		g.computeVertexNormals();
		return g;
	}, [w, bend, i]);
	return (
		<mesh geometry={geo} position={at as [number, number, number]} rotation={[tilt, turn, 0]} castShadow receiveShadow>
			<meshStandardMaterial map={map} normalMap={paper.normalMap} normalScale={new THREE.Vector2(0.3, 0.3)} roughness={0.88} side={THREE.DoubleSide} />
		</mesh>
	);
};

export const Register: React.FC<{at: number[]; turn?: number}> = ({at, turn = 0}) => <Model name="cash_register" position={at} rotation={[0, turn, 0]} scale={10} envBoost={1.3} />;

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
