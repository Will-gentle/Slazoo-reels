import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useThree} from '@react-three/fiber';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title, Readout, Callout} from '../../lib/type';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Env} from './tex';
import {CssLeak} from './leak';
import type {Word} from '../../lib/timing';
import {Cam, lerp3} from '../../three/camera';
import {LoosePage, Brain, Button, CRT, Coin, Desk, Dust, FilmStrip, Lamp, LightTable, Scanner, Sheet, Stamp, Wall, AMBER, INK, SERIF, TYPE, letterAt, paperBase, useCanvasTex, drawSlice} from './doc';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});
const out = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.2, 0.8, 0.3, 1)});

// ---------------------------------------------------------------- anchors (robust to "seven" vs "7")
const NUM: Record<string, string> = {seven: '7', ten: '10', two: '2', eight: '8'};
const nrm = (s: string) => {
	const x = s.toLowerCase().replace(/[^a-z0-9']/g, '').replace(/'/g, '');
	return NUM[x] ?? x;
};
const find = (words: Word[], phrase: string, from = 0): number => {
	const toks = phrase.split(/\s+/).map(nrm);
	for (let i = from; i < words.length; i++) if (toks.every((t, k) => words[i + k] && nrm(words[i + k].w) === t)) return i;
	return -1;
};

/** Enable shadow maps (ReelShell's canvas doesn't). */
const Shadows: React.FC = () => {
	const {gl} = useThree();
	useLayoutEffect(() => {
		gl.shadowMap.enabled = true;
		gl.shadowMap.type = THREE.PCFSoftShadowMap;
	}, [gl]);
	return null;
};

// ---------------------------------------------------------------- paper props
const CaseFile: React.FC<{open: number}> = ({open}) => {
	const cover = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 4, '#d7b77a');
		c.fillStyle = 'rgba(60,40,15,0.85)';
		c.font = `bold 64px ${TYPE}`;
		c.fillText('CASE FILE', 80, 160);
		c.font = `bold 120px ${TYPE}`;
		c.fillText('2008', 80, 320);
		c.font = `bold 44px ${TYPE}`;
		c.fillText('FREE DECISIONS', 80, 420);
		c.fillText('fMRI · LEFT / RIGHT', 80, 480);
		c.strokeStyle = 'rgba(150,30,20,0.75)';
		c.lineWidth = 8;
		c.strokeRect(560, 560, 360, 140);
		c.fillStyle = 'rgba(150,30,20,0.8)';
		c.font = `bold 56px ${TYPE}`;
		c.fillText('ARCHIVE', 600, 650);
		c.fillStyle = 'rgba(60,40,15,0.5)';
		for (let i = 0; i < 6; i++) c.fillRect(80, 800 + i * 60, 600 - (i % 3) * 120, 6);
	}, 1024, 1300);
	const inner = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 9);
		c.fillStyle = INK;
		c.font = `bold 46px ${TYPE}`;
		c.fillText('PROTOCOL', 80, 130);
		c.font = `32px ${TYPE}`;
		const lines = ['1. Rest. Watch the letters.', '2. When you feel like it,', '   press LEFT or RIGHT.', '3. Report the letter shown', '   when you decided.', '', 'Scanner: 3 T fMRI', 'Letter stream: 500 ms'];
		lines.forEach((l, i) => c.fillText(l, 80, 230 + i * 62));
		drawSlice(c, 560, 800, 360, 320, 2.2);
	}, 1024, 1300);
	const ang = -Math.PI * 0.92 * open;
	return (
		<group>
			<Sheet tex={inner} w={2.0} h={2.55} position={[0, 0.012, 0]} curl={0.01} />
			<group position={[-1.0, 0.03, 0]} rotation={[0, 0, ang]}>
				<group position={[1.0, 0, 0]}>
					<Sheet tex={cover} w={2.04} h={2.6} position={[0, 0, 0]} curl={0.005} rough={0.85} />
				</group>
			</group>
		</group>
	);
};

