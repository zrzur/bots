// The rules of the games. Boards are text: "0" empty, "1" and "2" the players.
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const put = (board, n, who) => board.slice(0, n) + who + board.slice(n + 1);
/** Whose turn it is: player 1 begins */
export const turnOf = (board) => ([...board].filter((c) => c !== "0").length % 2 ? "2" : "1");

export const xo = {
  empty: "0".repeat(9),
  valid: (b) => /^[012]{9}$/.test(b),
  play: (b, n) => (b[n] === "0" ? put(b, n, turnOf(b)) : null),
  /** "1", "2", "draw" or null */
  result(b) {
    for (const [p, q, r] of LINES) if (b[p] !== "0" && b[p] === b[q] && b[q] === b[r]) return b[p];
    return b.includes("0") ? null : "draw";
  },
  /** The best move, found by trying everything */
  best(b) {
    const me = turnOf(b);
    const score = (board, depth) => {
      const r = xo.result(board);
      if (r) return r === "draw" ? 0 : r === me ? 10 - depth : depth - 10;
      const all = [...board].flatMap((c, n) => (c === "0" ? [score(put(board, n, turnOf(board)), depth + 1)] : []));
      return turnOf(board) === me ? Math.max(...all) : Math.min(...all);
    };
    return [...b].flatMap((c, n) => (c === "0" ? [[score(put(b, n, me), 1), n]] : [])).sort((p, q) => q[0] - p[0])[0][1];
  },
};

const W = 7, H = 6;
export const four = {
  empty: "0".repeat(W * H),
  valid: (b) => /^[012]{42}$/.test(b),
  pack: (b) => [...b].reduce((sum, c) => sum * 3n + BigInt(c), 0n).toString(36),
  unpack(text) {
    if (!/^[0-9a-z]{1,14}$/.test(text)) return "";
    return [...text].reduce((sum, c) => sum * 36n + BigInt(parseInt(c, 36)), 0n).toString(3).padStart(W * H, "0");
  },
  play(b, column) {
    for (let y = H - 1; y >= 0; y--) if (b[y * W + column] === "0") return put(b, y * W + column, turnOf(b));
    return null;
  },
  result(b) {
    const at = (c, y) => (c >= 0 && c < W && y >= 0 && y < H ? b[y * W + c] : "0");
    for (let y = 0; y < H; y++) for (let c = 0; c < W; c++) {
      const who = at(c, y);
      if (who !== "0") for (const [dc, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]])
        if ([1, 2, 3].every((n) => at(c + dc * n, y + dy * n) === who)) return who;
    }
    return b.includes("0") ? null : "draw";
  },
  /** Wins if it can, blocks if it must, gives nothing away, and likes the middle */
  best(b) {
    const me = turnOf(b);
    const moves = [3, 2, 4, 1, 5, 0, 6].map((c) => [c, four.play(b, c)]).filter(([, next]) => next);
    const win = moves.find(([, next]) => four.result(next) === me);
    if (win) return win[0];
    const safe = moves.filter(([, next]) => ![0, 1, 2, 3, 4, 5, 6].some((c) => { const then = four.play(next, c); return then && !["draw", null, me].includes(four.result(then)); }));
    return (safe[0] ?? moves[0])[0];
  },
  draw: (b) => Array.from({ length: H }, (_, y) => [...b.slice(y * W, y * W + W)].map((c) => "⚪🔴🟡".match(/./gu)[c]).join("")).join("\n"),
};

/** 2048: sixteen signs, each the power of two of a tile ("0" is empty). ways: l, u, d, r */
export function slide(b, way) {
  const line = (k) => [0, 1, 2, 3].map((n) => ({ l: k * 4 + n, r: k * 4 + 3 - n, u: n * 4 + k, d: (3 - n) * 4 + k })[way]);
  const out = [...b];
  let points = 0;
  for (let k = 0; k < 4; k++) {
    const places = line(k);
    const tiles = places.map((n) => parseInt(b[n], 16)).filter(Boolean);
    const merged = [];
    while (tiles.length) {
      const t = tiles.shift();
      if (tiles[0] === t && t < 15) { tiles.shift(); merged.push(t + 1); points += 2 ** (t + 1); } else merged.push(t);
    }
    places.forEach((n, at) => { out[n] = (merged[at] ?? 0).toString(16); });
  }
  return { board: out.join(""), points };
}
