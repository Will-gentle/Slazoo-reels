/** Beat sync: move a planned cut onto the nearest musical beat (or onset) if one is close enough.
 * Cuts stay tied to the narration; they only shift by up to maxShift seconds. */
export type BeatMap = {tempo: number | null; beats: number[]; onsets: number[]};

export const snapCut = (t: number, map: BeatMap | null, musicOffset = 0, maxShift = 0.14): number => {
	if (!map) return t;
	const grid = (map.beats.length ? map.beats : map.onsets).map((b) => b - musicOffset);
	let best = t, d = maxShift;
	for (const b of grid) {
		const k = Math.abs(b - t);
		if (k < d) { d = k; best = b; }
	}
	return best;
};

export const snapAll = (cuts: number[], map: BeatMap | null, musicOffset = 0, maxShift = 0.14) => {
	const out: number[] = [];
	for (const c of cuts) {
		const s = snapCut(c, map, musicOffset, maxShift);
		out.push(out.length && s <= out[out.length - 1] + 0.3 ? c : s); // never collapse two cuts together
	}
	return out;
};
