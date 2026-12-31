import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';

/** 070 "What if Jupiter was as close as the Moon?": Blender Cycles plates, true angular size.
 * Times match blender/r070/timing.json. The last shot (Io) ends on the first shot's framing, so the reel loops. */
const SHOTS: [string, number, number][] = [
	['S01', 0, 2.2], ['S02', 2.2, 3.5333], ['S03', 3.5333, 5.5333], ['S04', 5.5333, 7.8667], ['S05', 7.8667, 9.2], ['S06', 9.2, 11.5333], ['S21', 11.5333, 12.6667], ['S07', 12.6667, 13.9333], ['S08', 13.9333, 15.9], ['S09', 15.9, 17.2333], ['S10', 17.2333, 18.9667], ['S11', 18.9667, 21.8667], ['S12', 21.8667, 24], ['S13', 24, 25.4667], ['S20', 25.4667, 28.0333], ['S14', 28.0333, 29.3667], ['S15', 29.3667, 30.6667], ['S16', 30.6667, 32.9667], ['S22', 32.9667, 34.6667], ['S17', 34.6667, 36.3667], ['S18', 36.3667, 39.4333], ['S19', 39.4333, 60],
];
const F = (s: number) => Math.round(s * 30);
const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const INTER = 'Inter, sans-serif';

const Tag: React.FC<{text: string; at: number; until: number; top?: number; left?: number; size?: number}> = ({text, at, until, top = 262, left = 70, size = 42}) => {
	const t = useCurrentFrame() / 30;
	if (t < at || t >= until) return null;
	return <div style={{position: 'absolute', left, top, opacity: interpolate(t, [at, at + 0.18, until - 0.12, until], [0, 1, 1, 0], c), padding: '10px 18px', background: 'rgba(6,10,20,0.62)', fontFamily: INTER, fontWeight: 800, fontSize: size, letterSpacing: 0.5, color: '#fff', whiteSpace: 'nowrap'}}>{text}</div>;
};

