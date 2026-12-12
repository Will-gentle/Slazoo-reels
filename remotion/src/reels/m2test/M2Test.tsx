import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {EffectComposer, DepthOfField, Bloom, ToneMapping, Vignette} from '@react-three/postprocessing';
import {ToneMappingMode} from 'postprocessing';
import {Model, HdrLight, KeyLight} from '../../three/assets';
import {usePBR} from '../../three/pbr';
import {Cam} from '../../three/camera';
import {camPath, lensPath} from '../../lib/motion';
import {Kick, useCanvasReady} from '../../three/Kick';

const Floor: React.FC = () => {
	const m = usePBR('acg_wood_floor', 3);
	return (
		<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
			<planeGeometry args={[8, 8]} />
			<meshStandardMaterial {...m} />
		</mesh>
	);
};
/** Toolkit test scene (not a reel): real models, HDR light, soft shadows, ambientCG floor, camera path, depth of field. */
export const M2Test: React.FC = () => {
	const t = useCurrentFrame() / 30;
	const ready = useCanvasReady();
	const c = camPath([{t: 0, pos: [1.6, 1.2, 2.4], look: [0, 0.55, 0], fov: 34}, {t: 1, pos: [0.6, 0.9, 1.6], look: [0, 0.6, 0], fov: 30, dur: 1}], t);
	const l = lensPath([{t: 0, focus: 2.6, bokeh: 3}], t);
	return (
		<AbsoluteFill style={{background: '#000'}}>
			<ThreeCanvas width={1080} height={1920} shadows gl={{antialias: true}}>
				<HdrLight name="hdr_interior_warm" intensity={0.9} background blur={0.4} bgIntensity={0.6} />
				<KeyLight position={[2.5, 4, 2]} intensity={2.2} />
				<Floor />
				<Model name="table_wood" />
				<Model name="book_set" position={[0.15, 0.75, 0.05]} />
				<Model name="lamp_desk" position={[-0.35, 0.75, -0.1]} rotation={[0, 0.7, 0]} />
				<Model name="chair" position={[0.2, 0, 0.75]} rotation={[0, Math.PI + 0.3, 0]} />
				<Cam t={t} pos={c.pos} look={c.look} fov={c.fov} roll={c.roll} />
				<EffectComposer multisampling={0}>
					<DepthOfField focusDistance={l.focus} focusRange={0.6} bokehScale={l.bokeh} resolutionScale={0.75} />
					<Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.9} />
					<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
					<Vignette darkness={0.5} offset={0.3} />
				</EffectComposer>
				<Kick onReady={ready} />
			</ThreeCanvas>
		</AbsoluteFill>
	);
};
