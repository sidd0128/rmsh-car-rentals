import { layout } from '@app/theme/layout';
import { spacing } from '@app/theme/spacing';

/** Use window width so keyboard resizing doesn't change the column layout. */
export const getDeviceLayout = (
  width: number,
  height: number,
  fontScale = 1,
) => {
  const isTablet = width >= layout.tabletBreakpoint;
  const contentMaxWidth = Math.min(width, layout.contentMaxWidth);
  const horizontalPadding = isTablet
    ? layout.tabletHorizontalPadding
    : spacing.xl;
  const contentInset = Math.max(0, (width - contentMaxWidth) / 2);
  const availableWidth = contentMaxWidth - horizontalPadding * 2;
  const minCardWidth = layout.minCardWidth * Math.max(1, fontScale);
  const listNumColumns =
    isTablet && availableWidth >= minCardWidth * 2 + spacing.md ? 2 : 1;

  return {
    width,
    height,
    isTablet,
    isLandscape: width > height,
    contentMaxWidth,
    horizontalPadding,
    listNumColumns,
    listHorizontalPadding: horizontalPadding + contentInset,
    sheetHorizontalInset: isTablet
      ? Math.max(horizontalPadding, (width - layout.sheetMaxWidth) / 2)
      : 0,
  };
};
