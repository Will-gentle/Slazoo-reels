import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, Sequence, Solid, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping, BrightnessContrast, HueSaturation} from '@react-three/postprocessing';
import {ToneMappingMode, BlendFunction} from 'postprocessing';
import {lightLeak} from '@remotion/effects/light-leak';
import {noise2D} from '@remotion/noise';
import {Kick} from '../three/Kick';
import {Stars, StarStreaks, Sun, Flash, Earth, Moon, LightShell} from '../three/bodies';
import {SpacetimeGrid, Ring, IcePlain, IceCeiling, Particles, Seafloor, Chimney, Plume, Worms} from '../three/env';
import {Captions, EndCard, YELLOW} from '../lib/ui';
import {Title, Readout, Callout} from '../lib/type';
import {findAnchors, wordTime, type Word} from '../lib/timing';

export type Sun3DProps = {words: Word[]; voiceEnd: number; music?: string};

const ANCHORS = ['The Sun', 'Its light', 'Gravity', 'So Earth', 'Then the sky', 'Seconds later', 'Earth flies', 'A week', 'A year', 'But under', 'And down', 'So when'];
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.55, 1)});
const lerp3 = (a: number[], b: number[], p: number) => a.map((v, i) => v + (b[i] - v) * p);
const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

/** Sets the camera every frame (no useFrame: everything is driven by the Remotion frame). */
const Cam: React.FC<{pos: number[]; look: number[]; fov?: number; roll?: number; shake?: number; t: number}> = ({pos, look, fov = 40, roll = 0, shake = 0, t}) => {
	const {camera} = useThree();
	const c = camera as THREE.PerspectiveCamera;
	const sx = shake * noise2D('sx', t * 9, 0), sy = shake * noise2D('sy', 0, t * 9);
	c.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
	c.up.set(Math.sin(roll), Math.cos(roll), 0);
	c.lookAt(look[0], look[1], look[2]);
	if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
	c.near = 0.05; c.far = 5000; c.updateProjectionMatrix();
	return null;
};

