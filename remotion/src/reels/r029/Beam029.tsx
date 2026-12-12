import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from './Shell';
import {Title, Readout, Callout} from '../../lib/type';
import {findAnchors, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Cam, lerp3} from '../../three/camera';
import {Env, ShotKick, Head, Beam, Glow, Tunnel, Sparks, RingSite, Doses, DOSE_K, EarRings, Thesis, Console, BEAM_IN, BEAM_OUT, BEAM_DIR, BEAMLINE} from './parts';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});
const RED = '#ff5a3c', CYAN = '#8fe3ff', AMBER = '#ffc070';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Start of the word after the one ending the hook (first sentence-final word that ends the hook line). */
const afterHook = (words: Word[], last: string) => {
	const i = words.findIndex((w) => norm(w.w) === last && /[.!?]$/.test(w.w));
	return i >= 0 && words[i + 1] ? words[i + 1].s : 5;
};

/** Beam line through the head, extended out the back towards the accelerator and past the face. */
const beamA = BEAM_IN.clone().addScaledVector(BEAM_DIR, -9).toArray();
const beamB = BEAM_OUT.clone().addScaledVector(BEAM_DIR, 4).toArray();
const strikeP = (lt: number, at: number) => interpolate(lt, [at, at + 0.14], [0, 1], cl);

/** Camera pulled back from its target by k (head shots were framed too tight). */
const HCam: React.FC<{pos: number[]; look: number[]; fov?: number; roll?: number; shake?: number; t: number; k?: number}> = ({pos, look, k = 1.3, ...r}) => <Cam {...r} look={look} pos={pos.map((v, i) => look[i] + (v - look[i]) * k)} />;

const HeadScene: React.FC<{children?: React.ReactNode; env?: number}> = ({children, env = 0.25}) => (
	<>
		<Env name="hdri_industrial" intensity={env} />
		<fog attach="fog" args={['#020509', 6, 20]} />
		{children}
	</>
);

