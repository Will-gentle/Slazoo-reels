import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {INTER, MONO, YELLOW, clamp, ease} from './ui';

const useT = () => useCurrentFrame() / useVideoConfig().fps;

/** Scene title: small mono kicker with a rule, then a big title revealed word by word through a mask. */
/** `keepCase` for formulas (2πr would otherwise become 2ΠR). */
export const Title: React.FC<{kicker?: string; text: string; at: number; until: number; accent?: string; size?: number; keepCase?: boolean}> = ({kicker, text, at, until, accent = YELLOW, size = 96, keepCase = false}) => {
	const t = useT();
	if (t < at - 0.02 || t > until + 0.02) return null;
	const out = interpolate(t, [until - 0.18, until], [1, 0], clamp);
	const rule = interpolate(t, [at, at + 0.4], [0, 1], {...clamp, easing: ease});
	const words = text.split(' ');
	return (
		<div style={{position: 'absolute', top: 290, left: 90, right: 250, opacity: out}}>
			{kicker && (
				<div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22}}>
					<div style={{width: 64 * rule, height: 3, background: accent}} />
					<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 30, letterSpacing: 5, color: accent, opacity: rule, whiteSpace: 'nowrap'}}>{kicker}</div>
				</div>
			)}
			<div style={{fontFamily: INTER, fontWeight: 900, fontSize: size, lineHeight: 0.98, letterSpacing: -2.5, color: '#fff', textTransform: keepCase ? 'none' : 'uppercase', filter: 'drop-shadow(0 6px 22px rgba(0,0,0,0.5))'}}>
				{words.map((w, i) => {
					const s = at + 0.08 + i * 0.07;
					const p = interpolate(t, [s, s + 0.38], [0, 1], {...clamp, easing: ease});
					return (
						<span key={i} style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', marginRight: size * 0.24, paddingBottom: 6}}>
							<span style={{display: 'inline-block', transform: `translateY(${(1 - p) * 105}%)`, filter: `blur(${(1 - p) * 6}px)`}}>{w}</span>
						</span>
					);
				})}
			</div>
		</div>
	);
};

/** Big HUD readout with corner brackets, used for timers, speeds and temperatures. */
export const Readout: React.FC<{value: string; label: string; at: number; until: number; color?: string; top?: number; labelSize?: number}> = ({value, label, at, until, color = '#fff', top = 980, labelSize = 24}) => {
	const t = useT();
	if (t < at - 0.02 || t > until + 0.02) return null;
	const p = interpolate(t, [at, at + 0.35], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const b = (s: React.CSSProperties) => <div style={{position: 'absolute', width: 26, height: 26, borderColor: 'rgba(255,255,255,0.55)', borderStyle: 'solid', borderWidth: 0, ...s}} />;
	return (
		<div style={{position: 'absolute', top, left: 90, opacity: p * out, transform: `translateY(${(1 - p) * 20}px)`}}>
			<div style={{position: 'relative', padding: '22px 34px 18px 30px', background: 'rgba(6,10,20,0.62)'}}>
				{b({left: 0, top: 0, borderLeftWidth: 3, borderTopWidth: 3})}
				{b({right: 0, top: 0, borderRightWidth: 3, borderTopWidth: 3})}
				{b({left: 0, bottom: 0, borderLeftWidth: 3, borderBottomWidth: 3})}
				{b({right: 0, bottom: 0, borderRightWidth: 3, borderBottomWidth: 3})}
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: labelSize, letterSpacing: labelSize > 24 ? 2 : 4, color: labelSize > 24 ? '#fff' : 'rgba(255,255,255,0.6)'}}>{label}</div>
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 104, lineHeight: 1.05, color, letterSpacing: -2, textShadow: `0 0 36px ${color}55`}}>{value}</div>
			</div>
		</div>
	);
};

