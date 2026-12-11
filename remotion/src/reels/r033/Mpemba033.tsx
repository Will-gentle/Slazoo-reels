import React, {useMemo} from 'react';
import * as THREE from 'three';
import {interpolate, Easing} from 'remotion';
import {ReelShell, type Shot} from '../../lib/ReelShell';
import {Title, Readout} from '../../lib/type';
import {Cam as Cam0, lerp3} from '../../three/camera';
import {findAnchors} from '../../lib/timing';
import {snapAll} from '../../lib/beats';
import {voiceFile, type ReelProps} from '../../lib/reel';
import {Studio, Cup, Steam, Bubbles, Freezer, Slab, Tin, useTextTex} from './mat';
import {NOISE} from '../../three/glsl';

const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const sm = (a: number, b: number, x: number) => interpolate(x, [a, b], [0, 1], {...cl, easing: Easing.bezier(0.45, 0, 0.55, 1)});

const Key: React.FC<{warm?: number; cool?: number}> = ({warm = 0, cool = 1}) => (
	<>
		<directionalLight position={[3, 5, 4]} intensity={1.6 * cool} color="#cfe6ff" />
		<directionalLight position={[-4, 2, -3]} intensity={2.2 * cool} color="#7fb6ff" />
		<pointLight position={[2, 1.5, 2]} intensity={warm * 14} color="#ffb070" distance={8} />
	</>
);

/** Chalkboard. */
const Board: React.FC<{p: number}> = ({p}) => {
	const tex = useTextTex((c, w, h) => {
		const g = c.createLinearGradient(0, 0, w, h);
		g.addColorStop(0, '#1d3128');
		g.addColorStop(1, '#14231c');
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
		for (let i = 0; i < 900; i++) {
			c.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
			c.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 160, 2 + Math.random() * 8);
		}
		c.fillStyle = 'rgba(240,240,230,0.92)';
		c.font = 'bold 74px "Comic Sans MS", "Bradley Hand", cursive';
		c.fillText('Hot water cools', 90, 250);
		c.fillText('more slowly.', 90, 350);
		c.font = 'bold 118px "Comic Sans MS", "Bradley Hand", cursive';
		c.fillText('It CANNOT', 90, 560);
		c.fillText('freeze first.', 90, 690);
		c.strokeStyle = 'rgba(240,240,230,0.85)';
		c.lineWidth = 8;
		c.beginPath();
		c.moveTo(90, 715);
		c.lineTo(760, 705);
		c.stroke();
	}, 1024, 1024);
	tex.offset.set(0, 0);
	return <Slab tex={tex} size={[3.4, 3.4]} rough={0.95} position={[0, 1.4, -0.3]} rotation={[0, 0, 0.02 * p]} />;
};

const Paper: React.FC = () => {
	const tex = useTextTex((c, w, h) => {
		c.fillStyle = '#efe6d2';
		c.fillRect(0, 0, w, h);
		for (let i = 0; i < 4000; i++) {
			c.fillStyle = `rgba(120,90,50,${Math.random() * 0.05})`;
			c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
		}
		c.fillStyle = '#231d14';
		c.font = '28px Georgia, serif';
		c.fillText('PHYSICS EDUCATION · VOL 4 · 1969', 90, 110);
		c.font = 'bold 120px Georgia, serif';
		c.fillText('Cool?', 90, 280);
		c.font = 'italic 40px Georgia, serif';
		c.fillText('E B Mpemba', 90, 370);
		c.fillText('D G Osborne', 90, 425);
		c.font = '26px Georgia, serif';
		for (let i = 0; i < 15; i++) {
			c.fillStyle = 'rgba(35,29,20,0.55)';
			c.fillRect(90, 520 + i * 32, 700 + Math.random() * 140 - (i % 6 === 5 ? 380 : 0), 12);
		}
	}, 1024, 1400);
	return <Slab tex={tex} size={[2.2, 3.0]} rough={0.9} depth={0.01} />;
};

