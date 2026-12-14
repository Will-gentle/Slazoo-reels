import React, {useMemo} from 'react';
import * as THREE from 'three';
import {random} from 'remotion';
import {Cam} from '../../three/camera';
import {Model, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {smoother, mix3, pop} from '../../lib/motion';
import {Steam} from '../r033/mat';
import {Kitchen, Drop, Cushion, PAN, PAN_FLOOR, STOVE_TOP} from './kitchen';

const P = PAN as [number, number, number];
const F = PAN_FLOOR;
export const dropY = (r: number, gap = 0.0006) => F + r * 0.83 + gap;
type CamT = {pos: number[]; look: number[]; fov: number};

/** 168 °C: the drop lands, spreads, hisses and boils away in about a second. */
export const Sizzle: React.FC<{t: number; d: number}> = ({t, d}) => {
	const land = pop(t, 0.15, 30, 220, 12); // falls in and splats
	const life = 1 - smoother((t - 0.6) / 1.8);
	const yFall = F + 0.03 * (1 - land);
	const r = 0.008 * (1 + 0.35 * land);
	const p = smoother(t / Math.max(1, d));
	const cam: CamT = {pos: [P[0] - 0.055 + 0.01 * p, F + 0.02, P[2] + 0.075 - 0.01 * p], look: [P[0], F + 0.004, P[2]], fov: 30};
	return (
		<>
			<Kitchen props={false} env={0.6} key={0.5} envRot={1.2 + Math.PI} />
			{life > 0.02 && <Drop position={[P[0], Math.max(yFall, F + r * 0.83 * life - 0.0005), P[2]]} r={r} life={life} t={t * 3} seed={9} />}
			{new Array(26).fill(0).map((_, i) => {
				const st = 0.35 + random(`sp${i}`) * 1.4, age = t - st;
				if (age < 0 || age > 0.45) return null;
				const a = random(`sa${i}`) * Math.PI * 2, v = 0.05 + random(`sv${i}`) * 0.08;
				return (
					<mesh key={i} position={[P[0] + Math.cos(a) * v * age, F + 0.003 + 0.12 * age - 0.5 * 9.8 * age * age * 0.3, P[2] + Math.sin(a) * v * age]}>
						<sphereGeometry args={[0.0005 + random(`sr${i}`) * 0.0007, 10, 8]} />
						<meshPhysicalMaterial color="#ffffff" roughness={0} transmission={1} thickness={0.001} />
					</mesh>
				);
			})}
			<Steam position={[P[0], F + 0.004, P[2]]} t={t * 2.2} amount={Math.min(1.6, 2.5 * Math.max(0, t - 0.4)) * (1 - smoother((t - 2) / 1.2))} width={0.02} seed={21} />
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** 202 °C: a wider kitchen shot pushing in on the stove and skillet. */
export const Wide: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, d));
	const cam: CamT = {pos: mix3([0.55, 1.35, 1.05], [0.2, 1.12, 0.55], p), look: [P[0], STOVE_TOP + 0.03, P[2] - 0.02], fov: 36};
	return (
		<>
			<Kitchen env={0.55} key={1.3} />
			{[0, 1, 2].map((i) => {
				const a = t * (1.1 + i * 0.3) + i * 2.1, rad = 0.02 + 0.012 * i;
				const r = 0.005 + 0.002 * (i % 2);
				return <Drop key={i} position={[P[0] + rad * Math.cos(a), dropY(r), P[2] + rad * Math.sin(a)]} r={r} t={t + i} seed={i + 4} />;
			})}
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Overhead: drops skating in loops, each leaving a fading wet trail. */
export const Overhead: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, d));
	const path = (i: number, tt: number) => {
		const a = tt * (1.0 + i * 0.27) + i * 1.9, rad = 0.025 + 0.018 * ((i * 5) % 3) / 2;
		return [P[0] + rad * Math.cos(a), P[2] + rad * Math.sin(a * 1.3)];
	};
	const cam: CamT = {pos: [P[0] + 0.02, F + 0.36 - 0.06 * p, P[2] + 0.07], look: [P[0], F, P[2]], fov: 34};
	return (
		<>
			<Kitchen props={false} />
			{[0, 1, 2, 3].map((i) => {
				const r = i === 0 ? 0.008 : 0.0045 + 0.001 * i;
				const [x, z] = path(i, t);
				return (
					<React.Fragment key={i}>
						<Drop position={[x, dropY(r), z]} r={r} t={t + i} seed={i + 8} />
						{[1, 2, 3, 4, 5, 6].map((k) => {
							const [tx, tz] = path(i, t - k * 0.05);
							return (
								<mesh key={k} position={[tx, F + 0.0003, tz]} rotation={[-Math.PI / 2, 0, 0]}>
									<circleGeometry args={[r * (0.7 - k * 0.08), 24]} />
									<meshBasicMaterial color="#fff2e0" transparent opacity={0.1 * (1 - k / 7)} depthWrite={false} />
								</mesh>
							);
						})}
					</React.Fragment>
				);
			})}
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Eye level with the pan floor: light shows through the gap under the drop. */
export const GapLevel: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, d));
	const lift = 0.0032 + 0.0003 * Math.sin(t * 6);
	const cam: CamT = {pos: [P[0] + 0.004, F + 0.006, P[2] + 0.085 - 0.02 * p], look: [P[0], F + 0.005, P[2]], fov: 24};
	return (
		<>
			<Kitchen props={false} env={0.5} key={0} envRot={1.2 + Math.PI} />
			<KeyLight position={[P[0] - 0.4, F + 0.03, P[2] - 0.6]} intensity={1.6} color="#ffd9b0" size={0.2} target={[P[0], F, P[2]]} />
			<Drop position={[P[0], dropY(0.0075, lift), P[2]]} r={0.0075} t={t} sliver={1.4} />
			<Cushion position={[P[0], F + 0.0012, P[2]]} r={0.0068} t={t} strength={0.6} />
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Heat flow: hot particles stream up from the metal and stall in the steam layer. */
export const HeatFlow: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, d));
	const lift = 0.0018;
	const parts = useMemo(() => new Array(70).fill(0).map((_, i) => ({x: (random(`hx${i}`) - 0.5) * 0.014, z: (random(`hz${i}`) - 0.5) * 0.014, ph: random(`hp${i}`), sp: 0.6 + random(`hs${i}`) * 0.8})), []);
	const cam: CamT = {pos: [P[0] + 0.01, F + 0.012, P[2] + 0.07 - 0.008 * p], look: [P[0], F + 0.002, P[2]], fov: 26};
	return (
		<>
			<Kitchen props={false} env={0.55} key={0.4} envRot={1.2 + Math.PI} />
			<Drop position={[P[0], dropY(0.0075, lift), P[2]]} r={0.0075} t={t} sliver={0.8} />
			<Cushion position={[P[0], F + 0.0012, P[2]]} r={0.0068} t={t} strength={0.5} />
			{parts.map((q, i) => {
				const u = (q.ph + t * q.sp) % 1;
				const y = F + 0.0003 + u * 0.0042; // rises through the gap, then stalls and fades in the steam
				const fade = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
				return (
					<mesh key={i} position={[P[0] + q.x, y, P[2] + q.z]}>
						<sphereGeometry args={[0.00018, 8, 6]} />
						<meshBasicMaterial color={new THREE.Color(3, 1.2, 0.35)} transparent opacity={0.9 * fade} toneMapped={false} />
					</mesh>
				);
			})}
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** 1750s: old books on the worktop by the stove, warm light, slow push. */
export const Books: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, d));
	const cam: CamT = {pos: mix3([0.95, 1.1, 0.55], [0.8, 1.02, 0.38], p), look: [0.55, 0.95, 0.0], fov: 32};
	return (
		<>
			<Kitchen props={false} />
			<Model name="book_set" position={[0.58, 0.9, -0.12]} rotation={[0, -0.5, 0]} />
			<Model name="kettle_vintage" position={[0.78, 0.9, -0.25]} rotation={[0, 0.9, 0]} />
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** 2006: a hot sawtooth (ratchet) plate, tilted uphill; the drops climb it. */
const Ratchet: React.FC = () => {
	const steel = usePBR('acg_metal_brushed', [6, 1]);
	const geo = useMemo(() => {
		const sh = new THREE.Shape();
		const L = 0.3, n = 110, h = 0.0007;
		sh.moveTo(-L / 2, -0.004);
		for (let i = 0; i < n; i++) {
			const x0 = -L / 2 + (i * L) / n;
			sh.lineTo(x0, 0);
			sh.lineTo(x0 + (L / n) * 0.85, h); // long gentle slope, then a steep drop
		}
		sh.lineTo(L / 2, 0);
		sh.lineTo(L / 2, -0.004);
		sh.lineTo(-L / 2, -0.004);
		const g = new THREE.ExtrudeGeometry(sh, {depth: 0.06, bevelEnabled: false});
		g.translate(0, 0, -0.03);
		return g;
	}, []);
	return (
		<mesh geometry={geo} castShadow receiveShadow>
			<meshStandardMaterial normalMap={steel.normalMap} roughnessMap={steel.roughnessMap} color="#b9b4ae" metalness={0.9} roughness={0.35} envMapIntensity={1.4} />
		</mesh>
	);
};
export const Uphill: React.FC<{t: number; d: number; climb: number}> = ({t, d, climb}) => {
	const tilt = 0.12; // an incline, uphill to the left
	const xs = [0.05, 0.01, -0.03].map((x0, i) => x0 - 0.05 * climb * (1 - i * 0.15) - 0.004 * Math.sin(t * 5 + i));
	const p = smoother(t / Math.max(1, d));
	const ctr = P[1] + 0.12;
	const cam: CamT = {pos: [xs[0] + 0.012 - 0.01 * p, ctr + 0.012, 0.11], look: [xs[0] + 0.012, ctr + 0.002, 0.0], fov: 28};
	return (
		<>
			<Kitchen props={false} bg={false} env={0.6} key={0.6} envRot={1.2 + Math.PI} />
			<color attach="background" args={['#140c07']} />
			<group position={[0, ctr, 0]} rotation={[0, 0, -tilt]}>
				<Ratchet />
				{xs.map((x, i) => {
					const r = 0.0065 - i * 0.001;
					return (
						<React.Fragment key={i}>
							<Drop position={[x, r * 0.83 + 0.0016, 0.012 - i * 0.012]} r={r} t={t + i} seed={i + 30} />
							<Steam position={[x, 0.002, 0.012 - i * 0.012]} t={t + i} amount={0.5} width={0.008} seed={i + 40} />
						</React.Fragment>
					);
				})}
			</group>
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};

/** Ending: pull back from the dancing drops to the whole kitchen. */
export const Outro: React.FC<{t: number; d: number}> = ({t, d}) => {
	const p = smoother(t / Math.max(1, Math.min(d, 4)));
	const cam: CamT = {pos: mix3([P[0] + 0.06, F + 0.08, P[2] + 0.12], [0.6, 1.4, 1.2], p), look: mix3([P[0], F + 0.005, P[2]], [P[0], STOVE_TOP + 0.05, P[2]], p), fov: 34};
	return (
		<>
			<Kitchen env={0.55} key={1.3} />
			{[0, 1, 2, 3].map((i) => {
				const a = t * (1.0 + i * 0.25) + i * 1.6, rad = 0.02 + 0.011 * (i % 3);
				const r = 0.0045 + 0.0012 * (i % 3);
				return <Drop key={i} position={[P[0] + rad * Math.cos(a), dropY(r), P[2] + rad * Math.sin(a * 1.2)]} r={r} t={t + i} seed={i + 50} />;
			})}
			<Cam t={t} pos={cam.pos} look={cam.look} fov={cam.fov} />
		</>
	);
};