const IndexCard: React.FC<{letter: string; typed: number}> = ({letter, typed}) => {
	const tex = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 21, '#f3ecd9');
		c.strokeStyle = 'rgba(200,60,60,0.6)';
		c.lineWidth = 3;
		c.beginPath();
		c.moveTo(0, 120);
		c.lineTo(w, 120);
		c.stroke();
		c.strokeStyle = 'rgba(80,120,200,0.35)';
		c.lineWidth = 2;
		for (let y = 180; y < h; y += 60) {
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(w, y);
			c.stroke();
		}
		c.fillStyle = INK;
		c.font = `bold 44px ${TYPE}`;
		c.fillText('TRIAL 41', 40, 90);
		c.font = `40px ${TYPE}`;
		c.fillText('Hand:   RIGHT', 40, 220);
		if (typed > 0.5) {
			c.fillText('Letter: ', 40, 340);
			c.font = `bold 110px ${TYPE}`;
			c.fillStyle = '#7a1d14';
			c.fillText(letter, 260, 360);
		}
	}, 900, 560, [letter, typed > 0.5]);
	return <Sheet tex={tex} w={1.8} h={1.12} curl={0.015} />;
};

const X = (sec: number) => -3.25 + ((sec + 12) / 13) * 6.5;
const Timeline: React.FC<{marker: number; ext: number}> = ({marker, ext}) => {
	// paper ruler from -12 s to +1 s; x = seconds * 0.5 world units
	const tex = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 31, '#efe2c4');
		const px = (s: number) => ((s + 12) / 13) * w;
		c.strokeStyle = INK;
		c.fillStyle = INK;
		c.lineWidth = 4;
		c.beginPath();
		c.moveTo(px(-12), h * 0.55);
		c.lineTo(px(1), h * 0.55);
		c.stroke();
		for (let s = -12; s <= 1; s++) {
			const big = s % 5 === 0 || s === -7;
			c.lineWidth = big ? 5 : 3;
			c.beginPath();
			c.moveTo(px(s), h * 0.55 - (big ? 60 : 34));
			c.lineTo(px(s), h * 0.55);
			c.stroke();
			c.font = `bold ${big ? 54 : 38}px ${TYPE}`;
			c.textAlign = 'center';
			if (s <= 0) c.fillText(`${s === 0 ? '0' : '−' + Math.abs(s)} s`, px(s), h * 0.55 + 80);
		}
		c.fillStyle = '#7a1d14';
		c.font = `bold 46px ${TYPE}`;
		c.fillText('FELT THE DECISION', px(0), h * 0.22);
		c.fillRect(px(0) - 4, h * 0.27, 8, h * 0.28);
	}, 3200, 640);
	return (
		<group>
			<Sheet tex={tex} w={6.5} h={1.3} curl={0.02} />
			{/* red marker sliding back from 0; ruler maps -12..+1 s onto x -3.25..3.25 */}
			<mesh position={[X(-marker), 0.08, -0.02]}>
				<boxGeometry args={[0.07, 0.1, 0.8]} />
				<meshStandardMaterial color="#c0281c" emissive="#ff3a1c" emissiveIntensity={0.6} roughness={0.4} />
			</mesh>
			<mesh position={[(X(-marker) + X(0)) / 2, 0.045, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[Math.max(0.001, X(0) - X(-marker)), 0.18]} />
				<meshBasicMaterial color={ext > 0 ? '#ff9a3a' : '#ff5a2a'} transparent opacity={0.55} toneMapped={false} />
			</mesh>
		</group>
	);
};

