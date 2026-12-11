import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig, staticFile, random} from 'remotion';
import {Audio} from '@remotion/media';
import {noise2D} from '@remotion/noise';
import {Starfield, Nebula, Finish, Card, Captions, EndCard, INTER, MONO, YELLOW, clamp, ease, drift} from '../lib/ui';
import {findAnchors, wordTime, type Word} from '../lib/timing';

export type SunProps = {words: Word[]; voiceSrc: string; voiceEnd: number};

const ANCHORS = ['The Sun', 'Its light', 'Gravity', 'So Earth', 'Then the sky', 'Seconds later', 'Earth flies', 'A week', 'A year', 'But under', 'And down', 'So when'];
const W = 1080;
const CY = 820;

// ---------- objects ----------
const Sun: React.FC<{r: number; x: number; y: number; t: number; alpha?: number}> = ({r, x, y, t, alpha = 1}) => {
	const flick = 1 + 0.03 * noise2D('sun', t * 0.8, 0);
	return (
		<div style={{position: 'absolute', left: x - r * 3, top: y - r * 3, width: r * 6, height: r * 6, opacity: alpha}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,170,60,0.55) 0%, rgba(255,110,30,0.18) 28%, transparent 62%)', transform: `scale(${flick})`}} />
			<div style={{position: 'absolute', inset: r * 1.6, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,220,150,0.9) 0%, rgba(255,160,60,0.35) 45%, transparent 70%)', filter: 'blur(8px)'}} />
			<div
				style={{
					position: 'absolute',
					inset: r * 2,
					borderRadius: '50%',
					background: 'radial-gradient(circle at 42% 40%, #fffbe8 0%, #ffe08a 30%, #ffb030 62%, #f07018 100%)',
					boxShadow: `0 0 ${r * 0.6}px ${r * 0.2}px rgba(255,190,90,0.9)`,
				}}
			/>
		</div>
	);
};

const Earth: React.FC<{r: number; x: number; y: number; t: number; frost?: number; lit?: number; sunAngle?: number}> = ({r, x, y, t, frost = 0, lit = 1, sunAngle = 180}) => {
	const spin = (t * 14) % 360;
	return (
		<div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2}}>
			<div style={{position: 'absolute', inset: -r * 0.12, borderRadius: '50%', background: `radial-gradient(circle, rgba(110,170,255,${0.35 * lit}) 60%, transparent 72%)`, filter: 'blur(4px)'}} />
			<div style={{position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', background: 'radial-gradient(circle at 35% 35%, #4fa3ff, #1757b8 55%, #08214d 100%)'}}>
				{[0, 1, 2, 3, 4, 5].map((i) => (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: `${((random(`l${i}`) * 140 + spin * 0.6) % 160) - 30}%`,
							top: `${15 + random(`t${i}`) * 60}%`,
							width: `${30 + random(`w${i}`) * 30}%`,
							height: `${16 + random(`h${i}`) * 22}%`,
							borderRadius: '45% 55% 50% 40%',
							background: '#3f9a54',
							opacity: 0.9,
							filter: 'blur(1px)',
						}}
					/>
				))}
				{[0, 1, 2, 3].map((i) => (
					<div key={`c${i}`} style={{position: 'absolute', left: `${((random(`cl${i}`) * 140 + spin * 0.9) % 170) - 40}%`, top: `${10 + random(`ct${i}`) * 75}%`, width: '55%', height: '7%', borderRadius: 99, background: 'rgba(255,255,255,0.7)', filter: 'blur(3px)'}} />
				))}
				<div style={{position: 'absolute', inset: 0, background: `rgba(235,245,255,${frost})`, mixBlendMode: 'screen'}} />
				<div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: `linear-gradient(${sunAngle + 90}deg, rgba(0,0,0,0) 35%, rgba(0,4,15,${0.55 + 0.4 * (1 - lit)}) 62%)`}} />
				<div style={{position: 'absolute', inset: 0, background: `rgba(0,3,12,${0.65 * (1 - lit)})`}} />
			</div>
		</div>
	);
};

