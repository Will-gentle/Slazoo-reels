import React from 'react';
import {Composition, staticFile} from 'remotion';
import {SunVanished, type SunProps} from './reels/SunVanished';

export const RemotionRoot: React.FC = () => (
	<Composition
		id="SunVanished"
		component={SunVanished}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={60 * 30}
		defaultProps={{words: [], voiceSrc: 'reels/001/voice.wav', voiceEnd: 38} as SunProps}
		calculateMetadata={async ({props}) => {
			const words = await fetch(staticFile('reels/001/words.json')).then((r) => r.json());
			const voiceEnd = words[words.length - 1].e;
			return {props: {...props, words, voiceEnd}, durationInFrames: Math.ceil((voiceEnd + 0.35 + 1.6) * 30)};
		}}
	/>
);
