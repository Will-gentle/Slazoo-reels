/**
 * Real CC0 assets in three.js (Method 2). Files come from assets/library.json via the fetch-library workflow.
 * - <Model name="table_wood" />       Poly Haven glTF (assets/models/<name>/<name>.gltf) or a NASA/Smithsonian GLB (file=...)
 * - <HdrLight name="hdr_studio" />    true HDR image-based lighting (assets/<name>.hdr), optional visible background
 * - usePBR(name) from ./pbr also reads ambientCG sets (acg_*), and useMetal(name) adds the metalness map.
 */
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useLoader, useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {staticFile} from 'remotion';

/** Some scanned meshes have degenerate UVs; with image-based lighting their normal-mapped pixels come out NaN,
 * and bloom / depth of field then smear that NaN over the whole frame (black frames). Replace NaN/Inf with black. */
export const nanGuard = (m: THREE.Material) => {
	if ((m as unknown as {_nanGuard?: boolean})._nanGuard || (m as THREE.ShaderMaterial).isShaderMaterial) return;
	(m as unknown as {_nanGuard?: boolean})._nanGuard = true;
	const prev = m.onBeforeCompile;
	m.onBeforeCompile = (sh, r) => {
		prev?.call(m, sh, r);
		// also clamp: half-float post buffers overflow above ~65,000 (tiny, ultra-bright speculars), which turns into NaN in bloom/DOF
		sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, '\tif (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(diffuseColor.rgb * 0.7, 1.0);\n\tgl_FragColor = min(gl_FragColor, vec4(64.0));\n}');
	};
	m.customProgramCacheKey = () => 'nanguard';
	m.needsUpdate = true;
};

export const modelUrl = (name: string, file?: string) => staticFile(`assets/models/${name}/${file ?? `${name}.gltf`}`);

/** A real scanned/modelled object. `tint` multiplies base colours; `shadows` turns on cast/receive. */
export const Model: React.FC<{name: string; file?: string; position?: number[]; rotation?: number[]; scale?: number | number[]; tint?: string; shadows?: boolean; envBoost?: number}> = ({name, file, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, tint, shadows = true, envBoost = 1}) => {
	const gltf = useLoader(GLTFLoader, modelUrl(name, file));
	const obj = useMemo(() => {
		const o = gltf.scene.clone(true);
		o.traverse((c) => {
			const m = c as THREE.Mesh;
			if (!m.isMesh) return;
			m.castShadow = shadows;
			m.receiveShadow = shadows;
			const mats = Array.isArray(m.material) ? m.material : [m.material];
			m.material = mats.map((x) => {
				const k = (x as THREE.MeshStandardMaterial).clone();
				if (tint && k.color) k.color.multiply(new THREE.Color(tint));
				if ('envMapIntensity' in k) k.envMapIntensity = envBoost;
				nanGuard(k);
				return k;
			}) as unknown as THREE.Material;
			if (mats.length === 1) m.material = (m.material as unknown as THREE.Material[])[0];
		});
		return o;
	}, [gltf, tint, shadows, envBoost]);
	const s = Array.isArray(scale) ? scale : [scale, scale, scale];
	return <primitive object={obj} position={position as [number, number, number]} rotation={rotation as [number, number, number]} scale={s as [number, number, number]} />;
};

/** Bounding size of a model, for placing it (e.g. scale to a target height). */
export const useModelBox = (name: string, file?: string) => {
	const gltf = useLoader(GLTFLoader, modelUrl(name, file));
	return useMemo(() => new THREE.Box3().setFromObject(gltf.scene), [gltf]);
};

/** True-HDR lighting from a real place. background: true shows it (blurred by `blur`), a colour string sets a flat backdrop. */
export const HdrLight: React.FC<{name: string; intensity?: number; background?: boolean | string; blur?: number; rotation?: number; bgIntensity?: number; clampMax?: number}> = ({name, intensity = 1, background = false, blur = 0, rotation = 0, bgIntensity, clampMax = 40}) => {
	const {gl, scene} = useThree();
	const hdr = useLoader(HDRLoader, staticFile(`assets/${name}.hdr`), (l) => l.setDataType(THREE.FloatType));
	const env = useMemo(() => {
		// A real sun in an HDRI can be 10,000x brighter than the sky. Its reflection on glossy metal overflows the
		// half-float post-processing buffers (Inf, then NaN that bloom and depth of field smear over the whole frame).
		const data = (hdr.image as unknown as {data: Float32Array}).data;
		for (let i = 0; i < data.length; i++) {
			const v = data[i];
			if (v !== v) data[i] = clampMax; // NaN texels sit in blown-out highlights (the sun)
			else if (v < 0) data[i] = 0;
			else if (v > clampMax) data[i] = clampMax;
		}
		hdr.needsUpdate = true;
		hdr.mapping = THREE.EquirectangularReflectionMapping;
		const pm = new THREE.PMREMGenerator(gl);
		const out = pm.fromEquirectangular(hdr).texture;
		pm.dispose();
		return out;
	}, [gl, hdr, clampMax]);
	useLayoutEffect(() => {
		const s = scene as unknown as {environmentIntensity: number; backgroundBlurriness: number; environmentRotation: THREE.Euler; backgroundRotation: THREE.Euler; backgroundIntensity: number};
		scene.environment = env;
		s.environmentIntensity = intensity;
		s.environmentRotation = new THREE.Euler(0, rotation, 0);
		if (background === true) {
			scene.background = hdr;
			s.backgroundBlurriness = blur;
			s.backgroundRotation = new THREE.Euler(0, rotation, 0);
			s.backgroundIntensity = bgIntensity ?? intensity;
		} else if (typeof background === 'string') scene.background = new THREE.Color(background);
		return () => {
			scene.environment = null;
			scene.background = null;
		};
	}, [scene, env, hdr, intensity, background, rotation, blur, bgIntensity]);
	return null;
};

/** Soft key light with real shadows (shadow map), for grounding objects on surfaces. */
export const KeyLight: React.FC<{position?: number[]; intensity?: number; color?: string; size?: number; target?: number[]}> = ({position = [3, 6, 4], intensity = 2.5, color = '#fff4e6', size = 6, target = [0, 0, 0]}) => {
	const light = useMemo(() => {
		const l = new THREE.DirectionalLight(color, intensity);
		l.castShadow = true;
		l.shadow.mapSize.set(2048, 2048);
		l.shadow.radius = 6;
		l.shadow.bias = -0.0004;
		l.shadow.normalBias = 0.02;
		const c = l.shadow.camera as THREE.OrthographicCamera;
		c.left = c.bottom = -size;
		c.right = c.top = size;
		c.near = 0.1;
		c.far = 60;
		return l;
	}, [color, intensity, size]);
	light.position.set(position[0], position[1], position[2]);
	light.target.position.set(target[0], target[1], target[2]);
	light.target.updateMatrixWorld();
	return <primitive object={light} />;
};
