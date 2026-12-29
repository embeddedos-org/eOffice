import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Chart, { chartFromSelection } from '../../../apps/esheets/src/components/Chart';
import type { ChartType } from '../../../apps/esheets/src/components/Chart';

// The default chart is 400 px high with 40 px above and 60 px below the plot.
const PLOT_HEIGHT = 300;

/** The chart as eSheets draws it for the selected values. */
function draw(type: ChartType, values: number[]) {
  const rows = values.map((v, i) => [`row ${i + 1}`, String(v)]);
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <Chart {...chartFromSelection('Profit', ['Month', 'Profit'], rows, type)} onClose={() => {}} />,
  );
  return container;
}

function bars(values: number[]) {
  return Array.from(draw('bar', values).querySelectorAll('rect')).map((rect) => {
    const top = Number(rect.getAttribute('y'));
    const height = Number(rect.getAttribute('height'));
    return { top, height, bottom: top + height };
  });
}

function axisY(container: HTMLElement) {
  const line = container.querySelector('line[stroke="#9ca3af"]')!;
  expect(line.getAttribute('y1')).toBe(line.getAttribute('y2'));
  return Number(line.getAttribute('y1'));
}

describe('eSheets chart with negative values', () => {
  it('draws negative bars down from zero and positive bars up from zero', () => {
    // 10 at the top and -10 at the bottom, so zero is half way.
    const [loss, none, gain] = bars([-10, 0, 10]);
    expect(loss.top).toBeCloseTo(PLOT_HEIGHT / 2);
    expect(loss.height).toBeCloseTo(PLOT_HEIGHT / 2);
    expect(none.height).toBeCloseTo(0);
    expect(gain.top).toBeCloseTo(0);
    expect(gain.bottom).toBeCloseTo(PLOT_HEIGHT / 2);
  });

  it('makes the length of a bar proportional to its value', () => {
    const [a, b, c] = bars([-5, 10, -20]);
    expect(b.height / a.height).toBeCloseTo(2);
    expect(c.height / a.height).toBeCloseTo(4);
  });

  it('draws the horizontal axis at zero', () => {
    expect(axisY(draw('bar', [-10, 10]))).toBeCloseTo(PLOT_HEIGHT / 2);
  });

  it('fills an area chart to zero', () => {
    const points = draw('area', [-10, 10]).querySelector('polygon')!.getAttribute('points')!.split(' ');
    const ys = points.map((p) => Number(p.split(',')[1]));
    expect(ys[0]).toBeCloseTo(PLOT_HEIGHT / 2);
    expect(ys[ys.length - 1]).toBeCloseTo(PLOT_HEIGHT / 2);
  });

  it('keeps bars and the axis on the bottom edge when no value is negative', () => {
    const [a, b] = bars([5, 10]);
    expect(a).toEqual({ top: 150, height: 150, bottom: PLOT_HEIGHT });
    expect(b).toEqual({ top: 0, height: 300, bottom: PLOT_HEIGHT });
    expect(axisY(draw('bar', [5, 10]))).toBe(PLOT_HEIGHT);
  });
});
