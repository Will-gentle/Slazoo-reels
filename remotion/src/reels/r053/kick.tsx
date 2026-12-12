import {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame, useDelayRender} from 'remotion';

/** Shared Kick re-advances once after mount, but in scenes where nothing suspends the
 * post-processing pass registers later than that, and the still comes out black. This waits a few
 * animation frames, advancing each time, before letting Remotion take the screenshot. Mounted inside
 * every shot of this reel, so it also runs again after each cut. */
export const Settle: React.FC = () => {
	const {advance} = useThree();
	const frame = useCurrentFrame();
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const handle = delayRender('053 settle');
		let n = 0, id = 0;
		const tick = () => {
			advance(performance.now());
			if (++n < 3) id = requestAnimationFrame(tick);
			else continueRender(handle);
		};
		id = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(id);
			continueRender(handle);
		};
	}, [advance, continueRender, delayRender, frame]);
	return null;
};
