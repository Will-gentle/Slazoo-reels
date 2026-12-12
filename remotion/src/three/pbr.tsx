import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useLoader, useThree} from '@react-three/fiber';
import {staticFile} from 'remotion';

/** Poly Haven (CC0) PBR set fetched into public/assets as <name>_diff/_nor/_rough.jpg.
 * Returns maps for meshStandardMaterial / meshPhysicalMaterial, tiled `repeat` times. */
export const usePBR = (name: string, repeat: number | [number, number] = 1, metal = false) => {
	const files = [`assets/${name}_diff.jpg`, `assets/${name}_nor.jpg`, `assets/${name}_rough.jpg`, ...(metal ? [`assets/${name}_metal.jpg`] : [])];
	const [diff, nor, rough, met] = useLoader(THREE.TextureLoader, files.map((p) => staticFile(p)));
	return useMemo(() => {
		const r = Array.isArray(repeat) ? repeat : [repeat, repeat];
		const set = (t: THREE.Texture, srgb: boolean) => {
			const c = t.clone();
			c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
			c.wrapS = c.wrapT = THREE.RepeatWrapping;
			c.repeat.set(r[0], r[1]);
			c.anisotropy = 8;
			c.needsUpdate = true;
			return c;
		};
		return {map: set(diff, true), normalMap: set(nor, false), roughnessMap: set(rough, false), ...(met ? {metalnessMap: set(met, false), metalness: 1} : {})};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [diff, nor, rough, met, Array.isArray(repeat) ? repeat.join(',') : repeat]);
};

/** Image-based lighting (and optional visible background) from a tonemapped Poly Haven HDRI JPG. */
export const HdriEnv: React.FC<{name: string; intensity?: number; background?: boolean | string; rotation?: number; blur?: number}> = ({name, intensity = 1, background = false, rotation = 0, blur = 0}) => {
	const {gl, scene} = useThree();
	const src = useLoader(THREE.TextureLoader, staticFile(`assets/${name}.jpg`));
	const env = useMemo(() => {
		const t = src.clone();
		t.mapping = THREE.EquirectangularReflectionMapping;
		t.colorSpace = THREE.SRGBColorSpace;
		t.needsUpdate = true;
		const pm = new THREE.PMREMGenerator(gl);
		const out = pm.fromEquirectangular(t).texture;
		pm.dispose();
		return {out, t};
	}, [gl, src]);
	useLayoutEffect(() => {
		const s = scene as unknown as {environmentIntensity: number; backgroundBlurriness: number; environmentRotation: THREE.Euler; backgroundRotation: THREE.Euler; backgroundIntensity: number};
		scene.environment = env.out;
		s.environmentIntensity = intensity;
		s.environmentRotation = new THREE.Euler(0, rotation, 0);
		if (background === true) {
			scene.background = env.t;
			s.backgroundBlurriness = blur;
			s.backgroundRotation = new THREE.Euler(0, rotation, 0);
			s.backgroundIntensity = intensity;
		} else if (typeof background === 'string') scene.background = new THREE.Color(background);
		return () => {
			scene.environment = null;
			scene.background = null;
		};
	}, [scene, env, intensity, background, rotation, blur]);
	return null;
};
