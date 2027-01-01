import React from 'react';
import {Composition, staticFile} from 'remotion';
import {SunVanished, type SunProps} from './reels/SunVanished';
import {GlTest} from './test/GlTest';
import {SunReel3D, type Sun3DProps} from './reels/SunReel3D';
import {TemplateReel} from './reels/TemplateReel';
import {reelMetadata, type ReelProps} from './lib/reel';
import {Jellyfish048} from './reels/r048/Jellyfish048';
import {Mpemba033} from './reels/r033/Mpemba033';
import {Height023} from './reels/r023/Height023';
import {M2Test} from './reels/m2test/M2Test';
import {KitchenTest} from './reels/r012/KitchenTest';
import {Leiden012} from './reels/r012/Leiden012';
import {Mammoth053} from './reels/r053/Mammoth053';
import {Choice036} from './reels/r036/Choice036';
import {Fold015} from './reels/r015/Fold015';
import {Rope044} from './reels/r044/Rope044';
import {Doors019} from './reels/r019/Doors019';
import {Digit043} from './reels/r043/Digit043';
import {Deck017} from './reels/r017/Deck017';
import {Nose022} from './reels/r022/Nose022';
import {Earth057} from './reels/r057/Earth057';
import {Spin003} from './reels/r003/Spin003';
import {Moon002} from './reels/r002/Moon002';
import {Sugar009} from './reels/r009/Sugar009';
import {Catch063} from './reels/r063/Catch063';
import {Hole034} from './reels/r034/Hole034';
import {Bear047} from './reels/r047/Bear047';
import {Million046} from './reels/r046/Million046';
import {Days065} from './reels/r065/Days065';
import {Tacoma030} from './reels/r030/Tacoma030';
import {Beam029} from './reels/r029/Beam029';
import {Flask056} from './reels/r056/Flask056';
import {Saturn011} from './reels/r011/Saturn011';
import {Octopus064} from './reels/r064/Octopus064';
import {Space028} from './reels/r028/Space028';
import {Suit069} from './reels/r069/Suit069';
import {Ant067} from './reels/r067/Ant067';
import {Jupiter070} from './reels/r070/Jupiter070';
import {Turtle066} from './reels/r066/Turtle066';

