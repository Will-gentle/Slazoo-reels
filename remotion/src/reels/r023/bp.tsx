import React from 'react';
import {AbsoluteFill, interpolate, random} from 'remotion';
import {noise2D} from '@remotion/noise';

export const INK = '#e9f4ff';
export const DIM = 'rgba(233,244,255,0.35)';
export const HOT = '#ffcf5a';
export const WATER = '#6fd9ff';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Blueprint paper: deep blue, fine + major grid, fibres, title block. */
export const Paper: React.FC<{t: number; sheet?: string; shift?: number[]}> = ({t, sheet = '023', shift = [0, 0]}) => (
	<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 40%, #11518f 0%, #0a3566 55%, #061f3f 100%)'}}>
		<svg width={1080} height={1920} style={{position: 'absolute'}}>
			<defs>
				<pattern id="g1" width="24" height="24" patternUnits="userSpaceOnUse" x={shift[0] % 24} y={shift[1] % 24}>
					<path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(200,230,255,0.08)" strokeWidth="1" />
				</pattern>
				<pattern id="g2" width="120" height="120" patternUnits="userSpaceOnUse" x={shift[0] % 120} y={shift[1] % 120}>
					<path d="M 120 0 L 0 0 0 120" fill="none" stroke="rgba(200,230,255,0.16)" strokeWidth="1.5" />
				</pattern>
				<filter id="fib">
					<feTurbulence type="fractalNoise" baseFrequency="0.9 0.04" numOctaves="2" seed={3} />
					<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.06 0" />
				</filter>
			</defs>
			<rect width="1080" height="1920" fill="url(#g1)" />
			<rect width="1080" height="1920" fill="url(#g2)" />
			<rect width="1080" height="1920" filter="url(#fib)" />
			<rect x="40" y="40" width="1000" height="1840" fill="none" stroke="rgba(220,240,255,0.28)" strokeWidth="2" />
			<g transform="translate(700,1740)" fontFamily="JetBrains Mono" fill="rgba(220,240,255,0.5)" fontSize="18">
				<rect width="320" height="120" fill="none" stroke="rgba(220,240,255,0.3)" strokeWidth="2" />
				<line x1="0" y1="40" x2="320" y2="40" stroke="rgba(220,240,255,0.3)" strokeWidth="2" />
				<text x="14" y="27">SLAZOO · HUMAN HEIGHT</text>
				<text x="14" y="70">SHEET {sheet}</text>
				<text x="14" y="100">SCALE 1:10 · T+{t.toFixed(1)}</text>
			</g>
		</svg>
	</AbsoluteFill>
);

/** A line that draws itself on (stroke-dash reveal). */
export const Draw: React.FC<{d: string; p: number; len?: number; stroke?: string; w?: number; dash?: string; fill?: string; op?: number}> = ({d, p, len = 3000, stroke = INK, w = 3, dash, fill = 'none', op = 1}) => (
	<path d={d} fill={fill} stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={op} strokeDasharray={dash ?? `${len} ${len}`} strokeDashoffset={dash ? 0 : len * (1 - Math.min(1, Math.max(0, p)))} />
);

/** Vertical dimension line with arrows and a label. */
export const DimV: React.FC<{x: number; y1: number; y2: number; label: string; p?: number; color?: string; side?: 1 | -1; size?: number}> = ({x, y1, y2, label, p = 1, color = INK, side = 1, size = 34}) => {
	const a = Math.min(1, Math.max(0, p));
	const ym = (y1 + y2) / 2;
	return (
		<g opacity={a} stroke={color} fill={color}>
			<line x1={x - 30 * side} y1={y1} x2={x + 14 * side} y2={y1} strokeWidth="2" strokeDasharray="6 6" />
			<line x1={x - 30 * side} y1={y2} x2={x + 14 * side} y2={y2} strokeWidth="2" strokeDasharray="6 6" />
			<line x1={x} y1={y1 + 4} x2={x} y2={y2 - 4} strokeWidth="2.5" />
			<path d={`M ${x} ${y1} l -9 18 l 18 0 Z`} stroke="none" />
			<path d={`M ${x} ${y2} l -9 -18 l 18 0 Z`} stroke="none" />
			<text x={x + 22 * side} y={ym + 12} fontFamily="JetBrains Mono" fontWeight="700" fontSize={size} textAnchor={side === 1 ? 'start' : 'end'} stroke="none">
				{label}
			</text>
		</g>
	);
};