const Marble: React.FC = () => {
	const tex = useTextTex((c, w, h) => {
		c.fillStyle = '#e7e2d8';
		c.fillRect(0, 0, w, h);
		for (let i = 0; i < 40; i++) {
			c.strokeStyle = `rgba(110,105,100,${0.05 + Math.random() * 0.12})`;
			c.lineWidth = 1 + Math.random() * 3;
			c.beginPath();
			let x = Math.random() * w, y = 0;
			c.moveTo(x, y);
			while (y < h) {
				x += (Math.random() - 0.5) * 60;
				y += 30 + Math.random() * 40;
				c.lineTo(x, y);
			}
			c.stroke();
		}
		c.fillStyle = 'rgba(60,55,50,0.85)';
		c.font = '82px Georgia, serif';
		c.textAlign = 'center';
		c.fillText('ΑΡΙΣΤΟΤΕΛΗΣ', w / 2, 330);
		c.font = '44px Georgia, serif';
		c.fillText('ΜΕΤΕΩΡΟΛΟΓΙΚΑ', w / 2, 440);
		c.font = 'italic 40px Georgia, serif';
		c.fillText('c. 350 BC', w / 2, 600);
	}, 1024, 1024);
	return <Slab tex={tex} size={[3.4, 3.4]} rough={0.45} depth={0.3} bump={0.002} />;
};

/** Glass bead hopping in a laser-made double well (Kumar & Bechhoefer 2020). */
const DoubleWell: React.FC<{t: number; d: number}> = ({t, d}) => {
	const curve = useMemo(() => {
		const pts: THREE.Vector3[] = [];
		for (let i = 0; i <= 80; i++) {
			const x = -2 + (4 * i) / 80;
			const y = 0.55 * (x * x - 1) * (x * x - 1) - 0.2 * x;
			pts.push(new THREE.Vector3(x, y, 0));
		}
		return new THREE.CatmullRomCurve3(pts);
	}, []);
	const p = sm(0.3, d * 0.8, t);
	const x = -1 + 2 * p + 0.06 * Math.sin(t * 13) * (1 - Math.abs(2 * p - 1));
	const y = 0.55 * (x * x - 1) * (x * x - 1) - 0.2 * x + 0.12;
	return (
		<group>
			<mesh>
				<tubeGeometry args={[curve, 200, 0.018, 12, false]} />
				<meshBasicMaterial color={[0.5, 1.6, 2.2]} toneMapped={false} />
			</mesh>
			<mesh position={[x, 1.6, 0]}>
				<cylinderGeometry args={[0.025, 0.07, 3, 24, 1, true]} />
				<meshBasicMaterial color={[0.3, 1.4, 0.5]} transparent opacity={0.25} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
			</mesh>
			<mesh position={[x, y, 0]}>
				<sphereGeometry args={[0.12, 64, 32]} />
				<meshPhysicalMaterial color="#ffffff" roughness={0} transmission={1} thickness={0.25} ior={1.5} envMapIntensity={2.5} clearcoat={1} />
			</mesh>
			<pointLight position={[x, y + 0.3, 0.3]} intensity={2} color="#7dffb0" distance={2} />
		</group>
	);
};

/** Faint lab backdrop. */
const Backdrop: React.FC<{color?: string}> = ({color = '#0a1622'}) => {
	const mat = useMemo(
		() =>
			new THREE.ShaderMaterial({
				uniforms: {uC: {value: new THREE.Color(color)}},
				vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
				fragmentShader: `${NOISE} uniform vec3 uC; varying vec2 vUv; void main(){ float r = length(vUv-vec2(0.5,0.6)); float n = snoise(vec3(vUv*4.0,1.0))*0.04; gl_FragColor = vec4(uC*(1.4-r*1.6) + n, 1.0);} `,
			}),
		[color],
	);
	return (
		<mesh position={[0, 1, -4]} material={mat}>
			<planeGeometry args={[30, 20]} />
		</mesh>
	);
};

const Table: React.FC<{color?: string; frost?: number}> = ({color = '#2b3036', frost = 0}) => (
	<mesh rotation={[-Math.PI / 2, 0, 0]}>
		<planeGeometry args={[30, 30]} />
		<meshStandardMaterial color={frost ? '#b8cddc' : color} roughness={frost ? 0.7 : 0.25} metalness={0.1} />
	</mesh>
);

/** Same camera, pulled back from its target by K (framing was tuned too tight). */
const K = 2.1;
const Cam: React.FC<{pos: number[]; look: number[]; fov?: number; roll?: number; t: number; k?: number}> = ({pos, look, k = K, ...r}) => <Cam0 {...r} look={look} pos={pos.map((v, i) => look[i] + (v - look[i]) * k)} />;

const ANCHORS = ['1963', 'A 13-year-old', 'goes into the freezer', 'It freezes first', 'His teacher', '6 years later', 'Aristotle', 'But when scientists', 'Evaporation', 'Dissolved gas', 'Frost under', 'Each theory', 'In 2020', 'With glass beads', 'So yes'];

