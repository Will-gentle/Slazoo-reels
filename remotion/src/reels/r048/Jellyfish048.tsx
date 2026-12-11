import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {noise2D} from '@remotion/noise';
import {ReelShell2D, type Shot2D} from '../../lib/ReelShell2D';
import {Title, Readout} from '../../lib/type';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Ocean, Jelly, Seabed, Polyp, Cells, Fish, C} from './art';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});

/** Camera for flat art: slow push + drift, applied to a layer. */
const Cam: React.FC<{lt: number; d: number; from?: number; to?: number; dx?: number; dy?: number; children: React.ReactNode}> = ({lt, d, from = 1, to = 1.08, dx = 0, dy = 0, children}) => {
	const p = sm(0, Math.max(d, 0.5), lt);
	const s = from + (to - from) * p;
	const x = dx * p + 6 * noise2D('cx', lt * 0.3, 0), y = dy * p + 6 * noise2D('cy', 0, lt * 0.3);
	return <AbsoluteFill style={{transform: `translate(${x}px,${y}px) scale(${s})`, transformOrigin: '50% 45%'}}>{children}</AbsoluteFill>;
};
const Svg: React.FC<{children: React.ReactNode}> = ({children}) => <svg width={1080} height={1920} style={{position: 'absolute'}}>{children}</svg>;

const ANCHORS = ['Its name', 'Hurt it', 'Starve it', 'Let it get', "It doesn't die", 'It sinks', 'shrinks into', 'later that', 'Then it grows', 'Over and over', 'Biologists', 'one kind', 'Your cells', 'So why', "They're lunch", 'Most get', "It can't die"];

