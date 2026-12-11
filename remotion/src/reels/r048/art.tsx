import React, {useMemo} from 'react';
import {random} from 'remotion';
import {noise2D} from '@remotion/noise';

// ---------- palette: deep painted ocean ----------
export const C = {
	deep: '#020b1a', mid: '#06294a', shallow: '#0d4a72', ray: '#9fe6ff',
	bell: '#dff6ff', rim: '#7ce8ff', stomach: '#ff5a3a', tent: '#f4fbff', sand: '#1d2b33', rock: '#0e1a22',
};

/** Painted ocean background: vertical gradient, soft god rays, two depth layers of floating specks. */
export const Ocean: React.FC<{t: number; depth?: number; rays?: number; tint?: string; dim?: number}> = ({t, depth = 0, rays = 1, tint, dim = 0}) => {
	const specks = useMemo(() => new Array(140).fill(0).map((_, i) => ({x: random(`sx${i}`) * 1080, y: random(`sy${i}`) * 1920, r: 0.8 + random(`sr${i}`) ** 3 * 4, z: random(`sz${i}`)})), []);
	const top = depth < 0.5 ? C.shallow : C.mid;
	return (
		<svg width={1080} height={1920} style={{position: 'absolute'}}>
			<defs>
				<linearGradient id="og" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={tint ?? top} />
					<stop offset="0.55" stopColor={C.mid} />
					<stop offset="1" stopColor={C.deep} />
				</linearGradient>
				<linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor={C.ray} stopOpacity="0.32" />
					<stop offset="1" stopColor={C.ray} stopOpacity="0" />
				</linearGradient>
				<filter id="soft"><feGaussianBlur stdDeviation="18" /></filter>
				<filter id="paper">
					<feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="4" />
					<feColorMatrix values="0 0 0 0 0.6  0 0 0 0 0.85  0 0 0 0 1  0 0 0 0.09 0" />
				</filter>
			</defs>
			<rect width="1080" height="1920" fill="url(#og)" />
			<rect width="1080" height="1920" filter="url(#paper)" />
			<g filter="url(#soft)" opacity={rays * (1 - depth * 0.7)}>
				{[0, 1, 2, 3, 4, 5].map((i) => {
					const x = 120 + i * 170 + 60 * noise2D('rx', i, t * 0.15);
					const w = 60 + 50 * (0.5 + 0.5 * noise2D('rw', i, t * 0.2));
					return <polygon key={i} points={`${x},-50 ${x + w},-50 ${x + w * 2.6 + 140},1500 ${x + 140 - w},1500`} fill="url(#ray)" opacity={0.6 + 0.4 * noise2D('ro', i, t * 0.3)} />;
				})}
			</g>
			{specks.map((s, i) => {
				const y = (s.y - t * (8 + 26 * s.z) + 1920 * 4) % 1920;
				const x = s.x + 14 * noise2D('sp', i, t * 0.2);
				return <circle key={i} cx={x} cy={y} r={s.r * (0.6 + s.z)} fill="#cfefff" opacity={(0.08 + 0.35 * s.z) * (1 - dim)} />;
			})}
			{[0, 1, 2, 3, 4, 5, 6].map((i) => {
				const y = (random(`by${i}`) * 1920 - t * 40 + 1920 * 6) % 2100 - 90;
				return <circle key={`bk${i}`} cx={random(`bx${i}`) * 1080 + 40 * noise2D('bk', i, t * 0.2)} cy={y} r={30 + random(`br${i}`) * 50} fill="#bfeaff" opacity={0.05 + 0.05 * random(`bo${i}`)} filter="url(#soft)" />;
			})}
		</svg>
	);
};

