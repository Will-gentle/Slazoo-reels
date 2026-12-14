import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {CssLeak} from './leak';
import {Title, Readout, Callout} from '../../lib/type';
import {INTER, MONO, clamp, ease} from '../../lib/ui';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Cam, V, lerp3} from '../../three/camera';
import {PaintedSpace, Thermometer, Laptop, Shimmer, PaintedEarth, Satellite, Swarm, Cooler, Air, Flask, IRWaves, Glow, Card, usePaint, brush} from './art';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});

const Lights: React.FC<{key1?: string; rim?: string; k?: number}> = ({key1 = '#fff1dc', rim = '#7fb8ff', k = 1}) => (
	<>
		<ambientLight intensity={0.35 * k} color="#8f86c8" />
		<directionalLight position={[4, 5, 6]} intensity={2.2 * k} color={key1} />
		<directionalLight position={[-6, 1, -4]} intensity={1.6 * k} color={rim} />
	</>
);

/** Warm painted room behind the "on Earth" cooler: desk lamp glow, wallpaper strokes. */
const Room: React.FC = () => {
	const tex = usePaint((c, w, h) => {
		const g = c.createRadialGradient(w * 0.7, h * 0.25, 20, w * 0.5, h * 0.5, w * 0.9);
		g.addColorStop(0, '#ffd59a');
		g.addColorStop(0.35, '#c27a46');
		g.addColorStop(1, '#3a1d22');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		for (let i = 0; i < 14; i++) {
			c.fillStyle = `rgba(80,30,30,${0.08 + (i % 3) * 0.03})`;
			c.fillRect(i * (w / 14), 0, 18, h);
		}
		brush(c, w, h, 41, 1400, 0.07);
		brush(c, w, h, 42, 700, 0.07, false);
		// warm bokeh from a desk lamp and screens
		for (let i = 0; i < 26; i++) {
			const x = ((i * 397) % 1000) / 1000 * w, y = ((i * 211) % 1000) / 1000 * h * 0.7;
			const r = 40 + ((i * 53) % 90);
			const g2 = c.createRadialGradient(x, y, 0, x, y, r);
			g2.addColorStop(0, `rgba(255,${190 + (i % 3) * 20},120,0.28)`);
			g2.addColorStop(1, 'rgba(255,200,120,0)');
			c.fillStyle = g2;
			c.fillRect(x - r, y - r, r * 2, r * 2);
		}
	}, 1536, 1536, 'room');
	return <Card tex={tex} w={26} h={26} position={[0, 1, -9]} color="#9a8a8a" />;
};

/** Red ink stamp that slams in. */
const Stamp: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at || t > until) return null;
	const p = interpolate(t, [at, at + 0.18], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const s = 1.9 - 0.9 * p;
	return (
		<div style={{position: 'absolute', top: 760, left: 0, width: 1080, display: 'flex', justifyContent: 'center', opacity: p * out}}>
			<div style={{transform: `rotate(-9deg) scale(${s})`, border: '12px solid #ff3b30', borderRadius: 18, padding: '16px 40px 8px', color: '#ff3b30', fontFamily: INTER, fontWeight: 900, fontSize: 112, letterSpacing: 6, textShadow: '0 0 30px rgba(255,59,48,0.45)', boxShadow: '0 0 40px rgba(255,59,48,0.3), inset 0 0 30px rgba(255,59,48,0.25)', mixBlendMode: 'screen'}}>
				APPROVED
				<div style={{fontFamily: MONO, fontSize: 30, letterSpacing: 8, textAlign: 'center', marginTop: -6, marginBottom: 8}}>FCC · 25 NOV 2026</div>
			</div>
		</div>
	);
};

