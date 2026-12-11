export type Word = {w: string; s: number; e: number};
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Find the start time (s) of each anchor phrase, in order, in the transcript. */
export const findAnchors = (words: Word[], anchors: string[]): number[] => {
	const out: number[] = [];
	let from = 0;
	for (const a of anchors) {
		const toks = a.split(/\s+/).map(norm).filter(Boolean);
		let found = -1;
		for (let i = from; i < words.length; i++) {
			if (toks.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) {
				found = i;
				break;
			}
		}
		if (found < 0) {
			out.push(out.length ? out[out.length - 1] + 2.5 : 0);
		} else {
			out.push(words[found].s);
			from = found + toks.length;
		}
	}
	return out;
};

export const wordTime = (words: Word[], word: string, after = 0): number => {
	const w = words.find((x) => x.s >= after && norm(x.w) === norm(word));
	return w ? w.s : after;
};
