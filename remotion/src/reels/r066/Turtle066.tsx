import React from 'react';
import {interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ReelShell2D} from '../../lib/ReelShell2D';
import type {ReelProps} from '../../lib/reel';

/** 066 "Out of 1,000 baby sea turtles, only one makes it": a short film in Blender Cycles plates.
 * Times come from blender/r066/timing.json (mktiming.py). The last picture is the first one, so the reel loops. */
const SHOTS: [string, number, number][] = [['S01', 0.0, 1.5667], ['S02', 1.5667, 3.5], ['S03', 3.5, 4.9333], ['S04', 4.9333, 6.4], ['S05', 6.4, 8.4333], ['S06', 8.4333, 10.5], ['S07', 10.5, 12.1667], ['S08', 12.1667, 13.5333], ['S09', 13.5333, 16.4333], ['S10', 16.4333, 19.4333], ['S11', 19.4333, 21.1333], ['S12', 21.1333, 22.2333], ['S13', 22.2333, 24.0667], ['S14', 24.0667, 27.3333], ['S15', 27.3333, 28.9333], ['S16', 28.9333, 31.0333], ['S17', 31.0333, 34.5333], ['S18', 34.5333, 37.2667], ['S19', 37.2667, 38.8], ['S20', 38.8, 40.9333], ['S21', 40.9333, 43.8333], ['S22', 43.8333, 46.7333], ['S23', 46.7333, 50.0333], ['S24', 50.0333, 60]];
const F = (s: number) => Math.round(s * 30);
const c = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const INTER = 'Inter, sans-serif';
const at = (id: string) => SHOTS.find((s) => s[0] === id)![1];
const end = (id: string) => SHOTS.find((s) => s[0] === id)![2];
const SHADOW = '0 2px 16px rgba(0,0,0,0.85), 0 0 46px rgba(0,0,0,0.5)';

/** Small lifts for the darkest shots, so they read on a phone in daylight. */
const LIFT: Record<string, string> = {S02: 'brightness(1.12)', S06: 'brightness(1.28)', S07: 'brightness(1.12)', S09: 'brightness(1.12)', S10: 'brightness(1.2) saturate(0.9) hue-rotate(6deg)', S11: 'brightness(0.72) saturate(0.85) hue-rotate(8deg)', S12: 'brightness(0.84) saturate(0.88) hue-rotate(4deg)', S13: 'brightness(0.94)', S20: 'brightness(1.3)', S21: 'brightness(1.08)', S23: 'brightness(1.05)'};
const JAWS = at('S13') + 0.53 * (end('S13') - at('S13'));
const WATER = at('S09') + 0.35;

/** How many are left. Only numbers with a source: 1,000, about 920 at the water, about 640 past the reef, then 1. */
const ONE = at('S21') + 1.15;
const Left: React.FC = () => {
	const t = useCurrentFrame() / 30;
	const span = (a: number, b: number) => interpolate(t, [a, a + 0.2, b - 0.2, b], [0, 1, 1, 0], c);
	const op = Math.max(span(0.5, at('S14') - 0.1) * interpolate(t, [7.5, 7.75, 8.43, 8.5], [1, 0, 0, 1], c), span(at('S15'), at('S17') - 0.3), span(at('S19'), end('S20')), interpolate(t, [ONE - 0.04, ONE + 0.04, end('S21') - 0.35, end('S21')], [0, 1, 1, 0], c));
	if (op <= 0) return null;
	const n = t >= ONE - 0.05 ? 1 : Math.round(interpolate(t, [at('S06') + 1.0, at('S07'), at('S07') + 1.1, at('S08'), WATER, at('S13') + 0.1, JAWS + 0.3], [1000, 985, 980, 965, 920, 920, 640], c));
	return (
		<div style={{position: 'absolute', left: 70, top: 250, opacity: op, fontFamily: INTER, color: '#fff', textShadow: SHADOW, lineHeight: 1}}>
			<div style={{fontWeight: 900, fontSize: 96, letterSpacing: -3.5, fontVariantNumeric: 'tabular-nums'}}>{t > at('S19') && n > 1 ? '<' : n > 1 && n < 1000 ? '~' : ''}{n.toLocaleString('en-GB')}</div>
			<div style={{fontWeight: 700, fontSize: 42, marginTop: 6, opacity: 0.92}}>left</div>
		</div>
	);
};

