import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {noise2D} from '@remotion/noise';
import {ReelShell2D, type Shot2D} from '../../lib/ReelShell2D';
import {Title, Readout} from '../../lib/type';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Paper, Draw, DimV, Figure, Spine, Disc, Clock, Station, Limb, Gravity, INK, DIM, HOT, WATER} from './bp';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});
const Svg: React.FC<{children: React.ReactNode}> = ({children}) => <svg width={1080} height={1920} style={{position: 'absolute'}}>{children}</svg>;
/** Slow push on a drawing, around a focus point. */
const Push: React.FC<{lt: number; d: number; from?: number; to?: number; fx?: number; fy?: number; children: React.ReactNode}> = ({lt, d, from = 1, to = 1.06, fx = 540, fy = 900, children}) => {
	const s = from + (to - from) * sm(0, Math.max(d, 0.5), lt);
	const jx = 3 * noise2D('px', lt * 0.4, 0), jy = 3 * noise2D('py', 0, lt * 0.4);
	return <AbsoluteFill style={{transform: `translate(${jx}px,${jy}px) scale(${s})`, transformOrigin: `${fx}px ${fy}px`}}>{children}</AbsoluteFill>;
};

/** Magnifier on the top of the head: shows the 2 cm that the full figure can't. */
const Mag: React.FC<{q: number; p: number; x?: number; y?: number; headY: number}> = ({q, p, x = 880, y = 800, headY}) => {
	const R = 150, gap = 96 * q;
	return (
		<g opacity={p}>
			<line x1={590} y1={headY} x2={x - R * 0.7} y2={y - R * 0.7} stroke={DIM} strokeWidth="2" strokeDasharray="6 6" />
			<circle cx={x} cy={y} r={R} fill="#0a3566" stroke={INK} strokeWidth="4" />
			<clipPath id="magc"><circle cx={x} cy={y} r={R - 3} /></clipPath>
			<g clipPath="url(#magc)">
				<path d={`M ${x - 230} ${y - 40 + 160} C ${x - 150} ${y - 40 - 10} ${x + 150} ${y - 40 - 10} ${x + 230} ${y - 40 + 160}`} fill="none" stroke={DIM} strokeWidth="5" strokeDasharray="12 10" />
				<path d={`M ${x - 230} ${y - 40 + gap + 160} C ${x - 150} ${y - 40 + gap - 10} ${x + 150} ${y - 40 + gap - 10} ${x + 230} ${y - 40 + gap + 160}`} fill="none" stroke={INK} strokeWidth="6" />
			</g>
			<DimV x={x + 110} y1={y - 40 + 30} y2={y - 40 + 30 + gap} label="" p={q} color={HOT} />
			<text x={x} y={y + R + 56} fontFamily="JetBrains Mono" fontWeight="800" fontSize="46" fill={HOT} textAnchor="middle" opacity={q}>−2 cm</text>
			<text x={x - R + 10} y={y - R - 14} fontFamily="JetBrains Mono" fontSize="22" fill={DIM}>DETAIL A · 8:1</text>
		</g>
	);
};

const ANCHORS = ['Not from your legs', 'Your spine', 'Between its bones', 'mostly water', 'Stand up', 'so over half', 'Lie down', 'You wake', 'Every day', 'Now take gravity', 'On the space station', 'NASA astronaut', 'Then they come home', 'And gravity'];