// ---------- scenes (t = seconds into scene, d = scene length) ----------
const SpaceHook: React.FC<{t: number; vanishAt: number; final?: boolean}> = ({t, vanishAt, final}) => {
	const gone = !final && t > vanishAt;
	const collapse = final ? 1 : interpolate(t, [vanishAt - 0.02, vanishAt + 0.18], [1, 0], {...clamp, easing: ease});
	const flash = final ? 0 : interpolate(t, [vanishAt, vanishAt + 0.05, vanishAt + 0.6], [0, 0.85, 0], clamp);
	const ring = interpolate(t, [vanishAt, vanishAt + 1.2], [0, 1], clamp);
	const a = (t * 0.35 + 0.6) % (Math.PI * 2);
	return (
		<AbsoluteFill style={{transform: drift(t, 0.05)}}>
			{collapse > 0.01 && <Sun r={190 * collapse} x={W / 2} y={CY} t={t} />}
			{gone && ring < 1 && <div style={{position: 'absolute', left: W / 2 - 600 * ring, top: CY - 600 * ring, width: 1200 * ring, height: 1200 * ring, borderRadius: '50%', border: `${6 * (1 - ring)}px solid rgba(255,220,160,${1 - ring})`, boxShadow: `0 0 60px rgba(255,200,120,${0.6 * (1 - ring)})`}} />}
			<Earth r={46} x={W / 2 + Math.cos(a) * 380} y={CY + Math.sin(a) * 380 * 0.35} t={t} sunAngle={(a * 180) / Math.PI + 180} />
			<AbsoluteFill style={{background: '#fff4dc', opacity: flash}} />
		</AbsoluteFill>
	);
};

const LightTravel: React.FC<{t: number; d: number; gravity?: boolean}> = ({t, d, gravity}) => {
	const sx = 140, ex = 880;
	const p = interpolate(t, [0.3, d - 0.2], [0, 0.82], clamp);
	const fx = sx + (ex - sx) * p;
	const secs = Math.round(p / 0.82 * 500 * (gravity ? 1 : 0.92));
	const mm = Math.floor(secs / 60), ss = secs % 60;
	return (
		<AbsoluteFill style={{transform: drift(t, 0.04)}}>
			<div style={{position: 'absolute', left: sx - 70, top: CY - 70, width: 140, height: 140, borderRadius: '50%', border: '4px dashed rgba(255,200,120,0.45)'}} />
			<div style={{position: 'absolute', left: sx - 60, top: CY + 90, width: 120, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 26, color: 'rgba(255,200,120,0.7)'}}>SUN</div>
			{!gravity && (
				<>
					<div style={{position: 'absolute', left: fx, top: CY - 3, width: ex - fx, height: 6, background: 'linear-gradient(90deg, rgba(255,230,160,1), rgba(255,200,110,0.6))', boxShadow: '0 0 24px 6px rgba(255,200,110,0.7)'}} />
					<div style={{position: 'absolute', left: sx, top: CY - 2, width: fx - sx, height: 4, background: 'rgba(80,90,130,0.35)'}} />
					<div style={{position: 'absolute', left: fx - 14, top: CY - 14, width: 28, height: 28, borderRadius: '50%', background: '#fff', boxShadow: '0 0 40px 18px rgba(255,220,150,0.9)'}} />
				</>
			)}
			{gravity &&
				[0, 1, 2, 3, 4].map((i) => {
					const rr = Math.max(0, fx - sx - i * 38);
					return <div key={i} style={{position: 'absolute', left: sx - rr, top: CY - rr, width: rr * 2, height: rr * 2, borderRadius: '50%', border: `3px solid rgba(150,190,255,${0.75 - i * 0.14})`, boxShadow: '0 0 18px rgba(120,170,255,0.4)'}} />;
				})}
			<Earth r={50} x={ex} y={CY} t={t} sunAngle={180} />
			<div style={{position: 'absolute', top: 1000, left: 0, right: 230, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 120, color: gravity ? '#b8d0ff' : YELLOW, textShadow: '0 0 40px rgba(255,200,80,0.35)'}}>
				{mm}:{String(ss).padStart(2, '0')}
			</div>
		</AbsoluteFill>
	);
};

