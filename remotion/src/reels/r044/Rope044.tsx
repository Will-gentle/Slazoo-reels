import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title} from '../../lib/type';
import {findAnchors, wordTime, type Word} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {smoother} from '../../lib/motion';
import {Ground, Globe, Ball, SunRing, Books, ringPoint, GLOW_START, GLOBE_Y} from './scenes';

const GAP = 1 / (2 * Math.PI); // 0.159 m: the whole point of the reel

/** Whisper splits "40,075" into "40" + ",075": join them for the captions. */
const joinNumbers = (ws: Word[]) => ws.reduce<Word[]>((out, w) => {
	if (out.length && /^[,.]\d/.test(w.w)) out[out.length - 1] = {...out[out.length - 1], w: out[out.length - 1].w + w.w, e: w.e};
	else out.push(w);
	return out;
}, []);

// camera for the +1 metre close-up: just outside the glowing splice, looking along the rope
const glowAt = GLOW_START + 0.03 * Math.PI * 2;
const gp = ringPoint(glowAt);
const out = [gp[0], gp[1] - GLOBE_Y, gp[2]];
const ol = Math.hypot(out[0], out[1], out[2]);
const glowCam = [gp[0] + (out[0] / ol) * 0.2 + 0.7, gp[1] + 0.55, gp[2] + 3.6];
const ANCHORS = ['Wrap a rope', 'Add one', 'Lift it', 'How high', 'Nope', "Here's why", 'A circle', "The Earth's size", 'A football', 'The Sun', 'William Whiston', 'Save it'];

