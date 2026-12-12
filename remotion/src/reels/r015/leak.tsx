import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

/** Light leak drawn with CSS gradients (screen blend). The shared WebGL light-leak effect opens an
 * extra GL context per leak, and next to this reel's heavy fur scenes that cost the 3D canvas its
 * context (white frames locally, hangs on CI). This one costs nothing on the GPU side. */
export const CssLeak: React.FC<{at: number; dur?: number; hue?: number; strength?: number; seed?: number}> = ({at, dur = 0.7, hue = 30, strength = 0.5, seed = 1}) => {
	const t = useCurrentFrame() / useVideoConfig().fps;
	if (t < at - dur / 2 || t > at + dur / 2) return null;
	const p = interpolate(t, [at - dur / 2, at + dur / 2], [0, 1]);
	const env = Math.sin(Math.PI * p);
	const dir = seed % 2 ? 1 : -1;
	const x = 50 + dir * (p - 0.5) * 120, y = 30 + (seed % 3) * 20;
	const c1 = `hsla(${hue}, 100%, 62%, 0.95)`, c2 = `hsla(${hue + 25}, 100%, 70%, 0.6)`, c3 = `hsla(${hue - 20}, 100%, 55%, 0.45)`;
	return (
		<AbsoluteFill
			style={{
				mixBlendMode: 'screen',
				opacity: strength * env,
				background: `radial-gradient(ellipse 55% 40% at ${x}% ${y}%, ${c1}, transparent 70%), radial-gradient(ellipse 80% 30% at ${100 - x}% ${y + 35}%, ${c2}, transparent 70%), radial-gradient(ellipse 120% 60% at ${x * 0.6 + 20}% 100%, ${c3}, transparent 75%)`,
			}}
		/>
	);
};
