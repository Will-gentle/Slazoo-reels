import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title, Readout} from '../../lib/type';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Cam, lerp3} from '../../three/camera';
import {HdriEnv} from '../../three/pbr';
import {Settle} from './kick';
import {CssLeak} from './leak';
import {Mammoth, DEFAULT_LOOK, type FurLook} from './mammoth';
import {Atmos, SnowField, Blizzard, SunGlow, SkyDome, Island, Desert, Pyramid, Stonehenge, Grass, Ziggurat, BuriedTusk} from './world';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});

// ---------------------------------------------------------------- looks
const ARCTIC = {fog: '#7d8b9b', density: 0.026};
const ARCTIC_FUR: FurLook = {...DEFAULT_LOOK, fog: ARCTIC.fog, fogDensity: ARCTIC.density, light: [-0.9, 0.25, -0.3], lightCol: '#ffd2a0', rim: '#ffd8a8', amb: '#4a5562'};
const BLIZ_FUR: FurLook = {...ARCTIC_FUR, fog: '#8794a3', fogDensity: 0.04};
const SUN_ARCTIC = [-260, 34, -90];
/** Close-ups: sun swung round to the side so the face reads. */
const CLOSE_FUR: FurLook = {...ARCTIC_FUR, light: [0.5, 0.45, 0.75], lightCol: '#ffd9b0', amb: '#5d6a7a'};

/** Cold Arctic set: fog, sky, low backlight sun, snow plain, flakes. */
const Arctic: React.FC<{t: number; cam: number[]; fog?: string; density?: number; flakes?: number; sun?: number; wind?: number[]}> = ({t, cam, fog = ARCTIC.fog, density = ARCTIC.density, flakes = 1, sun = 1, wind}) => (
	<>
		<Atmos color={fog} density={density} />
		<HdriEnv name="hdri_overcast" intensity={0.55} />
		<SkyDome top="#3e4c5f" horizon={fog} sunDir={[SUN_ARCTIC[0], SUN_ARCTIC[1], SUN_ARCTIC[2]]} sunCol="#ffd7a6" sunAmt={0.8 * sun} />
		<SunGlow position={SUN_ARCTIC} size={150} intensity={0.9 * sun} />
		<directionalLight position={SUN_ARCTIC as [number, number, number]} intensity={1.4 * sun} color="#ffe0bd" />
		<hemisphereLight args={['#c9d6e6', '#6d7480', 0.6]} />
		<SnowField />
		{flakes > 0 && <Blizzard t={t} center={cam} count={Math.round(5200 * flakes)} wind={wind} />}
	</>
);

/** Warm human-world set (Giza / Ur): desert sky, hard sun. */
const Sunny: React.FC<{sunPos: number[]; children: React.ReactNode; haze?: string; density?: number}> = ({sunPos, children, haze = '#e8cfa8', density = 0.0016}) => (
	<>
		<Atmos color={haze} density={density} />
		<HdriEnv name="hdri_desert" intensity={0.7} />
		<SkyDome top="#3f78b8" horizon="#efd7b0" sunDir={sunPos} sunCol="#fff1d6" sunAmt={0.9} />
		<directionalLight position={sunPos as [number, number, number]} intensity={3.2} color="#ffe6c2" />
		<hemisphereLight args={['#bcd4ef', '#c08a52', 0.75]} />
		{children}
	</>
);

const ANCHORS = ['You were told', 'about 10', 'Most did', 'But rising', 'Maybe just', "They didn't", 'They kept', 'Around', 'Egypt finished', 'The mammoths', 'Stonehenge', 'Ur built', 'Still there', 'Then', 'and we', 'So when', 'you could'];