/** Thermal-camera frame (corner ticks + scale bar) laid over the heat shots. */
const ThermalHud: React.FC<{at: number; until: number; max?: string}> = ({at, until, max = 'HOT'}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at || t > until) return null;
	const p = interpolate(t, [at, at + 0.3], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.12, until], [1, 0], clamp);
	const c = 'rgba(255,255,255,0.7)';
	const corner = (s: React.CSSProperties) => <div style={{position: 'absolute', width: 54, height: 54, borderColor: c, borderStyle: 'solid', borderWidth: 0, ...s}} />;
	return (
		<div style={{position: 'absolute', left: 80, top: 600, width: 770, height: 760, opacity: p * out}}>
			{corner({left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4})}
			{corner({right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4})}
			{corner({left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4})}
			{corner({right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4})}
			<div style={{position: 'absolute', right: -60, top: 120, width: 22, height: 520, background: 'linear-gradient(#ffffff,#fff1a8,#ffb21a,#f0651d,#c92a4f,#7a0f8a,#2a0a5e,#07051a)', border: `2px solid ${c}`}} />
			<div style={{position: 'absolute', right: -64, top: 80, fontFamily: MONO, fontWeight: 800, fontSize: 24, color: c, transform: 'translateX(50%)'}}>{max}</div>
			<div style={{position: 'absolute', right: -64, top: 652, fontFamily: MONO, fontWeight: 800, fontSize: 24, color: c, transform: 'translateX(50%)'}}>COLD</div>
			<div style={{position: 'absolute', left: 18, top: 14, fontFamily: MONO, fontWeight: 800, fontSize: 24, letterSpacing: 4, color: c}}>● IR VIEW</div>
		</div>
	);
};

const ANCHORS = ['On November', 'for up to', 'satellites', 'The hard', 'On Earth', 'and cooler', 'In space', "It's how", 'So a satellite', 'shedding', "That's slow", 'Each', 'wings', 'So yes', 'And your laptop'];