const Printouts: React.FC<{t: number}> = ({t}) => {
	const tex = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 41, '#f4efe2');
		c.fillStyle = INK;
		c.font = `bold 40px ${TYPE}`;
		c.fillText('PATTERN CLASSIFIER · OUTPUT', 50, 80);
		for (let i = 0; i < 6; i++) drawSlice(c, 50 + (i % 3) * 300, 120 + Math.floor(i / 3) * 300, 280, 280, i * 1.1, i === 1 ? 0.8 : 0);
		c.font = `30px ${TYPE}`;
		c.fillText('Predicted: R   Actual: R', 50, 790);
		c.fillText('Predicted: L   Actual: R', 50, 840);
		c.fillText('Predicted: L   Actual: L', 50, 890);
	}, 1024, 960);
	return (
		<group>
			{[0, 1, 2].map((i) => (
				<Sheet key={i} tex={tex} w={2.1} h={1.97} position={[-0.5 + i * 0.5 + Math.sin(t + i) * 0.01, 0.01 + i * 0.004, -0.3 + i * 0.25]} rotation={[-Math.PI / 2, 0, -0.25 + i * 0.22]} curl={0.02} />
			))}
		</group>
	);
};

const ChartCard: React.FC<{p: number}> = ({p}) => {
	const tex = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 51, '#f3ecd9');
		c.fillStyle = INK;
		c.font = `bold 44px ${TYPE}`;
		c.fillText('DECODING ACCURACY', 50, 80);
		const base = h - 120;
		c.strokeStyle = INK;
		c.lineWidth = 4;
		c.beginPath();
		c.moveTo(80, 130);
		c.lineTo(80, base);
		c.lineTo(w - 50, base);
		c.stroke();
		const y50 = base - (base - 130) * 0.5;
		c.setLineDash([18, 12]);
		c.strokeStyle = '#7a1d14';
		c.beginPath();
		c.moveTo(80, y50);
		c.lineTo(w - 50, y50);
		c.stroke();
		c.setLineDash([]);
		c.fillStyle = '#7a1d14';
		c.font = `bold 38px ${TYPE}`;
		c.fillText('COIN FLIP 50%', w - 360, y50 - 16);
		c.fillStyle = INK;
		c.font = `bold 36px ${TYPE}`;
		c.fillText('chance', 140, base + 60);
		c.fillText('brain', 470, base + 60);
	}, 900, 700);
	const base = -0.46, top = 0.44;
	const H = (top - base) * 0.5;
	const bar = (frac: number, x: number, col: string) => (
		<mesh position={[x, base + ((top - base) * frac) / 2, 0.02]}>
			<boxGeometry args={[0.32, (top - base) * frac + 0.001, 0.04]} />
			<meshStandardMaterial color={col} roughness={0.6} />
		</mesh>
	);
	return (
		<group>
			<mesh>
				<planeGeometry args={[1.8, 1.4]} />
				<meshStandardMaterial map={tex} roughness={0.9} />
			</mesh>
			{bar(0.5 * p, -0.5, '#8a8378')}
			{bar(0.6 * p, 0.14, AMBER)}
			<group visible={H > 0} />
		</group>
	);
};

const Report: React.FC<{stamped: number}> = ({stamped}) => {
	const tex = useCanvasTex((c, w, h) => {
		paperBase(c, w, h, 61, '#f4eedd');
		c.fillStyle = INK;
		c.font = `bold 54px ${SERIF}`;
		c.fillText('Unconscious determinants', 70, 120);
		c.fillText('of free decisions', 70, 185);
		c.font = `italic 34px ${SERIF}`;
		c.fillText('Discussion', 70, 270);
		c.font = `30px ${SERIF}`;
		const L = ['The decision is prepared ahead of time,', 'but the final decision might still be', 'reversible. The study does not finally', 'rule out free will.'];
		L.forEach((l, i) => c.fillText(l, 70, 340 + i * 48));
		c.fillStyle = 'rgba(42,33,24,0.35)';
		for (let i = 0; i < 12; i++) c.fillRect(70, 580 + i * 46, 820 - (i % 4) * 110, 14);
		if (stamped > 0) {
			c.save();
			c.translate(w * 0.5, h * 0.4);
			c.rotate(-0.12);
			c.globalAlpha = 0.86;
			c.strokeStyle = '#b3241a';
			c.lineWidth = 16;
			c.strokeRect(-330, -105, 660, 210);
			c.fillStyle = '#b3241a';
			c.font = `bold 140px ${TYPE}`;
			c.textAlign = 'center';
			c.textBaseline = 'middle';
			c.fillText('NOT PROOF', 0, 10);
			// ink grain
			c.globalCompositeOperation = 'destination-out';
			for (let i = 0; i < 900; i++) c.fillRect(-340 + ((i * 97) % 680), -110 + ((i * 53) % 220), 3, 3);
			c.restore();
		}
	}, 1024, 1360, [stamped > 0]);
	return <Sheet tex={tex} w={2.3} h={3.05} curl={0.02} />;
};

