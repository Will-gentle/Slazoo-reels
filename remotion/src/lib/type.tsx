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
export const Readout: React.FC<{value: string; label: string; at: number; until: number; color?: string; top?: number}> = ({value, label, at, until, color = '#fff', top = 980}) => {
	const t = useT();
	if (t < at - 0.02 || t > until + 0.02) return null;
	const p = interpolate(t, [at, at + 0.35], [0, 1], {...clamp, easing: ease});
	const out = interpolate(t, [until - 0.15, until], [1, 0], clamp);
	const b = (s: React.CSSProperties) => <div style={{position: 'absolute', width: 26, height: 26, borderColor: 'rgba(255,255,255,0.55)', borderStyle: 'solid', borderWidth: 0, ...s}} />;
	return (
		<div style={{position: 'absolute', top, left: 90, opacity: p * out, transform: `translateY(${(1 - p) * 20}px)`}}>
			<div style={{position: 'relative', padding: '22px 34px 18px 30px', background: 'rgba(6,10,20,0.35)', backdropFilter: 'blur(6px)'}}>
				{b({left: 0, top: 0, borderLeftWidth: 3, borderTopWidth: 3})}
				{b({right: 0, top: 0, borderRightWidth: 3, borderTopWidth: 3})}
				{b({left: 0, bottom: 0, borderLeftWidth: 3, borderBottomWidth: 3})}
				{b({right: 0, bottom: 0, borderRightWidth: 3, borderBottomWidth: 3})}
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 24, letterSpacing: 4, color: 'rgba(255,255,255,0.6)'}}>{label}</div>
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 104, lineHeight: 1.05, color, letterSpacing: -2, textShadow: `0 0 36px ${color}55`}}>{value}</div>
			</div>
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