export const RemotionRoot: React.FC = () => (
	<>
	<Composition id="GlTest" component={GlTest} width={1080} height={1920} fps={30} durationInFrames={60} />
	{/* New reels: one Composition each, all using reelMetadata (props: reel folder + hook variant). */}
	<Composition id="Jellyfish048" component={Jellyfish048} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '048-immortal-jellyfish', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_ether_vox.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Saturn011" component={Saturn011} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '011-saturn-bath', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_ice_flow.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Suit069" component={Suit069} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '069-spacesuit-leak', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_dark_times.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Ant067" component={Ant067} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '067-floating-ant', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_dark_times.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Turtle066" component={Turtle066} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '066-turtle-race', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_dark_times.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Jupiter070" component={Jupiter070} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '070-jupiter-close', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_dark_times.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Space028" component={Space028} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '028-space-bomb', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_dark_times.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Octopus064" component={Octopus064} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '064-octopus-arms', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_mining_by_moonlight.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Leiden012" component={Leiden012} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '012-leidenfrost', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_deliberate_thought.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="KitchenTest" component={KitchenTest} width={1080} height={1920} fps={30} durationInFrames={30} defaultProps={{pos: [0.9, 1.6, 1.6], look: [-0.1, 0.86, 0.1], fov: 40}} />
	<Composition id="M2Test" component={M2Test} width={1080} height={1920} fps={30} durationInFrames={90} />
	<Composition id="Height023" component={Height023} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '023-shorter-tonight', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_space_fighter_loop.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Mpemba033" component={Mpemba033} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '033-hot-water-freezes', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_ouroboros.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Mammoth053" component={Mammoth053} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '053-mammoths-pyramids', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_ice_flow.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Choice036" component={Choice036} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '036-brain-decides-first', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_deliberate_thought.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Rope044" component={Rope044} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '044-rope-round-earth', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Doors019" component={Doors019} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '019-three-doors', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Deck017" component={Deck017} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '017-shuffled-deck', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_unanswered_questions.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Bear047" component={Bear047} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '047-tardigrade-space', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Tacoma030" component={Tacoma030} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '030-tacoma-bridge', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Days065" component={Days065} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '065-lost-eleven-days', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_echoes_of_time_v2.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Million046" component={Million046} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '046-one-in-a-million', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Hole034" component={Hole034} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '034-black-hole', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_crossing_the_chasm.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Catch063" component={Catch063} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '063-starship-catch', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_crossing_the_chasm.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Sugar009" component={Sugar009} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '009-neutron-sugar', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_echoes_of_time_v2.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Moon002" component={Moon002} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '002-moon-vanished', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_mining_by_moonlight.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Spin003" component={Spin003} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '003-earth-stops', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_crossing_the_chasm.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Earth057" component={Earth057} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '057-fall-through-earth', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_crossing_the_chasm.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Nose022" component={Nose022} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '022-nose-deleted', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_unanswered_questions.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Digit043" component={Digit043} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '043-first-digit', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_investigations.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Fold015" component={Fold015} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '015-paper-12-folds', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_hyperfun.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Beam029" component={Beam029} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '029-head-in-beam', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_volatile_reaction.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition id="Flask056" component={Flask056} width={1080} height={1920} fps={30} durationInFrames={300}
		defaultProps={{reel: '056-space-flask', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_mining_by_moonlight.mp3'} as ReelProps}
		calculateMetadata={reelMetadata} />
	<Composition
		id="TemplateReel"
		component={TemplateReel}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={300}
		defaultProps={{reel: '001-sun-vanished', variant: 'A', words: [], voiceEnd: 10, beats: null, music: 'assets/music_lightless_dawn.mp3'} as ReelProps}
		calculateMetadata={reelMetadata}
	/>
	<Composition
		id="SunReel3D"
		component={SunReel3D}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={60 * 30}
		defaultProps={{words: [], voiceEnd: 46, music: 'assets/music_lightless_dawn.mp3'} as Sun3DProps}
		calculateMetadata={async ({props}) => {
			const fix: Record<string, string> = {sun: 'Sun', moon: 'Moon', kilometers: 'kilometres'};
			const raw: {w: string; s: number; e: number}[] = await fetch(staticFile('reels/001/words.json')).then((r) => r.json());
			const words = raw.map((x) => {
				const m = x.w.match(/^([A-Za-z]+)(.*)$/);
				return m && fix[m[1]] ? {...x, w: fix[m[1]] + m[2]} : x;
			});
			const voiceEnd = words[words.length - 1].e;
			return {props: {...props, words, voiceEnd}, durationInFrames: Math.ceil((voiceEnd + 0.35 + 1.6) * 30)};
		}}
	/>
	<Composition
		id="SunVanished"
		component={SunVanished}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={60 * 30}
		defaultProps={{words: [], voiceSrc: 'reels/001/voice.wav', voiceEnd: 38} as SunProps}
		calculateMetadata={async ({props}) => {
			const fix: Record<string, string> = {sun: 'Sun', moon: 'Moon', kilometers: 'kilometres'};
			const raw: {w: string; s: number; e: number}[] = await fetch(staticFile('reels/001/words.json')).then((r) => r.json());
			const words = raw.map((x) => {
				const m = x.w.match(/^([A-Za-z]+)(.*)$/);
				return m && fix[m[1]] ? {...x, w: fix[m[1]] + m[2]} : x;
			});
			const voiceEnd = words[words.length - 1].e;
			return {props: {...props, words, voiceEnd}, durationInFrames: Math.ceil((voiceEnd + 0.35 + 1.6) * 30)};
		}}
	/>

	</>
);