// ---------------------------------------------------------------- composition
export const Choice036: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats}) => {
	const end = voiceEnd + 0.35;
	// hook = first sentence; shots after it are found by phrase
	const hookEndIdx = Math.max(0, words.findIndex((w) => /[.?!]$/.test(w.w)));
	const aCase = words[hookEndIdx + 1]?.s ?? 3;
	const at = (p: string, from = hookEndIdx + 1, fb = 0) => {
		const i = find(words, p, from);
		return i >= 0 ? words[i].s : fb;
	};
	const iSci = find(words, 'scientists', hookEndIdx + 1);
	const raw = [
		aCase,
		at('scientists', hookEndIdx + 1, aCase + 1.2),
		at('with one job', iSci, aCase + 2.6),
		at('letters flashed', iSci, aCase + 5),
		at('you remember', iSci, aCase + 6.5),
		at('then a computer', iSci, aCase + 9),
		at('7 seconds before people', iSci, aCase + 11),
		at('a patch', iSci, aCase + 13),
		at('with the', iSci + 3, aCase + 16),
		at('its not', iSci, aCase + 18),
		at('the guesses', iSci, aCase + 19.5),
		at('and the team', iSci, aCase + 22.5),
		at('but your choice', iSci, aCase + 26),
		at('so the next', iSci, aCase + 29),
	];
	const [aC, aSci, aJob, aLet, aRem, aComp, a7, aPatch, aDelay, aNot, aCoin, aTeam, aBut, aSo] = snapAll(raw, beats, 0, 0.12);
	const aYour = snapAll([at('your brain', Math.max(0, find(words, 'so the next', iSci)), aSo + 2.2)], beats, 0, 0.12)[0];
	const pressAt = at('decided', iSci, aRem + 1) - aRem; // letter freezes when "decided" is said
	const stampAt = Math.max(0.5, at('might', find(words, 'and the team', iSci), aTeam + 0.8) - aTeam);

	const archive = (lt: number, d: number, from: number[], to: number[], look: number[], fov = 34, patch = 0.4, spread = 0) => (
		<>
			<Env intensity={0.12} bg="#07060a" />
			<Lamp pos={[1.5, 4, 3]} target={[0, 0.8, 0]} power={14} fill={0.12} />
			<Wall z={-5} color="#3a3128" />
			<Brain t={lt} patch={patch} spread={spread} position={[0, 0.55, 0]} rotation={[0.08, 1.05 + lt * 0.04, 0]} scale={0.82} />
			<Dust t={lt} center={[0, 1, 0.5]} spread={4} n={700} />
			<Cam t={lt} pos={lerp3(from, to, sm(0, d, lt))} look={look} fov={fov} />
		</>
	);
	const desk = (power = 55) => (
		<>
			<Shadows />
			<Env intensity={0.25} bg="#0b0907" />
			<Desk />
			<Wall z={-4.5} color="#5a4a3a" />
			<Lamp pos={[2.2, 4.6, 2.2]} target={[0, 0, 0]} power={power} fill={0.25} />
		</>
	);

	const shots: Shot[] = [
		// 1 hook: specimen brain, front patch pulsing
		{start: 0, end: aC, render: (lt, d) => archive(lt, d, [2.0, 1.9, 6.8], [1.5, 1.55, 5.5], [0.0, 0.75, 0], 34, 0.55 + 0.45 * sm(0.3, 1.5, lt))},
		// 2 case file opens on the desk
		{start: aC, end: aSci, render: (lt, d) => (
			<>
				{desk()}
				<LoosePage seed={3} position={[1.7, 0.004, -0.6]} rotation={-0.35} />
				<LoosePage seed={7} position={[-1.9, 0.004, 0.4]} rotation={0.4} />
				<group position={[interpolate(lt, [0, 0.6], [-1.2, 0], {...cl, easing: Easing.out(Easing.cubic)}), 0, 0]} rotation={[0, 0.12, 0]}>
					<CaseFile open={sm(0.25, d * 0.95, lt)} />
				</group>
				<Cam t={lt} pos={lerp3([1.2, 5.6, 4.6], [0.5, 4.6, 3.4], sm(0, d, lt))} look={[0, 0, -0.3]} fov={40} />
			</>
		)},
		// 3 scanner bore dolly
		{start: aSci, end: aJob, render: (lt, d) => (
			<>
				<Shadows />
				<Env intensity={0.3} bg="#0a0907" />
				<spotLight position={[4, 6, 6]} intensity={90} angle={0.5} penumbra={0.7} decay={1.6} distance={30} color="#ffe2bd" castShadow />
				<directionalLight position={[-5, 2, 3]} intensity={0.3} color="#8fb0d8" />
				<Scanner t={lt} />
				<Cam t={lt} pos={lerp3([6.5, 2.0, 10.5], [3.4, 1.0, 7.2], sm(0, d, lt))} look={[0, 0.6, 0]} fov={38} />
			</>
		)},
		// 4 two buttons, R presses
		{start: aJob, end: aLet, render: (lt, d) => {
			const pr = sm(d * 0.55, d * 0.55 + 0.12, lt) * (1 - sm(d * 0.55 + 0.3, d * 0.55 + 0.5, lt));
			return (
				<>
					{desk(40)}
					<Button label="L" position={[-0.6, 0, 0]} />
					<Button label="R" position={[0.6, 0, 0]} press={pr} led={pr} />
					<Cam t={lt} pos={lerp3([-1.4, 2.6, 4.8], [0.5, 2.1, 4.1], sm(0, d, lt))} look={[0.0, 0.25, 0]} fov={36} />
				</>
			);
		}},
		// 5 CRT letter stream
		{start: aLet, end: aRem, render: (lt, d) => (
			<>
				{desk(22)}
				<CRT letter={letterAt(lt)} position={[0, 0.73, 0]} />
				<Cam t={lt} pos={lerp3([1.6, 1.5, 4.6], [0.5, 1.05, 3.3], sm(0, d, lt))} look={[0, 0.55, 0]} fov={38} />
			</>
		)},
		// 6 letter freezes, index card
		{start: aRem, end: aComp, render: (lt, d) => {
			const frozen = lt >= pressAt;
			const L = frozen ? letterAt(aRem + pressAt) : letterAt(aRem + lt);
			return (
				<>
					{desk(30)}
					<CRT letter={L} boxed={frozen ? sm(pressAt, pressAt + 0.2, lt) : 0} position={[-0.7, 0.73, -0.4]} rotation={[0, 0.25, 0]} />
					<group position={[0.95, 0.01, 0.75]} rotation={[0, -0.18, 0]}>
						<IndexCard letter={letterAt(aRem + pressAt)} typed={frozen ? 1 : 0} />
					</group>
					<Cam t={lt} pos={lerp3([-0.4, 1.6, 4.0], [0.9, 2.4, 3.0], sm(0, d, lt))} look={lerp3([-0.6, 1.05, -0.3], [0.8, 0.0, 0.6], sm(0.2, d, lt))} fov={40} />
				</>
			);
		}},
		// 7 film strip scrolling back on a light table
		{start: aComp, end: a7, render: (lt, d) => (
			<>
				<Env intensity={0.1} bg="#060504" />
				<LightTable w={10} h={2.6} />
				<group position={[2.5 - lt * 0.9, 0.012, 0]}>
					<FilmStrip frames={14} hotFrame={4} />
				</group>
				<Cam t={lt} pos={lerp3([-1.8, 1.7, 1.9], [0.4, 1.3, 1.6], sm(0, d, lt))} look={lerp3([-0.6, 0, -0.1], [0.6, 0, -0.1], sm(0, d, lt))} fov={40} roll={0.04} />
			</>
		)},
		// 8 timeline: marker slides back to -7
		{start: a7, end: aPatch, render: (lt, d) => (
			<>
				{desk(45)}
				<group scale={0.55} position={[0.4, 0, 0]}><Timeline marker={7 * out(0.2, Math.max(0.6, d - 0.2), lt)} ext={0} /></group>
				<Cam t={lt} pos={lerp3([1.3, 3.3, 3.3], [0.2, 3.1, 3.1], sm(0, d, lt))} look={lerp3([0.9, 0, 0.35], [-0.1, 0, 0.35], sm(0, d, lt))} fov={40} />
			</>
		)},
		// 9 brain, orbit to the front, patch glows
		{start: aPatch, end: aDelay, render: (lt, d) => {
			const a = interpolate(lt, [0, d], [-0.9, 0.05]);
			return archive(lt, d, [Math.sin(a) * 5.6 + 0.4, 1.8, Math.cos(a) * 5.6], [Math.sin(a + 0.12) * 5.0 + 0.4, 1.6, Math.cos(a + 0.12) * 5.0], [0.15, 0.7, 0.3], 34, 1, 0.05 * sm(0, d, lt));
		}},
		// 10 timeline extends to -10
		{start: aDelay, end: aNot, render: (lt, d) => (
			<>
				{desk(45)}
				<group scale={0.55} position={[0.4, 0, 0]}><Timeline marker={7 + 3 * out(0.25, Math.max(0.7, d - 0.1), lt)} ext={1} /></group>
				<Cam t={lt} pos={lerp3([0.2, 3.1, 3.1], [-0.5, 3.7, 3.7], sm(0, d, lt))} look={lerp3([-0.1, 0, 0.35], [-0.5, 0, 0.45], sm(0, d, lt))} fov={40} />
			</>
		)},
		// 11 printouts: not mind reading
		{start: aNot, end: aCoin, render: (lt, d) => (
			<>
				{desk(50)}
				<Printouts t={lt} />
				<Cam t={lt} pos={lerp3([0.4, 3.9, 3.4], [0.0, 3.1, 2.7], sm(0, d, lt))} look={[0, 0, 0.6]} fov={42} roll={-0.06} />
			</>
		)},
		// 12 coin flip + chart card
		{start: aCoin, end: aTeam, render: (lt, d) => {
			const k = sm(0, d * 0.75, lt);
			const y = 0.55 + 0.6 * Math.sin(Math.PI * k);
			return (
				<>
					{desk(50)}
					<pointLight position={[-1.4, 2.4, 3.4]} intensity={6} color="#ffe2b0" distance={8} />
					<group position={[0.55, 0.7, -0.6]} rotation={[-0.15, -0.25, 0]}>
						<ChartCard p={sm(d * 0.35, d * 0.8, lt)} />
						<mesh position={[0, 0, -0.03]}>
							<boxGeometry args={[1.86, 1.46, 0.04]} />
							<meshStandardMaterial color="#2e2216" roughness={0.8} />
						</mesh>
						<mesh position={[0, -0.55, -0.35]} rotation={[0.6, 0, 0]}>
							<boxGeometry args={[0.5, 0.04, 0.8]} />
							<meshStandardMaterial color="#2e2216" roughness={0.8} />
						</mesh>
					</group>
					<Coin position={[-0.3, y, 1.7]} rotation={[lt * 15 * (1 - sm(d * 0.7, d * 0.78, lt)) + (lt > d * 0.75 ? 0 : 0), 0.3, 0.2]} />
					<Cam t={lt} pos={lerp3([-1.1, 1.3, 4.9], [-0.4, 1.5, 4.5], sm(0, d, lt))} look={[0.1, 0.75 + 0.3 * Math.sin(Math.PI * k), 0.6]} fov={44} />
				</>
			);
		}},
		// 13 report + stamp
		{start: aTeam, end: aBut, render: (lt, d) => {
			const s = lt - stampAt;
			const sy = s < -0.25 ? 3.2 : s < 0 ? interpolate(s, [-0.25, 0], [3.2, 0.02], {...cl, easing: Easing.in(Easing.quad)}) : s < 0.25 ? 0.02 : interpolate(s, [0.25, 0.7], [0.02, 2.2], cl);
			const shake = 0.05 * Math.max(0, 1 - Math.abs(s) * 5) * (s >= 0 ? 1 : 0);
			return (
				<>
					{desk(55)}
					<Report stamped={s >= 0 ? 1 : 0} />
					<pointLight position={[0.6, 4.2, 1.6]} intensity={8} color="#ffe6c8" distance={8} />
					<group position={[0.1 + (s < 0 ? interpolate(s, [-0.3, 0], [2.4, 0], cl) : s > 0.25 ? interpolate(s, [0.25, 0.8], [0, 2.6], cl) : 0), sy, 0.45]} rotation={[0, -0.12, 0]}>
						<Stamp />
					</group>
					<Cam t={lt} pos={lerp3([0.3, 5.2, 2.4], [0.1, 4.5, 2.0], sm(0, d, lt))} look={[0, 0, 0.05]} fov={44} shake={shake} />
				</>
			);
		}},
		// 14 buttons: LED sparks before the press
		{start: aBut, end: aSo, render: (lt, d) => {
			const led = sm(0.2, 0.5, lt);
			const pr = sm(d - 0.6, d - 0.4, lt);
			const a = interpolate(lt, [0, d], [0.6, -0.3]);
			return (
				<>
					{desk(30)}
					<Button label="L" position={[-0.6, 0, 0]} led={0.15} />
					<Button label="R" position={[0.6, 0, 0]} press={pr} led={led} />
					<Brain t={lt} patch={1} position={[0.7, 0.85, -2.8]} rotation={[0.1, 1.2, 0]} scale={0.7} />
					<Cam t={lt} pos={[Math.sin(a) * 3.6 + 0.2, 2.0, Math.cos(a) * 3.6 + 0.6]} look={[0.1, 0.75, -0.9]} fov={40} />
				</>
			);
		}},
		// 15 back to the hook brain, pull out (loop)
		{start: aSo, end: aYour, render: (lt, d) => archive(lt + 2, d, [-3.4, 1.9, 6.6], [-2.6, 1.7, 5.9], [0.1, 0.75, 0], 34, 0.7, 0.04)},
		// 16 your brain got there first: close on the front patch, then pull back for the loop
		{start: aYour, end: end + 3, render: (lt, d) => archive(lt + 4, d, [1.4, 1.15, 3.6], [2.0, 1.55, 5.4], [0.05, 0.75, 0], 34, 1, 0.1)},
	];

	const secs = (a: number, b: number, from: number, to: number) => (t: number) => interpolate(t, [a, b], [from, to], cl);
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 0.9, threshold: 0.8, saturation: -0.18, contrast: 0.1, vignette: 0.62, grain: 0.09}}
			sfx={[
				...[aC, aSci, aJob, aLet, aComp, a7, aPatch, aDelay, aNot, aCoin, aTeam, aBut, aSo].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.12})),
				{at: aLet + 0.05, src: 'sfx/computerNoise_001.wav', volume: 0.12, dur: Math.max(0.5, aComp - aLet - 0.1)},
				{at: aTeam + stampAt - 0.02, src: 'sfx/lowFrequency_explosion_001.wav', volume: 0.4},
				{at: end, src: 'sfx/impactBell_heavy_001.wav', volume: 0.28},
			]}
			music={{src: 'assets/music_deliberate_thought.mp3', bed: 0.4}}
			overlays={
				<>
				<CssLeak at={aC} hue={30} seed={1} strength={0.45} />
				<CssLeak at={aComp} hue={40} seed={2} strength={0.35} />
				<CssLeak at={aPatch} hue={20} seed={3} strength={0.4} />
				<CssLeak at={aSo} hue={30} seed={4} strength={0.35} />
				<Overlays variant={variant} t0={{aC, aSci, aJob, aLet, aRem, aComp, a7, aPatch, aDelay, aNot, aCoin, aTeam, aBut, aSo, end, pressAt}} secs={secs} />
				</>
			}
		/>
	);
};

