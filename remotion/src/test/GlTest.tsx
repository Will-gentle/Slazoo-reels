import React from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig, AbsoluteFill} from 'remotion';
import {Kick} from '../three/Kick';
import {EffectComposer, Bloom, Vignette} from '@react-three/postprocessing';
export const GlTest: React.FC = () => {
	const f = useCurrentFrame();
	const {width, height} = useVideoConfig();
	return (
		<AbsoluteFill style={{background: 'black'}}>
			<ThreeCanvas width={width} height={height} camera={{position: [0, 0, 6], fov: 40}}>
				<ambientLight intensity={0.4} />
				<directionalLight position={[3, 2, 4]} intensity={2} />
				<mesh rotation={[0, f * 0.03, 0]}>
					<sphereGeometry args={[1, 64, 64]} />
					<meshStandardMaterial color="#3b82f6" />
				</mesh>
				<mesh position={[1.6, 1.5, -2]}>
					<sphereGeometry args={[0.5, 32, 32]} />
					<meshBasicMaterial color={[6, 4, 1.5]} toneMapped={false} />
				</mesh>
				<EffectComposer multisampling={0}>
					<Bloom mipmapBlur intensity={1.2} luminanceThreshold={0.9} />
					<Vignette darkness={0.6} />
				</EffectComposer>
				<Kick />
			</ThreeCanvas>
		</AbsoluteFill>
	);
};
