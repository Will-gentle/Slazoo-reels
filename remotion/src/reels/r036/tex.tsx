import {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {staticFile, useDelayRender} from 'remotion';

/** Texture loading without Suspense. With several suspending useLoader calls in one shot, the
 * post-processed canvas came out black on the first rendered frame. Here the texture object is
 * returned at once; the frame is held with delayRender until the image arrives, then the canvas
 * is re-advanced so the screenshot includes it. */
type Entry = {tex: THREE.Texture; ready: boolean; promise: Promise<void>};
const cache = new Map<string, Entry>();
const entry = (path: string): Entry => {
	let e = cache.get(path);
	if (!e) {
		const tex = new THREE.Texture();
		let res: () => void = () => {};
		const promise = new Promise<void>((r) => (res = r));
		e = {tex, ready: false, promise};
		const img = new Image();
		img.onload = () => {
			tex.image = img;
			tex.needsUpdate = true;
			e!.ready = true;
			res();
		};
		img.onerror = () => res();
		img.src = staticFile(path);
		cache.set(path, e);
	}
	return e;
};

export const useTexture = (path: string, srgb = true, repeat: [number, number] = [1, 1]) => {
	const {advance} = useThree();
	const {delayRender, continueRender} = useDelayRender();
	const e = entry(path);
	useLayoutEffect(() => {
		if (e.ready) return;
		const h = delayRender(`texture ${path}`);
		let alive = true;
		e.promise.then(() => {
			if (!alive) return;
			requestAnimationFrame(() => {
				advance(performance.now());
				continueRender(h);
			});
		});
		return () => {
			alive = false;
			continueRender(h);
		};
	}, [e, path, advance, delayRender, continueRender]);
	return useMemo(() => {
		const c = e.tex.clone();
		c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
		c.wrapS = c.wrapT = THREE.RepeatWrapping;
		c.repeat.set(repeat[0], repeat[1]);
		c.anisotropy = 8;
		c.needsUpdate = true;
		return c;
		// re-clone once the image is there
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [e, e.ready, srgb, repeat[0], repeat[1]]);
};

export const usePBR = (name: string, repeat: number | [number, number] = 1) => {
	const r: [number, number] = Array.isArray(repeat) ? repeat : [repeat, repeat];
	return {
		map: useTexture(`assets/${name}_diff.jpg`, true, r),
		normalMap: useTexture(`assets/${name}_nor.jpg`, false, r),
		roughnessMap: useTexture(`assets/${name}_rough.jpg`, false, r),
	};
};

/** Image-based light (equirect) from a tonemapped Poly Haven HDRI. */
export const Env: React.FC<{name?: string; intensity?: number; bg?: string}> = ({name = 'hdri_studio', intensity = 1, bg = '#000000'}) => {
	const {scene} = useThree();
	const t = useTexture(`assets/${name}.jpg`);
	useLayoutEffect(() => {
		t.mapping = THREE.EquirectangularReflectionMapping;
		scene.environment = t.image ? t : null;
		(scene as unknown as {environmentIntensity: number}).environmentIntensity = intensity;
		scene.background = new THREE.Color(bg);
	}, [scene, t, intensity, bg]);
	return null;
};