/**
 * Running counter: one big number that rolls between stages, with a short landmark label per stage
 * ("1,071 atm" / "BOTTOM OF THE OCEAN"). Viral research 21 Dec 2026: 4 of 5 hits used one.
 * stages: [{t, value, label?}] in time order. The number rolls from one stage's value to the next over
 * `roll` seconds ending at the next stage's t (log scale when `log`, for values spanning powers of ten),
 * then the label swaps with a small pop. Sits at the top of the safe zone, clear of the right UI strip.
 */
export type CounterStage = {t: number; value: number; label?: string};
export const Counter: React.FC<{stages: CounterStage[]; unit?: string; until: number; roll?: number; log?: boolean; decimals?: number; color?: string; top?: number; sub?: (v: number) => string}> = ({stages, unit = '', until, roll = 0.8, log = false, decimals = 0, color = '#fff', top = 250, sub}) => {
	const t = useT();
	if (!stages.length || t < stages[0].t - 0.02 || t > until + 0.02) return null;
	let i = 0;
	while (i + 1 < stages.length && t >= stages[i + 1].t) i++;
	const cur = stages[i];
	const next = stages[i + 1];
	let v = cur.value;
	if (next) {
		const p = interpolate(t, [next.t - roll, next.t], [0, 1], {...clamp, easing: ease});
		v = log && cur.value > 0 && next.value > 0 ? Math.exp(Math.log(cur.value) + (Math.log(next.value) - Math.log(cur.value)) * p) : cur.value + (next.value - cur.value) * p;
	}
	const text = v.toLocaleString('en-GB', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
	const inP = interpolate(t, [stages[0].t, stages[0].t + 0.3], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const since = t - cur.t;
	const pop = 1 + 0.08 * Math.max(0, 1 - since / 0.25);
	const lp = interpolate(since, [0, 0.3], [0, 1], {...clamp, easing: ease});
	return (
		<div style={{position: 'absolute', top, left: 70, right: 250, textAlign: 'center', opacity: inP * out}}>
			<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 132, lineHeight: 1, letterSpacing: -3, color, transform: `scale(${pop})`, fontVariantNumeric: 'tabular-nums', textShadow: '0 6px 28px rgba(0,0,0,0.55)'}}>
				{text}{unit && <span style={{fontSize: 84, marginLeft: 14}}>{unit}</span>}
			</div>
			{sub && <div style={{fontFamily: MONO, fontWeight: 800, fontSize: 30, letterSpacing: 3, color: YELLOW, marginTop: 6}}>{sub(v)}</div>}
			{cur.label && (
				<div style={{display: 'inline-flex', alignItems: 'center', gap: 16, marginTop: 18, opacity: lp, transform: `translateY(${(1 - lp) * 14}px)`}}>
					<div style={{width: 48, height: 4, background: YELLOW}} />
					<div style={{fontFamily: INTER, fontWeight: 900, fontSize: 52, letterSpacing: -0.5, color: '#fff', whiteSpace: 'nowrap', textTransform: 'uppercase', textShadow: '0 4px 18px rgba(0,0,0,0.6)'}}>{cur.label}</div>
				</div>
			)}
		</div>
	);
};

/** Small label pinned at a screen position, with a leader line (used to point at the vent). */
export const Callout: React.FC<{text: string; x: number; y: number; at: number; until: number; color?: string; dx?: number; dy?: number}> = ({text, x, y, at, until, color = '#ffb070', dx = -160, dy = -120}) => {
	const t = useT();
	if (t < at || t > until) return null;
	const p = interpolate(t, [at, at + 0.4], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, opacity: out}}>
			<svg width={1080} height={1920} style={{position: 'absolute'}}>
				<circle cx={x} cy={y} r={9 * p} fill="none" stroke={color} strokeWidth={3} />
				<line x1={x} y1={y} x2={x + dx * p} y2={y + dy * p} stroke={color} strokeWidth={2.5} />
			</svg>
			<div style={{position: 'absolute', left: x + dx - 10, top: y + dy - 64, transform: 'translateX(-100%)', fontFamily: MONO, fontWeight: 800, fontSize: 52, color, opacity: p, textShadow: `0 0 24px ${color}88`, whiteSpace: 'nowrap'}}>{text}</div>
		</div>
	);
};