export const Jellyfish048: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aName, aHurt, aStarve, aOld, aNoDie, aSink, aShrink, aLater, aGrow, aOver, aBio, aKind, aYours, aWhy, aLunch, aMost, aEnd] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const hero = (lt: number, d: number, s = 1.6, glow = 1) => (
		<Cam lt={lt} d={d} from={1.02} to={1.1}>
			<Ocean t={lt + 3} />
			<Svg><Jelly id="h" t={lt} x={540} y={900 - 40 * Math.sin(lt * 0.8)} s={s} glow={glow} /></Svg>
			<Svg>{[0, 1, 2].map((i) => <Jelly key={i} id={`bg${i}`} t={lt + i} x={180 + i * 360} y={1500 + i * 60 - lt * 12} s={0.28} glow={0.4} tentacles={24} />)}</Svg>
		</Cam>
	);
	const shots: Shot2D[] = [
		{start: 0, end: aName, render: (lt, d) => hero(lt, d)},
		// name + scale: the jelly sitting on a fingernail
		{start: aName, end: aHurt, render: (lt, d) => {
			const p = sm(0, 0.9, lt);
			return (
				<Cam lt={lt} d={d} from={1.25} to={1.12} dy={120}>
					<Ocean t={lt + 5} rays={0.7} />
					<Svg>
						<defs>
							<linearGradient id="skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c98b6b" /><stop offset="0.5" stopColor="#e7b394" /><stop offset="1" stopColor="#b4785a" /></linearGradient>
							<linearGradient id="nail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6d8cf" /><stop offset="1" stopColor="#e2b3a6" /></linearGradient>
						</defs>
						<radialGradient id="skinsh" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#ffffff" stopOpacity="0.18" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></radialGradient>
						<path d="M 330 1920 L 330 1080 Q 330 860 540 860 Q 750 860 750 1080 L 750 1920 Z" fill="url(#skin)" />
						<path d="M 330 1920 L 330 1080 Q 330 860 540 860 Q 750 860 750 1080 L 750 1920 Z" fill="url(#skinsh)" />
						<path d="M 380 1330 Q 540 1360 700 1330" stroke="#9c6449" strokeOpacity="0.5" strokeWidth="4" fill="none" />
						<path d="M 400 1110 Q 400 935 540 935 Q 680 935 680 1110 Q 680 1180 540 1185 Q 400 1180 400 1110 Z" fill="url(#nail)" opacity="0.95" />
						<path d="M 420 1080 Q 540 1050 660 1080" stroke="#fff" strokeOpacity="0.4" strokeWidth="5" fill="none" />
						<Jelly id="n" t={lt} x={540} y={1075} s={0.55 * (0.6 + 0.4 * p)} tentacles={40} />
						<g opacity={p}>
							<line x1="455" y1="905" x2="625" y2="905" stroke={C.ray} strokeWidth="3" />
							<line x1="455" y1="890" x2="455" y2="920" stroke={C.ray} strokeWidth="3" />
							<line x1="625" y1="890" x2="625" y2="920" stroke={C.ray} strokeWidth="3" />
						</g>
					</Svg>
					<div style={{position: 'absolute', top: 830, left: 0, width: 1080, textAlign: 'center', fontFamily: 'JetBrains Mono', fontWeight: 800, fontSize: 44, color: '#ffffff', opacity: p, textShadow: '0 0 18px rgba(0,0,0,0.8)'}}>≈ 4.5 mm</div>
				</Cam>
			);
		}},
		// hurt / starve / old: three quick tableaux
		...([[aHurt, aStarve, 'hurt'], [aStarve, aOld, 'starve'], [aOld, aNoDie, 'old']] as const).map(([a, b, k]) => ({start: a, end: b, render: (lt: number, d: number) => (
			<Cam lt={lt} d={d} from={1.12} to={1.18} dx={k === 'starve' ? -30 : 30}>
				<Ocean t={lt + 8} dim={k === 'starve' ? 0.6 : 0} tint={k === 'old' ? '#2a3640' : undefined} />
				<Svg>
					<Jelly id={k} t={lt} x={540} y={960} s={1.5} torn={k === 'hurt' ? 0.55 : 0} starve={k === 'starve' ? sm(0, 0.6, lt) : 0} age={k === 'old' ? sm(0, 0.6, lt) : 0} pulse={k === 'old' ? 0.5 : 1} glow={k === 'hurt' ? 0.6 : 0.8} />
					{k === 'hurt' && <path d="M 400 760 L 700 1040" stroke="#ff4d3a" strokeWidth={10 * (1 - sm(0.1, 0.5, lt))} strokeLinecap="round" opacity={0.9} />}
				</Svg>
			</Cam>
		)} as Shot2D)),
		// it doesn't die: hold, glow brightens
		{start: aNoDie, end: aSink, render: (lt, d) => hero(lt + 2, d, 1.7, 1 + 0.8 * sm(0, 0.6, lt))},
		// sinks to the seabed (camera tilts down with it)
		{start: aSink, end: aShrink, render: (lt, d) => {
			const p = sm(0, d, lt);
			return (
				<Cam lt={lt} d={d} from={1.04} to={1.1}>
					<Ocean t={lt + 12} depth={0.3 + 0.7 * p} rays={1 - 0.6 * p} />
					<div style={{position: 'absolute', top: 0, left: 0, transform: `translateY(${560 * (1 - p)}px)`}}><Seabed y={1480} t={lt} /></div>
					<Svg><Jelly id="sink" t={lt} x={540} y={700 + 720 * p} s={1.2 - 0.35 * p} pulse={0.4} age={0.4} tilt={-12 * p} /></Svg>
				</Cam>
			);
		}},
		// shrinks into a blob
		{start: aShrink, end: aLater, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.25} to={1.4} dy={-40}>
				<Ocean t={lt + 14} depth={1} />
				<Seabed y={1300} t={lt} />
				<Svg><Jelly id="blob" t={lt} x={540} y={1250} s={1.0} shrink={sm(0, d * 0.9, lt)} pulse={0.3} age={0.5} /></Svg>
			</Cam>
		)},
		// 24-36 hours: time-lapse light cycles while the polyp grows
		{start: aLater, end: aGrow, render: (lt, d) => {
			const p = sm(0.2, d, lt);
			const hours = Math.round(interpolate(lt, [0.1, d - 0.2], [0, 36], cl));
			const flicker = 0.35 + 0.35 * Math.sin(lt * 9);
			return (
				<Cam lt={lt} d={d} from={1.05} to={1.12}>
					<Ocean t={lt * 6 + 20} depth={0.8} rays={flicker} />
					<Seabed y={1400} t={lt * 4} />
					<Svg><Polyp x={540} y={1400} grow={p} t={lt * 3} heads={4} /></Svg>
					<Readout label="TIME-LAPSE" value={`${hours} h`} at={aLater + 0.15} until={aGrow} color="#ffd2b8" top={1030} />
				</Cam>
			);
		}},
		// grows up again: medusae bud off the polyp and drift up
		{start: aGrow, end: aOver, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.1} to={1.0} dy={30}>
				<Ocean t={lt + 30} depth={0.6} />
				<Seabed y={1500} t={lt} />
				<Svg>
					<Polyp x={540} y={1500} grow={1} t={lt * 2} heads={4} />
					{[0, 1, 2].map((i) => {
						const q = sm(0.1 + i * 0.25, d + 0.4, lt);
						return <Jelly key={i} id={`bud${i}`} t={lt + i} x={420 + i * 120 + 60 * Math.sin(lt + i)} y={1140 - 700 * q} s={0.12 + 0.5 * q} tentacles={30} />;
					})}
				</Svg>
			</Cam>
		)},
		// over and over: the life cycle as a turning wheel
		{start: aOver, end: aBio, render: (lt, d) => {
			const rot = interpolate(lt, [0, d], [0, 240], cl);
			const R = 300;
			return (
				<Cam lt={lt} d={d} from={0.95} to={1.03}>
					<Ocean t={lt + 40} depth={0.4} />
					<Svg>
						<g transform={`translate(540,960) rotate(${rot})`}>
							<circle r={R} fill="none" stroke={C.ray} strokeOpacity="0.5" strokeWidth="4" strokeDasharray="18 16" />
							{[0, 120, 240].map((a, i) => (
								<g key={a} transform={`rotate(${a}) translate(0,${-R}) rotate(${-a - rot})`}>
									{i === 0 && <Jelly id="cy0" t={lt} x={0} y={40} s={0.75} tentacles={30} />}
									{i === 1 && <g><ellipse rx="70" ry="52" fill="#e9a07a" opacity="0.95" /><ellipse cx="-20" cy="-18" rx="24" ry="12" fill="#fff" opacity="0.3" /></g>}
									{i === 2 && <g transform="scale(0.6)"><Polyp x={0} y={200} grow={1} t={lt} heads={2} /></g>}
								</g>
							))}
						</g>
					</Svg>
				</Cam>
			);
		}},
		// transdifferentiation: cells change type
		{start: aBio, end: aYours, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.0} to={1.12}>
				<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #0f3550 0%, #04121f 75%)'}} />
				<Cells p={sm(aKind - aBio, d, lt)} t={lt} />
			</Cam>
		)},
		// your cells: grey and stuck
		{start: aYours, end: aWhy, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.1} to={1.04}>
				<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #2a2f36 0%, #0b0d10 75%)'}} />
				<Cells p={0} t={lt * 0.2} grey />
			</Cam>
		)},
		// why aren't the oceans full of them? a swarm, then a question
		{start: aWhy, end: aLunch, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.1} to={1.0}>
				<Ocean t={lt + 50} />
				<Svg>{new Array(26).fill(0).map((_, i) => <Jelly key={i} id={`sw${i}`} t={lt + i * 0.37} x={80 + ((i * 197) % 940)} y={360 + ((i * 331) % 1200) - lt * 20} s={0.16 + ((i * 7) % 5) * 0.05} tentacles={18} glow={0.5} />)}</Svg>
			</Cam>
		)},
		// lunch: a fish snaps one up
		{start: aLunch, end: aMost, render: (lt, d) => {
			const x = interpolate(lt, [0, d], [1150, -200], cl);
			const mouth = lt < d * 0.45 ? sm(0, d * 0.4, lt) : 1 - sm(d * 0.45, d * 0.6, lt);
			const eaten = lt > d * 0.5;
			return (
				<Cam lt={lt} d={d} from={1.05} to={1.15}>
					<Ocean t={lt + 60} />
					<Svg>
						{!eaten && <Jelly id="lunch" t={lt} x={480} y={960} s={0.8} />}
						<Fish x={x - 120} y={960} s={1.25} mouth={mouth} />
					</Svg>
				</Cam>
			);
		}},
		// most get eaten long before
		{start: aMost, end: aEnd, render: (lt, d) => (
			<Cam lt={lt} d={d} from={1.0} to={1.06}>
				<Ocean t={lt + 70} dim={0.3} />
				<Svg>
					{new Array(26).fill(0).map((_, i) => (i % 6 === 0 ? <Jelly key={i} id={`ls${i}`} t={lt + i * 0.37} x={80 + ((i * 197) % 940)} y={360 + ((i * 331) % 1200)} s={0.2} tentacles={18} glow={0.4} /> : null))}
					<Fish x={interpolate(lt, [0, d], [-700, 1200], cl)} y={1500} s={0.9} mouth={0.1} />
				</Svg>
			</Cam>
		)},
		// loop: back to the hero
		{start: aEnd, end: end + 3, render: (lt, d) => hero(lt + 0.4, d + 1)},
	];
	const leaks = [{at: aSink, hue: 190, seed: 4, strength: 0.35}, {at: aBio, hue: 300, seed: 6, strength: 0.4}, {at: aEnd, hue: 180, seed: 2, strength: 0.35}];
	const sfx = [aHurt, aStarve, aOld, aSink, aLater, aOver, aBio, aWhy, aEnd].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.14}));
	sfx.push({at: aLunch + 0.25, src: 'sfx/impactGlass_heavy_002.wav', volume: 0.22});
	return (
		<ReelShell2D
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			leaks={leaks}
			sfx={sfx}
			music={{src: 'assets/music_ether_vox.mp3', trimSec: 0, bed: 0.45}}
			background={C.deep}
			overlays={
				<>
					<Title kicker="TURRITOPSIS DOHRNII" text="Can't die of old age" at={0} until={aName} accent="#7ce8ff" />
					<Title kicker="ACTUAL SIZE" text="Smaller than your nail" at={aName} until={aHurt} accent="#7ce8ff" />
					<Title kicker="WHAT HAPPENS WHEN IT'S" text="Hurt. Starved. Old." at={aHurt} until={aNoDie} accent="#ff8a6a" />
					<Title kicker="INSTEAD OF DYING" text="It starts over" at={aNoDie} until={aLater} accent="#7ce8ff" />
					<Title kicker="24–36 HOURS LATER" text="A baby again" at={aLater} until={aOver} accent="#ffb59a" />
					<Title kicker="REPEATABLE" text="Over and over" at={aOver} until={aBio} accent="#7ce8ff" />
					<Title kicker="THE TRICK" text="Transdifferentiation" at={aBio} until={aYours} accent="#ff8fc8" size={76} />
					<Title kicker="YOUR CELLS" text="Mostly can't" at={aYours} until={aWhy} accent="#9aa3ad" />
					<Title kicker="SO WHY SO RARE?" text="Oceans full of them?" at={aWhy} until={aLunch} accent="#7ce8ff" />
					<Title kicker="THE CATCH" text="They're lunch." at={aLunch} until={aEnd} accent="#ff8a6a" />
					<Title kicker="IMMORTAL, NOT INVINCIBLE" text="Can't die of old age" at={aEnd} until={end} accent="#7ce8ff" />
				</>
			}
		/>
	);
};