/** The jellyfish: translucent pulsing bell, red cross-shaped stomach, ~60 swaying white tentacles. */
export const Jelly: React.FC<{
	t: number; x: number; y: number; s?: number; pulse?: number; torn?: number; starve?: number; age?: number; shrink?: number; glow?: number; tilt?: number; id?: string; tentacles?: number;
}> = ({t, x, y, s = 1, pulse = 1, torn = 0, starve = 0, age = 0, shrink = 0, glow = 1, tilt = 0, id = 'j', tentacles = 64}) => {
	const ph = (t * 1.25 * pulse) % 1;
	const contract = Math.pow(Math.sin(Math.PI * Math.min(ph / 0.35, 1)), 2) * (ph < 0.35 ? 1 : 0); // quick squeeze, slow relax
	const relax = ph >= 0.35 ? Math.sin(Math.PI * (ph - 0.35) / 0.65) * 0.25 : 0;
	const sq = 1 - shrink;
	const w = (150 - contract * 26 + relax * 6) * sq;
	const h = (128 + contract * 18) * sq * (1 - age * 0.18);
	const sat = 1 - age * 0.75;
	const tl = (330 - contract * 40) * sq * (1 - shrink);
	const n = tentacles;
	const rimPts = new Array(n).fill(0).map((_, k) => -w * 0.92 + (2 * w * 0.92 * k) / (n - 1));
	const bell = `M ${-w},0 C ${-w},${-h * 1.32} ${w},${-h * 1.32} ${w},0 ` +
		`Q ${w * 0.8},${16 * sq} ${w * 0.55},${10 * sq} Q ${w * 0.27},${18 * sq} 0,${10 * sq} Q ${-w * 0.27},${18 * sq} ${-w * 0.55},${10 * sq} Q ${-w * 0.8},${16 * sq} ${-w},0 Z`;
	return (
		<g transform={`translate(${x},${y}) rotate(${tilt}) scale(${s})`} style={{filter: `saturate(${sat})`}}>
			<defs>
				<radialGradient id={`${id}b`} cx="0.5" cy="0.35" r="0.75">
					<stop offset="0" stopColor={C.bell} stopOpacity={0.55} />
					<stop offset="0.7" stopColor={C.rim} stopOpacity={0.22} />
					<stop offset="1" stopColor={C.rim} stopOpacity={0.6} />
				</radialGradient>
				<filter id={`${id}g`} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="22" /></filter>
				<filter id={`${id}s`}><feGaussianBlur stdDeviation="1.2" /></filter>
			</defs>
			<ellipse cx="0" cy={-h * 0.45} rx={w * 1.25} ry={h * 1.1} fill={C.rim} opacity={0.22 * glow} filter={`url(#${id}g)`} />
			{rimPts.map((rx, k) => {
				if (torn > 0 && random(`${id}t${k}`) < torn) return null;
				const len = tl * (0.55 + 0.45 * random(`${id}l${k}`));
				const seg = 7;
				let d = `M ${rx},${6 * sq}`;
				for (let i = 1; i <= seg; i++) {
					const f = i / seg;
					const sway = Math.sin(t * 1.6 + k * 0.45 + f * 3.2) * 22 * f * (1 - age * 0.5) + contract * f * rx * 0.25;
					d += ` L ${rx * (1 - f * 0.35) + sway},${6 * sq + len * f}`;
				}
				return <path key={k} d={d} stroke={C.tent} strokeWidth={1.6} strokeOpacity={0.55 * (1 - shrink)} fill="none" strokeLinecap="round" filter={`url(#${id}s)`} />;
			})}
			<path d={bell} fill={`url(#${id}b)`} stroke={C.rim} strokeOpacity={0.9 * glow} strokeWidth={3} />
			<path d={`M ${-w * 0.62},${-h * 0.25} C ${-w * 0.5},${-h * 1.05} ${w * 0.5},${-h * 1.05} ${w * 0.62},${-h * 0.25}`} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={5} fill="none" />
			{[0, 1, 2, 3].map((k) => {
				const a = -Math.PI / 2 + (k - 1.5) * 0.62;
				return <path key={`c${k}`} d={`M 0,${-h * 0.42} Q ${Math.cos(a) * w * 0.5},${-h * 0.42 + Math.sin(a) * h * 0.55} ${Math.cos(a) * w * 0.96},${-2}`} stroke={C.rim} strokeOpacity={0.45} strokeWidth={2.2} fill="none" />;
			})}
			<g transform={`translate(0,${-h * 0.45}) scale(${(1 - starve * 0.55) * sq})`} opacity={1 - starve * 0.6}>
				<defs>
					<radialGradient id={`${id}go`} cx="0.5" cy="0.4" r="0.6">
						<stop offset="0" stopColor="#ffb08a" />
						<stop offset="0.6" stopColor={C.stomach} />
						<stop offset="1" stopColor="#a8241a" />
					</radialGradient>
				</defs>
				{[0, 1, 2, 3].map((k) => (
					<path key={k} transform={`rotate(${k * 90 + 45})`} d="M -10,-10 C -34,-26 -30,-58 -6,-62 C 4,-63 10,-56 8,-46 C 6,-36 -8,-34 -4,-20 Z" fill={`url(#${id}go)`} opacity={0.92} />
				))}
				<circle r={11} fill="#ffc3a6" opacity={0.9} />
				<path d="M 0,8 L 0,46" stroke="#ffd4c0" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" />
			</g>
			{rimPts.filter((_, k) => k % 3 === 0).map((rx, k) => <circle key={`bb${k}`} cx={rx} cy={7 * sq} r={3.2} fill="#ffffff" opacity={0.75 * (1 - shrink)} />)}
			{shrink > 0.5 && <ellipse cx={0} cy={-h * 0.3} rx={w * 0.9} ry={h * 0.75} fill="#e9a07a" opacity={(shrink - 0.5) * 1.6} filter={`url(#${id}s)`} />}
		</g>
	);
};

