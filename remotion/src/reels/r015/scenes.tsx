import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePBR015 as usePBR} from './tex';
import {useDrawTex} from './paper';

/** Dark wood desk under a warm practical lamp. */
export const Desk: React.FC<{size?: number; y?: number; tint?: string}> = ({size = 14, y = 0, tint = '#d9c7ad'}) => {
	const wood = usePBR('wood', [size / 3, size / 3]);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y - 0.0005, 0]} receiveShadow>
			<planeGeometry args={[size, size]} />
			<meshStandardMaterial {...wood} color={tint} roughness={0.75} />
		</mesh>
	);
};

export const DeskLights: React.FC<{warm?: string; target?: number[]; rim?: number}> = ({warm = '#ffd9a8', target = [0, 0, 0], rim = 1}) => {
	const tgt = useMemo(() => new THREE.Object3D(), []);
	tgt.position.set(target[0], target[1], target[2]);
	return (
		<>
			<primitive object={tgt} />
			<spotLight position={[2.6 + target[0], 4.2, 2.2]} angle={0.55} penumbra={0.9} intensity={60} decay={2} color={warm} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} target={tgt} />
			<directionalLight position={[-4, 2.5, -3]} intensity={0.7 * rim} color="#cfd8ff" />
			<pointLight position={[-1.5, 0.8, 2.5]} intensity={1.5} color="#ffc48a" distance={8} />
		</>
	);
};

/** Long mall corridor: polished concrete floor, plaster walls, ceiling light panels, glowing shopfronts. */
export const Mall: React.FC<{length?: number; width?: number}> = ({length = 120, width = 7}) => {
	const floor = usePBR('concrete', [width / 2.5, length / 2.5]);
	const wall = usePBR('plaster', [length / 4, 1.5]);
	const panels = useMemo(() => Array.from({length: Math.floor(length / 5)}, (_, i) => -4 - i * 5), [length]);
	const shops = useMemo(() => Array.from({length: Math.floor(length / 9)}, (_, i) => ({z: -6 - i * 9, side: i % 2 ? 1 : -1, hue: ['#ffcf8a', '#9fd4ff', '#ff9fb4', '#c8ffb0', '#ffe3a0'][i % 5]})), [length]);
	return (
		<group>
			<fog attach="fog" args={['#120d0a', 8, 60]} />
			<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -length / 2 + 4]} receiveShadow>
				<planeGeometry args={[width, length]} />
				<meshStandardMaterial {...floor} color="#b9b2a8" roughness={0.35} metalness={0.05} envMapIntensity={1.2} />
			</mesh>
			{[-1, 1].map((s) => (
				<mesh key={s} position={[(s * width) / 2, 2.5, -length / 2 + 4]} rotation={[0, (-s * Math.PI) / 2, 0]}>
					<planeGeometry args={[length, 5]} />
					<meshStandardMaterial {...wall} color="#cfc4b6" roughness={0.9} />
				</mesh>
			))}
			<mesh position={[0, 5, -length / 2 + 4]} rotation={[Math.PI / 2, 0, 0]}>
				<planeGeometry args={[width, length]} />
				<meshStandardMaterial color="#1a1612" roughness={1} />
			</mesh>
			{panels.map((z) => (
				<group key={z}>
					<mesh position={[0, 4.98, z]} rotation={[Math.PI / 2, 0, 0]}>
						<planeGeometry args={[2.2, 0.5]} />
						<meshBasicMaterial color={[3.2, 2.9, 2.5]} toneMapped={false} />
					</mesh>
				</group>
			))}
			{panels.filter((_, i) => i % 2 === 0 && i < 8).map((z) => (
				<pointLight key={'l' + z} position={[0, 4.4, z]} intensity={9} distance={12} color="#fff1dc" />
			))}
			{shops.map((s) => (
				<mesh key={s.z} position={[s.side * (width / 2 - 0.01), 1.6, s.z]} rotation={[0, (-s.side * Math.PI) / 2, 0]}>
					<planeGeometry args={[4.5, 2.6]} />
					<meshBasicMaterial color={new THREE.Color(s.hue).multiplyScalar(1.6)} toneMapped={false} />
				</mesh>
			))}
		</group>
	);
};

/** Floating label (canvas text on a plane), always facing +z. */
export const Label: React.FC<{text: string; position: number[]; size?: number; color?: string; opacity?: number}> = ({text, position, size = 0.5, color = '#ffd23f', opacity = 1}) => {
	const tex = useDrawTex(
		512,
		256,
		(c, w, h) => {
			c.clearRect(0, 0, w, h);
			c.font = '800 170px "JetBrains Mono", monospace';
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.shadowColor = color;
			c.shadowBlur = 28;
			c.fillStyle = color;
			c.fillText(text, w / 2, h / 2 + 8);
		},
		'label' + text + color,
	);
	return (
		<mesh position={position as [number, number, number]}>
			<planeGeometry args={[size * 2, size]} />
			<meshBasicMaterial map={tex} transparent opacity={opacity} toneMapped={false} depthWrite={false} />
		</mesh>
	);
};

