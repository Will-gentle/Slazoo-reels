import React from 'react';
import * as THREE from 'three';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Title, Readout} from '../../lib/type';
import {findAnchors, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Cam, lerp3} from '../../three/camera';
import {Hdri015 as HdriEnv} from './tex';
import {Shell015, type MShot} from './Shell015';
import {FoldSlab, FoldSeq, Block, foldState, Roll, useDrawTex, usePaperTex} from './paper';
import {Desk, DeskLights, Mall, Label} from './scenes';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});
const PAPER = '#f6efe0';
const GOLD = '#ffcf6a';

/** Start time of the word right after `phrase` (searching from `after`). */
const afterPhrase = (words: Word[], phrase: string, after: number) => {
	const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
	const toks = phrase.split(/\s+/).map(norm);
	for (let i = 0; i < words.length; i++) {
		if (words[i].s < after) continue;
		if (toks.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) {
			const nx = words[i + toks.length];
			return nx ? nx.s : words[i].e;
		}
	}
	return after + 2;
};
/** Word start nearest to time x (for splitting long beats on a word). */
const nearestWord = (words: Word[], x: number) => words.reduce((b, w) => (Math.abs(w.s - x) < Math.abs(b - x) ? w.s : b), x);

/* ---------------------------------------------------------------- shared set pieces */

const StudioDesk: React.FC<{target?: number[]; children: React.ReactNode; bg?: string}> = ({target = [0, 0, 0], children, bg = '#0d0a08'}) => (
	<>
		<HdriEnv name="hdri_studio" intensity={0.35} background={bg} />
		<Desk />
		<DeskLights target={target} />
		{children}
	</>
);

/** Worksheet: typed header, handwritten line revealed left to right. */
const Worksheet: React.FC<{reveal: number}> = ({reveal}) => {
	const paper = usePaperTex(PAPER);
	const base = useDrawTex(
		1024,
		1448,
		(c, w, h) => {
			c.drawImage(paper.map.image as HTMLCanvasElement, 0, 0, w, h);
			c.strokeStyle = 'rgba(80,120,200,0.35)';
			c.lineWidth = 2;
			for (let y = 260; y < h - 60; y += 56) {
				c.beginPath();
				c.moveTo(60, y);
				c.lineTo(w - 60, y);
				c.stroke();
			}
			c.strokeStyle = 'rgba(210,70,70,0.5)';
			c.beginPath();
			c.moveTo(150, 0);
			c.lineTo(150, h);
			c.stroke();
			c.fillStyle = '#23201b';
			c.font = '700 54px "JetBrains Mono", monospace';
			c.fillText('EXTRA CREDIT', 190, 180);
			c.font = '400 30px "JetBrains Mono", monospace';
			c.fillText('Maths  ·  2002', 190, 228);
		},
		'sheetbase',
	);
	const ink = useDrawTex(
		1024,
		400,
		(c, w, h) => {
			c.clearRect(0, 0, w, h);
			c.fillStyle = '#1d3a8f';
			c.font = 'italic 600 64px "Bradley Hand", "Comic Sans MS", cursive';
			c.fillText('Fold anything in half', 20, 120);
			c.fillText('12 times.', 20, 230);
			c.strokeStyle = '#1d3a8f';
			c.lineWidth = 5;
			c.beginPath();
			c.moveTo(20, 255);
			c.quadraticCurveTo(160, 245, 300, 262);
			c.stroke();
		},
		'sheetink',
	);
	const W = 2.1, H = 2.97;
	const r = Math.max(0.001, reveal);
	ink.repeat.set(r, 1);
	ink.offset.set(0, 0);
	ink.wrapS = THREE.ClampToEdgeWrapping;
	return (
		<group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
			<mesh receiveShadow>
				<planeGeometry args={[W, H]} />
				<meshStandardMaterial map={base} roughness={0.9} />
			</mesh>
			<mesh position={[-W / 2 + 0.25 + (1.75 * r) / 2, 0.25, 0.002]}>
				<planeGeometry args={[1.75 * r, 0.68]} />
				<meshStandardMaterial map={ink} transparent roughness={0.6} />
			</mesh>
		</group>
	);
};