/** Neutral human outline (generic mannequin, no likeness), feet at (cx, base), height h px. */
export const Figure: React.FC<{cx: number; base: number; h: number; p?: number; stroke?: string; w?: number; legs?: string; spine?: number; t?: number; rot?: number; dash?: string}> = ({cx, base, h, p = 1, stroke = INK, w = 3.5, legs, spine = 0, t = 0, rot = 0, dash}) => {
	const s = h / 1000;
	const head = `M 0 -1000 C 58 -1000 72 -952 72 -905 C 72 -858 48 -828 0 -828 C -48 -828 -72 -858 -72 -905 C -72 -952 -58 -1000 0 -1000 Z`;
	const torso = `M -30 -826 L -30 -800 C -110 -790 -150 -770 -160 -700 L -185 -480 C -190 -440 -175 -420 -160 -440 L -125 -650 L -120 -470 C -120 -440 -110 -420 -100 -400 M 30 -826 L 30 -800 C 110 -790 150 -770 160 -700 L 185 -480 C 190 -440 175 -420 160 -440 L 125 -650 L 120 -470 C 120 -440 110 -420 100 -400`;
	const leg = `M -100 -400 C -105 -300 -95 -200 -85 -120 L -80 -30 C -80 -10 -110 -2 -120 0 L -40 0 C -35 -20 -40 -60 -38 -120 L -15 -380 L 0 -400 L 15 -380 L 38 -120 C 40 -60 35 -20 40 0 L 120 0 C 110 -2 80 -10 80 -30 L 85 -120 C 95 -200 105 -300 100 -400`;
	return (
		<g transform={`translate(${cx},${base}) rotate(${rot}) scale(${s})`}>
			<Draw d={head} p={p * 3} len={520} stroke={stroke} w={w / s} dash={dash} />
			<Draw d={torso} p={p * 1.6 - 0.2} len={2400} stroke={stroke} w={w / s} dash={dash} />
			<Draw d={leg} p={p * 1.6 - 0.5} len={2600} stroke={legs ?? stroke} w={(legs ? w * 1.6 : w) / s} dash={dash} />
			{spine > 0 && <Spine x={0} top={-810} bottom={-410} p={spine} t={t} scale={1} w={w / s} />}
		</g>
	);
};

/** S-curved spine: vertebrae as rounded blocks, discs between (thickness 0..1.5). */
export const Spine: React.FC<{x: number; top: number; bottom: number; p?: number; disc?: number; t?: number; scale?: number; w?: number; glow?: number; count?: number}> = ({x, top, bottom, p = 1, disc = 1, scale = 1, w = 3, glow = 0, count = 24}) => {
	const n = count;
	const items = [];
	const span = bottom - top;
	const unit = span / (n + (n - 1) * 0.28 * disc);
	let y = top;
	for (let i = 0; i < n; i++) {
		const u = i / (n - 1);
		const off = 26 * Math.sin(u * Math.PI * 2.1 + 0.4) * scale;
		const wv = (34 + 40 * Math.pow(u, 1.3)) * scale;
		const hv = unit * (0.85 + 0.25 * u);
		const show = Math.min(1, Math.max(0, p * (n + 4) - i));
		items.push(<rect key={`v${i}`} x={x + off - wv / 2} y={y} width={wv} height={hv} rx={hv * 0.3} fill="rgba(233,244,255,0.06)" stroke={INK} strokeWidth={w} opacity={show} />);
		y += hv;
		if (i < n - 1) {
			const dh = unit * 0.28 * disc;
			items.push(<rect key={`d${i}`} x={x + off - wv * 0.45} y={y + dh * 0.1} width={wv * 0.9} height={Math.max(1, dh * 0.8)} rx={dh * 0.4} fill={WATER} opacity={show * (0.55 + 0.45 * glow)} style={glow ? {filter: `drop-shadow(0 0 ${8 * glow}px ${WATER})`} : undefined} />);
			y += dh;
		}
	}
	return <g>{items}</g>;
};

