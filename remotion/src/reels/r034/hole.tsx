/**
 * 034 black hole renderer. A big back-faced sphere around the camera whose fragment shader traces each view ray
 * past a Schwarzschild black hole (units of the Schwarzschild radius rs, the usual photon-orbit equation
 * a = -1.5 h^2 r / |r|^5), with a thin accretion disk from 3 rs (innermost stable orbit) to 12.5 rs (NASA SVS 14576's
 * disk: inner 38M km, outer 156M km for a 12.5M km horizon radius), Doppler beaming on the approaching side, the
 * lensed NASA SVS Gaia star map behind, and optional relativistic aberration (the sky ahead shrinking and
 * brightening as you speed up). `inside` > 0 fakes the view after crossing: black, with the outside sky squeezed into
 * a shrinking bright disc behind you.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {staticFile} from 'remotion';

export const STARMAP = 'assets/models/nasa_starmap/starmap_2020_4k_gal.jpg';

export const useStarmap = () => {
	const t = useLoader(THREE.TextureLoader, staticFile(STARMAP));
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = THREE.RepeatWrapping;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 8;
	return t;
};

const vert = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const frag = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform sampler2D uSky;
uniform vec3 uBH;        // black hole centre (world)
uniform float uRs;       // Schwarzschild radius in world units
uniform mat3 uTilt;      // world -> hole frame (disk in the hole frame's xz plane)
uniform float uTime;
uniform float uDisk;     // disk brightness (0 = no disk)
uniform float uSkyGain;
uniform float uSkyRot;   // spin the star map (radians) to put the Milky Way where we want it
uniform vec3 uFwd;       // direction of travel (world), for aberration
uniform float uBeta;     // speed as a fraction of light
uniform float uInside;   // 0 outside .. 1 deep inside
uniform float uHole;     // 1 = draw the hole; 0 = plain sky
uniform float uRedshift; // extra global red/dim tint (0..1)

const float PI = 3.14159265;

vec3 sky(vec3 d){
  float c = cos(uSkyRot), s = sin(uSkyRot);
  d = vec3(c*d.x - s*d.z, d.y, s*d.x + c*d.z);
  // galactic map: centre of the galaxy at u = 0.5, v = 0.5; longitude increases to the left
  float u = 0.5 - atan(d.z, d.x + 1e-7) / (2.0*PI);
  float v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI;
  vec3 col = texture2D(uSky, vec2(u, v)).rgb;
  col = pow(col, vec3(2.2));            // back to linear
  col = max(col - 0.028, 0.0) * 1.35;    // drop the map's lifted sky floor to true black
  return col * uSkyGain;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}

// disk emission at hole-frame point p (on the plane y = 0), seen along ray direction rd
vec3 disk(vec3 p, vec3 rd){
  float r = length(p.xz);
  if (r < 3.0 || r > 12.5) return vec3(0.0);
  float a = atan(p.z, p.x);
  float omega = 1.6 * pow(r, -1.5);                  // Keplerian: inner parts spin faster
  float ang = a + uTime * omega * 6.0;
  float warp = noise(vec2(ang * 3.0, r * 0.9)) * 1.8;
  float streak = noise(vec2(ang * 9.0 + warp, r * 1.3 + warp * 0.6)) * 0.55 + noise(vec2(ang * 21.0 - warp, r * 3.1 + warp)) * 0.3 + noise(vec2(ang * 47.0, r * 5.0 + warp * 2.0)) * 0.15;
  float rings = 0.75 + 0.25 * noise(vec2(r * 1.7 + warp, ang * 2.0 + 7.0));
  float temp = pow(3.0 / r, 0.75);                   // hotter inside
  float edge = smoothstep(3.0, 3.6, r) * (1.0 - smoothstep(9.5, 12.5, r));
  // orbital velocity direction (counter-clockwise seen from +y) and Doppler beaming toward the viewer
  vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
  float beta = clamp(0.55 * sqrt(3.0 / r), 0.0, 0.6);
  float dop = 1.0 / (1.0 - beta * dot(vdir, -rd));
  float boost = min(pow(dop, 2.4), 2.6);
  vec3 hot = vec3(1.0, 0.92, 0.78), warm = vec3(1.0, 0.55, 0.22), cool = vec3(0.75, 0.22, 0.06);
  vec3 c = mix(cool, mix(warm, hot, smoothstep(0.55, 1.0, temp)), smoothstep(0.25, 0.7, temp));
  c = mix(c, c * vec3(0.85, 0.92, 1.25), clamp(dop - 1.0, 0.0, 1.0));
  return c * edge * rings * (0.4 + 0.9 * streak) * temp * 0.95 * boost * uDisk;
}

void main(){
  vec3 dirW = normalize(vWorld - cameraPosition);
  // relativistic aberration: what we see at angle th' came from angle th further out
  float gain = 1.0;
  if (uBeta > 0.001) {
    float ct = dot(dirW, uFwd);
    float cs = (ct - uBeta) / (1.0 - uBeta * ct);     // source direction cosine
    vec3 side = dirW - ct * uFwd;
    float sl = length(side);
    vec3 sn = sl > 1e-5 ? side / sl : vec3(0.0);
    float ss = sqrt(max(0.0, 1.0 - cs*cs));
    dirW = normalize(cs * uFwd + ss * sn);
    float g = 1.0 / sqrt(1.0 - uBeta*uBeta);
    gain = clamp(pow(1.0 / (g * (1.0 - uBeta * ct)), 2.0), 0.2, 6.0);
  }

  vec3 col = vec3(0.0);
  if (uHole < 0.5) {
    col = sky(dirW) * gain;
  } else if (uInside > 0.0) {
    // after the horizon: the outside universe shrinks to a bright disc behind you
    vec3 back = -uFwd;
    float ca = dot(dirW, back);
    float ap = mix(0.55, 0.06, uInside);               // half-angle of the disc (radians)
    float th = acos(clamp(ca, -1.0, 1.0));
    float m = 1.0 - smoothstep(ap * 0.92, ap, th);
    // squeeze the whole sky into the disc
    vec3 side = dirW - ca * back; float sl = length(side);
    vec3 sn = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
    float th2 = clamp(th / ap, 0.0, 1.0) * PI;
    vec3 src = cos(th2) * back + sin(th2) * sn;
    float ring = exp(-pow((th - ap) / (ap * 0.06 + 0.004), 2.0));
    col = sky(src) * m * (2.4 + 3.0 * uInside) + vec3(1.0, 0.85, 0.65) * m * 0.08 + vec3(1.0, 0.6, 0.3) * ring * 0.7;
  } else {
    vec3 ro = uTilt * ((cameraPosition - uBH) / uRs);
    vec3 rd = normalize(uTilt * dirW);
    vec3 p = ro, v = rd;
    vec3 h = cross(p, v); float h2 = dot(h, h);
    vec3 acc = vec3(0.0);
    float alpha = 0.0;
    float r0 = length(ro);
    bool captured = false;
    float rmin = 1e9;
    for (int i = 0; i < 200; i++) {
      float r = length(p);
      rmin = min(rmin, r);
      if (r < 1.0) { captured = true; break; }
      if (r > max(r0 * 1.05, 40.0) && dot(p, v) > 0.0) break;
      float dt = clamp(0.07 * r, 0.02, 3.0);
      vec3 a = -1.5 * h2 * p / pow(r, 5.0);
      vec3 np = p + v * dt + 0.5 * a * dt * dt;
      vec3 na = -1.5 * h2 * np / pow(length(np), 5.0);
      vec3 nv = normalize(v + 0.5 * (a + na) * dt);
      if (uDisk > 0.0 && p.y * np.y < 0.0) {
        float f = p.y / (p.y - np.y);
        vec3 q = mix(p, np, f);
        vec3 e = disk(q, v);
        float op = clamp(length(e) * 0.5, 0.0, 0.95) * smoothstep(3.0, 3.4, length(q.xz)) * (1.0 - smoothstep(11.0, 12.5, length(q.xz)));
        acc += (1.0 - alpha) * e;
        alpha += (1.0 - alpha) * op;
        if (alpha > 0.97) break;
      }
      p = np; v = nv;
    }
    vec3 bg = captured ? vec3(0.0) : sky(normalize(transpose(uTilt) * v)) * gain;
    // thin photon ring: light that skimmed the photon sphere (1.5 rs) before escaping
    float ring = captured ? 0.0 : exp(-pow((rmin - 1.5) / 0.035, 2.0));
    col = acc + (1.0 - alpha) * (bg + vec3(1.0, 0.78, 0.5) * ring * 1.6 * max(uDisk, 0.3));
  }
  col = mix(col, col * vec3(1.0, 0.35, 0.18) * 0.6, uRedshift);
  // NaN/Inf guard: one bad texel poisons the bloom chain for every later frame of a render worker
  if (!(col.r == col.r) || !(col.g == col.g) || !(col.b == col.b) || col.r > 1e4 || col.g > 1e4 || col.b > 1e4) col = vec3(0.0);
  col = clamp(col, 0.0, 40.0);
  gl_FragColor = vec4(col, 1.0);
}`;

export type HoleProps = {
	cam: number[];
	t: number;
	bh?: number[];
	rs?: number;
	tilt?: number[];
	disk?: number;
	skyGain?: number;
	skyRot?: number;
	fwd?: number[];
	beta?: number;
	inside?: number;
	hole?: number;
	redshift?: number;
};

/** The sky sphere: follows the camera, draws the hole, disk and lensed stars. */
export const HoleSky: React.FC<HoleProps> = ({cam, t, bh = [0, 0, 0], rs = 1, tilt = [0.18, 0, 0.08], disk = 1, skyGain = 1, skyRot = 0, fwd = [0, 0, -1], beta = 0, inside = 0, hole = 1, redshift = 0}) => {
	const tex = useStarmap();
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				vertexShader: vert,
				fragmentShader: frag,
				side: THREE.BackSide,
				depthWrite: false,
				toneMapped: true,
				uniforms: {
					uSky: {value: tex},
					uBH: {value: new THREE.Vector3()},
					uRs: {value: 1},
					uTilt: {value: new THREE.Matrix3()},
					uTime: {value: 0},
					uDisk: {value: 1},
					uSkyGain: {value: 1},
					uSkyRot: {value: 0},
					uFwd: {value: new THREE.Vector3(0, 0, -1)},
					uBeta: {value: 0},
					uInside: {value: 0},
					uHole: {value: 1},
					uRedshift: {value: 0},
				},
			}),
		[tex],
	);
	const u = mat.uniforms;
	u.uBH.value.set(bh[0], bh[1], bh[2]);
	u.uRs.value = rs;
	const m4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt[0], tilt[1], tilt[2]));
	u.uTilt.value.setFromMatrix4(m4.invert());
	u.uTime.value = t;
	u.uDisk.value = disk;
	u.uSkyGain.value = skyGain;
	u.uSkyRot.value = skyRot;
	u.uFwd.value.set(fwd[0], fwd[1], fwd[2]).normalize();
	u.uBeta.value = beta;
	u.uInside.value = inside;
	u.uHole.value = hole;
	u.uRedshift.value = redshift;
	return (
		<mesh position={cam as [number, number, number]} material={mat} renderOrder={-10} frustumCulled={false}>
			<sphereGeometry args={[3000, 64, 32]} />
		</mesh>
	);
};
