import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@app/theme/spacing';

interface ListGridItemProps {
  index: number;
  columns: number;
  children: ReactNode;
}

/** Keep outer edges aligned with the toolbar and add only an internal gutter. */
export const ListGridItem = ({
  index,
  columns,
  children,
}: ListGridItemProps) => (
  <View
    style={[
      columns > 1 && index % columns !== 0 && styles.leftGutter,
      columns > 1 && index % columns !== columns - 1 && styles.rightGutter,
    ]}
  >
    {children}
  </View>
);

const styles = StyleSheet.create({
  leftGutter: { paddingLeft: spacing.md / 2 },
  rightGutter: { paddingRight: spacing.md / 2 },
});