/** Graph paper with Gallivan's single-direction limit written out. */
const Equation: React.FC<{reveal: number}> = ({reveal}) => {
	const grid = useDrawTex(
		1536,
		1024,
		(c, w, h) => {
			c.fillStyle = '#f1ece0';
			c.fillRect(0, 0, w, h);
			for (let x = 0; x < w; x += 24) {
				c.strokeStyle = x % 120 === 0 ? 'rgba(60,140,120,0.45)' : 'rgba(60,140,120,0.18)';
				c.lineWidth = x % 120 === 0 ? 2 : 1;
				c.beginPath();
				c.moveTo(x, 0);
				c.lineTo(x, h);
				c.stroke();
			}
			for (let y = 0; y < h; y += 24) {
				c.strokeStyle = y % 120 === 0 ? 'rgba(60,140,120,0.45)' : 'rgba(60,140,120,0.18)';
				c.lineWidth = y % 120 === 0 ? 2 : 1;
				c.beginPath();
				c.moveTo(0, y);
				c.lineTo(w, y);
				c.stroke();
			}
		},
		'grid',
	);
	const ink = useDrawTex(
		1536,
		512,
		(c, w, h) => {
			c.clearRect(0, 0, w, h);
			c.fillStyle = '#26221d';
			c.font = 'italic 500 120px Georgia, serif';
			c.fillText('L = ', 30, 230);
			c.font = 'italic 500 104px Georgia, serif';
			c.fillText('πt', 270, 175);
			c.fillRect(262, 205, 140, 6);
			c.fillText('6', 305, 320);
			c.font = 'italic 500 112px Georgia, serif';
			c.fillText('(2  + 4)(2  − 1)', 440, 250);
			c.font = 'italic 500 64px Georgia, serif';
			c.fillText('n', 545, 180);
			c.fillText('n', 990, 180);
			c.strokeStyle = 'rgba(200,60,40,0.85)';
			c.lineWidth = 6;
			c.beginPath();
			c.ellipse(760, 380, 420, 50, 0, 0, Math.PI * 2);
			c.stroke();
			c.fillStyle = 'rgba(200,60,40,0.9)';
			c.font = 'italic 500 56px "Bradley Hand", "Comic Sans MS", cursive';
			c.fillText('paper needed for n folds', 470, 400);
		},
		'eqink',
	);
	const r = Math.max(0.001, reveal);
	ink.repeat.set(r, 1);
	ink.wrapS = THREE.ClampToEdgeWrapping;
	return (
		<group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
			<mesh receiveShadow>
				<planeGeometry args={[4.5, 3]} />
				<meshStandardMaterial map={grid} roughness={0.92} />
			</mesh>
			<mesh position={[-1.8 + (3.6 * r) / 2, 0.1, 0.003]}>
				<planeGeometry args={[3.6 * r, 1.2]} />
				<meshStandardMaterial map={ink} transparent roughness={0.5} />
			</mesh>
		</group>
	);
};

/* ---------------------------------------------------------------- composition */

const HOOK_SPLIT: Record<string, string> = {A: 'A teenager', B: 'you need', C: 'did'};
const HOOK_TITLE: Record<string, [string, string, string, string]> = {
	A: ['THE "RULE"', '7 folds max?', 'ACTUAL RECORD', 'Folded 12 times'],
	B: ['FOLD IT 12 TIMES', 'You need...', 'ONE ROLL', '1.2 km of paper'],
	C: ['THE "RULE"', 'Everyone said 7', 'IN 2002', 'Someone did 12'],
};
/** The 12-fold record: 1.2 km of tissue, 4,096 layers (proportions roughly true to life). */
const RECORD = [0.3, 0.33, 0.115];
/** Camera that keeps a shrinking/growing subject framed: sits `dist` from `look` along `dir`. */
const orbitCam = (look: number[], dir: number[], dist: number) => {
	const n = Math.hypot(dir[0], dir[1], dir[2]);
	return look.map((v, i) => v + (dir[i] / n) * dist);
};