const OrbitNothing: React.FC<{t: number; flyAt?: number}> = ({t, flyAt}) => {
	const R = 360;
	const a0 = -Math.PI / 2 + t * 0.55;
	let ex = W / 2 + Math.cos(a0) * R, ey = CY + Math.sin(a0) * R;
	let speed = 0;
	if (flyAt !== undefined && t > flyAt) {
		const aF = -Math.PI / 2 + flyAt * 0.55;
		const bx = W / 2 + Math.cos(aF) * R, by = CY + Math.sin(aF) * R;
		const tx = -Math.sin(aF), ty = Math.cos(aF);
		const dist = (t - flyAt) * 0.55 * R * (1 + (t - flyAt) * 0.6);
		ex = bx + tx * dist; ey = by + ty * dist;
		speed = Math.min(30, Math.round((t - flyAt) * 40));
	}
	return (
		<AbsoluteFill style={{transform: drift(t, 0.05)}}>
			<div style={{position: 'absolute', left: W / 2 - R, top: CY - R, width: R * 2, height: R * 2, borderRadius: '50%', border: '3px dashed rgba(140,160,220,0.35)'}} />
			<div style={{position: 'absolute', left: W / 2 - 60, top: CY - 60, width: 120, height: 120, borderRadius: '50%', border: '3px dashed rgba(255,200,120,0.3)'}} />
			<div style={{position: 'absolute', left: W / 2 - 80, top: CY - 16, width: 160, textAlign: 'center', fontFamily: INTER, fontWeight: 800, fontSize: 28, color: 'rgba(255,200,120,0.55)'}}>NOTHING</div>
			{flyAt !== undefined && t > flyAt && (
				<svg width={W} height={1920} style={{position: 'absolute'}}>
					<line x1={ex} y1={ey} x2={ex - 900 * Math.sign(ex - W / 2 || 1)} y2={ey - 0} stroke="rgba(120,180,255,0.0)" />
				</svg>
			)}
			{[...Array(10)].map((_, i) => {
				const tt = t - i * 0.05;
				let px = W / 2 + Math.cos(-Math.PI / 2 + tt * 0.55) * R, py = CY + Math.sin(-Math.PI / 2 + tt * 0.55) * R;
				if (flyAt !== undefined && tt > flyAt) {
					const aF = -Math.PI / 2 + flyAt * 0.55;
					const d2 = (tt - flyAt) * 0.55 * R * (1 + (tt - flyAt) * 0.6);
					px = W / 2 + Math.cos(aF) * R - Math.sin(aF) * d2; py = CY + Math.sin(aF) * R + Math.cos(aF) * d2;
				}
				return <div key={i} style={{position: 'absolute', left: px - 30 + i, top: py - 30 + i, width: 60 - i * 2, height: 60 - i * 2, borderRadius: '50%', background: `rgba(90,160,255,${0.22 - i * 0.02})`}} />;
			})}
			<Earth r={50} x={ex} y={ey} t={t} lit={0.25} />
			{flyAt !== undefined && t > flyAt && (
				<div style={{position: 'absolute', top: 1010, left: 0, right: 230, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 110, color: '#b8d0ff'}}>
					{speed} km/s
				</div>
			)}
		</AbsoluteFill>
	);
};

const SkyBlackout: React.FC<{t: number; moonAt: number}> = ({t, moonAt}) => {
	const dark = interpolate(t, [0.1, 0.7], [0, 1], {...clamp, easing: ease});
	const moon = interpolate(t, [moonAt, moonAt + 0.35], [1, 0.04], clamp);
	return (
		<AbsoluteFill style={{transform: drift(t, 0.04)}}>
			<AbsoluteFill style={{background: `linear-gradient(180deg, #2a6fd6 0%, #7fb6f0 55%, #f4c58a 100%)`, opacity: 1 - dark}} />
			<Starfield count={220} opacity={dark} seed="sky" />
			<div style={{position: 'absolute', left: 640, top: 500, width: 150, height: 150, borderRadius: '50%', background: `radial-gradient(circle at 40% 38%, rgba(250,250,240,${moon}), rgba(190,190,180,${moon}) 70%)`, boxShadow: `0 0 70px rgba(255,255,230,${0.5 * moon})`, border: '2px solid rgba(160,170,200,0.25)'}} />
			<svg width={W} height={1920} style={{position: 'absolute'}}>
				<path d="M0 1330 L120 1290 L220 1310 L300 1250 L360 1270 L380 1180 L420 1180 L440 1240 L520 1215 L560 1120 L590 1120 L610 1200 L700 1230 L780 1170 L860 1240 L960 1210 L1080 1260 L1080 1920 L0 1920 Z" fill={`rgb(${12 + 30 * (1 - dark)},${14 + 40 * (1 - dark)},${24 + 50 * (1 - dark)})`} />
				{[...Array(14)].map((_, i) => (
					<rect key={i} x={392 + (i % 3) * 9} y={1195 + Math.floor(i / 3) * 14} width={4} height={6} fill={`rgba(255,220,140,${0.3 + 0.6 * dark})`} />
				))}
			</svg>
		</AbsoluteFill>
	);
};

