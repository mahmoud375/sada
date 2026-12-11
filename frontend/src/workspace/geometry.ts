import type { Opening, RoomSpec, WallId } from '../types';

export const WALLS: WallId[] = ['S', 'E', 'N', 'W'];

export function wallLength(room: RoomSpec, wall: WallId): number {
  return wall === 'S' || wall === 'N' ? room.length : room.width;
}

/** Room-coordinate endpoints of an opening (x along L, y along W; S is y = 0). */
export function openingSegment(room: RoomSpec, o: Pick<Opening, 'wall' | 'offset' | 'width'>) {
  const a = o.offset;
  const b = o.offset + o.width;
  switch (o.wall) {
    case 'S': return { x1: a, y1: 0, x2: b, y2: 0 };
    case 'N': return { x1: a, y1: room.width, x2: b, y2: room.width };
    case 'W': return { x1: 0, y1: a, x2: 0, y2: b };
    case 'E': return { x1: room.length, y1: a, x2: room.length, y2: b };
  }
}

/** Nearest wall to a room point and the point's coordinate along that wall. */
export function nearestWall(room: RoomSpec, x: number, y: number): { wall: WallId; along: number } {
  const d: Array<[WallId, number, number]> = [
    ['S', Math.abs(y), x],
    ['N', Math.abs(room.width - y), x],
    ['W', Math.abs(x), y],
    ['E', Math.abs(room.length - x), y],
  ];
  d.sort((p, q) => p[1] - q[1]);
  return { wall: d[0][0], along: d[0][2] };
}

/**
 * Offset on `wall` closest to `desired` where an opening of `width` fits without overlapping
 * the other openings on that wall; null when the wall has no free slot that wide.
 */
export function fitOffset(
  room: RoomSpec, id: string, wall: WallId, width: number, desired: number,
): number | null {
  const len = wallLength(room, wall);
  if (width > len) return null;
  const taken = room.openings
    .filter(o => o.id !== id && o.wall === wall)
    .map(o => [o.offset, o.offset + o.width] as const)
    .sort((a, b) => a[0] - b[0]);
  const free: Array<[number, number]> = [];
  let start = 0;
  for (const [a, b] of taken) {
    if (a - start >= width - 1e-9) free.push([start, a - width]);
    start = Math.max(start, b);
  }
  if (len - start >= width - 1e-9) free.push([start, len - width]);
  let best: number | null = null;
  for (const [lo, hi] of free) {
    const c = Math.min(Math.max(desired, lo), hi);
    if (best === null || Math.abs(c - desired) < Math.abs(best - desired)) best = c;
  }
  return best;
}

export function newOpeningId(room: RoomSpec, kind: 'door' | 'window'): string {
  const prefix = kind === 'door' ? 'door_' : 'win_';
  let i = 1;
  while (room.openings.some(o => o.id === `${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}

/** First wall (in the order given) with room for an opening of `width`, centred where possible. */
export function findSlot(
  room: RoomSpec, width: number, order: WallId[],
): { wall: WallId; offset: number } | null {
  for (const wall of order) {
    const off = fitOffset(room, '', wall, width, (wallLength(room, wall) - width) / 2);
    if (off !== null) return { wall, offset: off };
  }
  return null;
}