/** Whisper splits '1.2' into '1' '.2' and '4,096' into '4' ',096': join them for captions; fix the name. */
const cleanWords = (ws: Word[]) => {
	const out: Word[] = [];
	for (const w of ws) {
		if (out.length && /^[.,-]\w/.test(w.w)) out[out.length - 1] = {...out[out.length - 1], w: out[out.length - 1].w + w.w, e: w.e};
		else out.push({...w, w: w.w.replace(/^Brittany/, 'Britney')});
	}
	return out;
};

export const Fold015: React.FC<ReelProps> = (props) => {
	const {reel, variant, voiceEnd, beats} = props;
	const words = cleanWords(props.words);
	const raw = findAnchors(words, [HOOK_SPLIT[variant] ?? 'A teenager', 'Each fold', 'why the myth', 'got an', 'fold anything', 'She did', 'Her teacher', 'So she did', 'Every fold', 'and it adds', 'Her answer', 'A roll']);
	const aEight = afterPhrase(words, 'long', raw[raw.length - 1]);
	const raw2 = findAnchors(words.filter((w) => w.s >= aEight), ["she'd made", 'That is', 'Nobody', 'So the limit', 'It is how']);
	const aIn = afterPhrase(words, 'stuck', raw[2]);
	const [aHook2, aEach, aWhy0, aGot, aAny, aGold, aTeach, aMaths, aEvery, aAdds, aAnswer, aRoll] = snapAll(raw, beats, 0, 0.12);
	const aWhy = Math.min(aWhy0, afterPhrase(words, 'the thickness', aEach));
	const [aMade, aLayers, aNobody, aLimit, aHow] = snapAll(raw2, beats, 0, 0.12);
	const aNob2 = nearestWord(words, aNobody + (aLimit - aNobody) * 0.5);
	const end = voiceEnd + 0.35;
	const HT = HOOK_TITLE[variant] ?? HOOK_TITLE.A;

	// A4 sheet folded the usual way (alternate directions); thickness exaggerated about 15x
	const L0 = 2.97, W0 = 2.1, T0 = 0.0015;
	const hookP = (lt: number, d: number) => Math.min(7, sm(0.1, d * 0.88, lt) * 7);
	const a4 = (lt: number, p: number, dir: number[], k = 1) => {
		const s = foldState(p, L0, T0, W0, true);
		const look = [s.cx, s.T * 0.5, s.cz];
		return (
			<StudioDesk target={look}>
				<FoldSeq p={p} L0={L0} T0={T0} width={W0} alt />
				<Cam t={lt} pos={orbitCam(look, dir, (0.45 + s.size * 2.1) * k)} look={look} fov={34} />
			</StudioDesk>
		);
	};

	const shots: MShot[] = [
		// 0: an A4 sheet folds 1..7, the camera chasing it down, then it stalls
		{start: 0, end: aHook2, bokeh: 2.5, band: [0.28, 0.62],
			render: (lt, d) => a4(lt, hookP(lt, d), [0.55 + 0.25 * sm(0, d, lt), 1.15, 1.0])},
		// 1: the record: a 4,096-layer stack of tissue on a mall floor, low crane
		{start: aHook2, end: aEach, bokeh: 3, band: [0.25, 0.6],
			render: (lt, d) => (
				<>
					<HdriEnv name="hdri_industrial" intensity={0.35} background="#120d0a" />
					<Mall />
					<Block size={RECORD} layers={48} />
					<spotLight position={[0.9, 2.2, 1.2]} angle={0.5} penumbra={0.8} intensity={14} decay={2} color="#fff1dc" castShadow />
					<Cam t={lt} pos={lerp3([0.75, 0.12, 0.75], [0.5, 0.42, 0.62], sm(0, d, lt))} look={[0, 0.17, 0]} fov={40} />
				</>
			)},
		// 2: edge-on macro, layers double: 1, 2, 4, 8, 16
		{start: aEach, end: aWhy, bokeh: 3.5, band: [0.3, 0.6],
			render: (lt, d) => {
				const p = sm(0.05, d * 0.95, lt) * 4;
				const s = foldState(p, 1.0, 0.012, 0.5);
				const look = [s.cx + 0.02, s.T * 0.5 + 0.02, 0.25];
				return (
					<StudioDesk target={look}>
						<FoldSeq p={p} L0={1.0} T0={0.012} width={0.5} />
						<Cam t={lt} pos={orbitCam(look, [0.35, 0.28, 1], 0.32 + s.L * 0.9)} look={look} fov={32} />
					</StudioDesk>
				);
			}},
		// 3: fold 8 won't go: the block springs back open
		{start: aWhy, end: aIn, bokeh: 3, band: [0.28, 0.62],
			render: (lt, d) => {
				const spring = 0.16 * Math.abs(Math.sin(lt * 3.4)) * Math.exp(-lt * 0.5);
				const a = 0.5 + lt * 0.3;
				return a4(lt, 7 + spring, [Math.sin(a), 0.8, Math.cos(a)], 0.95);
			}},
		// 4: 2002: the worksheet slides in
		{start: aIn, end: aGot, bokeh: 2, band: [0.3, 0.7],
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]}>
					<group position={[interpolate(lt, [0, d], [1.2, 0], {...cl, easing: Easing.out(Easing.cubic)}), 0, 0]} rotation={[0, interpolate(lt, [0, d], [0.3, 0.06], cl), 0]}>
						<Worksheet reveal={0} />
					</group>
					<Cam t={lt} pos={lerp3([0.5, 3.9, 1.9], [0.25, 3.3, 1.5], sm(0, d, lt))} look={[0, 0, -0.35]} fov={40} />
				</StudioDesk>
			)},
		// 5: the challenge being written, tracking along the line
		{start: aGot, end: aAny, bokeh: 3, band: [0.32, 0.6],
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]}>
					<group rotation={[0, 0.06, 0]}>
						<Worksheet reveal={sm(0.1, d + 1.3, lt)} />
					</group>
					<Cam t={lt} pos={lerp3([-0.75, 1.15, 0.9], [0.15, 1.1, 0.85], sm(0, d, lt))} look={lerp3([-0.55, 0, -0.3], [0.2, 0, -0.3], sm(0, d, lt))} fov={36} />
				</StudioDesk>
			)},
		// 6: line finished, crane up to the whole sheet
		{start: aAny, end: aGold, bokeh: 2, band: [0.3, 0.68],
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]}>
					<group rotation={[0, 0.06, 0]}>
						<Worksheet reveal={0.6 + 0.4 * sm(0, d * 0.7, lt)} />
					</group>
					<Cam t={lt} pos={lerp3([0.3, 1.5, 1.0], [0.25, 2.9, 1.2], sm(0, d, lt))} look={lerp3([0.05, 0, -0.35], [0.05, 0, -0.7], sm(0, d, lt))} fov={38} roll={0.04} />
				</StudioDesk>
			)},
		// 7: gold foil folds, macro
		{start: aGold, end: aTeach, bokeh: 3.5, band: [0.3, 0.62],
			render: (lt, d) => {
				const p = sm(0.05, d * 0.95, lt) * 4;
				const s = foldState(p, 1.2, 0.002, 0.9, true);
				const look = [s.cx, 0.02, s.cz];
				return (
					<>
						<HdriEnv name="hdri_studio" intensity={1.6} background="#090705" />
						<Desk tint="#5a4a3c" />
						<DeskLights target={look} warm="#ffe6bd" />
						<FoldSeq p={p} L0={1.2} T0={0.002} width={0.9} kind="gold" alt />
						<Cam t={lt} pos={orbitCam(look, [0.7, 0.9, 1], 0.45 + s.size * 1.6)} look={look} fov={34} />
					</>
				);
			}},
		// 8: "now do paper": the gold wad, and a white sheet sliding in beside it
		{start: aTeach, end: aMaths, bokeh: 2.5, band: [0.3, 0.62],
			render: (lt, d) => {
				const g = foldState(4, 1.2, 0.002, 0.9, true);
				const look = [g.cx, 0.03, g.cz];
				const x = interpolate(lt, [0.25, d - 0.2], [-3.4, -1.25], {...cl, easing: Easing.out(Easing.cubic)});
				const a = 0.75 - lt * 0.12;
				return (
					<>
						<HdriEnv name="hdri_studio" intensity={1.6} background="#0b0806" />
						<Desk tint="#5a4a3c" />
						<DeskLights target={look} warm="#ffe6bd" />
						<FoldSeq p={4} L0={1.2} T0={0.002} width={0.9} kind="gold" alt />
						<group position={[g.cx + x, 0.002, g.cz + 0.25]} rotation={[0, 0.25, 0]}>
							<FoldSlab length={2.1} width={2.97} thick={0.003} theta={0} segs={8} />
						</group>
						<Cam t={lt} pos={orbitCam(look, [Math.sin(a), 0.85, Math.cos(a)], 1.25)} look={look} fov={34} />
					</>
				);
			}},
		// 9: the maths, written on graph paper
		{start: aMaths, end: aEvery, bokeh: 2.5, band: [0.32, 0.66],
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]}>
					<Equation reveal={sm(0, d * 0.95, lt)} />
					<Cam t={lt} pos={lerp3([-0.5, 3.0, 1.9], [0.25, 3.2, 1.9], sm(0, d, lt))} look={lerp3([-0.4, 0, -0.1], [0.1, 0, -0.1], sm(0, d, lt))} fov={40} />
				</StudioDesk>
			)},
		// 10: cross-section of one fold: the curve glows (paper spent there)
		{start: aEvery, end: aAdds, bokeh: 3, band: [0.3, 0.6],
			render: (lt, d) => (
				<>
					<HdriEnv name="hdri_studio" intensity={0.6} background="#07090c" />
					<Desk tint="#6e6052" />
					<DeskLights target={[0, 0, 0]} warm="#ffe7c8" />
					<group position={[0, 0.04, 0]}>
						<FoldSlab length={1.4} width={0.5} thick={0.08} layers={16} theta={Math.PI * (0.45 + 0.55 * sm(0, d * 0.75, lt))} radius={0.02} glow={2 * sm(0.3, d, lt)} />
					</group>
					<Cam t={lt} pos={lerp3([0.12, 0.2, 1.05], [0.06, 0.16, 0.72], sm(0, d, lt))} look={[-0.05, 0.11, 0]} fov={32} />
				</>
			)},
		// 11: many more layers: far more paper lost in the bend
		{start: aAdds, end: aAnswer, bokeh: 2.5, band: [0.3, 0.62],
			render: (lt, d) => (
				<>
					<HdriEnv name="hdri_studio" intensity={0.6} background="#07090c" />
					<Desk tint="#6e6052" />
					<DeskLights target={[0, 0, 0]} warm="#ffe7c8" />
					<group position={[0, 0.12, 0]}>
						<FoldSlab length={2.2} width={0.5} thick={0.24} layers={64} theta={Math.PI} radius={0.03} glow={2.4} />
					</group>
					<Cam t={lt} pos={lerp3([0.0, 0.42, 1.3], [-0.25, 0.5, 1.7], sm(0, d, lt))} look={[-0.25, 0.26, 0]} fov={34} />
				</>
			)},
		// 12: a roll of toilet paper, macro
		{start: aAnswer, end: aRoll, focus: () => [0, 0.06, 0.12], range: 0.2, bokeh: 6,
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]}>
					<Roll radius={0.06} width={0.11} spin={lt * 0.6} position={[0, 0.06, 0]} />
					<group position={[0, 0.0012, 0.25]} rotation={[0, Math.PI / 2, 0]}>
						<FoldSlab length={0.4} width={0.11} thick={0.0006} theta={0} kind="tissue" perf={0.11} />
					</group>
					<Cam t={lt} pos={lerp3([0.25, 0.12, 0.4], [0.17, 0.09, 0.28], sm(0, d, lt))} look={[0, 0.055, 0.03]} fov={34} />
				</StudioDesk>
			)},
		// 13: the roll races off down a mall corridor, unspooling
		{start: aRoll, end: aEight, focus: (lt) => [0, 0.06, -lt * 4.2 - 0.5], range: 3, bokeh: 3,
			render: (lt, d) => {
				const z = -lt * 4.2;
				return (
					<>
						<HdriEnv name="hdri_industrial" intensity={0.25} background="#120d0a" />
						<Mall />
						<group position={[0, 0.0007, (z + 3) / 2]} rotation={[0, Math.PI / 2, 0]}>
							<FoldSlab length={3 - z} width={0.11} thick={0.0006} theta={0} kind="tissue" perf={0.11} segs={8} />
						</group>
						<Roll radius={0.06} width={0.11} spin={-lt * 70} position={[0, 0.06, z - 0.06]} />
						<Cam t={lt} pos={[0.35, 0.28, z + 1.4 + lt * 0.3]} look={[0, 0.05, z - 1.5]} fov={44} />
					</>
				);
			}},
		// 14: eight hours: high crane, the strip folds back over itself
		{start: aEight, end: aMade, focus: () => [0, 0, -6], range: 6, bokeh: 1.5,
			render: (lt, d) => {
				const th = Math.PI * sm(0.1, d, lt);
				return (
					<>
						<HdriEnv name="hdri_industrial" intensity={0.25} background="#120d0a" />
						<Mall />
						<group position={[0, 0.01, -6]} rotation={[0, Math.PI / 2, 0]}>
							<FoldSlab length={16} width={0.4} thick={0.02} theta={th} layers={8} radius={0.12} kind="tissue" segs={400} />
						</group>
						<Cam t={lt} pos={lerp3([2.4, 5.2, 4], [1.6, 3.6, 1.5], sm(0, d, lt))} look={[0, 0, -6]} fov={46} />
					</>
				);
			}},
		// 15: fold twelve: the finished wad on the mall floor
		{start: aMade, end: aLayers, focus: () => [0, 0.08, 0], range: 0.5, bokeh: 5,
			render: (lt, d) => (
				<>
					<HdriEnv name="hdri_industrial" intensity={0.3} background="#120d0a" />
					<Mall />
					<Block size={RECORD} layers={48} />
					<spotLight position={[0.9, 2.2, 1.2]} angle={0.5} penumbra={0.8} intensity={14} decay={2} color="#fff1dc" castShadow />
					<Cam t={lt} pos={lerp3([-0.9, 0.35, 1.2], [-0.5, 0.25, 0.8], sm(0, d, lt))} look={[0, 0.1, 0]} fov={36} shake={lt < 0.3 ? 0.01 : 0} />
				</>
			)},
		// 16: 4,096 layers: extreme macro on the edge
		{start: aLayers, end: aNobody, bokeh: 1.5,
			render: (lt, d) => (
				<StudioDesk target={[0, 0, 0]} bg="#090807">
					<group position={[0, 0.14, 0]}>
						<FoldSlab length={0.9} width={1.2} thick={0.28} layers={64} theta={0} kind="tissue" stripe={0.9} />
					</group>
					<Cam t={lt} pos={lerp3([0.35, 0.22, 1.25], [0.08, 0.15, 0.82], sm(0, d, lt))} look={[0, 0.14, 0.6]} fov={30} />
				</StudioDesk>
			)},
		// 17-18: four record wads, 9 to 12
		...[0, 1].map((half): MShot => ({
			start: half ? aNob2 : aNobody,
			end: half ? aLimit : aNob2,
			focus: (lt, d) => [half ? 0.55 : -0.55, 0.08, 0],
			range: 0.6,
			bokeh: 4,
			render: (lt, d) => {
				const base = half ? aNob2 - aNobody : 0;
				const tt = base + lt, span = aLimit - aNobody;
				return (
					<StudioDesk target={[0, 0, 0]} bg="#0b0908">
						{[9, 10, 11, 12].map((n, i) => {
							const x = -0.6 + i * 0.4;
							const on = sm(span * (0.08 + i * 0.2), span * (0.08 + i * 0.2) + 0.25, tt);
							return (
								<group key={n}>
									<Block size={[RECORD[0] * 2 ** (12 - n), RECORD[1] / 2 ** (12 - n), RECORD[2]]} layers={Math.min(48, 2 ** (n - 6))} position={[x, 0, -0.2]} rotation={Math.PI / 2} />
									<Label text={String(n)} position={[x, 0.24 + 0.03 * on, 0.25]} size={0.15} color={on > 0.5 ? '#ffd23f' : '#8a8578'} opacity={0.35 + 0.65 * on} />
								</group>
							);
						})}
						<Cam t={lt} pos={half ? lerp3([0.2, 0.6, 1.4], [0.9, 0.5, 1.2], sm(0, d, lt)) : lerp3([-1.4, 0.55, 1.3], [-0.5, 0.6, 1.4], sm(0, d, lt))} look={[half ? 0.45 : -0.55, 0.28, 0]} fov={36} />
					</StudioDesk>
				);
			},
		})),
		// 19: pull back down the corridor along the strip
		{start: aLimit, end: aHow, focus: () => [0, 0, -2], range: 8, bokeh: 1.2,
			render: (lt, d) => (
				<>
					<HdriEnv name="hdri_industrial" intensity={0.25} background="#120d0a" />
					<Mall />
					<group position={[0, 0.0007, -40]} rotation={[0, Math.PI / 2, 0]}>
						<FoldSlab length={90} width={0.11} thick={0.0006} theta={0} kind="tissue" perf={0.11} segs={8} />
					</group>
					<Block size={RECORD} layers={48} position={[0, 0, 4.2]} rotation={Math.PI / 2} />
					<Cam t={lt} pos={lerp3([0, 0.5, 5.6], [0, 2.4, 9.5], sm(0, d, lt))} look={lerp3([0, 0.1, 3.5], [0, 0.4, -8], sm(0, d, lt))} fov={44} />
				</>
			)},
		// 20: back to a single sheet on the desk (loops into the hook)
		{start: aHow, end: end + 3, bokeh: 2.5, band: [0.28, 0.62],
			render: (lt, d) => (
a4(lt, 0, [0.55, 1.15, 1.0], 1.12 - 0.1 * sm(0, d, lt))),
		},
	];

	return (
		<Shell015
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			music={{src: 'assets/music_hyperfun.mp3', bed: 0.38}}
			leaks={[
				{at: aIn, hue: 30, seed: 3, strength: 0.35},
				{at: aGold, hue: 40, seed: 6, strength: 0.45},
				{at: aRoll, hue: 20, seed: 4, strength: 0.35},
				{at: aLimit, hue: 30, seed: 9, strength: 0.3},
			]}
			sfx={[
				...[aHook2, aEach, aWhy, aIn, aGold, aTeach, aMaths, aEvery, aAnswer, aRoll, aEight, aLayers, aNobody, aLimit].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.12})),
				{at: aMade + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.25},
				{at: aHook2 + 0.05, src: 'sfx/impactBell_heavy_001.wav', volume: 0.18},
			]}
			overlays={
				<>
					<Title kicker={HT[0]} text={HT[1]} at={0} until={aHook2} accent="#ffd23f" />
					<HookCounter at={0} until={aHook2} />
					<Title kicker={HT[2]} text={HT[3]} at={aHook2} until={aEach} accent="#ffd23f" />
					<Readout label="FOLDS" value="12" at={aHook2 + 0.15} until={aEach} color="#ffd23f" />
					<Title kicker="EVERY FOLD" text="Thickness doubles" at={aEach} until={aWhy} accent="#fff1d0" />
					<LayerCounter at={aEach} until={aWhy} />
					<Title kicker="WHY IT STUCK" text="Stuck at 7" at={aWhy} until={aIn} accent="#ffb36b" />
					<Title kicker="POMONA, CALIFORNIA" text="2002" at={aIn} until={aGot} accent="#9fd8ff" />
					<Title kicker="EXTRA CREDIT" text="Fold anything 12 times" at={aGot} until={aGold} accent="#9fd8ff" size={86} />
					<Title kicker="ATTEMPT 1" text="Gold foil" at={aGold} until={aTeach} accent={GOLD} />
					<Title kicker="THE TEACHER" text="Now do paper" at={aTeach} until={aMaths} accent="#ffffff" />
					<Title kicker="HER OWN EQUATION" text="Do the maths" at={aMaths} until={aEvery} accent="#9fe0c8" />
					<Title kicker="EVERY FOLD" text="The curve eats paper" at={aEvery} until={aAnswer} accent="#ffb24a" size={88} />
					<Title kicker="THE SOLUTION" text="Toilet paper" at={aAnswer} until={aRoll} accent="#fff1d0" />
					<Title kicker="ONE ROLL" text="1.2 km long" at={aRoll} until={aEight} accent="#fff1d0" />
					<Readout label="LENGTH" value="1,219 m" at={aRoll + 0.3} until={aEight} color="#fff1d0" />
					<Title kicker="A SHOPPING MALL" text="8 hours" at={aEight} until={aMade} accent="#ffcf8a" />
					<HoursCounter at={aEight} until={aMade} />
					<Title kicker="27 JAN 2002" text="Fold 12" at={aMade} until={aLayers} accent="#ffd23f" />
					<Readout label="FOLDS" value="12" at={aMade + 0.1} until={aLayers} color="#ffd23f" />
					<Title kicker="2 TO THE 12TH" text="4,096 layers" at={aLayers} until={aNobody} accent="#ffd23f" />
					<PowCounter at={aLayers} until={aNobody} />
					<Title kicker="GUINNESS: FIRST EVER" text="9, 10, 11, 12" at={aNobody} until={aLimit} accent="#ffd23f" />
					<Title kicker="THE REAL LIMIT" text="Not 7 folds" at={aLimit} until={aHow} accent="#ffb36b" />
					<Title kicker="THE REAL LIMIT" text="How much paper" at={aHow} until={end} accent="#ffd23f" />
				</>
			}
		/>
	);
};

