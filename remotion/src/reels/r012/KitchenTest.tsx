import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {EffectComposer, Bloom, ToneMapping} from '@react-three/postprocessing';
import {ToneMappingMode} from 'postprocessing';
import {Cam} from '../../three/camera';
import {Kick, useCanvasReady} from '../../three/Kick';
import {Kitchen, Drop, PAN, PAN_FLOOR} from './kitchen';

/** Layout preview for 012 (not a reel). */
export const KitchenTest: React.FC<{pos: number[]; look: number[]; fov: number}> = ({pos, look, fov}) => {
	const ready = useCanvasReady();
	return (
		<AbsoluteFill>
			<ThreeCanvas width={1080} height={1920} shadows gl={{antialias: true}}>
				<Kitchen />
				<Drop position={[PAN[0], PAN_FLOOR + 0.008, PAN[2]]} t={0} />
				<Cam t={0} pos={pos} look={look} fov={fov} />
				<EffectComposer multisampling={0}>
					<Bloom mipmapBlur intensity={0.5} luminanceThreshold={0.9} />
					<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
				</EffectComposer>
				<Kick onReady={ready} />
			</ThreeCanvas>
		</AbsoluteFill>
	);
};
