import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { radius, spacing, typography } from '@app/theme';
import { useThemeContext } from '@contextApis/theme/useThemeContext';
import { useTranslation } from '@core/i18n';
import { ImageViewerModal } from '@shared/media/ImageViewerModal';
import { androidAgreementPdf as pdf } from '../services/androidAgreementPdf';

interface Props {
  uri: string;
  onError?: () => void;
}
let nextId = 0;

export function AgreementPdfView(props: Props) {
  return <Document key={props.uri} {...props} />;
}

function Document({ uri, onError }: Props) {
  const { colors } = useThemeContext();
  const { t } = useTranslation();
  const [document, setDocument] = useState<{ id: string; count: number }>();
  const [page, setPage] = useState(0);
  const [image, setImage] = useState<string>();
  const [zoom, setZoom] = useState(false);
  const fail = useRef(onError);
  fail.current = onError;

  useEffect(() => {
    if (!pdf) {
      fail.current?.();
      return;
    }
    let active = true;
    const id = String(++nextId);
    pdf
      .open(id, uri)
      .then(count => {
        if (!active) return;
        if (count > 0) setDocument({ id, count });
        else fail.current?.();
      })
      .catch(() => {
        if (active) fail.current?.();
      });
    return () => {
      active = false;
      pdf?.close(id);
    };
  }, [uri]);

  useEffect(() => {
    if (!document || !pdf) return;
    let active = true;
    pdf
      .render(document.id, page)
      .then(result => {
        if (active) setImage(result);
      })
      .catch(() => {
        if (active) fail.current?.();
      });
    return () => {
      active = false;
    };
  }, [document, page]);

  const move = (offset: number) => {
    setImage(undefined);
    setPage(page + offset);
  };
  return (
    <View
      style={[
        styles.frame,
        { borderColor: colors.border, backgroundColor: colors.surface },
      ]}
    >
      {image ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('rentalAgreements.zoomPage')}
            onPress={() => setZoom(true)}
            style={styles.page}
          >
            <Image
              source={{ uri: image }}
              resizeMode="contain"
              style={styles.page}
              onError={onError}
            />
          </Pressable>
          {zoom ? (
            <ImageViewerModal
              images={[image]}
              visible
              onClose={() => setZoom(false)}
            />
          ) : null}
        </>
      ) : (
        <ActivityIndicator style={styles.page} color={colors.primary} />
      )}
      {document ? (
        <View style={styles.controls}>
          <IconButton
            icon="chevron-left"
            accessibilityLabel={t('rentalAgreements.previousPage')}
            disabled={!image || page === 0}
            onPress={() => move(-1)}
          />
          <Text style={typography.bodySmall}>
            {t('rentalAgreements.pageCount', {
              page: page + 1,
              total: document.count,
            })}
          </Text>
          <IconButton
            icon="chevron-right"
            accessibilityLabel={t('rentalAgreements.nextPage')}
            disabled={!image || page + 1 >= document.count}
            onPress={() => move(1)}
          />
          <IconButton
            icon="magnify-plus-outline"
            accessibilityLabel={t('rentalAgreements.zoomPage')}
            disabled={!image}
            onPress={() => setZoom(true)}
          />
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
  page: { flex: 1 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
});
