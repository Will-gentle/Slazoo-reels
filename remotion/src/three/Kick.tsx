import {useEffect, useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {useDelayRender, useCurrentFrame} from 'remotion';

/** EffectComposer registers its render callback after Remotion's first advance, so the
 * first frame of every render worker came out black. Re-advance once mounted (after any
 * Suspense for textures has resolved) and hold the screenshot until that has happened. */
export const Kick: React.FC = () => {
	const {advance} = useThree();
	const frame = useCurrentFrame();
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const handle = delayRender('post-processing first frame');
		const id = requestAnimationFrame(() => {
			advance(performance.now());
			continueRender(handle);
		});
		return () => {
			cancelAnimationFrame(id);
			continueRender(handle);
		};
	}, [advance, continueRender, delayRender]);
	useEffect(() => {
		advance(performance.now());
	}, [frame, advance]);
	return null;
};