/** Cross-section of one disc: fibre rings + watery nucleus; squeeze 0..1 loses water. */
export const Disc: React.FC<{cx: number; cy: number; r: number; squeeze: number; t: number; p?: number; drops?: number}> = ({cx, cy, r, squeeze, t, p = 1, drops = 0}) => {
	const ry = r * (0.42 - 0.12 * squeeze);
	const rings = 7;
	return (
		<g opacity={p}>
			{/* vertebra above and below */}
			<rect x={cx - r * 1.05} y={cy - ry - r * 0.62 - 6} width={r * 2.1} height={r * 0.62} rx={30} fill="rgba(233,244,255,0.07)" stroke={INK} strokeWidth="3.5" />
			<rect x={cx - r * 1.05} y={cy + ry + 6} width={r * 2.1} height={r * 0.62} rx={30} fill="rgba(233,244,255,0.07)" stroke={INK} strokeWidth="3.5" />
			{new Array(rings).fill(0).map((_, i) => {
				const k = 1 - i * 0.075;
				return <ellipse key={i} cx={cx} cy={cy} rx={r * k} ry={ry * k} fill="none" stroke={INK} strokeOpacity={0.25 + 0.5 * (i % 2)} strokeWidth="2.5" strokeDasharray={i % 2 ? '14 8' : undefined} />;
			})}
			<ellipse cx={cx} cy={cy} rx={r * 0.42 * (1 - 0.15 * squeeze)} ry={ry * 0.48} fill={WATER} opacity={0.75 - 0.3 * squeeze} style={{filter: `drop-shadow(0 0 14px ${WATER})`}} />
			{new Array(28).fill(0).map((_, i) => {
				const a = random(`da${i}`) * 6.28, rr = Math.sqrt(random(`dr${i}`)) * 0.36;
				const x = cx + Math.cos(a + t * 0.3) * r * rr + 3 * noise2D('dx', i, t);
				const y = cy + Math.sin(a + t * 0.3) * ry * rr * 1.1;
				return <circle key={i} cx={x} cy={y} r={4} fill="#ffffff" opacity={0.7 * (1 - squeeze * 0.4)} />;
			})}
			{/* water squeezed out */}
			{new Array(16).fill(0).map((_, i) => {
				const side = i % 2 ? 1 : -1;
				const ph = (random(`ds${i}`) + t * 0.5) % 1;
				const x = cx + side * (r * 0.95 + ph * r * 0.55);
				const y = cy + (random(`dy${i}`) - 0.5) * ry * 1.2 + ph * ph * 40;
				return <circle key={`o${i}`} cx={x} cy={y} r={6 * (1 - ph)} fill={WATER} opacity={drops * (1 - ph)} />;
			})}
			{drops > 0 &&
				[-1, 1].map((side) => (
					<g key={side} opacity={drops} stroke={HOT} fill={HOT}>
						<line x1={cx} y1={cy + side * (ry + r * 0.62 + 120)} x2={cx} y2={cy + side * (ry + r * 0.62 + 30)} strokeWidth="6" />
						<path d={`M ${cx} ${cy + side * (ry + r * 0.62 + 14)} l -18 ${side * 26} l 36 0 Z`} stroke="none" />
					</g>
				))}
		</g>
	);
};

/** 24-hour dial. */
export const Clock: React.FC<{cx: number; cy: number; r: number; hours: number; p?: number; mark?: number}> = ({cx, cy, r, hours, p = 1, mark}) => {
	const a = (hours / 24) * Math.PI * 2 - Math.PI / 2;
	const arc = (h0: number, h1: number) => {
		const a0 = (h0 / 24) * Math.PI * 2 - Math.PI / 2, a1 = (h1 / 24) * Math.PI * 2 - Math.PI / 2;
		return `M ${cx} ${cy} L ${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} A ${r} ${r} 0 ${h1 - h0 > 12 ? 1 : 0} 1 ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} Z`;
	};
	return (
		<g opacity={p}>
			<circle cx={cx} cy={cy} r={r} fill="rgba(233,244,255,0.04)" stroke={INK} strokeWidth="3" />
			{mark !== undefined && <path d={arc(0, mark)} fill={HOT} opacity="0.35" />}
			{new Array(24).fill(0).map((_, i) => {
				const b = (i / 24) * Math.PI * 2 - Math.PI / 2;
				const l = i % 6 === 0 ? 26 : 12;
				return <line key={i} x1={cx + Math.cos(b) * (r - l)} y1={cy + Math.sin(b) * (r - l)} x2={cx + Math.cos(b) * r} y2={cy + Math.sin(b) * r} stroke={INK} strokeWidth={i % 6 === 0 ? 4 : 2} />;
			})}
			<line x1={cx} y1={cy} x2={cx + Math.cos(a) * r * 0.82} y2={cy + Math.sin(a) * r * 0.82} stroke={HOT} strokeWidth="6" strokeLinecap="round" />
			<circle cx={cx} cy={cy} r={9} fill={HOT} />
		</g>
	);
};