export const Rope044: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aWrap, aAdd, aLift, aHow, aNope, aWhy, aCircle, aSize, aBall, aSun, aWhis, aSave] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const aAdds = wordTime(words, 'adds', aCircle);
	const cap = joinNumbers(words);
	const lens = (focus: number, bokeh: number, range: number) => () => ({focus, bokeh, range});
	const globeWide = [{t: 0, pos: [0.7, 2.3, 10.8], look: [0.12, 1.45, 0], fov: 30}];
	const shots: Shot[] = [
		// HOOK: ground level, the rope floating 16 cm up, the cat beside it, the bracket measuring the gap
		{
			start: 0,
			end: aWrap,
			render: (lt) => (
				<Ground
					t={lt}
					gap={GAP}
					keys={[
						{t: 0, pos: [0.5, 0.42, 1.32], look: [0.02, 0.07, 0], fov: 30},
						{t: 0.3, pos: [0.45, 0.44, 1.22], look: [0.02, 0.07, 0], fov: 30, dur: 2},
					]}
				/>
			),
			lens: lens(1.3, 2.6, 0.3),
		},
		// the rope draws itself round the equator
		{
			start: aWrap,
			end: aAdd,
			render: (lt, d) => (
				<Globe t={lt} progress={smoother(lt / Math.max(0.5, d - 0.4))} keys={[{t: 0, pos: [2.2, 2.7, 10.4], look: [0.12, 1.5, 0], fov: 30}, {t: 0.2, pos: [0.7, 2.3, 10.8], look: [0.12, 1.45, 0], fov: 30, dur: 2.2}]} />
			),
		},
		// +1 metre spliced in (glowing)
		{
			start: aAdd,
			end: aLift,
			render: (lt) => <Globe t={lt} addGlow={0.6 + 0.4 * Math.sin(lt * 5)} keys={[{t: 0, pos: glowCam, look: gp, fov: 34}, {t: 0.05, pos: [glowCam[0] * 0.97, glowCam[1] - 0.04, glowCam[2] * 0.97], look: gp, fov: 32, dur: 1.4}]} />,
			lens: lens(3.7, 2.2, 0.6),
		},
		// lifted evenly (gap exaggerated so it can be seen)
		{start: aLift, end: aHow, render: (lt, d) => <Globe t={lt} lift={0.06 * smoother(lt / Math.max(0.5, d * 0.7))} keys={globeWide} />},
		// how high? ground level, rope just above the floor
		{
			start: aHow,
			end: aNope,
			render: (lt) => <Ground t={lt} gap={0.004} ghost={0} bracket={0} tape={false} keys={[{t: 0, pos: [0.34, 0.11, 0.46], look: [0, 0.01, 0], fov: 28}, {t: 0.1, pos: [0.3, 0.1, 0.42], look: [0, 0.01, 0], fov: 28, dur: 2}]} />,
			lens: lens(0.43, 3, 0.15),
		},
		// nope: it rises to 16 cm, the cat could crawl under
		{
			start: aNope,
			end: aWhy,
			render: (lt) => (
				<Ground
					t={lt}
					cat
					tape={false}
					gap={0.004 + (GAP - 0.004) * smoother(lt / 0.8)}
					bracket={smoother((lt - 0.6) / 0.4)}
					keys={[{t: 0, pos: [0.3, 0.12, 0.5], look: [-0.05, 0.03, 0], fov: 28}, {t: 0.1, pos: [0.5, 0.42, 1.36], look: [-0.19, 0.135, 0], fov: 30, dur: 1.2}]}
				/>
			),
			lens: lens(1.35, 2.4, 0.35),
		},
		// here's why: top-down on the globe, the ring and its radius
		{
			start: aWhy,
			end: aSize,
			render: (lt) => (
				<Globe
					t={lt}
					flat
					lift={0.12}
					radius={smoother((lt - (aCircle - aWhy)) / 0.7)}
					delta={smoother((lt - (aAdds - aWhy)) / 0.6)}
					keys={[{t: 0, pos: [0.01, GLOBE_Y + 9.2, 0.35], look: [0, GLOBE_Y, 0], fov: 30}, {t: aCircle - aWhy, pos: [0.01, GLOBE_Y + 8.4, 0.35], look: [0, GLOBE_Y, 0], fov: 30, roll: 0.07, dur: 1.2}]}
				/>
			),
		},
		// the Earth's size never shows up: the globe shrinks, the gap stays
		{start: aSize, end: aBall, render: (lt, d) => <Globe t={lt} lift={0.06} scale={1 - 0.75 * smoother(lt / Math.max(0.5, d))} keys={[{t: 0, pos: [0.7, 2.3, 10.8], look: [0.12, 1.45, 0], fov: 30}, {t: 0.3, pos: [0.4, 1.7, 6.2], look: [0.05, 1.4, 0], fov: 30, dur: Math.max(1, aBall - aSize - 0.6)}]} />},
		// a real football with the same 16 cm halo of rope
		{
			start: aBall,
			end: aSun,
			render: (lt) => <Ball t={lt} lift={GAP} keys={[{t: 0, pos: [0.9, 0.55, 2.4], look: [0.07, 0.15, 0], fov: 30}, {t: 0.3, pos: [0.84, 0.52, 2.25], look: [0.07, 0.15, 0], fov: 30, dur: 2}]} />,
			lens: lens(2.4, 3.2, 0.35),
		},
		{start: aSun, end: aWhis, render: (lt) => <SunRing t={lt} keys={[{t: 0, pos: [0.4, 1.6, 11.5], look: [0, 0.55, 0], fov: 30}, {t: 0.2, pos: [0.2, 1.5, 10.8], look: [0, 0.55, 0], fov: 30, dur: 2}]} />},
		{start: aWhis, end: aSave, render: (lt) => <Books t={lt} keys={[{t: 0, pos: [1.9, 1.45, 2.5], look: [0.2, 0.78, -0.1], fov: 32}, {t: 0.2, pos: [1.8, 1.4, 2.35], look: [0.2, 0.78, -0.1], fov: 32, dur: 2}]} />, lens: lens(2.8, 1.6, 0.6)},
		{start: aSave, end: end + 3, render: (lt) => <Ground t={lt} gap={GAP} keys={[{t: 0, pos: [0.45, 0.44, 1.22], look: [0.02, 0.07, 0], fov: 30}, {t: 0.2, pos: [0.9, 0.62, 2.3], look: [0, 0.1, 0], fov: 30, dur: 2.4}]} />},
	];
	return (
		<ReelShell
			words={cap}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 0.6, threshold: 0.88, saturation: 0, grain: 0.14, vignette: 0.7}}
			music={music ? {src: music, bed: 0.35} : undefined}
			leaks={[{at: aNope, hue: 40, seed: 3, strength: 0.4}, {at: aBall, hue: 200, seed: 5, strength: 0.35}]}
			overlays={
				<>
					<Title kicker="ONE EXTRA METRE" text="16 cm" at={0} until={aWrap} size={150} />
					<Title kicker="EQUATOR" text="40,075 km" at={aWrap + 0.3} until={aAdd} size={112} />
					<Title kicker="ROPE" text="+1 m" at={aAdd + 0.1} until={aLift} size={150} />
					<Title kicker="GAP EXAGGERATED" text="Lifted evenly" at={aLift + 0.2} until={aHow} />
					<Title kicker="HOW HIGH?" text="Thinner than a hair?" at={aHow} until={aNope} />
					<Title kicker="GAP" text="16 cm" at={aNope + 0.9} until={aWhy} size={150} />
					<Title kicker="HERE'S WHY" text="C = 2πr" at={aWhy} until={aAdds} keepCase />
					<Title kicker="ONE EXTRA METRE" text="Δr = 1 ÷ 2π" at={aAdds} until={aSize} keepCase />
					<Title kicker="EARTH'S SIZE" text="Doesn't matter" at={aSize} until={aBall} />
					<Title kicker="FOOTBALL" text="16 cm" at={aBall + 0.4} until={aSun} size={150} />
					<Title kicker="THE SUN" text="16 cm" at={aSun + 0.4} until={aWhis} size={150} />
					<Title kicker="WILLIAM WHISTON" text="1702" at={aWhis} until={aSave} size={150} />
					<Title kicker="SAVE IT" text="Ask a friend" at={aSave} until={end} />
				</>
			}
		/>
	);
};