const Freeze: React.FC<{t: number; from: number; to: number; frostFrom: number; frostTo: number}> = ({t, from, to, frostFrom, frostTo}) => {
	const p = interpolate(t, [0.2, 1.8], [0, 1], {...clamp, easing: ease});
	const temp = Math.round(from + (to - from) * p);
	const frost = frostFrom + (frostTo - frostFrom) * p;
	return (
		<AbsoluteFill style={{transform: drift(t, 0.07)}}>
			<Earth r={300} x={W / 2 - 60} y={CY + 20} t={t * 0.5} frost={frost} lit={0.55} sunAngle={200} />
			<div style={{position: 'absolute', left: 80, top: 600, width: 34, height: 420, borderRadius: 20, background: 'rgba(255,255,255,0.12)', border: '3px solid rgba(255,255,255,0.4)'}}>
				<div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: `${interpolate(temp, [-80, 30], [6, 100], clamp)}%`, borderRadius: 20, background: temp < 0 ? '#8fd3ff' : '#ff7a59'}} />
			</div>
			<div style={{position: 'absolute', top: 1010, left: 0, right: 230, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 130, color: '#cfeeff', textShadow: '0 0 40px rgba(140,210,255,0.5)'}}>
				{temp > 0 ? '+' : temp < 0 ? '−' : ''}{Math.abs(temp)}°C
			</div>
		</AbsoluteFill>
	);
};

const UnderIce: React.FC<{t: number}> = ({t}) => {
	const yrs = Math.round(interpolate(t, [0.3, 2.2], [0, 1000], {...clamp, easing: ease}));
	return (
		<AbsoluteFill style={{transform: drift(t, 0.04)}}>
			<AbsoluteFill style={{background: 'linear-gradient(180deg, #05070d 0%, #05070d 30%, #0a2a55 52%, #04122b 100%)'}} />
			<div style={{position: 'absolute', left: 0, right: 0, top: 560, height: 170, background: 'linear-gradient(180deg, #f2fbff 0%, #bfe6ff 55%, #8cc9f0 100%)', boxShadow: '0 20px 60px rgba(140,200,255,0.35)'}} />
			<svg width={W} height={1920} style={{position: 'absolute'}}>
				{[...Array(5)].map((_, i) => (
					<path key={i} d={`M0 ${800 + i * 90} ${[...Array(12)].map((__, k) => `Q ${k * 90 + 45} ${800 + i * 90 + 14 * Math.sin(t * 1.5 + k + i)} ${(k + 1) * 90} ${800 + i * 90}`).join(' ')}`} stroke={`rgba(110,180,255,${0.25 - i * 0.03})`} strokeWidth={3} fill="none" />
				))}
			</svg>
			<div style={{position: 'absolute', top: 1010, left: 0, right: 230, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 120, color: '#9fd0ff'}}>
				{yrs.toLocaleString('en-GB')}+ yrs
			</div>
		</AbsoluteFill>
	);
};

const Vent: React.FC<{t: number}> = ({t}) => (
	<AbsoluteFill style={{transform: drift(t, 0.08)}}>
		<AbsoluteFill style={{background: 'radial-gradient(ellipse 60% 40% at 45% 62%, #1c2a3d 0%, #070b13 70%)'}} />
		{[...Array(40)].map((_, i) => {
			const life = (t * 0.6 + random(`p${i}`)) % 1;
			const x = 470 + (random(`x${i}`) - 0.5) * 60 * (1 + life * 3) + 30 * noise2D('v', i, t);
			const y = 980 - life * 600;
			return <div key={i} style={{position: 'absolute', left: x, top: y, width: 40 + life * 90, height: 40 + life * 90, borderRadius: '50%', background: `radial-gradient(circle, rgba(${255 - life * 120},${120 - life * 80},40,${0.5 * (1 - life)}), transparent 70%)`}} />;
		})}
		<svg width={W} height={1920} style={{position: 'absolute'}}>
			<path d="M380 1500 L430 1000 L470 960 L520 980 L560 1500 Z" fill="#141b26" stroke="#2a3446" strokeWidth={4} />
			<ellipse cx={475} cy={975} rx={45} ry={14} fill="#ff8a3a" opacity={0.85} />
			<path d="M0 1440 Q 300 1380 540 1460 T 1080 1420 L1080 1920 L0 1920 Z" fill="#0c121c" />
			{[...Array(9)].map((_, i) => {
				const bx = 610 + i * 42, sway = 10 * Math.sin(t * 2 + i);
				return (
					<g key={i}>
						<path d={`M${bx} 1440 Q ${bx + sway} 1370 ${bx + sway * 1.6} ${1300 - (i % 3) * 25}`} stroke="#e8e2d8" strokeWidth={9} fill="none" strokeLinecap="round" />
						<circle cx={bx + sway * 1.6} cy={1300 - (i % 3) * 25} r={11} fill="#e0322f" />
					</g>
				);
			})}
		</svg>
		<div style={{position: 'absolute', left: 200, top: 860, fontFamily: MONO, fontWeight: 800, fontSize: 64, color: '#ffb070', textShadow: '0 0 30px rgba(255,140,60,0.7)'}}>400°C</div>
	</AbsoluteFill>
);

