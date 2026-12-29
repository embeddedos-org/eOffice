import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Chart, { chartFromSelection } from '../../../apps/esheets/src/components/Chart';

type Point = { x: number; y: number };

/** The path of each slice, as eSheets draws the pie for the selected values. */
function slices(values: number[]) {
  const rows = values.map((v, i) => [`row ${i + 1}`, String(v)]);
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <Chart {...chartFromSelection('Share', ['Item', 'Share'], rows, 'pie')} onClose={() => {}} />,
  );
  return Array.from(container.querySelectorAll('path')).map((path) => path.getAttribute('d')!);
}

/** The start and end of each arc in a path of M, L, A and Z commands. */
function arcs(d: string) {
  const found: { from: Point; to: Point }[] = [];
  let at: Point = { x: NaN, y: NaN };
  for (const [, command, args] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
    if (command === 'Z') continue;
    const n = args.trim().split(/[\s,]+/).map(Number);
    const to = { x: n[n.length - 2], y: n[n.length - 1] };
    if (command === 'A') found.push({ from: at, to });
    at = to;
  }
  return found;
}

const length = ({ from, to }: { from: Point; to: Point }) => Math.hypot(to.x - from.x, to.y - from.y);

describe('eSheets pie chart where one slice is the whole pie', () => {
  // SVG leaves out an arc whose two end points are the same, so nothing is drawn.
  it.each([
    ['a single row', [42], 0],
    ['the only row that is not 0, first', [7, 0, 0], 0],
    ['the only row that is not 0, last', [0, 0, 7], 2],
  ])('draws a full circle for %s', (_name, values, index) => {
    const drawn = arcs(slices(values)[index]);
    expect(drawn).toHaveLength(2);
    // Two half circles: each arc spans the full diameter, and they meet.
    for (const arc of drawn) expect(length(arc)).toBeCloseTo(280);
    expect(drawn[1].from).toEqual(drawn[0].to);
    expect(drawn[1].to).toEqual(drawn[0].from);
  });

  it('still draws one arc from the centre for each slice of a shared pie', () => {
    const [half, quarter] = slices([2, 1, 1]);
    expect(half).toMatch(/^M300,210 L/);
    expect(arcs(half)).toHaveLength(1);
    expect(length(arcs(half)[0])).toBeCloseTo(280);
    expect(length(arcs(quarter)[0])).toBeCloseTo(140 * Math.SQRT2);
  });

  it('draws no arc of any length when every value is 0', () => {
    for (const d of slices([0, 0])) for (const arc of arcs(d)) expect(length(arc)).toBeCloseTo(0);
  });
});