const Overlays: React.FC<{variant: string; t0: Record<string, number>; secs: (a: number, b: number, f: number, t: number) => (t: number) => number}> = ({variant, t0}) => {
	const {aC, aLet, aComp, a7, aPatch, aDelay, aNot, aCoin, aTeam, aBut, aSo, end} = t0;
	return (
		<>
			{variant === 'B' ? <Title kicker="BRAIN SCAN" text="It guessed first" at={-0.5} until={aC} accent={AMBER} /> : <Title kicker="FREE WILL" text="7 seconds late" at={-0.5} until={aC} accent={AMBER} />}
			<Title kicker="CASE FILE · 2008" text="Left or right?" at={aC} until={aLet} accent="#f0d8a8" />
			<Title kicker="THE CLOCK" text="Note the letter" at={aLet} until={aComp} accent="#7dffb0" />
			<Title kicker="ANALYSIS" text="Rewind the scans" at={aComp} until={a7} accent="#f0d8a8" />
			<Title kicker="BEFORE THEY FELT IT" text="7 seconds early" at={a7} until={aDelay} accent={AMBER} />
			<CountReadout at={a7 + 0.2} until={aPatch} from={0} to={7} />
			<Callout text="FRONT OF THE BRAIN" x={800} y={800} at={aPatch + 0.35} until={aDelay} color={AMBER} dx={-40} dy={-170} />
			<Title kicker="SCANNER DELAY" text="Maybe 10" at={aDelay} until={aNot} accent={AMBER} />
			<CountReadout at={aDelay + 0.2} until={aNot} from={7} to={10} />
			<Title kicker="CAVEAT" text="Not mind reading" at={aNot} until={aCoin} accent="#f0d8a8" />
			<Title kicker="THE ODDS" text="Better than a coin flip" at={aCoin} until={aTeam} accent={AMBER} size={84} />
			<Title kicker="THE RESEARCHERS" text="Not proof" at={aTeam} until={aBut} accent="#ff8a70" />
			<Title kicker="BEFORE IT FELT LIKE YOURS" text="Taking shape early" at={aBut} until={aSo} accent={AMBER} size={88} />
			<Title kicker="NEXT TIME YOU DECIDE" text="7 seconds ahead" at={aSo} until={end} accent={AMBER} />
		</>
	);
};

const CountReadout: React.FC<{at: number; until: number; from: number; to: number}> = ({at, until, from, to}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	const v = interpolate(t, [at, at + 0.9], [from, to], {...cl, easing: Easing.out(Easing.cubic)});
	return <Readout label="DECISION SEEN EARLY BY" value={`−${v.toFixed(1)} s`} at={at} until={until} color={AMBER} />;
};
