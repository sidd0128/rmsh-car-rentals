import { getDeviceLayout } from '../deviceLayout';

describe('responsive portrait layout', () => {
  it.each([390, 600, 674])(
    'keeps %i dp windows in one readable column',
    width => {
      expect(getDeviceLayout(width, 1024).listNumColumns).toBe(1);
    },
  );

  it.each([720, 800, 1024])('uses two columns when %i dp has space', width => {
    expect(getDeviceLayout(width, 1366).listNumColumns).toBe(2);
  });

  it('does not switch columns when the keyboard reduces window height', () => {
    const full = getDeviceLayout(800, 1280);
    const keyboard = getDeviceLayout(800, 480);
    expect(keyboard.listNumColumns).toBe(full.listNumColumns);
    expect(keyboard.horizontalPadding).toBe(full.horizontalPadding);
  });

  it('falls back to one column with enlarged text or a narrow split window', () => {
    expect(getDeviceLayout(800, 1280, 1.3).listNumColumns).toBe(1);
    expect(getDeviceLayout(500, 1280).listNumColumns).toBe(1);
  });

  it('centers wide lists and constrains tablet sheets', () => {
    const metrics = getDeviceLayout(1200, 1600);
    expect(1200 - 2 * metrics.listHorizontalPadding).toBe(888);
    expect(1200 - 2 * metrics.sheetHorizontalInset).toBe(640);
    expect(getDeviceLayout(390, 844).sheetHorizontalInset).toBe(0);
  });
});