const SPELL: Record<string, string> = {beta: 'Data', data: 'Data', centers: 'centres', starmind: 'Starmind'};
export const Flask056: React.FC<ReelProps> = ({reel, variant, words: heard, voiceEnd, beats}) => {
	// captions: fix what the speech recogniser misheard or spelt the US way
	const words = heard.map((w) => {
		const m = w.w.match(/^([A-Za-z]+)(.*)$/);
		const k = m ? m[1].toLowerCase() : '';
		return m && SPELL[k] ? {...w, w: (m[1][0] === m[1][0].toUpperCase() ? SPELL[k][0].toUpperCase() : SPELL[k][0].toLowerCase()) + SPELL[k].slice(1) + m[2]} : w;
	});
	const r0 = findAnchors(words, ANCHORS);
	// the line after "satellites" (heard as "Data"/"Beta" centres): cut on the word after it
	const iSat = words.findIndex((w) => w.s >= r0[2] - 0.01);
	r0[2] = words[iSat + 1] ? words[iSat + 1].s : r0[2] + 0.6;
	// main hook: cut to the laptop on "Your laptop" (first one, inside the hook)
	const lapIdx = words.findIndex((w, i) => i > 0 && w.s < r0[0] && /^laptop$/i.test(w.w.replace(/[^a-z]/gi, '')) && /^your$/i.test(words[i - 1].w));
	const raw = [variant === 'A' && lapIdx > 0 ? words[lapIdx - 1].s : r0[0] * 0.5, ...r0];
	// hook variants B/C have a different first line: the hook shots end where "On November" starts
	const [aLap, aNov, aUpTo, aData, aHard, aEarth, aCool, aSpace, aFlask, aSat, aShed, aSlow, aEach, aWings, aYes, aLast] = snapAll(raw, beats, 0, 0.12);
	const hookSplit = aLap;
	const end = voiceEnd + 0.35;
	const earthSun = V([1, 0.6, 0.8]);

	const thermo = (lt: number, d: number, from: number[], to: number[], drop: boolean) => (
		<>
			<PaintedSpace t={lt} seed={2.3} a="#07051c" b="#2c1660" c="#155e7a" />
			<Lights rim="#5fb4ff" />
			<group rotation={[0.05, -0.25 + lt * 0.05, 0.06 + 0.03 * Math.sin(lt)]} position={[0, 0.05, 0]}>
				<Thermometer level={drop ? 0.78 * (1 - sm(0.1, 1.6, lt)) : 0} frost={drop ? sm(0.8, 1.8, lt) : 1} />
			</group>
			<Glow position={[-3, 3, -8]} size={9} color="#5a3cff" intensity={0.25} />
			<Cam t={lt} pos={lerp3(from, to, sm(0, d, lt))} look={[0, 0.9, 0]} fov={38} />
		</>
	);
	const laptop = (lt: number, d: number, h0: number, h1: number, seed: number) => {
		const h = h0 + (h1 - h0) * sm(0, Math.min(d, 2.2), lt);
		return (
			<>
				<PaintedSpace t={lt} seed={seed} a="#07051c" b="#2c1660" c="#155e7a" heat={h * 0.25} />
				<Lights k={1 - h * 0.4} />
				<group rotation={[0.12 + lt * 0.04, -0.4 + lt * 0.1, 0.1 + lt * 0.03]} position={[0, -0.2, 0]}>
					<Laptop heat={h} t={lt} screen={1 - h * 0.6} />
				</group>
				<Shimmer t={lt} amount={h * 1.2} width={3.2} height={3} position={[0, 1.4, 0.6]} />
				<Glow position={[0, 0, 0.5]} size={5 * h} color="#ff6a1a" intensity={h * h * 0.8} />
				<Cam t={lt} pos={lerp3([0.8, 1.5, 9.2], [0.3, 1.1, 7.8], sm(0, d, lt))} look={[0, 0.9, 0]} fov={38} roll={-0.06} shake={0.012 * h} />
			</>
		);
	};
	const sat = (lt: number, d: number, o: {heat?: number; unfold?: number; radHeat?: number; rack?: number; cam: {from: number[]; to: number[]; look?: number[]; fov?: number}; earth?: boolean; ir?: number; bgHeat?: number; spin?: number}) => (
		<>
			<PaintedSpace t={lt} seed={5.1} a="#06041a" b="#251456" c="#12566f" heat={o.bgHeat ?? 0} />
			<Lights />
			{o.earth && <PaintedEarth radius={30} position={[0, -36, -14]} spin={1.2 + lt * 0.01} sunDir={earthSun} />}
			<group rotation={[0.12, (o.spin ?? 0.5) + lt * 0.08, 0]}>
				<group rotation={[0, 0, Math.PI / 2]}>
				<group rotation={[Math.PI / 2, 0, 0]}>
				<Satellite t={lt} heat={o.heat} unfold={o.unfold ?? 0} radHeat={o.radHeat} rack={o.rack} />
				</group>
				</group>
			</group>
			{o.ir ? <IRWaves t={lt} amount={o.ir} /> : null}
			{o.heat && o.heat > 0.5 ? <Glow size={4.5 * o.heat} color="#ff7a1a" intensity={(o.heat - 0.4) * 1.2} /> : null}
			<Cam t={lt} pos={lerp3(o.cam.from, o.cam.to, sm(0, d, lt))} look={o.cam.look ?? [0, 0.9, 0]} fov={o.cam.fov ?? 40} />
		</>
	);
	const cooler = (lt: number, d: number, space: boolean, cam: {from: number[]; to: number[]; look: number[]}) => {
		const heatUp = space ? 0.55 + 0.45 * sm(0.2, d, lt) : 0.42;
		return (
			<>
				{space ? <PaintedSpace t={lt} seed={8.4} a="#07051c" b="#2c1660" c="#155e7a" /> : <Room />}
				<Lights key1={space ? '#e6e9ff' : '#ffe2b8'} rim={space ? '#6fa8ff' : '#ff9f6b'} />
				<group rotation={[0.0, -0.25, 0]} position={[-0.6, 0, 0]}>
					<Cooler t={lt} spin={lt * 14} chipHeat={heatUp} />
					<Air t={lt} amount={space ? 0 : 1} />
					{space && <Glow position={[-0.9, 0.9, 0.4]} size={4} color="#ff6a1a" intensity={heatUp * 0.7} />}
				</group>
				<Cam t={lt} pos={lerp3(cam.from, cam.to, sm(0, d, lt))} look={cam.look} fov={38} />
			</>
		);
	};

	const shots: Shot[] = [
		// hook: each variant gets pictures for its own first line
		...(variant === 'B'
			? [
					{start: 0, end: hookSplit, render: (lt: number, d: number) => laptop(lt, d, 0.55, 0.95, 4.4)},
					{start: hookSplit, end: aNov, render: (lt: number, d: number) => cooler(lt, d, true, {from: [2.6, 3.4, 8.4], to: [1.2, 2.8, 7.2], look: [-0.5, 1.2, 0]})},
				]
			: variant === 'C'
				? [
						{start: 0, end: hookSplit, render: (lt: number, d: number) => (
							<>
								<PaintedSpace t={lt} seed={2.9} a="#070523" b="#3a1d7a" c="#145f7c" />
								<PaintedEarth radius={10} position={[0, -11.2, 0]} spin={1.6 + lt * 0.02} sunDir={earthSun} />
								<Swarm t={lt} radius={10} center={[0, -11.2, 0]} count={9000} reveal={0.4 + 0.6 * sm(0, d * 0.8, lt)} />
								<Cam t={lt} pos={lerp3([2.5, 3.0, 12], [-1.5, 2.4, 10.5], sm(0, d, lt))} look={[0, -0.6, 0]} fov={46} roll={0.04} />
							</>
						)},
						{start: hookSplit, end: aNov, render: (lt: number, d: number) => sat(lt, d, {heat: 0.45 + 0.5 * sm(0, d, lt), cam: {from: [1.6, 1.0, 12.5], to: [0.8, 0.9, 11.0], look: [0, 1.2, 0]}, bgHeat: 0.3 * sm(0, d, lt), spin: -0.2})},
					]
				: [
						{start: 0, end: hookSplit, render: (lt: number, d: number) => thermo(lt, d, [1.4, 0.4, 11.5], [0.6, 0.2, 9.6], true)},
						{start: hookSplit, end: aNov, render: (lt: number, d: number) => laptop(lt, d, 0.5, 0.95, 3.7)},
					]),
		// FCC: the painted Earth limb, one satellite glinting, the stamp
		{start: aNov, end: aUpTo, render: (lt, d) => (
			<>
				<PaintedSpace t={lt} seed={1.7} a="#070523" b="#3a1d7a" c="#145f7c" />
				<PaintedEarth radius={10} position={[0, -11.2, 0]} spin={2.2 + lt * 0.02} sunDir={earthSun} />
				<Swarm t={lt} radius={10} center={[0, -11.2, 0]} count={60} />
				<Cam t={lt} pos={lerp3([0, 1.6, 9.5], [1.2, 1.0, 8.0], sm(0, d, lt))} look={[0, -0.2, 0]} fov={42} roll={0.05} />
			</>
		)},
		// up to 1 million: the swarm fills the sky over the limb
		{start: aUpTo, end: aData, render: (lt, d) => (
			<>
				<PaintedSpace t={lt} seed={1.7} a="#070523" b="#3a1d7a" c="#145f7c" />
				<PaintedEarth radius={10} position={[0, -11.2, 0]} spin={2.25 + lt * 0.02} sunDir={earthSun} />
				<Swarm t={lt} radius={10} center={[0, -11.2, 0]} count={9000} reveal={sm(0, d * 0.9, lt)} />
				<Cam t={lt} pos={lerp3([-3, 2.4, 10], [3, 3.2, 12], sm(0, d, lt))} look={[0, -0.6, 0]} fov={46} roll={-0.04} />
			</>
		)},
		{start: aData, end: aHard, render: (lt, d) => sat(lt, d, {rack: sm(0, 0.6, lt), earth: true, cam: {from: [3.2, 1.6, 13.5], to: [2.0, 1.3, 11.8], look: [0, 1.25, 0]}, spin: 0.25})},
		{start: aHard, end: aEarth, render: (lt, d) => sat(lt, d, {heat: 0.35 + 0.55 * sm(0, d, lt), rack: 1, cam: {from: [-2.2, 1.2, 13.0], to: [-1.4, 1.0, 11.6], look: [0, 1.2, 0]}, bgHeat: 0.25 * sm(0, d, lt), spin: -0.3})},
		{start: aEarth, end: aCool, render: (lt, d) => cooler(lt, d, false, {from: [2.6, 3.6, 8.4], to: [1.4, 3.0, 7.4], look: [-0.5, 1.2, 0]})},
		{start: aCool, end: aSpace, render: (lt, d) => cooler(lt, d, false, {from: [-3.6, 2.8, 6.2], to: [-2.8, 2.4, 5.4], look: [-0.9, 1.1, 0]})},
		{start: aSpace, end: aFlask, render: (lt, d) => cooler(lt, d, true, {from: [2.2, 3.4, 8.2], to: [0.8, 2.8, 7.0], look: [-0.5, 1.2, 0]})},
		// the flask cutaway
		{start: aFlask, end: aSat, render: (lt, d) => (
			<>
				<PaintedSpace t={lt} seed={9.9} a="#120a26" b="#3a1d6e" c="#7a3a2a" stars={0.4} />
				<Lights key1="#ffe6c4" rim="#9fc6ff" />
				<group rotation={[0.06, 0.15 - lt * 0.12, 0]} position={[0, -0.25, 0]}>
					<Flask t={lt} gapGlow={sm(0.3, 1, lt)} />
				</group>
				<Cam t={lt} pos={lerp3([4.6, 2.4, 9.6], [3.4, 1.8, 8.4], sm(0, d, lt))} look={[0.2, 0.9, 0]} fov={40} />
			</>
		)},
		{start: aSat, end: aShed, render: (lt, d) => sat(lt, d, {heat: 0.9, rack: 0, cam: {from: [0.6, 3.0, 13.6], to: [0.2, 1.8, 12.2], look: [0, 1.2, 0]}, bgHeat: 0.35, spin: 0.2})},
		{start: aShed, end: aSlow, render: (lt, d) => sat(lt, d, {heat: 0.85, ir: sm(0, 0.4, lt), cam: {from: [0, 1.2, 13.0], to: [0, 1.1, 15.5], look: [0, 1.25, 0]}, bgHeat: 0.35, spin: 0.0})},
		{start: aSlow, end: aEach, render: (lt, d) => sat(lt, d, {heat: 0.75, ir: 0.4, unfold: 0.3 * sm(0.3, d, lt), radHeat: 0.3, cam: {from: [-3.6, 1.8, 14.5], to: [-2.2, 1.4, 13.2], look: [0, 1.2, 0]}, spin: -0.25})},
		{start: aEach, end: aWings, render: (lt, d) => sat(lt, d, {heat: 0.45, unfold: 0.3 + 0.7 * sm(0, d * 0.95, lt), radHeat: 0.2, earth: true, cam: {from: [0.5, 3.0, 20.5], to: [2.5, 2.2, 18.0], look: [0, 1.3, 0]}, spin: 0.1})},
		{start: aWings, end: aYes, render: (lt, d) => sat(lt, d, {heat: 0.35, unfold: 1, radHeat: 0.4 + 0.6 * sm(0, d * 0.7, lt), ir: 0.5, earth: true, cam: {from: [4.6, 2.2, 6.4], to: [3.6, 1.6, 7.6], look: [2.2, 0.9, 0]}, spin: 0.3})},
		{start: aYes, end: aLast, render: (lt, d) => thermo(lt, d, [-1.4, 1.0, 11.0], [-0.6, 0.5, 9.8], false)},
		{start: aLast, end: end + 3, render: (lt, d) => laptop(lt, d, 0.85, 1.0, 6.2)},
	];

	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 1.25, threshold: 0.78, saturation: 0, contrast: 0.08, vignette: 0.5, grain: 0.07}}
			music={{src: 'assets/music_mining_by_moonlight.mp3', bed: 0.42}}
			sfx={[
				...[hookSplit, aNov, aUpTo, aData, aHard, aEarth, aCool, aSpace, aFlask, aSat, aShed, aSlow, aEach, aWings, aYes, aLast].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.12})),
				{at: aNov + 0.32, src: 'sfx/lowFrequency_explosion_000.wav', volume: 0.35},
				{at: hookSplit, src: 'sfx/computerNoise_001.wav', volume: 0.12, dur: aNov - hookSplit},
				{at: aUpTo, src: 'sfx/spaceEngineLow_000.wav', volume: 0.18, dur: aData - aUpTo},
				{at: aEach + 0.2, src: 'sfx/engineCircular_002.wav', volume: 0.12, dur: aWings - aEach},
				{at: aLast, src: 'sfx/computerNoise_001.wav', volume: 0.12, dur: 2.4},
			]}
			overlays={
				<>
					<CssLeak at={aNov} hue={220} seed={1} strength={0.4} />
					<CssLeak at={aEarth} hue={30} seed={2} strength={0.45} />
					<CssLeak at={aFlask} hue={10} seed={3} strength={0.35} />
					<CssLeak at={aEach} hue={200} seed={4} strength={0.35} />
					{variant === 'B' ? (
						<Title kicker="IN A VACUUM" text="No air. No cooling." at={-0.6} until={aNov} accent="#b9a8ff" size={92} />
					) : variant === 'C' ? (
						<Title kicker="FCC · NOV 2026" text="A million heat problems" at={-0.6} until={aNov} accent="#ffd36b" size={88} />
					) : (
						<Title kicker="DEEP SPACE" text="−270 °C. Still overheats." at={-0.6} until={aNov} accent="#8fd3ff" size={92} />
					)}
					<ThermalHud at={hookSplit} until={aNov} max="HOT" />
					<Title kicker="FCC · 25 NOV 2026" text="1 million AI satellites" at={aNov} until={aData} accent="#ffd36b" size={88} />
					<Stamp at={aNov + 0.35} until={aUpTo} />
					<SwarmCounter from={aUpTo} until={aData} />
					<Title kicker="STARMIND" text="Data centres in orbit" at={aData} until={aHard} accent="#7ff0c8" />
					<Title kicker="THE CATCH" text="The heat problem" at={aHard} until={aEarth} accent="#ff9a4a" />
					<ThermalHud at={aHard} until={aEarth} />
					<Title kicker="ON EARTH" text="Fans need air" at={aEarth} until={aSpace} accent="#ffcf7a" />
					<Callout text="COOL AIR IN" x={760} y={980} at={aEarth + 0.5} until={aCool} color="#9fd8ff" dx={-40} dy={-170} />
					<Callout text="HOT AIR OUT" x={330} y={1010} at={aCool + 0.3} until={aSpace} color="#ffffff" dx={60} dy={-190} />
					<Title kicker="IN A VACUUM" text="No air to blow" at={aSpace} until={aFlask} accent="#b9a8ff" />
					<ThermalHud at={aSpace} until={aFlask} />
					<Title kicker="SAME PHYSICS" text="A vacuum flask" at={aFlask} until={aSat} accent="#ff8a5a" />
					<Callout text="VACUUM GAP" x={738} y={1040} at={aFlask + 0.6} until={aSat} color="#c9bbff" dx={-70} dy={-300} />
					<Title kicker="ONE WAY OUT" text="Glow or cook" at={aSat} until={aSlow} accent="#ffb21a" />
					<ThermalHud at={aSat} until={aSlow} />
					<Readout label="HEAT LEAVES AS" value="INFRARED" at={aShed + 0.15} until={aSlow} color="#ffb070" top={1000} />
					<Title kicker="RADIATING IS SLOW" text="Needs surface" at={aSlow} until={aEach} accent="#ffd36b" />
					<Title kicker="STARMIND SATELLITE" text="Radiator wings" at={aEach} until={aYes} accent="#ffffff" />
					<Title kicker="SO YES" text="Space is freezing" at={aYes} until={aLast} accent="#8fd3ff" />
					<Title kicker="AND YET" text="Your laptop overheats" at={aLast} until={end} accent="#ff8a3a" />
					<ThermalHud at={aLast} until={end} />
				</>
			}
		/>
	);
};

/** Satellite counter that ticks up while the swarm appears. */
const SwarmCounter: React.FC<{from: number; until: number}> = ({from, until}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const v = Math.round(1000000 * interpolate(t, [from + 0.1, until - 0.25], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)}));
	return <Readout label="SATELLITES, UP TO" value={v.toLocaleString('en-GB')} at={from} until={until} color="#ffe2a0" top={1000} />;
};