/** A leader line to the real Moon as it crosses in front (follows the Blender camera in S02). */
const MoonLabel: React.FC = () => {
	const t = useCurrentFrame() / 30, [, a, b] = SHOTS[1];
	if (t < a || t >= b) return null;
	// where the Moon really is in the finished shot (tracked in S02.mp4)
	const f = F(t) - F(a), FR = [11, 13, 17, 22, 28, 33, 39];
	const x = interpolate(f, FR, [20, 74, 188, 337, 526, 671, 800], c), y = interpolate(f, FR, [742, 751, 778, 814, 857, 891, 918], c);
	const op = interpolate(f, [13, 17, 38, 40], [0, 1, 1, 0], c), r = 34;
	return (
		<div style={{position: 'absolute', inset: 0, opacity: op}}>
			<div style={{position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', border: '4px solid #fff', boxShadow: '0 0 14px rgba(0,0,0,0.6)'}} />
			<div style={{position: 'absolute', left: Math.max(60, x - 60), top: y + r + 12, fontFamily: INTER, fontWeight: 900, fontSize: 50, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,0.85)', whiteSpace: 'nowrap'}}>the Moon</div>
		</div>
	);
};

/** Two hours of dark, counted. */
const DarkClock: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useCurrentFrame() / 30;
	if (t < at || t >= until) return null;
	const m = Math.round(120 * interpolate(t, [at + 0.15, until - 0.35], [0, 1], {...c, easing: (x) => x * x * (3 - 2 * x)}));
	return <div style={{position: 'absolute', left: 0, width: 1080, textAlign: 'center', top: 800, opacity: interpolate(t, [at, at + 0.2, until - 0.12, until], [0, 1, 1, 0], c), fontFamily: INTER, fontWeight: 900, fontSize: 104, letterSpacing: -3, lineHeight: 1, color: '#ffd9b8', fontVariantNumeric: 'tabular-nums', textShadow: '0 3px 18px rgba(0,0,0,0.8)'}}>{Math.floor(m / 60)}h {String(m % 60).padStart(2, '0')}m</div>;
};

/** The ground's height on Io: a marker riding a 100 m scale, in step with the swell in the shot. */
const Rise: React.FC = () => {
	const t = useCurrentFrame() / 30, i = SHOTS.findIndex((s) => s[0] === 'S18'), [, a, b] = SHOTS[i];
	if (t < a || t >= b) return null;
	const TP = 37.95, e = Math.min(1, Math.max(0, (t - (TP - 0.62)) / 0.5)), v = e * e * (3 - 2 * e) * (0.5 + 0.5 * Math.cos(3.6 * (t - TP))), H = 560; // the same lift as heave() in shots.py
	return (
		<div style={{position: 'absolute', left: 78, top: 420, opacity: interpolate(t, [a, a + 0.2, b - 0.12, b], [0, 1, 1, 0], c), fontFamily: INTER, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,0.85)'}}>
			<div style={{position: 'absolute', left: 0, top: 0, width: 8, height: H, background: 'rgba(255,255,255,0.35)', borderRadius: 4}} />
			<div style={{position: 'absolute', left: 0, top: H * (1 - v), width: 8, height: H * v, background: '#ffc23d', borderRadius: 4}} />
			{[0, 0.5, 1].map((q) => <div key={q} style={{position: 'absolute', left: 0, top: H * (1 - q) - 2, width: q === 0.5 ? 26 : 40, height: 5, background: '#fff'}} />)}
			<div style={{position: 'absolute', left: 54, top: H * (1 - (t >= TP ? 1 : v)) - 40, fontWeight: 900, fontSize: 76, letterSpacing: -2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'}}>{t >= TP ? 100 : Math.round(100 * v)} m</div>
		</div>
	);
};

/** Fine noise keeps the dark skies free of bands. */
const Dither: React.FC = () => {
	const f = useCurrentFrame();
	return (
		<svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.05, mixBlendMode: 'screen'}}>
			<filter id={`dither${f % 5}`}>
				<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="1" seed={(f * 37) % 991} />
				<feColorMatrix type="matrix" values="1.6 0 0 0 -0.3  1.6 0 0 0 -0.3  1.6 0 0 0 -0.3  0 0 0 0 1" />
			</filter>
			<rect width="100%" height="100%" filter={`url(#dither${f % 5})`} />
		</svg>
	);
};

const at = (id: string) => SHOTS.find((s) => s[0] === id)![1];
const end = (id: string) => SHOTS.find((s) => s[0] === id)![2];

const Plates: React.FC = () => {
	const f = useCurrentFrame(), t = f / 30;
	const hit = (q: number, d: number, a: number) => (t >= q && t < q + d ? a * Math.pow(1 - (t - q) / d, 2) : 0);
	const roll = (id: string, a0: number, a1: number) => (t >= at(id) && t < end(id) ? interpolate(t, [at(id), end(id)], [a0, a1], c) : 0);
	const a = hit(4.15, 0.35, 6) + hit(9.82, 0.6, 10) + roll('S08', 2, 11) + roll('S09', 5, 7) + hit(at('S10'), 0.9, 18) + roll('S10', 4, 4) + hit(17.97, 0.3, 10) + roll('S18', 3, 4);
	return (
		<div style={{position: 'absolute', inset: 0, transform: `translate(${a * Math.sin(f * 2.3)}px, ${a * Math.cos(f * 3.1)}px) scale(${1 + a * 0.0024})`}}>
			{SHOTS.map(([id, x, y]) => (
				<Sequence key={id} from={F(x)} durationInFrames={F(y) - F(x)}>
					<OffthreadVideo src={staticFile(`reels/070-jupiter-close/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover', filter: {S04: 'brightness(1.28) contrast(0.96)', S10: 'saturate(1.35)', S07: 'saturate(0.88)'}[id as string], transform: id === 'S19' ? `scale(${interpolate(t, [42.2, 43.13], [1, 1.03], {...c, easing: (q) => q * q * (3 - 2 * q)})})` : undefined, transformOrigin: '64% 40%'}} />
				</Sequence>
			))}
		</div>
	);
};

const fx = (q: number, name: string, volume = 0.4, dur?: number) => ({at: q, src: `sfx/s070_${name}.wav`, volume, dur});

export const Jupiter070: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => (
	<ReelShell2D
		words={words}
		voiceSrc={`reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`}
		voiceEnd={voiceEnd}
		shots={[{start: 0, end: 999, render: () => <Plates />}]}
		background="#000"
		grain={0.03}
		vignette={0.14}
		markTop={120}
		mark={[41.0, 42.9]}
		captions={{cuts: SHOTS.slice(1).map((s) => s[1]), maxChars: 21, shift: [[at('S04'), end('S04'), -385], [at('S20'), end('S20'), -870], [at('S19'), end('S19'), -150], [at('S12'), end('S12'), 95], [at('S22'), end('S22'), -920]]}}
		music={music ? {src: music, bed: 0.16, swell: 0.2} : undefined}
		sfx={[
			fx(0, 'jup', 0.42), fx(0, 'shore', 0.20), fx(at('S02'), 'whoosh', 0.16), fx(at('S03') - 0.05, 'night', 0.16, 0.7), fx(4.12, 'light', 0.50),
			fx(at('S04'), 'tick', 0.30), fx(at('S05'), 'drain', 0.34), fx(9.62, 'pull', 0.52), fx(at('S21') + 0.12, 'plip', 0.26),
			fx(at('S07'), 'creak', 0.40), fx(at('S08') - 0.25, 'wall', 0.60), fx(at('S09'), 'ground', 0.56), fx(at('S10'), 'erupt', 0.58), fx(17.98, 'thunder', 0.40, 1.1),
			fx(at('S11'), 'dim', 0.42), fx(at('S12') - 0.1, 'dark', 0.44), fx(at('S13'), 'space', 0.26), fx(at('S20'), 'scale', 0.36), fx(at('S14') - 0.3, 'fly', 0.30), fx(at('S15') - 0.2, 'fly', 0.42),
			fx(at('S16'), 'space', 0.30), fx(at('S22') - 0.2, 'whoosh', 0.16), fx(at('S17'), 'gas', 0.34), fx(at('S18'), 'ground', 0.46), fx(at('S18') + 1.5, 'ground', 0.40), fx(at('S19') + 0.1, 'helmet', 0.20), fx(41.4, 'rise', 0.34),
		]}
		overlays={
			<>
				<Dither />
				<MoonLabel />
				<Tag text="MIDNIGHT, OUR MOON" at={at('S03')} until={4.15} />
				<Tag text="MIDNIGHT, JUPITER" at={4.2} until={end('S03')} />
				<Tag text="TIDE (EXAGGERATED)" at={at('S06') + 0.25} until={end('S06')} />
				<DarkClock at={at('S12')} until={end('S12')} />
				<Tag text="384,400 KM APART" at={at('S14') + 0.35} until={end('S14')} />
				<Tag text="IO, A REAL MOON OF JUPITER" at={at('S16') + 0.2} until={end('S16')} />
				<Tag text="IO: 421,700 KM AWAY" at={at('S22') + 0.5} until={end('S22')} top={185} left={90} />
				<Tag text="EARTH: 384,400 KM AWAY" at={at('S22') + 0.1} until={end('S22')} top={118} left={90} />
				<Rise />
			</>
		}
	/>
);
