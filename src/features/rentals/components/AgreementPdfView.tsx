import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { radius } from '@app/theme';
import { useThemeContext } from '@contextApis/theme/useThemeContext';

interface AgreementPdfViewProps {
  uri: string;
  onError?: () => void;
}

export function AgreementPdfView({ uri, onError }: AgreementPdfViewProps) {
  const { colors } = useThemeContext();
  const [loading, setLoading] = useState(true);

  return (
    <View
      style={[
        styles.frame,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      <WebView
        source={{ uri }}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          onError?.();
        }}
        onHttpError={event => {
          if (event.nativeEvent.statusCode >= 400) {
            setLoading(false);
            onError?.();
          }
        }}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        allowsLinkPreview={false}
        nestedScrollEnabled
        cacheEnabled={false}
        style={styles.pdf}
      />
      {loading ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: 560,
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  pdf: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