// ---------- Shot 1 / 12: Earth in the foreground, Sun behind ----------
const HOOK_CAM = [0.15, -0.2, 6.2], HOOK_LOOK = [-0.5, 0.95, 0], HOOK_FOV = 44;
/** World position that lands at a given NDC point for the hook camera, `dist` units away. */
const ndcToWorld = (cam: number[], look: number[], fov: number, nx: number, ny: number, dist: number) => {
	const f = V(look).sub(V(cam)).normalize();
	const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
	const u = new THREE.Vector3().crossVectors(r, f);
	const th = Math.tan((fov / 2) * (Math.PI / 180));
	const d = f.add(u.multiplyScalar(ny * th)).add(r.multiplyScalar(nx * th * (1080 / 1920))).normalize();
	return V(cam).add(d.multiplyScalar(dist)).toArray();
};
const SUN_POS = ndcToWorld(HOOK_CAM, HOOK_LOOK, HOOK_FOV, -0.36, 0.16, 220);
const HookShot: React.FC<{lt: number; vanishAt: number | null; push: number}> = ({lt, vanishAt, push}) => {
	const gone = vanishAt !== null ? sm(vanishAt - 0.04, vanishAt + 0.2, lt) : 0;
	const flashP = vanishAt !== null ? interpolate(lt, [vanishAt, vanishAt + 1.5], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0;
	const shake = vanishAt !== null ? 0.05 * Math.max(0, 1 - Math.abs(lt - vanishAt - 0.15) * 2.2) : 0;
	const pos = lerp3(HOOK_CAM, [0.12, -0.18, 5.6], push);
	const sunDir = V([-0.95, 0.7, 0.25]);
	return (
		<>
			<Cam pos={pos} look={HOOK_LOOK} fov={HOOK_FOV} t={lt} shake={shake} roll={0.04} />
			<Stars t={lt} brightness={0.45 + 0.6 * gone} />
			<Sun t={lt} radius={5.5} position={SUN_POS} scale={1 - gone} bright={1 + 1.5 * (vanishAt !== null ? sm(vanishAt - 0.35, vanishAt, lt) * (1 - gone) : 0)} />
			<Flash p={flashP} position={SUN_POS} size={150} />
			<Earth radius={1} sunDir={sunDir} lit={1} city={1} frost={0} spin={2.3 + lt * 0.02} t={lt} />
		</>
	);
};

// ---------- Shot 2: the last sunlight travelling to Earth ----------
const LightShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const p = interpolate(lt, [0.15, d - 0.1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const sun = [0, 15, 0], earth = [0, -11, 3];
	const r = p * 24.0;
	return (
		<>
			<Cam pos={lerp3([9, 2, 36], [6, 0, 32], sm(0, d, lt))} look={[0, 0, 0]} fov={62} t={lt} />
			<Stars t={lt} brightness={1} />
			<Ring r={1.3} y={0} color={[1, 0.6, 0.3]} intensity={0.35} width={0.03} />
			<group position={sun as [number, number, number]} rotation={[Math.PI / 2, 0, 0]}>
				<Ring r={1.3} color={[1.4, 0.8, 0.4]} intensity={0.5} width={0.035} />
			</group>
			<LightShell center={sun} r={r} intensity={1.15} />
			<Earth radius={3.2} position={earth} sunDir={V([0, 1, 0.35])} lit={1} city={1} frost={0} spin={lt * 0.05} t={lt} />
		</>
	);
};

// ---------- Shot 3: spacetime flattens at the same speed ----------
const GravityShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const p = interpolate(lt, [0.1, d], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const R = p * 11.6;
	return (
		<>
			<Cam pos={lerp3([0, 17, 27], [2, 11, 22], sm(0, d, lt))} look={[2.5, -2.5, 0]} fov={52} t={lt} />
			<Stars t={lt} brightness={0.8} />
			<SpacetimeGrid depth={1} ripple={R} earth={[3, 0, 11.5]} earthDepth={1} />
			<Ring r={R} y={0.15} intensity={1.2} width={0.09} />
			<Earth radius={0.9} position={[3, 0.55, 11.5]} sunDir={V([-0.3, 0.4, -1])} lit={1} city={1} frost={0} spin={lt * 0.1} t={lt} />
		</>
	);
};

// ---------- Shot 4: orbiting nothing ----------
const OrbitShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const R = 12, th = -0.4 + lt * 0.12;
	const e = V([Math.cos(th) * R, 0, Math.sin(th) * R]);
	const tang = V([-Math.sin(th), 0, Math.cos(th)]);
	const out = e.clone().normalize();
	const cam = e.clone().addScaledVector(tang, -4.2).addScaledVector(out, 2.2).add(V([0, 1.4, 0]));
	const look = e.clone().addScaledVector(tang, 1.6).addScaledVector(out, -1.1).add(V([0, -0.3, 0]));
	return (
		<>
			<Cam pos={cam.toArray()} look={look.toArray()} fov={50} t={lt} roll={-0.05} />
			<Stars t={lt} brightness={1} />
			<Ring r={R} y={0} intensity={0.3} width={0.02} color={[1.2, 0.9, 0.55]} />
			<Ring r={1.1} y={0} intensity={0.35} width={0.03} color={[1, 0.6, 0.3]} />
			<Earth radius={1} position={e.toArray()} sunDir={e.clone().multiplyScalar(-1).normalize()} lit={1} city={1} frost={0} spin={lt * 0.1} t={lt} />
		</>
	);
};

// ---------- Shot 5: lights out on Earth ----------
const LightsOutShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const off = sm(0.35, 0.85, lt);
	const sunDir = V([-1, 0.25, 0.55]);
	return (
		<>
			<Cam pos={lerp3([0.3, 0.25, 3.1], [0.2, 0.2, 2.75], sm(0, d, lt))} look={[-0.15, 0.05, 0]} fov={42} t={lt} />
			<Stars t={lt} brightness={0.5 + off * 0.6} />
			<LightShell center={[-140, 35, 77]} r={interpolate(lt, [0.1, 0.5], [158, 166], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} intensity={1.6 * (1 - sm(0.45, 0.7, lt))} />
			<Earth radius={1} sunDir={sunDir} lit={1 - off} city={0.6 + off * 0.9} frost={0} spin={3.1 + lt * 0.03} t={lt} />
		</>
	);
};

// ---------- Shot 6: the Moon goes dark ----------
const MoonShot: React.FC<{lt: number; d: number; darkAt: number}> = ({lt, d, darkAt}) => {
	const off = sm(darkAt, darkAt + 0.45, lt);
	return (
		<>
			<Cam pos={lerp3([0, 0, 6.2], [0.1, 0.05, 5.1], sm(0, d, lt))} look={[0.25, 0.35, 0]} fov={40} t={lt} />
			<Stars t={lt} brightness={1.1} />
			<Moon radius={1} position={[-0.05, -0.75, 0]} sunDir={V([-1, 0.35, 0.65])} lit={1 - off * 0.97} spin={1.2} />
			<Earth radius={1.5} position={[1.9, 2.5, -6]} sunDir={V([-1, 0.3, 0.5])} lit={0} city={1.8} frost={0} spin={2.0} t={lt} atmo={0.4} />
		</>
	);
};

// ---------- Shot 7: flying off in a straight line ----------
const FlightShot: React.FC<{lt: number; d: number; cutAt: number}> = ({lt, d, cutAt}) => {
	const speed = 6; // scene units per second
	const z = lt * speed;
	const e = [0, 0, z];
	const second = lt >= cutAt;
	const cam = second ? [3.6, 0.9, z - 1.2 - (lt - cutAt) * 0.4] : [-0.8, 1.1, z - 4.4 + lt * 0.15];
	const look = second ? [0, 0, z + 1.2] : [0, 0.1, z + 3];
	const vel = new THREE.Vector3(0, 0, speed);
	return (
		<>
			<Cam pos={cam} look={look} fov={second ? 38 : 50} t={lt} roll={second ? 0.12 : 0} />
			<Stars t={lt} brightness={0.55} />
			<StarStreaks count={4000} camPos={V(cam)} vel={vel} len={second ? 0.5 : 0.25} opacity={1.6 * sm(0, 0.4, lt)} />
			<Earth radius={1} position={e} sunDir={V([0.3, 1, -0.6])} lit={0.06} city={1.4} frost={0} spin={2.6 + lt * 0.05} t={lt} atmo={0.6} />
		</>
	);
};

// ---------- Shots 8 and 9: freezing ----------
const FreezeShot: React.FC<{lt: number; d: number; year: boolean}> = ({lt, d, year}) => {
	const f = year ? interpolate(lt, [0, 1.6], [0.5, 1.0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : interpolate(lt, [0.1, d], [0.02, 0.5], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const camA = year ? lerp3([0.2, 0.6, 4.2], [0.1, 0.4, 5.6], sm(0, d, lt)) : lerp3([1.2, 1.4, 2.4], [0.8, 1.1, 2.2], sm(0, d, lt));
	return (
		<>
			<Cam pos={camA} look={year ? [0, 0, 0] : [0, 0.55, 0]} fov={year ? 38 : 40} t={lt} />
			<Stars t={lt} brightness={1.1} />
			<Earth radius={1} sunDir={V([0.6, 0.7, 1])} lit={year ? 0.16 : 0.1} city={year ? 0.05 : 1.2 - f * 1.6} frost={f} spin={1.4 + lt * 0.04} t={lt} atmo={0.3} />
		</>
	);
};

// ---------- Shot 10a: on the ice ----------
const IceShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const z = 40 - lt * 7;
	const tilt = sm(d - 1.1, d, lt);
	return (
		<>
			<Cam pos={[0, 2.6 - tilt * 1.6, z]} look={[0, 2.0 - tilt * 6, z - 12]} fov={52} t={lt} />
			<Stars t={lt} brightness={1.3} />
			<IcePlain t={lt} />
		</>
	);
};

// ---------- Shot 10b: liquid ocean under the ice ----------
const UnderShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const y = -2.5 - lt * 1.4;
	const cam = [0, y, 10 - lt * 1.2];
	return (
		<>
			<Cam pos={cam} look={[0, y + 1.6 - lt * 0.3, -10]} fov={56} t={lt} />
			<IceCeiling t={lt} />
			<Particles t={lt} center={V(cam)} count={2600} spread={26} color={[0.35, 0.55, 0.7]} size={2.4} drift={-0.12} />
		</>
	);
};

// ---------- Shots 11a and 11b: the vent, then life ----------
const VentShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const a = 0.5 + lt * 0.08;
	const h = interpolate(lt, [0, d], [9.5, 5.2]);
	const cam = [Math.sin(a) * 11, h, Math.cos(a) * 11];
	return (
		<>
			<Cam pos={cam} look={[0, interpolate(lt, [0, d], [6.5, 4.6]), 0]} fov={50} t={lt} />
			<Seafloor />
			<Chimney t={lt} />
			<Plume t={lt} />
			<Worms t={lt} center={[-2.6, 0.9, -1.8]} n={30} seed={4} />
			<Particles t={lt} center={V(cam)} count={1800} spread={30} color={[0.35, 0.5, 0.6]} size={2.2} drift={-0.1} />
		</>
	);
};
const LifeShot: React.FC<{lt: number; d: number}> = ({lt, d}) => {
	const cam = lerp3([7.4, 3.0, 8.2], [6.2, 2.5, 6.6], sm(0, d, lt));
	return (
		<>
			<Cam pos={cam} look={[1.6, 1.6, 0.6]} fov={40} t={lt} />
			<Seafloor />
			<Chimney t={lt} />
			<Plume t={lt} />
			<Worms t={lt} center={[3.0, 0.9, 1.6]} n={80} />
			<Particles t={lt} center={V(cam)} count={900} spread={16} color={[0.2, 0.9, 1.0]} size={1.6} drift={0.03} twinkle={1} seed={8} />
			<Particles t={lt} center={V(cam)} count={1400} spread={22} color={[0.35, 0.5, 0.6]} size={2} drift={-0.1} />
		</>
	);
};

const LeakAt: React.FC<{at: number; seed: number; hue: number; dur?: number; strength?: number}> = ({at, seed, hue, dur = 0.7, strength = 0.5}) => {
	const {fps, width, height} = useVideoConfig();
	const frame = useCurrentFrame();
	const t = frame / fps;
	if (t < at - dur / 2 || t > at + dur / 2) return null;
	const p = interpolate(t, [at - dur / 2, at + dur / 2], [0, 1]);
	return (
		<div style={{position: 'absolute', inset: 0, opacity: strength * Math.sin(Math.PI * p), mixBlendMode: 'screen'}}>
			<Solid width={width} height={height} effects={[lightLeak({seed, hueShift: hue, progress: p})]} />
		</div>
	);
};

export const SunReel3D: React.FC<Sun3DProps> = ({words, voiceEnd, music}) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const t = frame / fps;
	const A = findAnchors(words, ANCHORS);
	const vanishAt = wordTime(words, 'vanished', 0) + 0.12;
	const darkAt = wordTime(words, 'dark', A[5]) - A[5];
	const kmAt = wordTime(words, '30', A[6]) - A[6];
	const liquidAt = wordTime(words, 'oceans', A[9]);
	const lifeAt = wordTime(words, 'life', A[10]);
	const end = voiceEnd + 0.35;

	const shots: [number, number, (lt: number, d: number) => React.ReactNode][] = [
		[0, A[1], (lt) => <HookShot lt={lt} vanishAt={vanishAt} push={sm(0, 3, lt)} />],
		[A[1], A[2], (lt, d) => <LightShot lt={lt} d={d} />],
		[A[2], A[3], (lt, d) => <GravityShot lt={lt} d={d} />],
		[A[3], A[4], (lt, d) => <OrbitShot lt={lt} d={d} />],
		[A[4], A[5], (lt, d) => <LightsOutShot lt={lt} d={d} />],
		[A[5], A[6], (lt, d) => <MoonShot lt={lt} d={d} darkAt={darkAt} />],
		[A[6], A[7], (lt, d) => <FlightShot lt={lt} d={d} cutAt={kmAt} />],
		[A[7], A[8], (lt, d) => <FreezeShot lt={lt} d={d} year={false} />],
		[A[8], A[9], (lt, d) => <FreezeShot lt={lt} d={d} year />],
		[A[9], liquidAt, (lt, d) => <IceShot lt={lt} d={d} />],
		[liquidAt, A[10], (lt, d) => <UnderShot lt={lt} d={d} />],
		[A[10], lifeAt, (lt, d) => <VentShot lt={lt} d={d} />],
		[lifeAt, A[11], (lt, d) => <LifeShot lt={lt} d={d} />],
		[A[11], end + 3, (lt) => <HookShot lt={lt + 3} vanishAt={null} push={0.4 + sm(0, 5, lt) * 0.6} />],
	];
	const active = shots.find(([a, b]) => t >= a && t < b) ?? shots[shots.length - 1];

	const secs = Math.round(interpolate(t, [A[1] + 0.15, A[2] - 0.1], [0, 500], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	const kms = Math.round(interpolate(t, [A[6] + kmAt, A[6] + kmAt + 1.2], [0, 30], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	const t1 = Math.round(interpolate(t, [A[7] + 0.1, A[8] - 0.4], [14, -18], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	const t2 = Math.round(interpolate(t, [A[8] + 0.1, A[8] + 1.6], [-18, -70], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	const yrs = Math.round(interpolate(t, [liquidAt + 0.2, liquidAt + 2.2], [0, 1000], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)}));
	const temp = (v: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v)}°C`;
	const musicVol = (f: number) => {
		const s = f / fps;
		return interpolate(s, [0, 0.8, end - 0.3, end + 0.4, end + 1.6], [0, 0.5, 0.5, 0.95, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	};

	return (
		<AbsoluteFill style={{background: '#000'}}>
			<ThreeCanvas width={width} height={height} gl={{antialias: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.05, far: 5000, position: [0, 0, 5]}}>
				<ambientLight intensity={0.05} />
				{active[2](t - active[0], active[1] - active[0])}
				<EffectComposer multisampling={0}>
					<Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.82} luminanceSmoothing={0.2} radius={0.78} />
					<ChromaticAberration offset={new THREE.Vector2(0.0007, 0.0005)} radialModulation modulationOffset={0.35} />
					<HueSaturation saturation={0.06} />
					<BrightnessContrast contrast={0.06} />
					<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
					<Vignette darkness={0.55} offset={0.3} />
					<Noise opacity={0.05} blendFunction={BlendFunction.OVERLAY} />
				</EffectComposer>
				<Kick />
			</ThreeCanvas>

			{/* light leaks over chosen cuts */}
			<LeakAt at={A[1]} seed={2} hue={0} />
			<LeakAt at={A[9]} seed={5} hue={200} />
			<LeakAt at={liquidAt} seed={7} hue={210} dur={0.7} />
			<LeakAt at={A[10]} seed={3} hue={10} />
			<LeakAt at={A[11]} seed={9} hue={20} strength={0.35} />

			<Title kicker="T + 0 SECONDS" text="The Sun just vanished" at={0} until={A[1]} />
			<Title kicker="LIGHT IN TRANSIT" text="8 min 20 sec" at={A[1]} until={A[2]} />
			<Readout label="LAST SUNLIGHT EN ROUTE" value={`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`} at={A[1] + 0.2} until={A[2]} color={YELLOW} />
			<Title kicker="SPEED OF GRAVITY" text="Same speed" at={A[2]} until={A[3]} accent="#8fc3ff" />
			<Title kicker="EARTH'S ORBIT" text="Circling nothing" at={A[3]} until={A[4]} />
			<Title kicker="T + 8:20" text="Lights out" at={A[4]} until={A[5]} />
			<Title kicker="THE MOON" text="Dark too" at={A[5]} until={A[6]} accent="#c9d3e6" />
			<Title kicker="NOTHING TO ORBIT" text="Straight line" at={A[6]} until={A[7]} accent="#8fc3ff" />
			<Readout label="EARTH'S SPEED" value={`${kms} km/s`} at={A[6] + kmAt} until={A[7]} color="#b8d4ff" />
			<Title kicker="DAY 7" text="Colder than a freezer" at={A[7]} until={A[8]} accent="#a8e1ff" size={86} />
			<Readout label="AVERAGE SURFACE" value={temp(t1)} at={A[7] + 0.15} until={A[8]} color="#cfeeff" />
			<Title kicker="YEAR 1" text="Frozen solid" at={A[8]} until={A[9]} accent="#a8e1ff" />
			<Readout label="AVERAGE SURFACE" value={temp(t2)} at={A[8] + 0.1} until={A[9]} color="#cfeeff" />
			<Title kicker="BUT UNDER THE ICE" text="Oceans stay liquid" at={A[9]} until={A[10]} accent="#8fd0ff" size={88} />
			<Readout label="STILL LIQUID FOR" value={`${yrs.toLocaleString('en-GB')}+ yrs`} at={liquidAt + 0.2} until={A[10]} color="#9fd8ff" />
			<Title kicker="HYDROTHERMAL VENTS" text="Water at 400°C" at={A[10]} until={lifeAt} accent="#ffb070" />
			<Callout text="400°C" x={560} y={835} at={A[10] + 0.8} until={lifeAt} />
			<Title kicker="NO SUNLIGHT NEEDED" text="Life keeps going" at={lifeAt} until={A[11]} accent="#7ff0ff" />
			<Title kicker="IF THE SUN VANISHES" text="8 minutes. No idea." at={A[11]} until={end} />

			<Captions words={words} until={end} />
			<EndCard at={end} />

			<Audio src={staticFile('reels/001/voice.wav')} />
			{music ? <Audio src={staticFile(music)} trimBefore={3 * fps} volume={musicVol} /> : null}
			<Sequence from={0} durationInFrames={Math.round((vanishAt + 0.1) * fps)}><Audio src={staticFile('sfx/spaceEngineLow_000.wav')} volume={(f) => interpolate(f, [0, 20], [0, 0.35], {extrapolateRight: 'clamp'})} /></Sequence>
			<Sequence from={Math.round((vanishAt - 0.03) * fps)}><Audio src={staticFile('sfx/lowFrequency_explosion_000.wav')} volume={0.95} /></Sequence>
			{[A[1], A[2], A[3], A[5], A[6], A[9], liquidAt, A[10], lifeAt, A[11]].map((a, i) => (
				<Sequence key={i} from={Math.max(0, Math.round((a - 0.22) * fps))}><Audio src={staticFile('sfx/forceField_002.wav')} volume={0.18} /></Sequence>
			))}
			<Sequence from={Math.round((A[4] + 0.35) * fps)}><Audio src={staticFile('sfx/lowFrequency_explosion_001.wav')} volume={0.45} /></Sequence>
			<Sequence from={Math.round((A[6] + kmAt - 0.2) * fps)} durationInFrames={Math.round(2.6 * fps)}><Audio src={staticFile('sfx/engineCircular_002.wav')} volume={0.28} /></Sequence>
			<Sequence from={Math.round((A[7] + 0.6) * fps)}><Audio src={staticFile('sfx/impactGlass_heavy_002.wav')} volume={0.32} /></Sequence>
			<Sequence from={Math.round((A[8] + 0.3) * fps)}><Audio src={staticFile('sfx/impactGlass_heavy_002.wav')} volume={0.4} /></Sequence>
			<Sequence from={Math.round(end * fps)}><Audio src={staticFile('sfx/impactBell_heavy_001.wav')} volume={0.3} /></Sequence>
		</AbsoluteFill>
	);
};