// ---------- composition ----------
export const SunVanished: React.FC<SunProps> = ({words, voiceSrc, voiceEnd}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	const A = findAnchors(words, ANCHORS);
	const vanishAt = wordTime(words, 'vanished', 0) + 0.25;
	const moonAt = wordTime(words, 'Moon', A[5]) - A[4];
	const flyAt = 0.35;
	const end = voiceEnd + 0.35;
	const scene = (i: number) => [A[i], i + 1 < A.length ? A[i + 1] : end] as const;
	const XF = 0.18;
	const S: [number, number, (lt: number, d: number) => React.ReactNode][] = [
		[0, A[1], (lt) => <SpaceHook t={lt} vanishAt={vanishAt} />],
		[...scene(1), (lt, d) => <LightTravel t={lt} d={d} />],
		[...scene(2), (lt, d) => <LightTravel t={lt} d={d + 0.6} gravity />],
		[...scene(3), (lt) => <OrbitNothing t={lt} />],
		[A[4], A[6], (lt) => <SkyBlackout t={lt} moonAt={moonAt} />],
		[...scene(6), (lt) => <OrbitNothing t={lt + 3} flyAt={3 + flyAt} />],
		[...scene(7), (lt) => <Freeze t={lt} from={14} to={-18} frostFrom={0} frostTo={0.45} />],
		[...scene(8), (lt) => <Freeze t={lt} from={-18} to={-73} frostFrom={0.45} frostTo={0.85} />],
		[...scene(9), (lt) => <UnderIce t={lt} />],
		[...scene(10), (lt) => <Vent t={lt} />],
		[A[11], end + 2, (lt) => <SpaceHook t={lt} vanishAt={99} final />],
	];
	const cards: [string, number, number, string?][] = [
		['The Sun just vanished', 0, A[1]],
		['8 min 20 sec', A[1], A[2], YELLOW],
		['Gravity: same speed', A[2], A[3], '#b8d0ff'],
		['Orbiting nothing', A[3], A[4]],
		['Lights out', A[4], A[6]],
		['30 km every second', A[6], A[7], '#b8d0ff'],
		['1 week later', A[7], A[8], '#cfeeff'],
		['1 year later', A[8], A[9], '#cfeeff'],
		['Still liquid below', A[9], A[10], '#9fd0ff'],
		['Life in total darkness', A[10], A[11], '#ffb070'],
		['8 minutes. No idea.', A[11], end, YELLOW],
	];
	return (
		<AbsoluteFill style={{background: '#03040a', overflow: 'hidden'}}>
			<Nebula />
			<Starfield />
			{S.map(([a, b, render], i) => {
				if (t < a - 0.01 || t > b + XF) return null;
				const op = Math.min(interpolate(t, [a, a + XF], [i === 0 ? 1 : 0, 1], clamp), interpolate(t, [b, b + XF], [1, 0], clamp));
				return (
					<AbsoluteFill key={i} style={{opacity: op}}>
						{render(t - a, b - a)}
					</AbsoluteFill>
				);
			})}
			{cards.map(([txt, a, b, c], i) => (
				<Card key={i} text={txt} at={a} until={b} color={c} size={txt.length > 16 ? 76 : 88} />
			))}
			<Captions words={words} until={end} />
			<Finish />
			<EndCard at={end} />
			<Audio src={staticFile(voiceSrc)} />
			<Audio src={staticFile('sfx/spaceEngineLow_000.wav')} volume={0.18} loop />
			<Sequence from={Math.round((vanishAt - 0.05) * fps)}><Audio src={staticFile('sfx/lowFrequency_explosion_000.wav')} volume={0.9} /></Sequence>
			{A.slice(1).map((a, i) => (
				<Sequence key={i} from={Math.max(0, Math.round((a - 0.25) * fps))}><Audio src={staticFile('sfx/forceField_000.wav')} volume={0.22} /></Sequence>
			))}
			<Sequence from={Math.round((A[6] + flyAt) * fps)}><Audio src={staticFile('sfx/engineCircular_002.wav')} volume={0.35} durationInFrames={Math.round(2 * fps)} /></Sequence>
			<Sequence from={Math.round((A[8] + 1.2) * fps)}><Audio src={staticFile('sfx/impactGlass_heavy_002.wav')} volume={0.5} /></Sequence>
			<Sequence from={Math.round(end * fps)}><Audio src={staticFile('sfx/impactBell_heavy_001.wav')} volume={0.35} /></Sequence>
		</AbsoluteFill>
	);
};
