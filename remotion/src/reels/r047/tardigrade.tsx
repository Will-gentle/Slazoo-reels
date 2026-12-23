/**
 * A stylised tardigrade (water bear) built in code: no CC0 scan of one exists. One smooth lathe body with
 * segment ripples and a snout, four pairs of stubby legs with claws, two eye spots, skin wrinkles from the
 * ambientCG leather normal map. Local axes: +x = head, +y = up. Length about 2 units (head to tail).
 * `tun` (0..1) morphs it into the dried, dormant "tun": shorter, rounder, legs pulled in, darker and wrinkled.
 * `walk` drives the leg cycle (seconds); `wake` adds a little stretch as it comes back.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePBR} from '../../three/pbr';

const BODY_N = 64;

/** Body profile: radius along the axis (y in -1..1, tail to head), with soft segment ripples. */
const bodyProfile = (tun: number) => {
	const pts: THREE.Vector2[] = [];
	for (let i = 0; i <= BODY_N; i++) {
		const u = i / BODY_N; // 0 tail .. 1 head
		const y = -1 + 2 * u;
		let r = Math.pow(Math.max(0, 1 - Math.pow(y / 1.02, 2)), 0.62) * 0.56;
		// segment ripples (5 segments), fading at the ends
		const seg = Math.abs(Math.sin(u * Math.PI * 5.5));
		r *= 1 - 0.07 * (1 - 0.6 * tun) * Math.pow(1 - seg, 6) * Math.sin(Math.PI * u) + 0.015 * Math.sin(u * 97) * tun;
		// head narrows into a snout
		if (u > 0.8) r *= 1 - 0.5 * Math.pow((u - 0.8) / 0.2, 1.1) * (1 - tun);
		pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
	}
	return pts;
};

const legProfile = () => {
	const pts: THREE.Vector2[] = [];
	for (let i = 0; i <= 16; i++) {
		const u = i / 16;
		const r = 0.135 * (1 - 0.32 * u) * (1 + 0.08 * Math.cos(u * Math.PI * 4)) * (u > 0.88 ? Math.sqrt(Math.max(0, (1 - u) / 0.12)) * 0.9 + 0.1 : 1);
		pts.push(new THREE.Vector2(Math.max(r, 0.002), -u * 0.42));
	}
	pts.push(new THREE.Vector2(0.001, -0.425));
	return pts;
};

const Leg: React.FC<{pos: number[]; side: number; phase: number; walk: number; ext: number; mat: THREE.Material; claw: THREE.Material; geo: THREE.LatheGeometry; back?: boolean}> = ({pos, side, phase, walk, ext, mat, claw, geo, back}) => {
	const swing = Math.sin(walk * 6 + phase) * 0.32 * ext;
	const lift = Math.max(0, Math.cos(walk * 6 + phase)) * 0.18 * ext;
	const rot: [number, number, number] = back ? [-side * 0.35, 0, -1.15 + swing * 0.4] : [-side * (0.5 - lift), 0, swing];
	return (
		<group position={pos as [number, number, number]} rotation={rot} scale={[0.35 + 0.65 * ext, 0.12 + 0.88 * ext, 0.35 + 0.65 * ext]}>
			<mesh geometry={geo} material={mat} castShadow />
			{[0, 1, 2, 3].map((k) => {
				const a = (k - 1.5) * 0.28;
				return (
					<mesh key={k} material={claw} position={[Math.sin(a) * 0.07 + 0.03, -0.42, Math.cos(a) * 0.05 * side]} rotation={[0, 0, 0.9 + 0.1 * k]} castShadow>
						<coneGeometry args={[0.018, 0.14, 8]} />
					</mesh>
				);
			})}
		</group>
	);
};

export const Tardigrade: React.FC<{position?: number[]; rotation?: number[]; scale?: number; tun?: number; walk?: number; wake?: number; glow?: number; tint?: string}> = ({position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, tun = 0, walk = 0, wake = 0, glow = 0, tint}) => {
	const skin = usePBR('acg_leather', [9, 5]);
	const q = Math.round(tun * 20) / 20; // rebuild the body only in 5% steps
	const body = useMemo(() => {
		const g = new THREE.LatheGeometry(bodyProfile(q), 72);
		g.computeVertexNormals();
		return g;
	}, [q]);
	const legGeo = useMemo(() => new THREE.LatheGeometry(legProfile(), 28), []);
	const live = new THREE.Color(tint ?? '#c99a6a');
	const dead = new THREE.Color('#7a5a3a');
	const col = live.clone().lerp(dead, tun);
	const mat = useMemo(() => new THREE.MeshPhysicalMaterial({roughness: 0.6, sheen: 0.7, sheenRoughness: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.6, transmission: 0.18, thickness: 0.9, attenuationColor: new THREE.Color('#d88a4a'), attenuationDistance: 0.6, ior: 1.38}), []);
	mat.color.copy(col);
	mat.sheenColor.copy(new THREE.Color('#fff1dc').lerp(new THREE.Color('#a07850'), tun));
	if (skin.normalMap && mat.normalMap !== skin.normalMap) { mat.normalMap = skin.normalMap; mat.needsUpdate = true; }
	if (skin.roughnessMap && mat.roughnessMap !== skin.roughnessMap) { mat.roughnessMap = skin.roughnessMap; mat.needsUpdate = true; }
	mat.normalScale.set(0.9 + 1.6 * tun, 0.9 + 1.6 * tun);
	mat.roughness = 0.6 + 0.32 * tun; mat.clearcoat = 0.1 * (1 - tun); mat.transmission = 0.18 * (1 - tun); mat.sheen = 0.7 * (1 - 0.6 * tun);
	mat.emissive.copy(new THREE.Color('#ffb070')).multiplyScalar(0.04 + glow);
	const claw = useMemo(() => new THREE.MeshPhysicalMaterial({color: '#3a2412', roughness: 0.6, clearcoat: 0.1}), []);
	const eye = useMemo(() => new THREE.MeshStandardMaterial({color: '#140a06', roughness: 0.2}), []);
	const ext = 1 - tun;
	const len = (1 - 0.42 * tun) * (1 + 0.06 * wake);
	const girth = 1 + 0.12 * tun;
	// leg anchor points along the body (x = along body, head +x), first three pairs underneath, last at the tail
	const pairs = [0.55, 0.1, -0.35];
	return (
		<group position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={scale}>
			<group scale={[len, 0.86 * girth, girth]}>
				<mesh geometry={body} material={mat} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow />
				{/* snout ring + eyes */}
				<mesh material={mat} position={[1.0, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={ext}>
					<torusGeometry args={[0.1, 0.035, 10, 24]} />
				</mesh>
				{[1, -1].map((s) => (
					<mesh key={s} material={eye} position={[0.78, 0.17, 0.2 * s]} scale={0.4 + 0.6 * ext}>
						<sphereGeometry args={[0.035, 12, 8]} />
					</mesh>
				))}
			</group>
			{pairs.map((x, i) =>
				[1, -1].map((s) => (
					<Leg key={`${i}${s}`} geo={legGeo} pos={[x * len, -0.3 * girth, 0.3 * s * girth]} side={s} phase={i * 2.1 + (s > 0 ? 0 : Math.PI)} walk={walk} ext={ext} mat={mat} claw={claw} />
				)),
			)}
			{[1, -1].map((s) => (
				<Leg key={`b${s}`} geo={legGeo} back pos={[-0.85 * len, -0.18 * girth, 0.2 * s]} side={s} phase={s > 0 ? 1 : 4} walk={walk} ext={ext} mat={mat} claw={claw} />
			))}
		</group>
	);
};