/** Seabed with layered painted rocks and sand ripples. */
export const Seabed: React.FC<{y: number; t: number}> = ({y, t}) => (
	<svg width={1080} height={1920} style={{position: 'absolute'}}>
		<defs>
			<linearGradient id="sand" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stopColor="#2c4450" />
				<stop offset="1" stopColor="#0b161c" />
			</linearGradient>
		</defs>
		<path d={`M0 ${y} Q 270 ${y - 40} 540 ${y - 10} T 1080 ${y - 20} L1080 1920 L0 1920 Z`} fill="url(#sand)" />
		{[0, 1, 2, 3, 4, 5, 6].map((i) => (
			<path key={i} d={`M ${-40 + i * 170} ${y + 70 + i * 6} q 60 -14 120 0 t 120 0`} stroke="#3f5f6b" strokeOpacity="0.45" strokeWidth="3" fill="none" />
		))}
		<path d={`M -20 ${y + 30} Q 80 ${y - 130} 230 ${y - 60} Q 300 ${y - 20} 330 ${y + 40} Z`} fill={C.rock} />
		<path d={`M 760 ${y + 40} Q 850 ${y - 170} 1010 ${y - 90} Q 1100 ${y - 40} 1100 ${y + 60} Z`} fill={C.rock} />
		<path d={`M 800 ${y - 60} Q 880 ${y - 150} 980 ${y - 95}`} stroke="#5d8a95" strokeOpacity="0.25" strokeWidth="6" fill="none" />
		{[0, 1, 2, 3, 4].map((i) => (
			<path key={`w${i}`} d={`M ${60 + i * 50} ${y - 20} q ${10 * Math.sin(t + i)} -60 ${-6} -${120 + i * 14}`} stroke="#2f6b54" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.8" />
		))}
	</svg>
);

/** Polyp colony: a stalk that grows and branches, each tip a small tentacled head that can bud medusae. */
export const Polyp: React.FC<{x: number; y: number; grow: number; t: number; heads?: number}> = ({x, y, grow, t, heads = 4}) => {
	const stalkH = 420 * grow;
	const branches = new Array(heads).fill(0).map((_, i) => ({at: 0.35 + i * 0.16, dir: i % 2 ? 1 : -1, len: 120 + 40 * (i % 3)}));
	const head = (hx: number, hy: number, k: number, sc: number) => (
		<g key={k} transform={`translate(${hx},${hy}) scale(${sc})`}>
			<ellipse cx="0" cy="0" rx="20" ry="30" fill="#ffb59a" opacity="0.95" />
			{new Array(12).fill(0).map((_, j) => {
				const a = -Math.PI + (j / 11) * Math.PI;
				const s = Math.sin(t * 2 + j + k) * 6;
				return <path key={j} d={`M ${Math.cos(a) * 14},${-18} q ${Math.cos(a) * 30 + s},${Math.sin(a) * 30} ${Math.cos(a) * 44},${Math.sin(a) * 50 - 10}`} stroke="#ffe4d6" strokeWidth="3" fill="none" strokeLinecap="round" />;
			})}
			<circle r="9" fill={C.stomach} />
		</g>
	);
	return (
		<g transform={`translate(${x},${y})`}>
			<path d={`M 0 0 C 10 ${-stalkH * 0.3} -12 ${-stalkH * 0.6} 0 ${-stalkH}`} stroke="#d9c4b4" strokeWidth="11" fill="none" strokeLinecap="round" />
			{branches.map((b, i) => {
				const g = Math.max(0, Math.min(1, (grow - b.at) / 0.25));
				if (g <= 0) return null;
				const by = -stalkH * b.at / grow * Math.min(1, grow);
				const ex = b.dir * b.len * g, ey = by - 90 * g;
				return (
					<g key={i}>
						<path d={`M 0 ${by} Q ${ex * 0.5} ${by - 10} ${ex} ${ey}`} stroke="#d9c4b4" strokeWidth="8" fill="none" strokeLinecap="round" />
						{g > 0.6 && head(ex, ey - 26, i, (g - 0.6) / 0.4)}
					</g>
				);
			})}
			{grow > 0.85 && head(0, -stalkH - 26, 99, (grow - 0.85) / 0.15)}
		</g>
	);
};

