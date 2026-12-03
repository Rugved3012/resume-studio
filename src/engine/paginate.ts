/**
 * Pure pagination: distributes measured blocks into fixed-height pages.
 *
 * Rules
 *  1. Blocks are atomic — never split.
 *  2. A run of blocks linked by `keepWithNext` forms a chain that moves to the next page as a unit
 *     (section heading + first entry header + first bullet), preventing orphaned headings.
 *  3. A chain taller than a whole page degrades gracefully to per-block placement.
 */

export interface MeasuredBlock {
  key: string;
  height: number;
  keepWithNext?: boolean;
}

export interface PaginationResult {
  /** Block keys per page. */
  pages: string[][];
  /** Used height per page, px. */
  used: number[];
}

/** `capacity(pageIndex)` returns usable column height for that page. */
export function paginate(blocks: MeasuredBlock[], capacity: (pageIndex: number) => number): PaginationResult {
  const pages: string[][] = [[]];
  const used: number[] = [0];

  const place = (b: MeasuredBlock) => {
    let p = pages.length - 1;
    if (used[p] > 0 && used[p] + b.height > capacity(p) + 0.5) {
      pages.push([]);
      used.push(0);
      p += 1;
    }
    pages[p].push(b.key);
    used[p] += b.height;
  };

  let i = 0;
  while (i < blocks.length) {
    let j = i;
    let chainHeight = blocks[i].height;
    while (blocks[j].keepWithNext && j + 1 < blocks.length) {
      j += 1;
      chainHeight += blocks[j].height;
    }
    const p = pages.length - 1;
    const fitsHere = used[p] + chainHeight <= capacity(p) + 0.5;
    const fitsOnFreshPage = chainHeight <= capacity(p + 1) + 0.5;
    if (!fitsHere && used[p] > 0 && fitsOnFreshPage) {
      pages.push([]);
      used.push(0);
    }
    for (let k = i; k <= j; k++) place(blocks[k]);
    i = j + 1;
  }

  return { pages, used };
}
