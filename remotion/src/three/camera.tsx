import React from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {noise2D} from '@remotion/noise';

export const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
export const lerp3 = (a: number[], b: number[], p: number) => a.map((v, i) => v + (b[i] - v) * p);

/** Camera driven purely by the Remotion frame: position, target, lens, roll and impact shake. */
export const Cam: React.FC<{pos: number[]; look: number[]; fov?: number; roll?: number; shake?: number; t: number}> = ({pos, look, fov = 40, roll = 0, shake = 0, t}) => {
	const {camera} = useThree();
	const c = camera as THREE.PerspectiveCamera;
	const sx = shake * noise2D('sx', t * 9, 0), sy = shake * noise2D('sy', 0, t * 9);
	c.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
	c.up.set(Math.sin(roll), Math.cos(roll), 0);
	c.lookAt(look[0], look[1], look[2]);
	c.fov = fov; c.near = 0.05; c.far = 5000; c.updateProjectionMatrix();
	return null;
};

/** World point that lands at NDC (nx, ny) for a camera at `cam` looking at `look`, `dist` away. */
export const ndcToWorld = (cam: number[], look: number[], fov: number, nx: number, ny: number, dist: number, aspect = 1080 / 1920) => {
	const f = V(look).sub(V(cam)).normalize();
	const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
	const u = new THREE.Vector3().crossVectors(r, f);
	const th = Math.tan((fov / 2) * (Math.PI / 180));
	const d = f.add(u.multiplyScalar(ny * th)).add(r.multiplyScalar(nx * th * aspect)).normalize();
	return V(cam).add(d.multiplyScalar(dist)).toArray();
};