export const Mammoth053: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aTold, aAbout, aMost, aRise, aMaybe, aDidnt, aKept, aAround, aEgypt, aMam, aStone, aUr, aStill, aThen, aWe, aSo, aCould] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;

	// The hook shot, reused for the loop at the end.
	const hook = (lt: number, push: number) => {
		const x = -9 + lt * 1.25;
		const cam = lerp3([7.5, 0.9, 3.4], [5.4, 1.1, 2.4], push);
		const step = Math.abs(Math.sin(lt * 0.5 * Math.PI * 2));
		return (
			<>
				<Cam pos={[cam[0] + x * 0.35, cam[1], cam[2]]} look={[x + 1.2, 2.3, 0]} fov={46} t={lt} roll={-0.03} shake={0.012 + 0.02 * (1 - step)} />
				<Arctic t={lt} cam={cam} fog={BLIZ_FUR.fog} density={0.04} wind={[3, -2.5, 1.5]} />
				<Mammoth t={lt} position={[x, 0, 0]} walk={0.5} look={BLIZ_FUR} wind={0.8} />
				<Mammoth t={lt} position={[x - 14, 0, -7]} walk={0.5} phase={1.3} shells={12} look={BLIZ_FUR} wind={0.8} />
			</>
		);
	};

	const shots0: Shot[] = [
		{start: 0, end: aTold, render: (lt) => hook(lt, sm(0, 3.2, lt))},
		// Ice Age herd crossing the plain
		{start: aTold, end: aAbout, render: (lt, d) => {
			const cam = lerp3([-6, 1.6, 15], [6, 3.6, 17], sm(0, d, lt));
			return (
				<>
					<Cam pos={cam} look={[cam[0] * 0.6 + 2, 2.2, 0]} fov={40} t={lt} />
					<Arctic t={lt} cam={cam} flakes={0.5} />
					{[0, 1, 2, 3, 4].map((i) => (
						<Mammoth key={i} t={lt + i * 0.4} position={[-12 + i * 6.5 + lt * 1.1, 0, -4 + (i % 2) * 5 - i]} rotY={0.05 * (i - 2)} scale={0.85 + (i % 3) * 0.12} walk={0.45} phase={i * 1.7} shells={i === 2 ? 18 : 12} look={ARCTIC_FUR} />
					))}
				</>
			);
		}},
		// same herd, high and wide, the camera rising away
		{start: aAbout, end: aMost, render: (lt, d) => {
			const k = sm(0, d, lt);
			const cam = lerp3([18, 6, 26], [22, 10, 32], k);
			return (
				<>
					<Cam pos={cam} look={[4, 1.5, 0]} fov={38} t={lt} roll={0.03} />
					<Arctic t={lt} cam={cam} flakes={0.8} />
					{[0, 1, 2, 3, 4].map((i) => (
						<Mammoth key={i} t={lt + 2.5 + i * 0.4} position={[-12 + i * 6.5 + (lt + 2.5) * 1.1, 0, -4 + (i % 2) * 5 - i]} rotY={0.05 * (i - 2)} scale={0.85 + (i % 3) * 0.12} walk={0.45} phase={i * 1.7} shells={12} look={ARCTIC_FUR} />
					))}
				</>
			);
		}},
		// dying out: the herd dissolves into white
		{start: aMost, end: aRise, render: (lt, d) => {
			const k = sm(0, d, lt);
			const fog = '#a4b0bd';
			const look = {...ARCTIC_FUR, fog, fogDensity: 0.03 + k * 0.05};
			const cam = lerp3([4, 5, 24], [6, 6.5, 28], k);
			return (
				<>
					<Cam pos={cam} look={[6, 1.5, 0]} fov={38} t={lt} />
					<Arctic t={lt} cam={cam} fog={fog} density={0.03 + k * 0.05} flakes={1.4} wind={[5, -3, 1]} />
					{[0, 1, 2, 3, 4].map((i) => (
						<Mammoth key={i} t={lt + 3 + i * 0.4} position={[-8 + i * 6.5 + (lt + 3) * 1.1, 0, -4 + (i % 2) * 5 - i]} walk={0.45} phase={i * 1.7} shells={12} look={look} />
					))}
				</>
			);
		}},
		// aerial: the sea cuts Wrangel off
		{start: aRise, end: aMaybe, render: (lt, d) => {
			const k = sm(0, d, lt);
			const z = Math.sin(lt * 0.12) * 20;
			return (
				<>
					<Cam pos={[-175 + 20 * k, 150 - 22 * k, 30 + z]} look={[-15, 0, 0]} fov={48} t={lt} />
					<Atmos color="#9fb0c2" density={0.0016} />
					<HdriEnv name="hdri_overcast" intensity={0.9} />
					<SkyDome top="#6f849c" horizon="#b9c6d3" sunDir={[-1, 0.15, -0.4]} />
					<directionalLight position={[-200, 90, -60]} intensity={1.6} color="#ffe6c8" />
					<hemisphereLight args={['#d4deea', '#59616b', 0.5]} />
					<Island sea={interpolate(lt, [0, d], [-1.6, 1.4], cl)} t={lt} />
				</>
			);
		}},
		// eight on the shore
		{start: aMaybe, end: aDidnt, render: (lt, d) => {
			const cam = lerp3([-4, 3.2, 21], [3, 3.6, 20], sm(0, d, lt));
			return (
				<>
					<Cam pos={cam} look={[cam[0] * 0.5, 1.4, -2]} fov={44} t={lt} />
					<Arctic t={lt} cam={cam} flakes={0.4} />
					<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, -60]}>
						<planeGeometry args={[600, 80]} />
						<meshPhysicalMaterial color="#0d2430" roughness={0.25} clearcoat={0.6} />
					</mesh>
					{new Array(8).fill(0).map((_, i) => (
						<Mammoth key={i} t={lt + i} position={[-14 + i * 4.2, 0, -3 - (i % 3) * 3.2]} rotY={0.3 + (i % 2) * 0.4} scale={i === 3 ? 0.55 : 0.8 + (i % 3) * 0.1} walk={i % 3 === 0 ? 0.3 : 0} phase={i * 2.1} shells={i === 4 || i === 5 ? 16 : 10} look={ARCTIC_FUR} />
					))}
				</>
			);
		}},
		// time-lapse, wide
		{start: aDidnt, end: aKept, render: (lt, d) => timelapse(lt, d, 0)},
		// time-lapse, closer
		{start: aKept, end: aAround, render: (lt, d) => timelapse(lt + 4, d, 1)},
		// Giza, finished
		{start: aAround, end: aEgypt, render: (lt, d) => {
			const k = sm(0, d, lt);
			const cam = lerp3([170, 3, 250], [150, 26, 215], k);
			return (
				<>
					<Cam pos={cam} look={[-10, 62 + 8 * k, 0]} fov={50} t={lt} roll={-0.02} />
					<Sunny sunPos={[600, 45, -160]} density={0.0016}>
						<SunGlow position={[1500, 200, -300]} size={420} color={[1, 0.82, 0.55]} intensity={0.8} />
						<Desert />
						<Pyramid />
						{[0, 1, 2].map((i) => <Pyramid key={i} position={[-150, 0, 170 + i * 50]} base={46} height={29} />)}
					</Sunny>
				</>
			);
		}},
		// Giza, second angle: tilt up the lit face to the apex
		{start: aEgypt, end: aMam, render: (lt, d) => {
			const k = sm(0, d, lt);
			return (
				<>
					<Cam pos={lerp3([300, 6, 150], [280, 12, 132], k)} look={[0, 55 + 45 * k, 0]} fov={44} t={lt} roll={0.04} />
					<Sunny sunPos={[600, 45, -160]} density={0.0016}>
						<SunGlow position={[1500, 200, -300]} size={420} color={[1, 0.82, 0.55]} intensity={0.8} />
						<Desert />
						<Pyramid />
						{[0, 1, 2].map((i) => <Pyramid key={i} position={[-150, 0, 170 + i * 50]} base={46} height={29} />)}
					</Sunny>
				</>
			);
		}},
		// still alive: head close-up
		{start: aMam, end: aStone, render: (lt, d) => {
			const cam = lerp3([7.2, 2.0, 4.6], [6.2, 2.2, 3.8], sm(0, d, lt));
			return (
				<>
					<Cam pos={cam} look={[2.0, 2.2, 0]} fov={40} t={lt} />
					<Arctic t={lt} cam={cam} flakes={0.9} />
					<directionalLight position={[60, 50, 90]} intensity={1.2} color="#ffd9b0" />
					<Mammoth t={lt + 2} walk={0} look={CLOSE_FUR} rotY={0.25} density={105} shells={22} />
				</>
			);
		}},
		// Stonehenge at dusk
		{start: aStone, end: aUr, render: (lt, d) => {
			const a = 0.4 + lt * 0.12;
			return (
				<>
					<Cam pos={[Math.sin(a) * 50, 5.5 - lt * 0.5, Math.cos(a) * 50]} look={[0, 4, 0]} fov={40} t={lt} />
					<Atmos color="#d9b99a" density={0.006} />
					<HdriEnv name="hdri_overcast" intensity={0.5} />
					<SkyDome top="#4f6688" horizon="#f0c49a" sunDir={[-1, 0.06, 0.3]} sunCol="#ffb070" sunAmt={1} />
					<directionalLight position={[-120, 18, 40]} intensity={2.6} color="#ffc48a" />
					<hemisphereLight args={['#9fb4d4', '#5b5040', 0.5]} />
					<Grass />
					<Stonehenge />
				</>
			);
		}},
		// Ziggurat of Ur
		{start: aUr, end: aStill, render: (lt, d) => {
			const k = sm(0, d, lt);
			return (
				<>
					<Cam pos={lerp3([62, 5, 120], [46, 10, 96], k)} look={[0, 12 + 4 * k, 8]} fov={42} t={lt} />
					<Sunny sunPos={[-170, 70, 150]} haze="#e9d3b0" density={0.0018}>
						<Desert />
						<Ziggurat />
					</Sunny>
				</>
			);
		}},
		// still there: walking the ridge
		{start: aStill, end: aThen, render: (lt) => {
			const x = -3 + lt * 1.2;
			const cam = [x + 2, 1.4, 9];
			return (
				<>
					<Cam pos={cam} look={[x + 2.5, 2.2, 0]} fov={40} t={lt} />
					<Arctic t={lt} cam={cam} flakes={0.7} />
					<Mammoth t={lt} position={[x, 0, 0]} walk={0.5} look={ARCTIC_FUR} />
				</>
			);
		}},
		// the last one, dissolving into the blizzard
		{start: aThen, end: aWe, render: (lt, d) => {
			const k = sm(0, d, lt);
			const fog = '#cbd4de';
			const dens = 0.05 + k * 0.06;
			const look = {...BLIZ_FUR, fog, fogDensity: dens, light: [1, 0.2, 0.3] as [number, number, number]};
			const x = 2 - lt * 1.1;
			const cam = lerp3([10, 1.5, 3], [14, 2.2, 4], k);
			return (
				<>
					<Cam pos={cam} look={[x, 1.8, 0]} fov={40} t={lt} />
					<Arctic t={lt} cam={cam} fog={fog} density={dens} flakes={1.6} wind={[-6, -3, 2]} sun={0.4} />
					<Mammoth t={lt} position={[x, 0, 0]} rotY={Math.PI} walk={0.4} look={look} wind={1.1} />
				</>
			);
		}},
		// a tusk in the snow
		{start: aWe, end: aSo, render: (lt, d) => {
			const cam = lerp3([2.4, 0.45, 2.2], [1.7, 0.35, 1.6], sm(0, d, lt));
			return (
				<>
					<Cam pos={cam} look={[0.2, 0.05, 0]} fov={42} t={lt} roll={-0.04} />
					<Arctic t={lt} cam={cam} fog="#b8c3cf" density={0.05} flakes={0.8} wind={[-2, -1.5, 0.6]} />
					<group position={[0, -0.08, 0]}><BuriedTusk /></group>
				</>
			);
		}},
		// the new pyramid, wide
		{start: aSo, end: aCould, render: (lt, d) => {
			const k = sm(0, d, lt);
			const cam = lerp3([-330, 14, 260], [-290, 22, 235], k);
			return (
				<>
					<Cam pos={cam} look={[0, 55, 0]} fov={42} t={lt} />
					<Sunny sunPos={[-120, 55, 420]} density={0.0012}>
						<Desert />
						<Pyramid />
						{[0, 1, 2].map((i) => <Pyramid key={i} position={[-150, 0, 170 + i * 50]} base={46} height={29} />)}
					</Sunny>
				</>
			);
		}},
		// loop: back to the hook
		{start: aCould, end: end + 3, render: (lt) => hook(lt + 0.6, 0.15 + sm(0, 4, lt) * 0.6)},
	];

	const shots: Shot[] = shots0.map((sh) => ({...sh, render: (lt: number, d: number) => (<>{sh.render(lt, d)}<Settle /></>)}));

	function timelapse(lt: number, d: number, close: number) {
		// sun races across the sky; snow cover breathes with the seasons
		const sa = lt * 1.6;
		const sun = [Math.cos(sa) * 300, 30 + Math.sin(sa) * 60, -120 + Math.sin(sa) * 140];
		const season = 0.5 + 0.5 * Math.sin(lt * 2.4);
		const fog = season > 0.5 ? '#b4c0cc' : '#a3aab0';
		const cam = close ? lerp3([9.5, 2.0, 5.5], [8.2, 2.3, 4.6], sm(0, d, lt)) : [Math.sin(lt * 0.15 + 0.6) * 15, 3.5, Math.cos(lt * 0.15 + 0.6) * 15];
		return (
			<>
				<Cam pos={cam} look={close ? [1.6, 2.3, 0] : [0.6, 2.0, 0]} fov={close ? 40 : 42} t={lt} />
				<Atmos color={fog} density={0.022} />
				<HdriEnv name="hdri_overcast" intensity={0.5} />
				<SkyDome top="#6d819a" horizon={fog} sunDir={sun} sunCol="#ffd7a6" sunAmt={0.9} />
				<SunGlow position={sun} size={120} intensity={0.8} />
				<directionalLight position={sun as [number, number, number]} intensity={1.6} color="#ffe2c0" />
				<hemisphereLight args={['#c9d6e6', '#6d7480', 0.55]} />
				<SnowField tint={season > 0.5 ? '#f4f7fb' : '#c8c6b8'} />
				<Mammoth t={lt * 3} walk={0} look={{...ARCTIC_FUR, fog, fogDensity: 0.022, light: [sun[0] / 300, Math.max(0.1, sun[1] / 100), sun[2] / 300]}} />
			</>
		);
	}

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 0.9, threshold: 0.84, saturation: 0.02, contrast: 0.08, vignette: 0.5}}
			sfx={[
				...[aTold, aRise, aMaybe, aDidnt, aAround, aMam, aStone, aUr, aStill, aThen, aSo, aCould].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.13})),
				{at: 0, src: 'sfx/spaceEngineLow_000.wav', volume: 0.18, dur: 3},
				{at: aThen + 0.4, src: 'sfx/lowFrequency_explosion_001.wav', volume: 0.3},
			]}
			music={music ? {src: music, bed: 0.45} : undefined}
			overlays={<><CssLeak at={aAround} hue={32} seed={1} strength={0.5} /><CssLeak at={aStone} hue={20} seed={2} strength={0.4} /><CssLeak at={aSo} hue={36} seed={3} strength={0.45} /><Overlays a={{aTold, aMost, aRise, aMaybe, aDidnt, aKept, aAround, aMam, aStone, aUr, aStill, aThen, aWe, aSo, aCould, end}} /></>}
		/>
	);
};