const Note: React.FC<{big: string; small?: string; from: number; until: number; top?: number}> = ({big, small, from, until, top = 250}) => {
	const t = useCurrentFrame() / 30;
	if (t < from || t >= until) return null;
	return (
		<div style={{position: 'absolute', left: 70, top, opacity: interpolate(t, [from, from + 0.25, until - 0.2, until], [0, 1, 1, 0], c), fontFamily: INTER, color: '#fff', textShadow: SHADOW, lineHeight: 1.05}}>
			<div style={{fontWeight: 900, fontSize: 66, letterSpacing: -2, fontVariantNumeric: 'tabular-nums'}}>{big}</div>
			{small ? <div style={{fontWeight: 700, fontSize: 42, marginTop: 8, opacity: 0.92}}>{small}</div> : null}
		</div>
	);
};

/** Fine noise keeps the dark skies and deep water free of bands. */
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

const Wash: React.FC<{keys: [number, number][]; color: string}> = ({keys, color}) => {
	const t = useCurrentFrame() / 30, o = interpolate(t, keys.map((k) => k[0]), keys.map((k) => k[1]), c);
	return o > 0 ? <div style={{position: 'absolute', inset: 0, background: color, opacity: o}} /> : null;
};

const Plates: React.FC = () => {
	const f = useCurrentFrame(), t = f / 30;
	const hit = (q: number, d: number, a: number) => (t >= q && t < q + d ? a * Math.pow(1 - (t - q) / d, 2) : 0);
	const roll = (id: string, a0: number, a1: number) => (t >= at(id) && t < end(id) ? interpolate(t, [at(id), end(id)], [a0, a1], c) : 0);
	const a = hit(0.1, 0.5, 9) + hit(at('S07') + 0.05, 0.3, 9) + hit(at('S07') + 1.16, 0.4, 16) + roll('S09', 0, 9) + hit(JAWS, 0.5, 20) + roll('S20', 4, 7) + hit(at('S20') + 0.34, 0.5, 12) + hit(at('S20') + 1.24, 0.5, 14);
	return (
		<div style={{position: 'absolute', inset: 0, transform: `translate(${a * Math.sin(f * 2.3)}px, ${a * Math.cos(f * 3.1)}px) scale(${1 + a * 0.0024})`}}>
			{SHOTS.map(([id, x, y]) => (
				<Sequence key={id} from={F(x)} durationInFrames={F(y) - F(x)}>
					<OffthreadVideo src={staticFile(`reels/066-turtle-race/plates/${id}.mp4`)} muted style={{width: '100%', height: '100%', objectFit: 'cover', filter: id === 'S19' ? `brightness(${interpolate(t, [x, x + 0.3], [0.5, 1], c)})` : LIFT[id]}} />
				</Sequence>
			))}
			<Wash color="#dff1f4" keys={[[end('S09') - 0.16, 0], [end('S09'), 0.95], [end('S09') + 0.28, 0]]} />
			<Wash color="#e6eef4" keys={[[end('S16') - 0.48, 0], [end('S16') - 0.26, 0.9], [end('S16'), 1], [end('S16') + 0.45, 0]]} />
			<Wash color="#000" keys={[[JAWS - 0.03, 0], [JAWS + 0.05, 1], [end('S13') - 0.001, 1], [end('S13'), 0]]} />
			<Wash color="#000" keys={[[end('S23') - 0.2, 0], [end('S23') - 0.05, 1], [end('S23') + 0.05, 1], [end('S23') + 0.35, 0]]} />
		</div>
	);
};

