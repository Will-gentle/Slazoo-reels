import React from 'react';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title, Callout} from '../../lib/type';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {smoother} from '../../lib/motion';
import {Ground, Globe, Ball, SunRing, Books} from './scenes';

const GAP = 1 / (2 * Math.PI); // 0.159 m: the whole point of the reel
const ANCHORS = ['Wrap a rope', 'Add one metre', 'Lift it', 'How high', 'Nope', "Here's why", 'A circle', "The Earth's size", 'A football', 'The Sun', 'William Whiston', 'Save it'];

export const Rope044: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats, music}) => {
	const raw = findAnchors(words, ANCHORS);
	const [aWrap, aAdd, aLift, aHow, aNope, aWhy, aCircle, aSize, aBall, aSun, aWhis, aSave] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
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
			render: (lt) => <Globe t={lt} addGlow={0.9} keys={[{t: 0, pos: [1.9, 1.5, 1.6], look: [0.55, 1.25, 0.5], fov: 30}]} />,
			lens: lens(1.6, 2, 0.5),
		},
		// lifted evenly (gap exaggerated so it can be seen)
		{start: aLift, end: aHow, render: (lt, d) => <Globe t={lt} lift={0.06 * smoother(lt / Math.max(0.5, d * 0.7))} keys={globeWide} />},
		// how high? ground level, rope just above the floor
		{
			start: aHow,
			end: aNope,
			render: (lt) => <Ground t={lt} gap={0.004} cat={false} bracket={0} keys={[{t: 0, pos: [0.35, 0.03, 0.4], look: [-0.2, 0.01, 0], fov: 28}]} />,
			lens: lens(0.45, 3, 0.2),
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
					keys={[{t: 0, pos: [0.35, 0.05, 0.45], look: [-0.2, 0.05, 0], fov: 28}, {t: 0.1, pos: [0.75, 0.16, 0.95], look: [-0.3, 0.11, 0], fov: 30, dur: 1.4}]}
				/>
			),
			lens: lens(1.0, 3, 0.45),
		},
		// here's why: top-down on the globe, the ring and its radius
		{start: aWhy, end: aSize, render: (lt) => <Globe t={lt} lift={0.06} keys={[{t: 0, pos: [0.05, 6.2, 0.6], look: [0, 1.35, 0], fov: 32}, {t: aCircle - aWhy, pos: [0.05, 5.6, 0.6], look: [0, 1.35, 0], fov: 32, dur: 1.4}]} />},
		// the Earth's size never shows up: the globe shrinks, the gap stays
		{start: aSize, end: aBall, render: (lt, d) => <Globe t={lt} lift={0.06} scale={1 - 0.75 * smoother(lt / Math.max(0.5, d))} keys={globeWide} />},
		// a real football with the same 16 cm halo of rope
		{
			start: aBall,
			end: aSun,
			render: (lt) => <Ball t={lt} lift={GAP} keys={[{t: 0, pos: [0.9, 0.55, 2.4], look: [0.07, 0.15, 0], fov: 30}, {t: 0.3, pos: [0.84, 0.52, 2.25], look: [0.07, 0.15, 0], fov: 30, dur: 2}]} />,
			lens: lens(2.4, 3.2, 0.35),
		},
		{start: aSun, end: aWhis, render: (lt) => <SunRing t={lt} keys={[{t: 0, pos: [0, 0.9, 4.4], look: [0, 0, 0], fov: 36}]} />},
		{start: aWhis, end: aSave, render: (lt) => <Books t={lt} keys={[{t: 0, pos: [0.7, 1.15, 0.9], look: [0, 0.82, 0], fov: 32}]} />, lens: lens(1.15, 2, 0.4)},
		{start: aSave, end: end + 3, render: (lt) => <Ground t={lt} gap={GAP} keys={[{t: 0, pos: [1.4, 0.3, 1.8], look: [-0.4, 0.1, 0], fov: 32}]} />},
	];
	return (
		<ReelShell
			words={words}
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
					<Callout text="gap not to scale" x={540} y={760} at={aLift + 0.6} until={aHow} dx={-150} dy={-160} />
					<Title kicker="HOW HIGH?" text="Thinner than a hair?" at={aHow} until={aNope} />
					<Title kicker="GAP" text="16 cm" at={aNope + 0.9} until={aWhy} size={150} />
					<Title kicker="HERE'S WHY" text="C = 2πr" at={aWhy} until={aCircle + 1.2} />
					<Title kicker="ONE EXTRA METRE" text="Δr = 1 ÷ 2π" at={aCircle + 1.2} until={aSize} />
					<Title kicker="EARTH'S SIZE" text="Doesn't matter" at={aSize} until={aBall} />
					<Title kicker="FOOTBALL" text="16 cm" at={aBall + 0.4} until={aSun} size={150} />
					<Title kicker="THE SUN" text="16 cm" at={aSun + 0.4} until={aWhis} size={150} />
					<Title kicker="WILLIAM WHISTON" text="1702" at={aWhis} until={aSave} size={150} />
					<Title kicker="ONE METRE" text="Make them guess" at={aSave} until={end} />
				</>
			}
		/>
	);
};