/** A field of cells for the transdifferentiation shot; `p` morphs type A (long, magenta) into type B (round, cyan). */
export const Cells: React.FC<{p: number; t: number; grey?: boolean}> = ({p, t, grey}) => {
	const cells = useMemo(() => new Array(28).fill(0).map((_, i) => ({x: 120 + (i % 5) * 210 + (Math.floor(i / 5) % 2) * 100, y: 560 + Math.floor(i / 5) * 175, r: random(`c${i}`)})), []);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute'}}>
			<defs>
				<radialGradient id="cellA"><stop offset="0" stopColor={grey ? '#9aa3ad' : '#ff8fc8'} /><stop offset="1" stopColor={grey ? '#5d6670' : '#b03a7a'} /></radialGradient>
				<radialGradient id="cellB"><stop offset="0" stopColor="#9ff6ff" /><stop offset="1" stopColor="#1a8fb5" /></radialGradient>
				<filter id="cellsoft"><feGaussianBlur stdDeviation="2" /></filter>
				<filter id="cellbg"><feGaussianBlur stdDeviation="14" /></filter>
			</defs>
			<g filter="url(#cellbg)" opacity="0.35">
				{cells.map((c, i) => <ellipse key={i} cx={(c.x + 520) % 1180 - 50} cy={c.y - 90} rx={70} ry={36} fill={grey ? '#59616a' : p > 0.5 ? '#1a8fb5' : '#b03a7a'} />)}
			</g>
			{cells.map((c, i) => {
				const local = Math.max(0, Math.min(1, p * 1.6 - c.r * 0.6));
				const rx = (92 - local * 34) * (0.85 + 0.3 * c.r), ry = (40 + local * 22) * (0.85 + 0.3 * c.r);
				const wob = 3 * Math.sin(t * 2 + i);
				const pts = new Array(18).fill(0).map((_, k) => {
					const a = (k / 18) * Math.PI * 2;
					const n = 1 + 0.08 * noise2D(`cn${i}`, Math.cos(a) * 1.3, Math.sin(a) * 1.3 + t * 0.4);
					return [Math.cos(a) * rx * n, Math.sin(a) * ry * n];
				});
				const d = 'M' + pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' L') + ' Z';
				return (
					<g key={i} transform={`translate(${c.x},${c.y + wob}) rotate(${(c.r - 0.5) * 50 * (1 - local)})`}>
						<path d={d} fill="url(#cellA)" opacity={1 - local} stroke={grey ? '#c8ced6' : '#ffc4e4'} strokeOpacity={0.5 * (1 - local)} strokeWidth="2.5" />
						<path d={d} fill="url(#cellB)" opacity={local} stroke="#d4fbff" strokeOpacity={0.6 * local} strokeWidth="2.5" />
						<ellipse rx={rx * 0.26} ry={ry * 0.4} fill={grey ? '#3c444c' : '#3a1d56'} opacity="0.85" />
						<ellipse cx={-rx * 0.35} cy={-ry * 0.42} rx={rx * 0.32} ry={ry * 0.16} fill="#ffffff" opacity="0.28" />
					</g>
				);
			})}
		</svg>
	);
};

/** A fish silhouette crossing with its mouth opening and snapping shut. */
export const Fish: React.FC<{x: number; y: number; s: number; mouth: number}> = ({x, y, s, mouth}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d={`M 0 0 C 120 -150 420 -150 520 -20 L 640 -110 L 620 0 L 640 110 L 520 20 C 420 150 120 150 0 ${18 + mouth * 40} L 70 0 Z`} fill="#071723" stroke="#5fb6d6" strokeOpacity="0.55" strokeWidth="4" />
		<path d="M 60 -70 C 180 -140 400 -130 500 -40" stroke="#9fe6ff" strokeOpacity="0.35" strokeWidth="6" fill="none" />
		<path d={`M 0 0 L ${90 + mouth * 20} ${-8 - mouth * 50} L ${90 + mouth * 20} ${8 + mouth * 50} Z`} fill="#000" />
		<circle cx="110" cy="-40" r="14" fill="#cfe8f2" opacity="0.8" />
		<path d="M 200 -60 Q 260 0 200 60" stroke="#123245" strokeWidth="6" fill="none" />
	</g>
);
