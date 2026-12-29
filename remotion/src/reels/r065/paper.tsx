/**
 * 065 paper props, drawn on canvas in IM Fell English (OFL, a 1670s-80s Fell type revival): the tear-off almanac pages,
 * the printed Calendar Act of 1750 and the painted protest placard. Every texture waits for the font before drawing.
 */
import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {continueRender, delayRender, staticFile} from 'remotion';
import {loadFont} from '@remotion/fonts';

export const FELL = 'IM Fell English';
export const FELL_SC = 'IM Fell English SC';
loadFont({family: FELL, url: staticFile('fonts/im-fell-english-latin-400-normal.woff2'), weight: '400'});
loadFont({family: FELL, url: staticFile('fonts/im-fell-english-latin-400-italic.woff2'), weight: '400', style: 'italic'});
loadFont({family: FELL_SC, url: staticFile('fonts/im-fell-english-sc-latin-400-normal.woff2'), weight: '400'});

/** True once both Fell faces are usable on a canvas. */
export const useFell = () => {
	const [ready, setReady] = useState(() => typeof document !== 'undefined' && document.fonts.check(`40px "${FELL}"`) && document.fonts.check(`40px "${FELL_SC}"`));
	useEffect(() => {
		if (ready) return;
		const h = delayRender('fell font');
		Promise.all([document.fonts.load(`40px "${FELL}"`), document.fonts.load(`italic 40px "${FELL}"`), document.fonts.load(`40px "${FELL_SC}"`)])
			.then(() => { setReady(true); continueRender(h); })
			.catch(() => { setReady(true); continueRender(h); });
	}, [ready]);
	return ready;
};

const hash = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1 + 1) % 1;

/** Old laid paper: warm cream, soft mottling, darker foxed edges. */
const paperGround = (g: CanvasRenderingContext2D, w: number, h: number, seed: number, base = [236, 224, 196]) => {
	g.fillStyle = `rgb(${base.join(',')})`;
	g.fillRect(0, 0, w, h);
	for (let i = 0; i < 900; i++) {
		const x = hash(i, seed) * w, y = hash(i, seed + 1) * h, r = 4 + hash(i, seed + 2) * 40;
		const a = 0.018 + 0.03 * hash(i, seed + 3);
		const grd = g.createRadialGradient(x, y, 0, x, y, r);
		grd.addColorStop(0, `rgba(150,110,60,${a})`);
		grd.addColorStop(1, 'rgba(150,110,60,0)');
		g.fillStyle = grd;
		g.fillRect(x - r, y - r, r * 2, r * 2);
	}
	// laid lines
	g.strokeStyle = 'rgba(120,90,50,0.035)';
	g.lineWidth = 1;
	for (let y = 0; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
	const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
	e.addColorStop(0, 'rgba(120,80,30,0)');
	e.addColorStop(1, 'rgba(110,70,25,0.42)');
	g.fillStyle = e;
	g.fillRect(0, 0, w, h);
};

const tex = (c: HTMLCanvasElement) => {
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
};

export type PageSpec = {weekday?: string; day: string; month: string; year?: string; note?: string; red?: boolean};
/** One almanac page: weekday, a big day numeral, month, year, a printer's rule and a note. 640 x 800 px. */
export const usePageTextures = (pages: Record<string, PageSpec>, ready: boolean) =>
	useMemo(() => {
		const out: Record<string, THREE.Texture> = {};
		let s = 3;
		for (const [key, p] of Object.entries(pages)) {
			const c = document.createElement('canvas');
			c.width = 640; c.height = 800;
			const g = c.getContext('2d')!;
			paperGround(g, 640, 800, s += 7);
			const ink = 'rgb(38,26,18)', red = 'rgb(150,30,24)';
			g.textAlign = 'center';
			g.fillStyle = ink;
			// double rule frame
			g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(34, 34, 572, 732);
			g.lineWidth = 1.5; g.strokeRect(46, 46, 548, 708);
			// punched binding holes
			for (const x of [220, 420]) { g.fillStyle = 'rgba(30,20,10,0.75)'; g.beginPath(); g.arc(x, 20, 7, 0, Math.PI * 2); g.fill(); }
			g.fillStyle = ink;
			g.font = `58px "${FELL_SC}"`;
			if (p.weekday) g.fillText(p.weekday, 320, 128);
			g.fillStyle = p.red ? red : ink;
			g.font = `${p.day.length > 1 ? 360 : 400}px "${FELL}"`;
			g.fillText(p.day, 320, 470);
			g.fillStyle = ink;
			g.font = `76px "${FELL_SC}"`;
			g.fillText(p.month, 320, 580);
			g.fillRect(150, 612, 340, 3);
			g.font = `italic 60px "${FELL}"`;
			if (p.year) g.fillText(p.year, 320, 680);
			if (p.note) { g.font = `40px "${FELL_SC}"`; g.fillStyle = red; g.fillText(p.note, 320, 735); }
			out[key] = tex(c);
		}
		return out;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ready]);

/** The printed Act (24 Geo. II c. 23), first lines of its title and of the clause that drops the eleven days. 1024 x 1400 px. */
export const useActTexture = (ready: boolean) =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 1024; c.height = 1400;
		const g = c.getContext('2d')!;
		paperGround(g, 1024, 1400, 41, [232, 218, 186]);
		const ink = 'rgb(34,24,16)';
		g.fillStyle = ink; g.strokeStyle = ink; g.textAlign = 'center';
		g.font = `44px "${FELL_SC}"`;
		g.fillText('Anno vicesimo quarto', 512, 150);
		g.fillText('GEORGII II. Regis.', 512, 205);
		g.fillRect(300, 240, 424, 3);
		g.font = `78px "${FELL}"`;
		g.fillText('An ACT', 512, 340);
		g.font = `italic 46px "${FELL}"`;
		['for Regulating the Commencement', 'of the Year; and for Correcting', 'the Calendar now in Use.'].forEach((l, i) => g.fillText(l, 512, 420 + i * 60));
		g.fillRect(200, 620, 624, 2);
		g.textAlign = 'left';
		g.font = `40px "${FELL}"`;
		const body = [
			'... and that the natural Day next',
			'immediately following the said second',
			'Day of September, shall be called,',
			'reckoned, and accounted to be the',
			'fourteenth Day of September, omitting',
			'for that Time only the eleven',
			'intermediate nominal Days of the',
			'common Calendar ...',
		];
		body.forEach((l, i) => g.fillText(l, 150, 710 + i * 62));
		// drop cap ornament
		g.font = `120px "${FELL}"`;
		g.textAlign = 'center';
		g.fillText('❧', 512, 1290);
		return tex(c);
	}, [ready]);

