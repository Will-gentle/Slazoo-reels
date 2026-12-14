import * as THREE from 'three';
import {nanGuard} from './assets';
import {useCallback, useEffect, useLayoutEffect, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {useDelayRender, useCurrentFrame} from 'remotion';

/** EffectComposer registers its render callback after Remotion's first advance, so the
 * first frame of every render worker came out black. Re-advance once mounted (after any
 * Suspense for textures has resolved) and hold the screenshot until that has happened. */
export const Kick: React.FC<{onReady?: () => void}> = ({onReady}) => {
	const {advance, gl, scene, camera} = useThree();
	const frame = useCurrentFrame();
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const handle = delayRender('post-processing first frame');
		let id = 0, alive = true;
		// Heavy scenes (real models, HDRs) need every shader compiled and texture uploaded before the
		// composer's first frame, or a render worker's first frame comes out black.
		scene.traverse((o) => {
			const m = (o as unknown as {material?: unknown}).material;
			(Array.isArray(m) ? m : m ? [m] : []).forEach((mat) => {
				nanGuard(mat as THREE.Material);
				Object.values(mat as Record<string, unknown>).forEach((v) => {
					if (v && (v as {isTexture?: boolean}).isTexture) gl.initTexture(v as never);
				});
			});
		});
		const done = () => {
			if (!alive) return;
			advance(performance.now());
			id = requestAnimationFrame(() => {
				advance(performance.now());
				id = requestAnimationFrame(() => {
					advance(performance.now());
					continueRender(handle);
					onReady?.();
				});
			});
		};
		gl.compileAsync(scene, camera).then(done, done);
		return () => {
			alive = false;
			cancelAnimationFrame(id);
			continueRender(handle);
		};
	}, [advance, continueRender, delayRender, gl, scene, camera, onReady]);
	useEffect(() => {
		advance(performance.now());
	}, [frame, advance]);
	return null;
};

/** Hold the screenshot from the very first render until everything inside the 3D canvas (models, HDRs,
 * textures loaded through Suspense) has mounted and drawn once. Use: const ready = useCanvasReady(); <Kick onReady={ready} /> */
export const useCanvasReady = () => {
	const {delayRender, continueRender} = useDelayRender();
	const [handle] = useState(() => delayRender('3D assets loading', {timeoutInMilliseconds: 170000}));
	return useCallback(() => continueRender(handle), [continueRender, handle]);
};