const ICE = '#a8dcff', SAND = '#ffcf8a';
const Overlays: React.FC<{a: Record<string, number>}> = ({a}) => {
	const {aTold, aRise, aMaybe, aDidnt, aAround, aMam, aStone, aUr, aStill, aThen, aSo, aCould, end} = a;
	return (
		<>
			<Title kicker="WOOLLY MAMMOTHS" text="Wrong by 6,000 years" at={0} until={aTold} accent={ICE} />
			<Title kicker="END OF THE ICE AGE" text="10,000 years ago" at={aTold} until={aRise} accent={ICE} />
			<Title kicker="ARCTIC OCEAN" text="Wrangel Island" at={aRise} until={aMaybe} accent={ICE} />
			<Title kicker="CUT OFF BY THE SEA" text="Maybe 8 of them" at={aMaybe} until={aDidnt} accent={ICE} />
			<Readout label="FOUNDING HERD" value="≤ 8" at={aMaybe + 0.3} until={aDidnt} color={ICE} />
			<Title kicker="ON THE ISLAND" text="6,000 more years" at={aDidnt} until={aAround} accent={ICE} />
			<YearCounter from={aDidnt} to={aAround} />
			<Title kicker="GIZA, EGYPT" text="2560 BC: Great Pyramid" at={aAround} until={aMam} accent={SAND} size={84} />
			<Title kicker="MEANWHILE, WRANGEL" text="Still alive" at={aMam} until={aStone} accent={ICE} />
			<Title kicker="BRITAIN" text="Stonehenge" at={aStone} until={aUr} accent={SAND} />
			<Title kicker="MESOPOTAMIA" text="The ziggurat of Ur" at={aUr} until={aStill} accent={SAND} size={88} />
			<Title kicker="WRANGEL ISLAND" text="Still there" at={aStill} until={aThen} accent={ICE} />
			<Title kicker="ABOUT 4,000 YEARS AGO" text="The last one" at={aThen} until={aSo} accent="#ffffff" />
			<Readout label="LAST MAMMOTH" value="c. 2000 BC" at={aThen + 0.3} until={aSo} color="#ffffff" />
			<Title kicker="WHEN IT WAS NEW" text="Pyramids new." at={aSo} until={aCould} accent={SAND} />
			<Title kicker="ON WRANGEL" text="Mammoths alive." at={aCould} until={end} accent={ICE} />
		</>
	);
};

/** Year readout racing from 8000 BC to 2600 BC over the time-lapse shots. */
const YearCounter: React.FC<{from: number; to: number}> = ({from, to}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const y = Math.round(interpolate(t, [from + 0.2, to - 0.2], [8000, 2600], {...cl, easing: Easing.inOut(Easing.cubic)}) / 10) * 10;
	return <Readout label="YEAR ON WRANGEL" value={`${y} BC`} at={from + 0.15} until={to} color={ICE} />;
};