/** The protest placard of the legend, roughly brushed on a board. 900 x 600 px. */
export const usePlacardTexture = (ready: boolean) =>
	useMemo(() => {
		const c = document.createElement('canvas');
		c.width = 900; c.height = 666;
		const g = c.getContext('2d')!;
		paperGround(g, 900, 666, 77, [222, 205, 168]);
		// brush streaks
		for (let i = 0; i < 160; i++) {
			g.strokeStyle = `rgba(110,80,40,${0.03 + 0.04 * hash(i, 9)})`;
			g.lineWidth = 2 + 10 * hash(i, 8);
			const y = hash(i, 6) * 666;
			g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + 8 * (hash(i, 5) - 0.5), 600, y - 8, 900, y + 6 * (hash(i, 4) - 0.5)); g.stroke();
		}
		g.textAlign = 'center';
		const lines = ['GIVE US', 'OUR ELEVEN', 'DAYS'];
		lines.forEach((l, i) => {
			g.font = `${i === 1 ? 150 : 140}px "${FELL_SC}"`;
			// paint: a few jittered passes so it reads as brushed by hand
			for (let k = 0; k < 4; k++) {
				g.fillStyle = `rgba(28,16,10,${k === 0 ? 0.9 : 0.25})`;
				g.save();
				g.translate(450 + (hash(i, k) - 0.5) * 5, 205 + i * 170 + (hash(i, k + 3) - 0.5) * 5);
				g.rotate((i - 1) * -0.025);
				g.fillText(l, 0, 0);
				g.restore();
			}
		});
		// drips
		for (let i = 0; i < 9; i++) {
			const x = 140 + hash(i, 2) * 620, y = 215 + Math.floor(hash(i, 3) * 3) * 170, len = 20 + 60 * hash(i, 1);
			g.fillStyle = 'rgba(28,16,10,0.75)';
			g.fillRect(x, y, 4, len);
			g.beginPath(); g.arc(x + 2, y + len, 4, 0, Math.PI * 2); g.fill();
		}
		return tex(c);
	}, [ready]);

/** A flat sheet with a texture and a little paper roughness. */
export const Sheet: React.FC<{map: THREE.Texture; w: number; h: number; position?: number[]; rotation?: number[]; opacity?: number; side?: THREE.Side}> = ({map, w, h, position = [0, 0, 0], rotation = [0, 0, 0], opacity = 1, side = THREE.DoubleSide}) => (
	<mesh position={position as [number, number, number]} rotation={rotation as [number, number, number]} castShadow receiveShadow>
		<planeGeometry args={[w, h]} />
		<meshStandardMaterial map={map} color="#ddd4c4" roughness={0.92} side={side} transparent={opacity < 1} opacity={opacity} />
	</mesh>
);
