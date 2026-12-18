import {staticFile} from 'remotion';
import type {Word} from './timing';
import type {BeatMap} from './beats';

/** Props every generic reel composition takes. variant 'A' is the main hook; 'B', 'C' are hook tests. */
export type ReelProps = {reel: string; variant: string; words: Word[]; voiceEnd: number; beats: BeatMap | null; music?: string};

const FIX: Record<string, string> = {sun: 'Sun', moon: 'Moon', earth: 'Earth', kilometers: 'kilometres', meters: 'metres', meter: 'metre', centimeters: 'centimetres', color: 'colour'};

export const voiceFile = (reel: string, variant: string) => `reels/${reel}/voice${variant === 'A' ? '' : '_' + variant}.wav`;

/** calculateMetadata for any reel: loads that variant's word timings and the music's beat map. */
export const reelMetadata = async ({props}: {props: ReelProps}) => {
	const sfx = props.variant === 'A' ? '' : '_' + props.variant;
	const raw: Word[] = await fetch(staticFile(`reels/${props.reel}/words${sfx}.json`)).then((r) => r.json());
	const words = raw.map((x) => {
		const m = x.w.match(/^([A-Za-z]+)(.*)$/);
		return m && FIX[m[1]] ? {...x, w: FIX[m[1]] + m[2]} : x;
	});
	let beats: BeatMap | null = null;
	if (props.music) {
		try { beats = await fetch(staticFile(props.music.replace(/\.mp3$/, '.beats.json'))).then((r) => r.json()); } catch { beats = null; }
	}
	const voiceEnd = words[words.length - 1].e;
	return {props: {...props, words, voiceEnd, beats}, durationInFrames: Math.ceil((voiceEnd + ((props as {loop?: boolean}).loop ? 0.3 : 0.35 + 1.6)) * 30)};
};