const FIXW: Record<string, string> = {anatoly: 'Anatoli', bogorskys: "Bugorski's", bugorskys: "Bugorski's", paralyzed: 'paralysed'};
/** Caption clean-up: speech-recognition spellings of the name, and numbers split into "2" + ",000". */
const cleanWords = (ws: Word[]): Word[] => {
	const out: Word[] = [];
	for (const w of ws) {
		const prev = out[out.length - 1];
		if (prev && /^[,.-]\d/.test(w.w) && /\d$|^U$/i.test(prev.w)) {
			out[out.length - 1] = {...prev, w: prev.w + w.w, e: w.e};
			continue;
		}
		const k = norm(w.w);
		out.push(FIXW[k] ? {...w, w: FIXW[k] + w.w.replace(/^[A-Za-z']+/, '').replace(/^'s/, '')} : w);
	}
	return out;
};

export const Beam029: React.FC<ReelProps> = ({reel, variant, words: rawWords, voiceEnd, beats}) => {
	const words = cleanWords(rawWords);
	const B = variant === 'B';
	const now = useT();
	const hookA = findAnchors(words, B ? ['He saw', 'Half his face'] : ['can kill you', 'He lived']);
	const a1978 = afterHook(words, B ? 'working' : 'lived');
	const body = findAnchors(words.filter((w) => w.s >= a1978 - 0.01), ['checking', 'the Soviet', 'when the safety', 'A proton beam', 'the back of his', 'He doesnt', 'Just a flash', 'It went in', 'came out', 'For you or me', 'His face', 'Within', 'his left ear', 'But his mind', 'He finished', 'went back to', 'gray to the head']);
	const raw = [hookA[0], hookA[1], a1978, ...body];
	const [aKill, aLived, a78, aCheck, aSoviet, aFail, aProton, aBack, aFeel, aFlash, aIn, aOut, aYou, aFace, aWithin, aEar, aMind, aPhD, aBackTo, aLoop] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;

	const shots: Shot[] = [
		// 1 hook: the beam flicks through a generic x-ray head
		{start: 0, end: aKill, render: (lt, d) => {
			const hit = 0.35;
			const p = strikeP(lt, hit);
			const shake = 0.06 * Math.max(0, 1 - Math.abs(lt - hit - 0.1) * 3);
			return (
				<HeadScene>
					<HCam t={lt} pos={lerp3([2.6, 0.55, 4.6], [1.9, 0.4, 3.7], sm(0, d + 1, lt))} look={[0.1, 0.2, 0]} fov={38} shake={shake} roll={0.03} />
					<Head t={lt} burn={p * (0.6 + 0.4 * Math.sin(lt * 9) ** 2)} alive={0.6} />
					<Beam a={beamA} b={beamB} p={p} intensity={1 + 2 * Math.max(0, 1 - (lt - hit) * 2)} />
					<Glow position={BEAM_OUT.toArray()} size={0.5 + 2.5 * Math.max(0, 1 - Math.abs(lt - hit - 0.12) * 4)} intensity={p} color={[0.8, 0.95, 1.2]} rays={1} rot={lt * 0.3} />
					<Glow position={BEAM_IN.toArray()} size={0.4} intensity={p * 0.8} color={[1.2, 0.6, 0.3]} />
				</HeadScene>
			);
		}},
		// 2 "five can kill you": the 5 Gy lethal block, a sliver
		{start: aKill, end: aLived, render: (lt, d) => (
			<>
				<Env name="hdri_industrial" intensity={0.15} bg="#05060a" />
				<Doses t={lt} grow={1} />
				<Cam t={lt} pos={lerp3([-1.9, 0.35, 2.9], [-2.1, 0.3, 2.3], sm(0, d, lt))} look={[-0.6, 0.55, 0]} fov={40} />
			</>
		)},
		// 3 "he lived": the brain pulsing
		{start: aLived, end: a78, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([-1.5, 1.2, 3.2], [-0.6, 1.0, 3.5], sm(0, d, lt))} look={[0, 0.15, 0]} fov={40} />
				<Head t={lt} alive={1} burn={0.25} glow={0.7} />
			</HeadScene>
		)},
		// 4 1978: the U-70 ring at night
		{start: a78, end: aCheck, render: (lt, d) => {
			const a = 0.6 + lt * 0.09;
			const r = interpolate(lt, [0, d], [34, 27], cl), h = interpolate(lt, [0, d], [30, 22], cl);
			return (
				<>
					<Env name="hdri_overcast" intensity={0.3} bg="#1a2233" />
					<RingSite t={lt} />
					<Cam t={lt} pos={[Math.cos(a) * r, h, Math.sin(a) * r]} look={[0, -3, 0]} fov={42} />
				</>
			);
		}},
		// 5 checking a faulty part: open hatch, sparks
		{start: aCheck, end: aSoviet, render: (lt, d) => (
			<>
				<Env name="hdri_industrial" intensity={0.2} bg="#06080b" />
				<Tunnel t={lt} />
				<Sparks t={lt} position={[BEAMLINE(0)[0] + 0.5, BEAMLINE(0)[1] + 0.05, 14 - 7.2]} amount={1} />
				<pointLight position={[-0.2, 1.6, 7.7]} intensity={3 * (0.6 + 0.4 * Math.sin(lt * 31) ** 2)} distance={3} color="#ffb060" />
				<Cam t={lt} pos={lerp3([1.3, 1.75, 11.6], [0.7, 1.5, 9.8], sm(0, d, lt))} look={[-0.8, 1.15, 6.6]} fov={42} />
			</>
		)},
		// 6 the Soviet Union's biggest: the long tunnel
		{start: aSoviet, end: aFail, render: (lt, d) => (
			<>
				<Env name="hdri_industrial" intensity={0.2} bg="#06080b" />
				<Tunnel t={lt} />
				<Cam t={lt} pos={lerp3([1.4, 3.2, 13], [0.9, 2.2, 9.5], sm(0, d, lt))} look={[-0.6, 1.2, -20]} fov={46} />
			</>
		)},
		// 7 safety systems fail: beacons, lights dip
		{start: aFail, end: aProton, render: (lt, d) => {
			const dip = 0.35 + 0.65 * (0.5 + 0.5 * Math.sign(Math.sin(lt * 17))) * (1 - sm(0.2, 0.6, lt) * 0.6);
			return (
				<>
					<Env name="hdri_industrial" intensity={0.1} bg="#06080b" />
					<Tunnel t={lt} beacons={sm(0.05, 0.25, lt)} lights={dip} status="red" />
					<Cam t={lt} pos={lerp3([0.6, 1.9, 6.5], [1.3, 2.2, 4.2], sm(0, d, lt))} look={[2.6, 2.4, -6]} fov={44} shake={0.02} roll={-0.04} />
				</>
			);
		}},
		// 8 a proton beam: racing down the pipe
		{start: aProton, end: aBack, render: (lt, d) => {
			const z = interpolate(lt, [0, d], [-60, 6], cl);
			const [x, y] = BEAMLINE(0);
			return (
				<>
					<Env name="hdri_industrial" intensity={0.1} bg="#06080b" />
					<Tunnel t={lt} beacons={1} lights={0.45} status="red" hatch={1} />
					<Beam a={[x, y, -110]} b={[x, y, z]} width={0.008} intensity={1.6} />
					<Glow position={[x, y, z]} size={0.9} intensity={1.5} color={[0.7, 0.95, 1.4]} rays={0.6} rot={lt} />
					<pointLight position={[x, y + 0.3, z]} intensity={20} distance={6} color="#9fdcff" />
					<Cam t={lt} pos={[x + 0.85, y + 0.25, z + 2.6 + lt * 0.4]} look={[x, y, z - 2]} fov={50} shake={0.012} roll={0.05} />
				</>
			);
		}},
		// 9 in the back of his head and out by his nose: profile, strike
		{start: aBack, end: aFeel, render: (lt, d) => {
			const hit = 0.25;
			const p = strikeP(lt, hit);
			const shake = 0.07 * Math.max(0, 1 - Math.abs(lt - hit - 0.1) * 2.5);
			return (
				<HeadScene>
					<HCam t={lt} pos={lerp3([4.6, 0.25, 0.9], [4.0, 0.2, 1.5], sm(0, d, lt))} look={[0, 0.0, 0.15]} fov={38} shake={shake} />
					<Head t={lt} burn={p} alive={0.6} />
					<Beam a={beamA} b={beamB} p={p} intensity={1.6} />
					<Glow position={BEAM_IN.toArray()} size={0.3 + 1.8 * Math.max(0, 1 - Math.abs(lt - hit) * 4)} intensity={p} color={[1.3, 0.7, 0.4]} rays={1} />
					<Glow position={BEAM_OUT.toArray()} size={0.3 + 1.6 * Math.max(0, 1 - Math.abs(lt - hit - 0.1) * 4)} intensity={p} color={[0.8, 0.95, 1.3]} rays={1} />
				</HeadScene>
			);
		}},
		// 10 no pain: calm orbit, trace cooling
		{start: aFeel, end: aFlash, render: (lt, d) => {
			const a = -0.5 + lt * 0.18;
			return (
				<HeadScene>
					<HCam t={lt} pos={[Math.sin(a) * 4.6, 0.45, Math.cos(a) * 4.6]} look={[0, 0.15, 0]} fov={38} />
					<Head t={lt} burn={0.8 - 0.4 * sm(0, d, lt)} alive={0.7} />
				</HeadScene>
			);
		}},
		// 11 the flash: POV down the beam
		{start: aFlash, end: aIn, render: (lt, d) => {
			const g = sm(0.1, d * 0.85, lt);
			const [x, y] = BEAMLINE(0);
			return (
				<>
					<Env name="hdri_industrial" intensity={0.1} bg="#06080b" />
					<Tunnel t={lt} beacons={1} lights={0.3} status="red" hatch={1} />
					<Glow position={[x, y, -6]} size={1.6 + 9 * g * g} intensity={1 + 4 * g} color={[1, 0.97, 0.9]} rays={1.4} rot={lt * 0.4} />
					<Beam a={[x, y, -110]} b={[x, y, 4]} width={0.01} intensity={2} />
					<Cam t={lt} pos={[x + 1.0, y + 0.3, 8 - lt * 0.7]} look={[x + 0.2, y, -6]} fov={50} shake={0.01 + 0.03 * g} />
				</>
			);
		}},
		// 12 in at 2,000, out at 3,000: arc along the beam path
		{start: aIn, end: aYou, render: (lt, d) => {
			const a = interpolate(lt, [0, d], [Math.PI * 0.82, Math.PI * 0.3], {...cl, easing: Easing.bezier(0.4, 0, 0.3, 1)});
			return (
				<HeadScene>
					<HCam t={lt} pos={[Math.sin(a) * 4.4 + 0.6, 0.5, Math.cos(a) * 4.4]} look={[0.2, 0.0, 0]} fov={38} />
					<Head t={lt} burn={0.9} alive={0.6} />
					<Beam a={beamA} b={beamB} intensity={0.9} />
					<Glow position={BEAM_IN.toArray()} size={0.5} intensity={0.9} color={[1.3, 0.6, 0.3]} />
					<Glow position={BEAM_OUT.toArray()} size={0.5} intensity={0.9} color={[1.4, 0.5, 0.25]} />
				</HeadScene>
			);
		}},
		// 13 for you or me: columns to scale, crane up
		{start: aYou, end: aFace, render: (lt, d) => {
			const up = sm(0.2, d, lt);
			const top = 3000 * DOSE_K;
			return (
				<>
					<Env name="hdri_industrial" intensity={0.15} bg="#05060a" />
					<Doses t={lt} grow={sm(0, 0.5, lt)} />
					<Cam t={lt} pos={lerp3([-0.6, 0.35, 1.5], [6, top * 0.62, 24], up)} look={lerp3([-1.3, 0.05, 0], [0, top * 0.45, 0], up)} fov={40} />
				</>
			);
		}},
		// 14a his face swelled: front 3/4
		{start: aFace, end: aWithin, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([1.6, 0.25, 3.4], [1.2, 0.2, 3.0], sm(0, d, lt))} look={[0.1, 0.0, 0]} fov={38} />
				<Head t={lt} alive={0.6} burn={0.2} />
			</HeadScene>
		)},
		// 14b within two years: the face's left side cools and stills
		{start: aWithin, end: aEar, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([0.2, 0.1, 3.4], [0.5, 0.05, 2.8], sm(0, d, lt))} look={[0.15, -0.05, 0]} fov={38} k={1.15} />
				<Head t={lt} half={sm(0.2, 1.6, lt)} alive={0.6} burn={0.2} />
			</HeadScene>
		)},
		// 15 left ear deaf: sound rings fade out
		{start: aEar, end: aMind, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([3.4, 0.35, -0.5], [2.9, 0.25, 0.4], sm(0, d, lt))} look={[0.5, 0.0, -0.05]} fov={38} />
				<Head t={lt} half={1} earDim={sm(0.3, d * 0.8, lt)} alive={0.6} />
				<EarRings t={lt} fade={sm(0.2, d * 0.85, lt)} position={[0.86, 0.0, -0.05]} />
			</HeadScene>
		)},
		// 16 but his mind: brain bright
		{start: aMind, end: aPhD, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([0.2, 1.9, 3.6], [0.1, 1.1, 2.3], sm(0, d, lt))} look={[0, 0.2, -0.1]} fov={40} />
				<Head t={lt} half={1} alive={1.6} glow={0.6} />
			</HeadScene>
		)},
		// 17 PhD: the dissertation on a desk
		{start: aPhD, end: aBackTo, render: (lt, d) => (
			<>
				<Env name="hdri_studio" intensity={0.25} bg="#0a0806" />
				<Thesis t={lt} />
				<Cam t={lt} pos={lerp3([0.9, 2.6, 2.2], [0.25, 2.0, 1.4], sm(0, d, lt))} look={[0, 0, 0]} fov={40} roll={-0.06} />
			</>
		)},
		// 18 back to the same accelerator: control room
		{start: aBackTo, end: aLoop, render: (lt, d) => (
			<>
				<Env name="hdri_industrial" intensity={0.2} bg="#05080a" />
				<Console t={lt} />
				<Cam t={lt} pos={lerp3([-2.4, 1.75, 2.8], [-0.6, 1.6, 2.4], sm(0, d, lt))} look={[0.4, 1.35, -0.3]} fov={44} />
			</>
		)},
		// 19 loop: the hook head again
		{start: aLoop, end: end + 3, render: (lt, d) => (
			<HeadScene>
				<HCam t={lt} pos={lerp3([2.4, 0.5, 4.4], [1.9, 0.4, 3.7], sm(0, 3, lt))} look={[0.1, 0.2, 0]} fov={38} roll={0.03} />
				<Head t={lt + 5} burn={0.8} alive={0.8} half={1} />
				<Beam a={beamA} b={beamB} intensity={0.9} />
				<Glow position={BEAM_OUT.toArray()} size={0.6} intensity={0.8} color={[0.8, 0.95, 1.2]} rays={1} rot={lt * 0.3} />
			</HeadScene>
		)},
	];

	if (B) {
		// hook B ("He felt no pain. He saw a flash. Half his face stopped working."): its own pictures
		shots[1] = {...shots[1], render: shots[10].render};
		shots[2] = {...shots[2], render: shots[14].render};
	}
	// Kick inside each shot: textures suspend the subtree, and once they resolve nothing else re-renders
	// the canvas, so the shot came out black. Remounting Kick with the shot re-advances after loading.
	const kicked: Shot[] = shots.map((sh) => ({...sh, render: (lt, d) => <>{sh.render(lt, d)}<ShotKick /></>}));
	const t0 = 0.35; // hook strike
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={kicked}
			grade={{bloom: 1.15, threshold: 0.8, saturation: 0.05, contrast: 0.08}}
			music={{src: 'assets/music_volatile_reaction.mp3', bed: 0.4}}
			leaks={[
				{at: a78, hue: 200, seed: 4, strength: 0.4},
				{at: aBack, hue: 190, seed: 6, strength: 0.45},
				{at: aPhD, hue: 30, seed: 9, strength: 0.35},
				{at: aLoop, hue: 200, seed: 2, strength: 0.3},
			]}
			sfx={[
				{at: 0, src: 'sfx/spaceEngineLow_000.wav', volume: 0.25, dur: t0 + 0.2},
				{at: t0 - 0.03, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.8},
				{at: aBack + 0.22, src: 'sfx/lowFrequency_explosion_001.wav', volume: 0.6},
				{at: aFail, src: 'sfx/computerNoise_001.wav', volume: 0.25, dur: aProton - aFail},
				{at: aProton - 0.1, src: 'sfx/engineCircular_002.wav', volume: 0.3, dur: aBack - aProton + 0.2},
				{at: aFlash, src: 'sfx/forceField_000.wav', volume: 0.3},
				...[aKill, aLived, a78, aCheck, aSoviet, aFeel, aIn, aYou, aFace, aEar, aMind, aPhD, aBackTo, aLoop].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.13})),
				{at: end, src: 'sfx/impactBell_heavy_001.wav', volume: 0.3},
			]}
			overlays={
				<>
					<FlashOverlay at={[{t: t0, s: 0.55}, {t: aBack + 0.25, s: 0.5}, ...(B ? [{t: aLived - 0.15, s: 0.6}] : [])]} white={{from: aFlash + 0.3, peak: aIn - 0.05, to: aIn + 0.35}} />
					{B ? (
						<>
							<Title kicker="PROTON BEAM, 1978" text="He felt no pain" at={0} until={aKill} accent={CYAN} />
							<Title kicker="WHAT HE SAW" text="A flash" at={aKill} until={aLived} accent="#ffffff" />
							<Title kicker="AND THEN" text="Half his face" at={aLived} until={a78} accent={CYAN} />
						</>
					) : (
						<>
							<Title kicker="PROTON BEAM, 1978" text="2,000 gray. He lived." at={0} until={aKill} accent={CYAN} />
							<Readout label="DOSE TO THE HEAD" value={`${Math.round(interpolate(now, [t0, t0 + 1.2], [0, 2000], cl)).toLocaleString('en-GB')} Gy`} at={t0} until={aKill} color={CYAN} top={600} />
							<Title kicker="LETHAL DOSE" text="5 can kill you" at={aKill} until={aLived} accent={RED} />
							<Readout label="WHOLE BODY" value="5 Gy" at={aKill + 0.15} until={aLived} color={RED} top={600} />
							<Title kicker="THE RESULT" text="He lived" at={aLived} until={a78} accent={CYAN} />
						</>
					)}
					<Title kicker="PROTVINO, USSR" text="1978: the U-70" at={a78} until={aCheck} accent={AMBER} />
					<Title kicker="ANATOLI BUGORSKI, PHYSICIST" text="A faulty part" at={aCheck} until={aSoviet} accent={AMBER} size={92} />
					<Title kicker="U-70 SYNCHROTRON" text="USSR's biggest" at={aSoviet} until={aFail} accent={AMBER} />
					<Title kicker="INTERLOCKS" text="Safety systems fail" at={aFail} until={aProton} accent={RED} />
					<Title kicker="PROTON BEAM" text="Full power" at={aProton} until={aBack} accent={CYAN} />
					<Readout label="BEAM ENERGY" value="76 GeV" at={aProton + 0.2} until={aBack} color={CYAN} top={600} />
					<Title kicker="BACK OF THE HEAD" text="Straight through" at={aBack} until={aFeel} accent={CYAN} />
					<Callout text="IN" x={990} y={948} at={aBack + 0.4} until={aFeel} color={AMBER} dx={-170} dy={-150} />
					<Callout text="OUT" x={80} y={1045} at={aBack + 0.55} until={aFeel} color={CYAN} dx={230} dy={110} />
					<Title kicker="WHAT HE FELT" text="No pain" at={aFeel} until={aFlash} accent={CYAN} />
					<Title kicker="WHAT HE SAW" text="Brighter than 1,000 suns" at={aFlash} until={aIn} accent="#ffffff" size={88} />
					<Title kicker="ABSORBED DOSE" text="In 2,000. Out 3,000." at={aIn} until={aYou} accent={AMBER} size={90} />
					<Readout label="WHERE IT ENTERED" value="2,000 Gy" at={aIn + 0.25} until={aYou} color={AMBER} top={600} />
					<Readout label="WHERE IT LEFT" value="3,000 Gy" at={aOut} until={aYou} color="#ff8a5c" top={800} />
					<Title kicker="WHOLE BODY, USUALLY" text="Fatal: 5 gray" at={aYou} until={aFace} accent={RED} />
					<Title kicker="WITHIN 2 YEARS" text="Half his face" at={aFace} until={aEar} accent="#9fb3c8" />
					<Title kicker="LEFT EAR" text="Gone silent" at={aEar} until={aMind} accent="#9fb3c8" />
					<Title kicker="HIS MIND" text="Intact" at={aMind} until={aPhD} accent="#ff9ad0" />
					<Title kicker="HE KEPT GOING" text="PhD: done" at={aPhD} until={aBackTo} accent={AMBER} />
					<Title kicker="SAME ACCELERATOR" text="Back to work" at={aBackTo} until={aLoop} accent="#7dffb0" />
					<Title kicker="2,000 GRAY TO THE HEAD" text="Kept his job" at={aLoop} until={end} accent={CYAN} />
				</>
			}
		/>
	);
};

const useT = () => useCurrentFrame() / useVideoConfig().fps;

/** Impact flashes (brief white pops) and the long white-out of the "thousand suns" beat. */
const FlashOverlay: React.FC<{at: {t: number; s: number}[]; white: {from: number; peak: number; to: number}}> = ({at, white}) => {
	const t = useT();
	let o = 0;
	for (const f of at) o = Math.max(o, f.s * Math.max(0, 1 - Math.abs(t - f.t - 0.05) / 0.12));
	o = Math.max(o, interpolate(t, [white.from, white.peak, white.to], [0, 0.92, 0], cl));
	if (o <= 0.001) return null;
	return <AbsoluteFill style={{background: '#f4fbff', opacity: o, mixBlendMode: 'screen'}} />;
};
