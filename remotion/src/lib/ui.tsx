import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, Easing, useCurrentFrame, useVideoConfig, random} from 'remotion';
import {noise2D} from '@remotion/noise';
import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';
import type {Word} from './timing';

export const INTER = 'Inter';
export const MONO = 'JetBrains Mono';
['700', '800', '900'].forEach((w) => loadFont({family: INTER, url: staticFile(`fonts/inter-latin-${w}-normal.woff2`), weight: w}));
['700', '800'].forEach((w) => loadFont({family: MONO, url: staticFile(`fonts/jetbrains-mono-latin-${w}-normal.woff2`), weight: w}));
export const YELLOW = '#FFD23F';
export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** Starfield with twinkle and slow parallax drift. */
export const Starfield: React.FC<{count?: number; opacity?: number; seed?: string}> = ({count = 340, opacity = 1, seed = 'stars'}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const stars = useMemo(
		() =>
			new Array(count).fill(0).map((_, i) => ({
				x: random(`${seed}x${i}`) * width,
				y: random(`${seed}y${i}`) * height,
				r: 0.6 + random(`${seed}r${i}`) ** 3 * 2.6,
				d: 0.2 + random(`${seed}d${i}`) * 0.8,
				hue: random(`${seed}h${i}`) < 0.15 ? '#ffd9b0' : random(`${seed}h${i}`) < 0.3 ? '#b9d4ff' : '#ffffff',
			})),
		[count, width, height, seed],
	);
	return (
		<svg width={width} height={height} style={{position: 'absolute', opacity}}>
			{stars.map((s, i) => {
				const tw = 0.55 + 0.45 * noise2D(seed, i * 0.37, frame * 0.04);
				return <circle key={i} cx={(s.x - frame * 0.15 * s.d + width) % width} cy={s.y} r={s.r} fill={s.hue} opacity={tw} />;
			})}
		</svg>
	);
};

/** Soft coloured nebula wash behind the stars. */
export const Nebula: React.FC<{opacity?: number}> = ({opacity = 1}) => (
	<AbsoluteFill
		style={{
			opacity,
			background:
				'radial-gradient(ellipse 70% 45% at 20% 25%, rgba(90,60,200,0.22), transparent 70%), radial-gradient(ellipse 60% 40% at 85% 70%, rgba(30,120,200,0.18), transparent 70%), radial-gradient(ellipse 50% 30% at 50% 95%, rgba(200,80,120,0.10), transparent 70%)',
		}}
	/>
);

/** Film grain + vignette on top of everything. */
export const Finish: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)'}} />
			<AbsoluteFill style={{opacity: 0.07, mixBlendMode: 'overlay'}}>
				<svg width="100%" height="100%">
					<filter id={`g${frame % 4}`}>
						<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 7} />
					</filter>
					<rect width="100%" height="100%" filter={`url(#g${frame % 4})`} />
				</svg>
			</AbsoluteFill>
		</>
	);
};

