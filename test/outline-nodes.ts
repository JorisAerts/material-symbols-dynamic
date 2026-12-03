/**
 * Turns drawn path commands into a comparable form: each contour as its cyclic list of nodes, so
 * renderers that start a contour at different points still compare equal.
 */

export type Command = ['M', number, number] | ['L', number, number] | ['Q', number, number, number, number] | ['Z'];

/** Node coordinates as flat [x0, y0, x1, y1, ...], plus one flag per node: '1' on-curve, '0' control point. */
export interface Contour {
  xy: number[];
  on: string;
}

/** A contour while its commands are still being collected, before zero-length lines are dropped. */
interface OpenContour {
  x: number[];
  on: string[];
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export function contoursFromCommands(cmds: Command[]): Contour[] {
  const out: Contour[] = [];
  let cur: OpenContour | null = null;
  const close = () => {
    if (!cur) return;
    // Drop zero-length lines (an on-curve node equal to the previous on-curve node), including the
    // explicit closing line back to the start, which renderers emit inconsistently.
    const { x, on } = cur;
    const xy: number[] = [];
    const flags: string[] = [];
    const sameAsLast = (i: number) =>
      flags.length > 0 && flags.at(-1) === '1' && xy.at(-2) === x[2 * i] && xy.at(-1) === x[2 * i + 1];
    for (let i = 0; i < on.length; i++) {
      if (on[i] === '1' && sameAsLast(i)) continue;
      xy.push(x[2 * i], x[2 * i + 1]);
      flags.push(on[i]);
    }
    const n = flags.length;
    if (n > 1 && flags[n - 1] === '1' && xy[2 * n - 2] === xy[0] && xy[2 * n - 1] === xy[1]) {
      xy.length -= 2;
      flags.length -= 1;
    }
    out.push({ xy, on: flags.join('') });
    cur = null;
  };
  for (const c of cmds) {
    if (c[0] === 'M') {
      close();
      cur = { x: [round3(c[1]), round3(c[2])], on: ['1'] };
    } else if (c[0] === 'L') {
      cur!.x.push(round3(c[1]), round3(c[2]));
      cur!.on.push('1');
    } else if (c[0] === 'Q') {
      cur!.x.push(round3(c[1]), round3(c[2]), round3(c[3]), round3(c[4]));
      cur!.on.push('0', '1');
    } else close();
  }
  close();
  return out;
}

/** Parses SVG path data as written by iconPath (absolute M/L/Q/Z, y flipped back to font y-up). */
export function commandsFromSvgPath(d: string): Command[] {
  const cmds: Command[] = [];
  for (const [, op, args] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = args.trim()
      ? args
          .trim()
          .split(/[\s,]+/)
          .map(Number)
      : [];
    if (op === 'Z') cmds.push(['Z']);
    else if (op === 'Q') cmds.push(['Q', n[0], -n[1], n[2], -n[3]]);
    else cmds.push([op as 'M' | 'L', n[0], -n[1]]);
  }
  return cmds;
}

/**
 * Largest coordinate difference between two contour sets, allowing each contour of `b` to start at
 * any node. Returns Infinity if the structures differ.
 */
export function maxContourDistance(a: Contour[], b: Contour[]): number {
  if (a.length !== b.length) return Infinity;
  let worst = 0;
  for (let c = 0; c < a.length; c++) {
    const { xy: ax, on: aon } = a[c];
    const { xy: bx, on: bon } = b[c];
    const n = aon.length;
    if (bon.length !== n) return Infinity;
    let best = Infinity;
    for (let r = 0; r < n; r++) {
      let d = 0;
      for (let i = 0; i < n && d < best; i++) {
        const j = (i + r) % n;
        if (aon[i] !== bon[j]) {
          d = Infinity;
          break;
        }
        d = Math.max(d, Math.abs(ax[2 * i] - bx[2 * j]), Math.abs(ax[2 * i + 1] - bx[2 * j + 1]));
      }
      best = Math.min(best, d);
      if (best === 0) break;
    }
    worst = Math.max(worst, best);
  }
  return worst;
}
