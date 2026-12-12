import React, {useLayoutEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {staticFile, useDelayRender} from 'remotion';

/**
 * Suspense-free texture loading for this reel. useLoader suspensions that resolve one after another
 * (PBR set, then HDRI) left whole frames black in headless renders, so every image is loaded up front
 * with delayRender (outside the canvas) and read synchronously afterwards.
 */
const FILES = ['wood', 'concrete', 'plaster'].flatMap((n) => ['diff', 'nor', 'rough'].map((m) => `${n}_${m}`)).concat(['hdri_studio', 'hdri_industrial']);
const cache: Record<string, THREE.Texture> = {};

export const useLoad015 = () => {
	const [ready, setReady] = useState(FILES.every((f) => cache[f]));
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		if (ready) return;
		const h = delayRender('r015 textures');
		const loader = new THREE.TextureLoader();
		let alive = true;
		Promise.all(FILES.map((f) => (cache[f] ? Promise.resolve() : loader.loadAsync(staticFile(`assets/${f}.jpg`)).then((t) => void (cache[f] = t)))))
			.then(() => {
				if (alive) setReady(true);
				continueRender(h);
			})
			.catch(() => continueRender(h));
		return () => {
			alive = false;
		};
	}, [ready, delayRender, continueRender]);
	return ready;
};

export const usePBR015 = (name: string, repeat: [number, number]) =>
	useMemo(() => {
		const set = (k: string, srgb: boolean) => {
			const c = cache[`${name}_${k}`].clone();
			c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
			c.wrapS = c.wrapT = THREE.RepeatWrapping;
			c.repeat.set(repeat[0], repeat[1]);
			c.anisotropy = 8;
			c.needsUpdate = true;
			return c;
		};
		return {map: set('diff', true), normalMap: set('nor', false), roughnessMap: set('rough', false)};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [name, repeat[0], repeat[1]]);

const pmCache: Record<string, THREE.Texture> = {};
/** Image-based lighting from a tonemapped HDRI JPG plus a solid background colour. */
export const Hdri015: React.FC<{name: string; intensity?: number; background?: string}> = ({name, intensity = 1, background = '#000'}) => {
	const {gl, scene} = useThree();
	const env = useMemo(() => {
		if (pmCache[name]) return pmCache[name];
		const t = cache[name].clone();
		t.mapping = THREE.EquirectangularReflectionMapping;
		t.colorSpace = THREE.SRGBColorSpace;
		t.needsUpdate = true;
		const pm = new THREE.PMREMGenerator(gl);
		const out = pm.fromEquirectangular(t).texture;
		pm.dispose();
		return (pmCache[name] = out);
	}, [gl, name]);
	useLayoutEffect(() => {
		scene.environment = env;
		(scene as unknown as {environmentIntensity: number}).environmentIntensity = intensity;
		scene.background = new THREE.Color(background);
	}, [scene, env, intensity, background]);
	return null;
};