/** Line drawing of a space station (generic truss + panels + modules). */
export const Station: React.FC<{cx: number; cy: number; s: number; p: number; t: number}> = ({cx, cy, s, p, t}) => (
	<g transform={`translate(${cx},${cy}) scale(${s}) rotate(${-8 + 2 * Math.sin(t * 0.3)})`}>
		<Draw d="M -420 0 L 420 0 M -420 -14 L 420 -14 M -420 14 L 420 14" p={p * 1.3} len={900} w={3} />
		{[-380, -270, 270, 380].map((x, i) => (
			<g key={x}>
				<Draw d={`M ${x - 40} -40 L ${x + 40} -40 L ${x + 40} -300 L ${x - 40} -300 Z M ${x - 40} 40 L ${x + 40} 40 L ${x + 40} 300 L ${x - 40} 300 Z`} p={p * 1.6 - 0.3 - i * 0.1} len={1300} w={2.5} fill="rgba(111,217,255,0.08)" />
				{new Array(8).fill(0).map((_, k) => <line key={k} x1={x - 40} x2={x + 40} y1={-60 - k * 30} y2={-60 - k * 30} stroke={DIM} strokeWidth="1.5" opacity={Math.max(0, p * 2 - 1)} />)}
				{new Array(8).fill(0).map((_, k) => <line key={`b${k}`} x1={x - 40} x2={x + 40} y1={60 + k * 30} y2={60 + k * 30} stroke={DIM} strokeWidth="1.5" opacity={Math.max(0, p * 2 - 1)} />)}
			</g>
		))}
		<Draw d="M -150 -30 L 150 -30 L 150 30 L -150 30 Z M -60 30 L -60 150 L 60 150 L 60 30 M -150 -30 L -210 -30 L -210 30 L -150 30 M 150 -10 L 230 -10 L 230 10 L 150 10" p={p * 1.4 - 0.2} len={2000} w={3} fill="rgba(233,244,255,0.05)" />
	</g>
);

/** Earth limb arc at the bottom. */
export const Limb: React.FC<{p: number; y?: number}> = ({p, y = 2600}) => (
	<g opacity={p}>
		<circle cx={540} cy={y} r={1100} fill="rgba(111,217,255,0.05)" stroke={INK} strokeWidth="3" />
		<circle cx={540} cy={y} r={1130} fill="none" stroke={WATER} strokeOpacity="0.35" strokeWidth="10" />
		{new Array(9).fill(0).map((_, i) => <circle key={i} cx={540} cy={y} r={1100 - i * 60} fill="none" stroke={DIM} strokeWidth="1" strokeDasharray="4 10" />)}
	</g>
);

/** Downward gravity arrows. */
export const Gravity: React.FC<{p: number; t: number; x0?: number; x1?: number; y?: number}> = ({p, t, x0 = 160, x1 = 920, y = 300}) => (
	<g opacity={p} stroke={HOT} fill={HOT}>
		{new Array(5).fill(0).map((_, i) => {
			const x = x0 + ((x1 - x0) * i) / 4;
			const yy = y + ((t * 60 + i * 37) % 60);
			return (
				<g key={i}>
					<line x1={x} y1={yy} x2={x} y2={yy + 70} strokeWidth="5" />
					<path d={`M ${x} ${yy + 92} l -14 -24 l 28 0 Z`} stroke="none" />
				</g>
			);
		})}
	</g>
);

export const fade = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], cl);