const fx = (q: number, name: string, volume = 0.4, dur?: number) => ({at: q, src: `sfx/s066_${name}.wav`, volume, dur});

export const Turtle066: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, music}) => {
	const t = useCurrentFrame() / 30, day = [at('S14'), end('S14')], u14 = (t - day[0]) / (day[1] - day[0]), hour = Math.round(interpolate(u14, [0.02, 0.12, 0.5, 0.88, 0.97], [1, 9, 15, 21, 24], c));
	const yr = Math.round(1 + 29 * Math.pow(Math.min(1, Math.max(0, (t - at('S21')) / 1.0)), 1.1));
	return (
		<ReelShell2D
			words={words}
			voiceSrc={`reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`}
			voiceEnd={voiceEnd}
			shots={[{start: 0, end: 999, render: () => <Plates />}]}
			background="#000"
			grain={0.045}
			vignette={0.22}
			markTop={120}
			mark={[at('S10') + 0.4, end('S11') - 0.3]}
			captions={{cuts: SHOTS.slice(1).map((s) => s[1]), maxChars: 21, film: true, shift: [[at('S04'), end('S04'), 265], [at('S01'), end('S02'), 245], [at('S03'), end('S03'), -380], [at('S05'), end('S05'), 265], [at('S09'), end('S09'), 290], [at('S14'), end('S14'), 250], [at('S22'), end('S22'), 190], [at('S23'), end('S23'), -900], [at('S15'), end('S16'), 130], [at('S06'), end('S06'), 215]]}}
			music={music ? {src: music, bed: 0.2, swell: 0.24, dips: [[JAWS + 0.05, end('S13') - 0.05], [end('S23') - 0.6, end('S23') - 0.05]]} : undefined}
			sfx={[
				fx(0, 'surf', 0.16), fx(0.02, 'burst', 0.55), fx(at('S02') - 0.15, 'crowd', 0.34, 2.1), fx(at('S02') - 0.2, 'whoosh', 0.18), fx(at('S03'), 'patter', 0.46, 1.45), fx(at('S04') - 0.05, 'dig', 0.5),
				fx(at('S05') - 0.1, 'glow', 0.34), fx(at('S05'), 'patter', 0.26, 2.0), fx(at('S05'), 'surf', 0.18, 2.0), fx(at('S06'), 'crab', 0.5), fx(at('S07'), 'heron', 0.56), fx(at('S08') - 0.05, 'massacre', 0.44),
				fx(at('S09') - 0.3, 'wave', 0.55), fx(at('S10') - 0.05, 'plunge', 0.44), fx(at('S10') + 1.0, 'dread', 0.24), fx(at('S11') - 0.1, 'deep', 0.28, 3.6), fx(at('S12') - 0.1, 'chase', 0.4), fx(JAWS - 0.9, 'jaws', 0.74),
				fx(at('S14') - 0.1, 'day', 0.42), fx(at('S15') - 0.2, 'gold', 0.34), fx(at('S16') - 0.1, 'up', 0.34), fx(at('S17') - 0.1, 'field', 0.29), fx(at('S18') - 0.2, 'road', 0.34),
				fx(at('S19') - 0.15, 'shark', 0.24), fx(at('S20') - 0.02, 'storm', 0.42), fx(at('S21') - 0.05, 'years', 0.5), fx(at('S22') - 0.2, 'home', 0.46), fx(at('S23') - 0.1, 'nest', 0.42), fx(at('S24') + 0.1, 'still', 0.3), fx(end('S24') - 1.5, 'surf', 0.16), fx(end('S24') - 0.95, 'dig', 0.2),
			]}
			overlays={
				<>
					<Dither />
					<Left />
					<Note big={`Hour ${hour}`} from={day[0] + 0.1} until={day[1] - 0.05} />
					<Note big="Her route" small="round the North Atlantic" from={at('S18') + 0.3} until={end('S18')} />
					<Note big={`Year ${yr}`} from={at('S21') + 0.05} until={ONE - 0.02} />
				</>
			}
		/>
	);
};