export const Mpemba033: React.FC<ReelProps> = ({reel, variant, words, voiceEnd, beats}) => {
	const raw = findAnchors(words, ANCHORS);
	const [a63, aKid, aIn, aFirst, aTeach, a6, aArist, aSci, aEvap, aGas, aFrost, aEach, a2020, aBeads, aYes] = snapAll(raw, beats, 0, 0.12);
	const end = voiceEnd + 0.35;
	const twoCups = (lt: number, d: number, freezeHot: number, freezeCold: number, cam: {from: number[]; to: number[]; look: number[]}) => (
		<>
			<Studio bg="#06101a" env={0.35} />
			<Freezer t={lt} light={1} />
			<Key cool={0.9} />
			<Cup position={[-0.62, 0, 0]} t={lt} liquid="#f3d2b0" frozen={freezeHot} frost={freezeHot * 0.6} seed={1} />
			<Steam position={[-0.62, 0.9, 0]} t={lt} amount={1.6 * Math.max(0, 1 - freezeHot * 1.4)} />
			<Cup position={[0.62, 0, 0]} t={lt} liquid="#b9e2ff" frozen={freezeCold} frost={freezeCold * 0.6} seed={2} />
			<Cam t={lt} pos={lerp3(cam.from, cam.to, sm(0, d, lt))} look={cam.look} fov={34} k={2.7} />
		</>
	);
	const shots: Shot[] = [
		{start: 0, end: a63, render: (lt, d) => twoCups(lt, d, sm(0.4, d + 0.4, lt), sm(0.4, d + 0.4, lt) * 0.3, {from: [0, 1.3, 3.0], to: [-0.3, 1.15, 2.2], look: [-0.2, 0.7, 0]})},
		// 1963: warm afternoon, a tin of hot mix
		{start: a63, end: aIn, render: (lt, d) => (
			<>
				<Studio bg="#1a0d05" env={0.3} />
				<Backdrop color="#3a1d0a" />
				<Table color="#3b2a1d" />
				<Key cool={0.25} warm={1.2} />
				<directionalLight position={[-5, 3, 2]} intensity={2.4} color="#ffb36b" />
				<Tin t={lt} steam={1} />
				<Cam t={lt} pos={lerp3([0, 1.6, 2.6], [0.4, 1.1, 1.7], sm(0, d, lt))} look={[0, 0.35, 0]} fov={36} />
			</>
		)},
		// into the freezer, still steaming
		{start: aIn, end: aFirst, render: (lt, d) => (
			<>
				<Studio bg="#06101a" env={0.3} />
				<Freezer t={lt} light={sm(0, 0.4, lt)} />
				<Key cool={0.8} warm={0.6 * (1 - sm(0, d, lt))} />
				<group position={[0, 0, interpolate(lt, [0, d], [1.2, 0], {...cl, easing: Easing.bezier(0.2, 0.8, 0.3, 1)})]}>
					<Tin t={lt} steam={1} />
				</group>
				<Cam t={lt} pos={[0.2, 1.7, 3.2]} look={[0, 0.4, 0]} fov={36} />
			</>
		)},
		// it freezes first: hot cup ices over, cold cup still liquid
		{start: aFirst, end: aTeach, render: (lt, d) => twoCups(lt, d, 0.55 + 0.45 * sm(0, d, lt), 0.1, {from: [0, 2.6, 1.6], to: [0, 2.9, 0.9], look: [0, 0.7, 0]})},
		{start: aTeach, end: a6, render: (lt, d) => (
			<>
				<Studio bg="#0c0d0c" env={0.2} />
				<Board p={lt} />
				<directionalLight position={[2, 4, 4]} intensity={2.2} color="#fff1dc" />
				<Cam t={lt} pos={lerp3([0.2, 1.3, 3.4], [-0.2, 1.4, 2.6], sm(0, d, lt))} look={[0, 1.3, -0.3]} fov={42} k={2.0} />
			</>
		)},
		{start: a6, end: aArist, render: (lt, d) => (
			<>
				<Studio bg="#120e09" env={0.25} />
				<directionalLight position={[3, 3, 4]} intensity={2.6} color="#ffe5c2" />
				<directionalLight position={[-4, -1, 2]} intensity={0.4} color="#8fb0ff" />
				<group rotation={[-0.25, 0.12, 0.05]}>
					<Paper />
				</group>
				<Cam t={lt} pos={lerp3([0.3, -0.4, 3.4], [0, 0.4, 2.2], sm(0, d, lt))} look={[0, 0.3, 0]} fov={40} roll={-0.03} k={1.9} />
			</>
		)},
		{start: aArist, end: aSci, render: (lt, d) => (
			<>
				<Studio bg="#0a0907" env={0.25} />
				<directionalLight position={[-3, 4, 3]} intensity={3} color="#ffe2b8" />
				<directionalLight position={[4, -1, 2]} intensity={0.35} color="#7aa0ff" />
				<group rotation={[0, -0.2, 0]}>
					<Marble />
				</group>
				<Cam t={lt} pos={lerp3([1.5, 0, 3.2], [0.5, 0.1, 2.7], sm(0, d, lt))} look={[0, 0.1, 0]} fov={42} k={2.0} />
			</>
		)},
		// scientists: a row of cups, freezing in no clean order
		{start: aSci, end: aEvap, render: (lt, d) => (
			<>
				<Studio bg="#071019" env={0.35} />
				<Backdrop />
				<Table color="#20262c" />
				<Key cool={1} />
				{[0, 1, 2, 3, 4, 5].map((i) => {
					const hot = i % 2 === 0;
					const rate = [0.9, 0.55, 0.35, 0.8, 0.7, 0.45][i];
					return (
						<group key={i}>
							<Cup position={[-2.5 + i, 0, -i * 0.15]} r={0.36} h={0.85} t={lt} liquid={hot ? '#ffd9b0' : '#a8d8ff'} frozen={sm(0, d * 1.3, lt) * rate} seed={i + 3} />
							{hot && <Steam position={[-2.5 + i, 0.7, -i * 0.15]} t={lt + i} amount={0.7 * (1 - sm(0, d, lt) * rate)} width={0.3} seed={i} />}
						</group>
					);
				})}
				<Cam t={lt} pos={lerp3([-2.6, 1.3, 2.8], [1.6, 1.4, 2.8], sm(0, d, lt))} look={lerp3([-1.6, 0.5, 0], [1.2, 0.5, 0], sm(0, d, lt))} fov={38} />
			</>
		)},
		// three theories, three macro close-ups
		{start: aEvap, end: aGas, render: (lt, d) => (
			<>
				<Studio bg="#071019" env={0.35} />
				<Backdrop />
				<Table />
				<Key cool={0.8} warm={0.4} />
				<Cup t={lt} liquid="#f3d2b0" fill={0.62 - 0.08 * sm(0, d, lt)} />
				<Steam position={[0, 0.8, 0]} t={lt * 1.4} amount={1.4} width={0.5} />
				<Cam t={lt} pos={lerp3([0.9, 1.4, 1.4], [0.6, 1.6, 1.1], sm(0, d, lt))} look={[0, 1.0, 0]} fov={36} />
			</>
		)},
		{start: aGas, end: aFrost, render: (lt, d) => (
			<>
				<Studio bg="#071019" env={0.2} />
				<Backdrop />
				<Table />
				<Key cool={1} />
				<Cup t={lt} liquid="#b9e2ff" />
				<Bubbles position={[0, 0, 0]} t={lt} r={0.44} h={0.75} n={90} />
				<Cam t={lt} pos={lerp3([0.0, 0.5, 1.3], [0.1, 0.6, 1.0], sm(0, d, lt))} look={[0, 0.45, 0]} fov={36} />
			</>
		)},
		{start: aFrost, end: aEach, render: (lt, d) => (
			<>
				<Studio bg="#06101a" env={0.3} />
				<Freezer t={lt} />
				<Key cool={0.9} warm={0.3} />
				<Cup t={lt} liquid="#f3d2b0" frost={0.15} />
				{/* melted ring in the frost where the warm cup sits */}
				<mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
					<ringGeometry args={[0.42, 0.42 + 0.25 * sm(0, d, lt), 96]} />
					<meshPhysicalMaterial color="#5e7f99" roughness={0.02} metalness={0.3} transparent opacity={0.85} />
				</mesh>
				<Cam t={lt} pos={lerp3([1.0, 0.35, 1.2], [0.8, 0.25, 0.9], sm(0, d, lt))} look={[0, 0.1, 0]} fov={36} />
			</>
		)},
		{start: aEach, end: a2020, render: (lt, d) => (
			<>
				<Studio bg="#071019" env={0.35} />
				<Backdrop />
				<Table />
				<Key cool={1} />
				{[-1.2, 0, 1.2].map((x, i) => (
					<group key={i}>
						<Cup position={[x, 0, 0]} r={0.42} h={1} t={lt} liquid={i === 1 ? '#a8d8ff' : '#ffd9b0'} frozen={[0.6, 0.4, 0.2][i] * sm(0, d, lt)} seed={i + 7} />
						{i === 0 && <Steam position={[x, 0.8, 0]} t={lt} amount={0.9} width={0.36} />}
						{i === 1 && <Bubbles position={[x, 0, 0]} t={lt} r={0.36} h={0.6} n={40} seed={8} />}
					</group>
				))}
				<Cam t={lt} pos={lerp3([0, 1.9, 4.0], [0, 1.6, 3.4], sm(0, d, lt))} look={[0, 0.6, 0]} fov={38} />
			</>
		)},
		// 2020: glass bead, laser double well
		{start: a2020, end: aYes, render: (lt, d) => (
			<>
				<Studio bg="#02050a" env={0.3} />
				<Backdrop color="#04111c" />
				<DoubleWell t={lt + (a2020 - a2020)} d={d} />
				<Cam t={lt} pos={lerp3([0, 0.6, 4.2], [0.3, 0.4, 3.2], sm(0, d, lt))} look={[0, 0.1, 0]} fov={38} k={1.45} />
			</>
		)},
		// so yes: back to the freezer, hot one frozen, cold one too, hold
		{start: aYes, end: end + 3, render: (lt, d) => twoCups(lt, d, 1, 0.65 + 0.3 * sm(0, d, lt), {from: [0, 1.4, 2.6], to: [0, 1.2, 3.1], look: [0, 0.6, 0]})},
	];
	return (
		<ReelShell
			words={words}
			voiceSrc={voiceFile(reel, variant)}
			voiceEnd={voiceEnd}
			shots={shots}
			grade={{bloom: 0.8, threshold: 0.86, saturation: 0.04}}
			leaks={[{at: a63, hue: 30, seed: 3, strength: 0.4}, {at: aIn, hue: 200, seed: 5, strength: 0.3}, {at: a2020, hue: 140, seed: 8, strength: 0.35}]}
			sfx={[a63, aIn, aFirst, aTeach, a6, aArist, aSci, aEach, a2020, aYes].map((a) => ({at: a - 0.2, src: 'sfx/forceField_002.wav', volume: 0.12}))}
			music={{src: 'assets/music_ouroboros.mp3', bed: 0.42}}
			overlays={
				<>
					<Title kicker="THE MPEMBA EFFECT" text="Hot freezes first" at={0} until={a63} accent="#9fd8ff" />
					<Readout label="LEFT" value="70 °C" at={0.6} until={a63} color="#ffc08a" top={1440} />
					<Title kicker="TANZANIA" text="1963" at={a63} until={aIn} accent="#ffb36b" />
					<Readout label="ERASTO MPEMBA" value="Age 13" at={aKid} until={aIn} color="#ffc08a" top={1440} />
					<Title kicker="HOT MIX, STRAIGHT IN" text="Into the freezer" at={aIn} until={aFirst} accent="#9fd8ff" />
					<Title kicker="RESULT" text="It froze first" at={aFirst} until={aTeach} accent="#9fd8ff" />
					<Title kicker="HIS TEACHER" text="That can't happen" at={aTeach} until={a6} accent="#ffffff" />
					<Title kicker="1969" text="Mpemba & Osborne" at={a6} until={aArist} accent="#ffd59a" />
					<Title kicker="c. 350 BC" text="Aristotle saw it too" at={aArist} until={aSci} accent="#ffd59a" />
					<Title kicker="REPEAT THE TEST" text="No agreed answer" at={aSci} until={aEvap} accent="#9fd8ff" />
					<Title kicker="THEORY 1" text="Evaporation" at={aEvap} until={aGas} accent="#ffc08a" />
					<Title kicker="THEORY 2" text="Dissolved gas" at={aGas} until={aFrost} accent="#9fd8ff" />
					<Title kicker="THEORY 3" text="Frost under the cup" at={aFrost} until={aEach} accent="#cfe6ff" />
					<Title kicker="EACH ONE" text="Explains some, fails others" at={aEach} until={a2020} accent="#ffffff" size={80} />
					<Title kicker="SIMON FRASER UNIVERSITY" text="2020: on demand" at={a2020} until={aYes} accent="#7dffb0" />
					<Readout label="PROBE" value="1 glass bead" at={aBeads} until={aYes} color="#7dffb0" top={1440} />
					<Title kicker="VERDICT" text="Sometimes. Not simply." at={aYes} until={end} accent="#9fd8ff" />
				</>
			}
		/>
	);
};