/** Top text card: 6 words max, springs in, sits inside the safe zone (y 250-560). */
export const Card: React.FC<{text: string; at: number; until: number; color?: string; size?: number}> = ({text, at, until, color = '#fff', size = 84}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	if (t < at - 0.01 || t > until) return null;
	const p = interpolate(t, [at, at + 0.35], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	return (
		<div
			style={{
				position: 'absolute',
				top: 300,
				left: 90,
				right: 260,
				textAlign: 'left',
				fontFamily: INTER,
				fontWeight: 900,
				fontSize: size,
				lineHeight: 1.02,
				letterSpacing: -1.5,
				color,
				textTransform: 'uppercase',
				opacity: p * out,
				transform: `translateY(${(1 - p) * 40}px)`,
				textShadow: '0 6px 30px rgba(0,0,0,0.6)',
			}}
		>
			{text}
		</div>
	);
};

/** Burned-in captions: up to 3 words at a time, current word highlighted. */
/** cuts: a finished caption disappears at the next cut instead of hanging over it. maxChars: break long groups early. */
export const Captions: React.FC<{words: Word[]; until: number; cuts?: number[]; maxChars?: number; shift?: [number, number, number][]; film?: boolean}> = ({words, until, cuts, maxChars, shift, film}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	const chunks = useMemo(() => {
		const out: Word[][] = [];
		let cur: Word[] = [];
		words.forEach((w) => {
			if (maxChars && cur.length && [...cur, w].map((q) => q.w).join(' ').length > maxChars) {
				out.push(cur);
				cur = [];
			}
			cur.push(w);
			if (cur.length === 3 || /[.,?!:]$/.test(w.w)) {
				out.push(cur);
				cur = [];
			}
		});
		if (cur.length) out.push(cur);
		// film: no word left alone on screen. A last single word joins the group before it, or takes that group's last word.
		if (film) {
			for (let i = out.length - 1; i > 0; i--) {
				const a = out[i - 1], b = out[i];
				if (b.length > 1 || /[.,?!:]$/.test(a[a.length - 1].w)) continue;
				if ([...a, ...b].map((q) => q.w).join(' ').length <= 20) out.splice(i - 1, 2, [...a, ...b]);
				else if (a.length > 2) b.unshift(a.pop()!);
			}
		}
		return out;
	}, [words, maxChars, film]);
	if (t > until) return null;
	const idx = chunks.findIndex((c, i) => t >= c[0].s - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].s - 0.05));
	if (idx < 0) return null;
	const c = chunks[idx];
	const said = c[c.length - 1].e;
	if (cuts?.some((k) => t >= k - 0.001 && k > c[0].s && (k >= said - 0.12 || t > said + 0.12))) return null;
	if (film && t > said + 0.5) return null;
	const pop = interpolate(t, [c[0].s - 0.05, c[0].s + 0.1], [0.85, 1], {...clamp, easing: ease});
	return (
		<div
			style={{
				position: 'absolute',
				top: 1210 + (shift?.find(([a, b]) => t >= a - 0.001 && t < b - 0.001)?.[2] ?? 0),
				left: 70,
				right: 250,
				textAlign: 'center',
				fontFamily: INTER,
				fontWeight: 900,
				fontSize: 70,
				lineHeight: 1.1,
				transform: `scale(${pop})`,
				WebkitTextStroke: film ? '5px rgba(0,0,0,0.55)' : '10px rgba(0,0,0,0.85)',
				textShadow: film ? '0 3px 22px rgba(0,0,0,0.9), 0 0 6px rgba(0,0,0,0.6)' : undefined,
				paintOrder: 'stroke fill',
			}}
		>
			{c.map((w, i) => {
				const active = t >= w.s - 0.03 && t < w.e + 0.08;
				return (
					<span key={i} style={{color: active ? YELLOW : '#fff', marginRight: 18}}>
						{(/\.{3}$/.test(w.w) ? w.w : w.w.replace(/[.,:]$/, ''))}
					</span>
				);
			})}
		</div>
	);
};

/** End card: a quick slazoo.com mention, unrelated to the video. */
export const EndCard: React.FC<{at: number}> = ({at}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	if (t < at) return null;
	const p = interpolate(t, [at, at + 0.3], [0, 1], {...clamp, easing: ease});
	return (
		<AbsoluteFill style={{background: `rgba(5,6,12,${0.92 * p})`, alignItems: 'center', justifyContent: 'center'}}>
			<div style={{marginTop: -120, opacity: p, transform: `scale(${0.9 + 0.1 * p})`, textAlign: 'center', fontFamily: INTER}}>
				<div style={{fontSize: 120, fontWeight: 900, color: '#fff', letterSpacing: -3, marginTop: 10}}>
					slazoo<span style={{color: YELLOW}}>.com</span>
				</div>
			</div>
		</AbsoluteFill>
	);
};

/** Looped reels (William, 18 Dec 2026): a small slazoo.com mark in the lower left for the last few seconds,
 * instead of the full end card, so the reel runs straight back into its opening line. Inside the safe zone. */
export const CornerMark: React.FC<{from: number; until?: number; top?: number}> = ({from, until = 1e9, top = 1350}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	if (t < from || t >= until) return null;
	const p = interpolate(t, [from, from + 0.4], [0, 1], {...clamp, easing: ease}) * Math.min(1, (until - t) / 0.35);
	return (
		<div style={{position: 'absolute', left: 64, top, opacity: 0.85 * p, fontFamily: INTER, fontSize: 40, fontWeight: 800, color: '#fff',
			letterSpacing: -0.5, textShadow: '0 2px 12px rgba(0,0,0,0.6)'}}>
			slazoo<span style={{color: YELLOW}}>.com</span>
		</div>
	);
};

/** Slow push-in for a scene; t is seconds into the scene. */
export const drift = (t: number, amount = 0.06) => `scale(${1 + amount * Math.min(1, t / 4)})`;