export const Height023: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aLegs, aSpine, aBones, aWater, aStand, aHalf, aLie, aWake, aDay, aGrav, aISS, aNasa, aHome, aBack] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const BASE = 1560, H = 1000; // figure feet / height in px
	const shots: Shot2D[] = [
		// morning vs bedtime outlines with a dimension line
		{start: 0, end: aLegs, render: (lt, d) => {
			const p = sm(0, 1.0, lt), q = sm(0.7, 1.8, lt);
			return (
				<Push lt={lt} d={d} from={1.0} to={1.05}>
					<Paper t={lt} />
					<Svg>
						<Figure cx={540} base={BASE} h={H} p={p} stroke={DIM} dash="10 10" />
						<Figure cx={540} base={BASE} h={H - 12 * q} p={p} />
						<line x1={120} x2={960} y1={BASE} y2={BASE} stroke={INK} strokeWidth="3" />
						<Mag q={q} p={sm(0.4, 0.9, lt)} headY={BASE - H + 10} />
						<text x={200} y={BASE - H - 20} fontFamily="JetBrains Mono" fontSize="24" fill={DIM} opacity={p}>07:00</text>
						<text x={200} y={BASE - H + 30} fontFamily="JetBrains Mono" fontSize="24" fill={INK} opacity={q}>23:00</text>
					</Svg>
				</Push>
			);
		}},
		// not the legs
		{start: aLegs, end: aSpine, render: (lt, d) => {
			const x = sm(0.15, 0.5, lt);
			return (
				<Push lt={lt} d={d} from={1.25} to={1.32} fy={1250}>
					<Paper t={lt + 3} />
					<Svg>
						<Figure cx={540} base={BASE} h={H} legs={HOT} />
						<g stroke="#ff6b5a" strokeWidth="14" strokeLinecap="round" opacity={x}>
							<line x1={400} y1={1180} x2={400 + 280 * x} y2={1180 + 320 * x} />
							<line x1={680} y1={1180} x2={680 - 280 * x} y2={1180 + 320 * x} />
						</g>
					</Svg>
				</Push>
			);
		}},
		// it's the spine
		{start: aSpine, end: aBones, render: (lt, d) => (
			<Push lt={lt} d={d} from={1.1} to={1.5} fy={800}>
				<Paper t={lt + 5} />
				<Svg>
					<Figure cx={540} base={BASE} h={H} stroke={DIM} spine={sm(0, d * 0.8, lt)} t={lt} />
				</Svg>
			</Push>
		)},
		// 23 discs, counted
		{start: aBones, end: aWater, render: (lt, d) => {
			const c = Math.min(23, Math.floor(interpolate(lt, [0.2, d - 0.3], [0, 23], cl)));
			return (
				<Push lt={lt} d={d} from={1.0} to={1.08} fy={960}>
					<Paper t={lt + 7} />
					<Svg>
						<Spine x={470} top={260} bottom={1640} p={1} disc={1.1} w={3} glow={sm(0, d, lt)} />
						<text x={760} y={980} fontFamily="JetBrains Mono" fontWeight="800" fontSize="230" fill={WATER} textAnchor="middle" style={{filter: `drop-shadow(0 0 18px ${WATER})`}}>{c}</text>
						<text x={760} y={1060} fontFamily="JetBrains Mono" fontSize="38" fill={INK} textAnchor="middle">DISCS</text>
					</Svg>
				</Push>
			);
		}},
		// mostly water: disc cross-section
		{start: aWater, end: aStand, render: (lt, d) => (
			<Push lt={lt} d={d} from={0.92} to={1.0} fy={960}>
				<Paper t={lt + 9} />
				<Svg>
					<Disc cx={540} cy={960} r={380} squeeze={0} t={lt} p={sm(0, 0.5, lt)} />
					<line x1={540} y1={960} x2={820} y2={1260} stroke={INK} strokeWidth="2" opacity={sm(0.4, 0.8, lt)} />
					<text x={830} y={1290} fontFamily="JetBrains Mono" fontSize="30" fill={INK} opacity={sm(0.4, 0.8, lt)}>NUCLEUS · MOSTLY H₂O</text>
				</Svg>
			</Push>
		)},
		// stand up: weight squeezes the water out
		{start: aStand, end: aHalf, render: (lt, d) => {
			const sq = sm(0.2, d, lt);
			return (
				<Push lt={lt} d={d} from={1.0} to={1.06} fy={960}>
					<Paper t={lt + 11} />
					<Svg>
						<Disc cx={540} cy={960} r={380} squeeze={sq} t={lt} drops={sm(0.1, 0.6, lt)} />
						<text x={540} y={560} fontFamily="JetBrains Mono" fontWeight="700" fontSize="34" fill={HOT} textAnchor="middle" opacity={sm(0, 0.5, lt)}>BODY WEIGHT</text>
					</Svg>
				</Push>
			);
		}},
		// first hour: over half the loss
		{start: aHalf, end: aLie, render: (lt, d) => {
			const hrs = interpolate(lt, [0.2, d - 0.2], [0, 16], cl);
			const loss = (h: number) => 1 - Math.exp(-h / 1.1);
			const pts = new Array(65).fill(0).map((_, i) => {
				const h = (i / 64) * hrs;
				return `${i ? 'L' : 'M'} ${200 + (h / 16) * 700} ${1680 - loss(h) * 360}`;
			}).join(' ');
			return (
				<Push lt={lt} d={d} from={1.0} to={1.03}>
					<Paper t={lt + 13} />
					<Svg>
						<Clock cx={540} cy={720} r={210} hours={7 + hrs} mark={undefined} p={sm(0, 0.4, lt)} />
						<g opacity={sm(0, 0.4, lt)}>
							<line x1={200} y1={1300} x2={200} y2={1680} stroke={INK} strokeWidth="2.5" />
							<line x1={200} y1={1680} x2={920} y2={1680} stroke={INK} strokeWidth="2.5" />
							<text x={200} y={1280} fontFamily="JetBrains Mono" fontSize="24" fill={DIM}>HEIGHT LOST</text>
							<text x={920} y={1715} fontFamily="JetBrains Mono" fontSize="24" fill={DIM} textAnchor="end">HOURS UP</text>
							<rect x={200} y={1300} width={(1 / 16) * 700} height={380} fill={HOT} opacity={0.18} />
							<text x={200 + 22} y={1660} fontFamily="JetBrains Mono" fontSize="22" fill={HOT}>1h</text>
						</g>
						<path d={pts} fill="none" stroke={WATER} strokeWidth="6" style={{filter: `drop-shadow(0 0 8px ${WATER})`}} />
					</Svg>
				</Push>
			);
		}},
		// lie down: discs soak it back up
		{start: aLie, end: aWake, render: (lt, d) => {
			const r = sm(0, 0.8, lt);
			return (
				<Push lt={lt} d={d} from={1.0} to={1.05}>
					<Paper t={lt + 15} />
					<Svg>
						<Figure cx={140 + 800 * r * 0 + 900 * r} base={1100} h={760} rot={-90 * r} stroke={DIM} spine={1} t={lt} />
						<line x1={100} x2={980} y1={1110} y2={1110} stroke={INK} strokeWidth="3" opacity={r} />
						<Disc cx={540} cy={1450} r={190} squeeze={1 - sm(0.3, d, lt)} t={lt} p={sm(0.3, 0.7, lt)} />
					</Svg>
				</Push>
			);
		}},
		// wake at your tallest
		{start: aWake, end: aDay, render: (lt, d) => (
			<Push lt={lt} d={d} from={1.03} to={1.0}>
				<Paper t={lt + 17} />
				<Svg>
					<Figure cx={540} base={BASE} h={H} />
					<line x1={120} x2={960} y1={BASE} y2={BASE} stroke={INK} strokeWidth="3" />
					<DimV x={850} y1={BASE - H} y2={BASE} label="MAX" p={sm(0.1, 0.6, lt)} color={HOT} size={40} />
				</Svg>
			</Push>
		)},
		// every day: a sawtooth across a week
		{start: aDay, end: aGrav, render: (lt, d) => {
			const p = sm(0, d, lt);
			const pts = new Array(200).fill(0).map((_, i) => {
				const u = (i / 199) * 7 * p;
				const ph = u % 1;
				const y = ph < 0.66 ? 1 - Math.exp(-ph * 9) : Math.exp(-(ph - 0.66) * 12) * (1 - Math.exp(-6));
				return `${i ? 'L' : 'M'} ${130 + (u / 7) * 820} ${780 + y * 300}`;
			}).join(' ');
			return (
				<Push lt={lt} d={d} from={1.0} to={1.04}>
					<Paper t={lt + 19} />
					<Svg>
						{new Array(7).fill(0).map((_, i) => <text key={i} x={130 + (i + 0.5) * 117} y={1170} fontFamily="JetBrains Mono" fontSize="26" fill={DIM} textAnchor="middle">{'MTWTFSS'[i]}</text>)}
						<line x1={130} x2={950} y1={1130} y2={1130} stroke={INK} strokeWidth="2" />
						<path d={pts} fill="none" stroke={WATER} strokeWidth="6" style={{filter: `drop-shadow(0 0 8px ${WATER})`}} />
					</Svg>
				</Push>
			);
		}},
		// take gravity away
		{start: aGrav, end: aISS, render: (lt, d) => (
			<Push lt={lt} d={d} from={1.0} to={0.94}>
				<Paper t={lt + 21} />
				<Svg>
					<Gravity p={1 - sm(0.3, d, lt)} t={lt} y={420} />
					<Figure cx={540} base={BASE - 60 * sm(0.3, d, lt)} h={H} />
					<Limb p={sm(0.2, d, lt)} />
				</Svg>
			</Push>
		)},
		// the space station: astronauts up to 3% taller
		{start: aISS, end: aNasa, render: (lt, d) => {
			const g = sm(d * 0.45, d, lt);
			return (
				<Push lt={lt} d={d} from={1.0} to={1.05}>
					<Paper t={lt + 23} />
					<Svg>
						<Limb p={1} y={2700} />
						<Station cx={540} cy={700} s={0.85} p={sm(0, d * 0.5, lt)} t={lt} />
						<Figure cx={540} base={1560 - 20 * Math.sin(lt)} h={620 * (1 + 0.03 * g)} rot={8 * Math.sin(lt * 0.5)} spine={1} t={lt} />
						<DimV x={860} y1={1560 - 620} y2={1560 - 620 * (1 + 0.03 * g) - 1} label="+3%" p={g} color={HOT} size={40} />
					</Svg>
				</Push>
			);
		}},
		// Kate Rubins: 171 -> 174 (generic outline, name only)
		{start: aNasa, end: aHome, render: (lt, d) => {
			const g = sm(d * 0.35, d * 0.85, lt);
			const px = 5.4; // px per cm (174 cm -> ~940 px)
			const h = (171 + 3 * g) * px;
			return (
				<Push lt={lt} d={d} from={1.0} to={1.04} fy={1000}>
					<Paper t={lt + 25} />
					<Svg>
						{/* ruler */}
						<g>
							{new Array(41).fill(0).map((_, i) => {
								const cm = 140 + i;
								const y = 1640 - cm * px;
								return <line key={i} x1={150} x2={cm % 5 === 0 ? 205 : 180} y1={y} y2={y} stroke={INK} strokeWidth={cm % 5 === 0 ? 3 : 1.5} opacity={0.8} />;
							})}
							{[150, 160, 170, 180].map((cm) => <text key={cm} x={215} y={1640 - cm * px + 11} fontFamily="JetBrains Mono" fontSize="32" fill={INK}>{cm}</text>)}
						</g>
						<Figure cx={560} base={1640} h={h} />
						<line x1={300} x2={900} y1={1640 - 171 * px} y2={1640 - 171 * px} stroke={DIM} strokeWidth="2" strokeDasharray="8 8" />
						<line x1={300} x2={900} y1={1640 - h} y2={1640 - h} stroke={HOT} strokeWidth="3" opacity={g} />
					</Svg>
				</Push>
			);
		}},
		// back home: capsule under parachute
		{start: aHome, end: aBack, render: (lt, d) => {
			const y = interpolate(lt, [0, d], [300, 900], cl);
			return (
				<Push lt={lt} d={d} from={1.0} to={1.05}>
					<Paper t={lt + 27} />
					<Svg>
						<Limb p={1} y={2350 - 300 * sm(0, d, lt)} />
						<g transform={`translate(540,${y}) rotate(${4 * Math.sin(lt * 1.3)})`}>
							<Draw d="M -260 -180 C -200 -420 200 -420 260 -180 C 180 -220 90 -230 0 -230 C -90 -230 -180 -220 -260 -180 Z" p={sm(0, 0.6, lt)} len={1600} w={3} fill="rgba(255,207,90,0.08)" />
							{[-260, -130, 0, 130, 260].map((x) => <line key={x} x1={x} y1={-190} x2={x * 0.15} y2={80} stroke={DIM} strokeWidth="2" opacity={sm(0.3, 0.7, lt)} />)}
							<Draw d="M -70 80 L 70 80 L 110 200 L -110 200 Z" p={sm(0.2, 0.7, lt)} len={700} w={3.5} fill="rgba(233,244,255,0.08)" />
						</g>
					</Svg>
				</Push>
			);
		}},
		// gravity squeezes them back down, like you tonight
		{start: aBack, end: end + 3, render: (lt, d) => {
			const q = sm(0.2, Math.min(d, 3), lt);
			return (
				<Push lt={lt} d={d} from={1.04} to={1.0}>
					<Paper t={lt + 29} />
					<Svg>
						<Gravity p={1} t={lt} y={420} x0={150} x1={330} />
						<Figure cx={540} base={BASE} h={H} stroke={DIM} dash="10 10" />
						<Figure cx={540} base={BASE} h={H - 12 * q} />
						<line x1={120} x2={960} y1={BASE} y2={BASE} stroke={INK} strokeWidth="3" />
						<Mag q={q} p={sm(0, 0.5, lt)} headY={BASE - H + 10} />
					</Svg>
				</Push>
			);
		}},
	];
	return (
		<ReelShell2D
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			leaks={[{at: aGrav, hue: 200, seed: 4, strength: 0.3}, {at: aBack, hue: 40, seed: 7, strength: 0.3}]}
			sfx={[aLegs, aSpine, aBones, aWater, aStand, aLie, aDay, aGrav, aISS, aHome, aBack].map((a) => ({at: a - 0.2, src: 'sfx/computerNoise_001.wav', volume: 0.1}))}
			music={{src: 'assets/music_space_fighter_loop.mp3', bed: 0.38}}
			background="#0a3566"
			overlays={
				<>
					<Title kicker="BY BEDTIME" text="Up to 2 cm, gone" at={0} until={aLegs} accent={HOT} />
					<Title kicker="NOT FROM HERE" text="Not your legs" at={aLegs} until={aSpine} accent="#ff8a7a" />
					<Title kicker="THE CULPRIT" text="Your spine" at={aSpine} until={aBones} accent={WATER} />
					<Title kicker="BETWEEN THE BONES" text="23 discs" at={aBones} until={aWater} accent={WATER} />
					<Title kicker="INSIDE EACH DISC" text="Mostly water" at={aWater} until={aStand} accent={WATER} />
					<Title kicker="STANDING UP" text="Squeezed out" at={aStand} until={aHalf} accent={HOT} />
					<Title kicker="FIRST HOUR OUT OF BED" text="Over half the loss" at={aHalf} until={aLie} accent={HOT} />
					<Title kicker="LYING DOWN" text="Soaked back up" at={aLie} until={aWake} accent={WATER} />
					<Title kicker="EVERY MORNING" text="Tallest at dawn" at={aWake} until={aGrav} accent={HOT} />
					<Title kicker="NOW REMOVE" text="Gravity" at={aGrav} until={aISS} accent={WATER} />
					<Title kicker="IN ORBIT" text="Up to 3% taller" at={aISS} until={aNasa} accent={HOT} />
					<Title kicker="NASA ASTRONAUT KATE RUBINS" text="171 → 174 cm" at={aNasa} until={aHome} accent={HOT} />
					<Readout label="BEFORE FLIGHT" value="171 cm" at={aNasa + 0.6} until={aNasa + (aHome - aNasa) * 0.5} color={INK} top={1440} />
					<Readout label="IN ORBIT" value="174 cm" at={aNasa + (aHome - aNasa) * 0.6} until={aHome} color={HOT} top={1440} />
					<Title kicker="BACK ON EARTH" text="Squeezed back down" at={aHome} until={end} accent={HOT} />
				</>
			}
		/>
	);
};