/* ---------------------------------------------------------------- HUD counters */

const useT = () => useCurrentFrame() / useVideoConfig().fps;

const HookCounter: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useT();
	const d = until - at;
	const n = Math.min(7, Math.floor(sm(0.15, d * 0.85, t - at) * 7 + 0.02));
	return <Readout label="FOLDS" value={`${n} / 7`} at={at + 0.1} until={until} color={n >= 7 ? '#ff8a6a' : '#ffffff'} />;
};
const LayerCounter: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useT();
	const k = Math.min(4, Math.floor(sm(0.1, until - at, t - at) * 4 + 0.15));
	return <Readout label="LAYERS" value={`${2 ** k}`} at={at + 0.1} until={until} />;
};
const HoursCounter: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useT();
	const h = Math.min(8, Math.round(interpolate(t, [at + 0.2, until - 0.2], [0, 8], cl)));
	return <Readout label="HOURS FOLDING" value={`${h} h`} at={at + 0.1} until={until} color="#ffcf8a" />;
};
const PowCounter: React.FC<{at: number; until: number}> = ({at, until}) => {
	const t = useT();
	const v = Math.round(interpolate(t, [at + 0.2, until - 0.6], [1, 4096], {...cl, easing: Easing.in(Easing.cubic)}));
	return <Readout label="LAYERS" value={v.toLocaleString('en-GB')} at={at + 0.1} until={until} color="#ffd23f" />;
};
