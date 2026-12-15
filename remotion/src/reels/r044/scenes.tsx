import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Cam} from '../../three/camera';
import {Earth, Sun} from '../../three/bodies';
import {Model} from '../../three/assets';
import {camPath, smoother, pop, type CamKey} from '../../lib/motion';
import {Cyc, Rig, Rope, RopeRing, Bracket, Node, ShadowBall, Arc, ROPE_R} from './studio';

const keyDir = new THREE.Vector3(6, 2.6, 1.2).normalize(); // side light: a terminator, the glint off the limb

/** Ground level: the rope floating `gap` metres above the studio floor, running to the horizon (Earth's curve is invisible here). */
export const Ground: React.FC<{t: number; keys: CamKey[]; gap: number; cat?: boolean; tape?: boolean; ghost?: number; bracket?: number}> = ({t, keys, gap, cat = false, tape = true, ghost = 0, bracket = 1}) => {
	const c = camPath(keys, t, 0.05);
	// a very gentle bow so the rope reads as part of a huge circle, not a pole
	const bow = (y: number) => new THREE.CatmullRomCurve3([-40, -10, 0, 10, 40].map((x) => new THREE.Vector3(x, y - 0.00002 * x * x, 0.0003 * x * x)));
	const curve = useMemo(() => bow(gap + ROPE_R), [gap]);
	const floorCurve = useMemo(() => bow(ROPE_R), []);
	return (
		<>
			<Rig keyPos={[2.2, 3.2, 1.6]} keyI={2.6} rim={[-1.2, 0.9, -2.5]} rimI={4.5} size={1.2} target={[0, 0, 0]} pool={[-0.3, 1.2, -7]} poolI={50} env={0.2} fog={[1.6, 7]} />
			<Cyc color="#121621" back={-7} cove={3} />
			<Rope curve={curve} length={80} segs={900} />
			{ghost > 0.01 && gap > 0.03 && <Rope curve={floorCurve} length={80} segs={900} opacity={ghost} tint="#c9b48f" />}
			{tape && <Node name="measuring_tape" node="measuring_tape_01" center={false} position={[0.1, 0, 0.09]} rotation={[0, -0.6, 0]} />}
			{cat && <Node name="cat_statue" node="concrete_cat_statue" center={false} position={[-0.2, 0, -0.18]} rotation={[0, 0.5, 0]} scale={1} soft={0.35} />}
			{bracket > 0.01 && <Bracket a={[0.02, 0.0015, 0.02]} b={[0.02, gap - 0.001, 0.02]} o={bracket} tick={0.034} w={0.0045} />}
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

/** The real Earth in the studio with a rope round its equator. Radius 1 = Earth (gap exaggerated when lifted). */
export const GLOBE_Y = 1.35;
export const GLOBE_ROT: [number, number, number] = [0.18, 0, 0.32];
export const GLOW_START = -1.54; // the spliced metre sits on the side of the ring facing the camera
/** World position of a point on the rope ring (angle a, ring radius R), for aiming the camera at it. */
export const ringPoint = (a: number, R = 1.02, flat = false) =>
	new THREE.Vector3(R * Math.cos(a), 0, -R * Math.sin(a)).applyEuler(new THREE.Euler(...(flat ? [0, 0, 0] as [number, number, number] : GLOBE_ROT))).add(new THREE.Vector3(0, GLOBE_Y, 0)).toArray();

/** Globe. `lift` is the gap in world units (kept constant as the Earth shrinks). `flat` = equator level (top-down diagram). `radius` 0..1 draws r and Δr dimension lines. */
export const Globe: React.FC<{t: number; keys: CamKey[]; progress?: number; lift?: number; addGlow?: number; scale?: number; spin?: number; flat?: boolean; radius?: number; delta?: number}> = ({t, keys, progress = 1, lift = 0, addGlow = 0, scale = 1, spin = 0, flat = false, radius = 0, delta = 0}) => {
	const c = camPath(keys, t, 0.05);
	const Y = GLOBE_Y;
	const ringR = scale + lift;
	return (
		<>
			<Rig keyPos={[0.25, 10, 0.35]} keyI={1.2} rim={[-4, 3, -4]} rimI={1.6} size={2.4} target={[0, Y, 0]} pool={[0, 2.4, -6]} poolI={700} env={0.45} />
			<Cyc color="#1a2136" back={-6} cove={3} />
			<group position={[0, Y, 0]} rotation={flat ? [0, 0, 0] : GLOBE_ROT}>
				<group scale={scale}>
					<Earth radius={1} tilt={0} sunDir={keyDir} lit={1} city={0.25} frost={0} spin={2.2 + spin + t * 0.05} t={t} atmo={0.18} spec={0.22} />
				</group>
				<RopeRing R={scale} lift={lift} progress={progress} r={0.016} start={1.1} />
				{addGlow > 0.01 && <RopeRing R={scale} lift={lift} progress={0.06} r={0.0172} start={GLOW_START} tint="#f3d58a" glow={addGlow * 0.35} />}
				{radius * (1 - delta) > 0.01 && <Bracket a={[0, scale + 0.04, 0]} b={[scale * radius, scale + 0.04, 0]} tick={0.07} w={0.014} />}
				{delta > 0.01 && <Bracket a={[scale + 0.005, 0.02, 0]} b={[scale + 0.005 + (ringR - scale - 0.005) * delta, 0.02, 0]} tick={0.07} w={0.014} />}
			</group>
			<ShadowBall r={scale} position={[0, Y, 0]} />
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

/** A real football (Poly Haven) with the same one-metre-longer rope floating 16 cm off it all round. */
export const Ball: React.FC<{t: number; keys: CamKey[]; lift: number; enter?: number}> = ({t, keys, lift, enter = 0}) => {
	const c = camPath(keys, t, 0.05);
	const R = 0.111;
	const p = pop(t, enter);
	return (
		<>
			<Rig keyPos={[1.6, 2.4, 1.0]} keyI={2.6} rim={[-0.8, 0.7, -1.6]} rimI={4.5} size={0.8} target={[0, R, 0]} pool={[0, 0.9, -4]} poolI={35} env={0.2} fog={[2.4, 8]} />
			<Cyc color="#121621" back={-4} cove={2} />
			<Node name="football" node="football_inflated" position={[0, R, 0]} rotation={[0.3, t * 0.25, 0.1]} />
			<group position={[0, R, 0]} rotation={[0, t * 0.1, 0]} scale={0.6 + 0.4 * p}>
				<RopeRing R={R} lift={lift} r={0.006} />
				<RopeRing R={R} lift={0} r={0.006} opacity={0.2} tint="#c9b48f" />
			</group>
			<Bracket a={[R + 0.003, R, 0.0]} b={[R + lift - 0.002, R, 0.0]} o={p} tick={0.022} w={0.003} />
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

/** The Sun with the rope ring (gap drawn as a glowing halo line; at real scale it would be invisible). */
export const SunRing: React.FC<{t: number; keys: CamKey[]}> = ({t, keys}) => {
	const c = camPath(keys, t, 0.05);
	const ring = useMemo(() => new Arc(1.06, 0), []);
	return (
		<>
			<color attach="background" args={['#05060c']} />
			<Sun t={t} radius={1} position={[0, 0, 0]} bright={0.4} />
			<pointLight position={[0, 0, 0]} color="#ffd9a0" intensity={30} distance={0} decay={2} />
			<directionalLight position={[2, 3, 6]} color="#ffe6c8" intensity={1.2} />
			<group rotation={[0.25, 0, 0.18]}>
				<Rope curve={ring} length={6.7} r={0.012} closed segs={500} tint="#d8c29d" />
			</group>
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

/** 1702: an old book set on a wooden table under a desk lamp. */
export const Books: React.FC<{t: number; keys: CamKey[]}> = ({t, keys}) => {
	const c = camPath(keys, t, 0.05);
	return (
		<>
			<Rig keyPos={[1.5, 2.6, 1.2]} keyI={2.4} rim={[-1.5, 1.5, -2]} rimI={1.2} size={2} target={[0, 0.75, 0]} />
			<Cyc color="#1b2238" back={-4} cove={2} />
			<Model name="table_wood" position={[0, 0, 0]} />
			<Model name="book_set" position={[0, 0.76, 0]} rotation={[0, 0.5, 0]} />
			<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
		</>
	);
};

export {smoother};
