import React, { memo, useMemo } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { radius, spacing, typography } from '@app/theme';
import { useThemeContext } from '@contextApis/theme/useThemeContext';
import { formatDateTimeAmPm } from '@core/helpers/date';
import { useTranslation } from '@core/i18n';
import type { RentalAgreementUpload } from '@core/types/domain';
import { AppButton } from '@shared/ui';
import { ImageSlider } from '@shared/media';
import { usePrivateAgreements } from '../hooks/usePrivateAgreements';
import { privateAgreementService } from '../services/privateAgreementService';
import { ExpandableAgreementPdf } from './ExpandableAgreementPdf';

interface SignedRentalAgreementDocumentsProps {
  documents: RentalAgreementUpload[];
  rentalId: string;
}

const SIGNED_URL_TTL_MS = 45_000;

const documentIsImage = (document: RentalAgreementUpload): boolean =>
  document.contentType.startsWith('image/');

const documentIsPdf = (document: RentalAgreementUpload): boolean =>
  document.contentType === 'application/pdf' ||
  document.fileName.toLowerCase().endsWith('.pdf');

const documentLabel = (
  document: RentalAgreementUpload,
  index: number,
): string => document.fileName || `Signed agreement ${index + 1}`;

export const SignedRentalAgreementDocuments =
  memo<SignedRentalAgreementDocumentsProps>(({ documents, rentalId }) => {
    const { agreements, loading, failed, errorMessage, retry } =
      usePrivateAgreements(rentalId);
    const { t } = useTranslation();
    const { colors } = useThemeContext();
    const imageDocuments = useMemo(
      () => documents.filter(documentIsImage),
      [documents],
    );
    const pdfDocuments = useMemo(
      () =>
        documents.filter(
          document => documentIsPdf(document) && !documentIsImage(document),
        ),
      [documents],
    );
    const otherDocuments = useMemo(
      () =>
        documents.filter(
          document => !documentIsImage(document) && !documentIsPdf(document),
        ),
      [documents],
    );

    const openDocument = async (document: RentalAgreementUpload) => {
      const canOpen = await Linking.canOpenURL(document.url);
      if (!canOpen) {
        Alert.alert(
          t('rentalAgreements.openFailedTitle'),
          t('rentalAgreements.openFailedMessage'),
        );
        return;
      }

      await Linking.openURL(document.url);
    };

    if (!documents.length && !agreements.length && !loading && !failed) {
      return (
        <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
          {t('rentalAgreements.noSignedDocuments')}
        </Text>
      );
    }

    return (
      <View style={styles.wrap}>
        {loading ? (
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            {t('rentalAgreements.loadingPrivate')}
          </Text>
        ) : null}
        {failed ? (
          <View style={styles.errorBlock}>
            <AppButton
              label={t('rentalAgreements.retryPrivate')}
              variant="outline"
              onPress={retry}
            />
            {errorMessage ? (
              <Text
                style={[typography.bodySmall, { color: colors.textSecondary }]}
              >
                {errorMessage}
              </Text>
            ) : null}
          </View>
        ) : null}
        {[...agreements]
          .sort((left, right) => right.signedAt.localeCompare(left.signedAt))
          .map(agreement => (
            <ExpandableAgreementPdf
              key={agreement.agreementId}
              title={t('rentalAgreements.signedRentalAgreement')}
              subtitle={formatDateTimeAmPm(agreement.signedAt)}
              uriTtlMs={SIGNED_URL_TTL_MS}
              resolveUri={async () => {
                const result = await privateAgreementService.download(
                  agreement.agreementId,
                );
                return result.url;
              }}
            />
          ))}
        {imageDocuments.length ? (
          <ImageSlider
            images={imageDocuments.map(document => document.url)}
            imageHeight={140}
          />
        ) : null}
        {pdfDocuments.map((document, index) => (
          <ExpandableAgreementPdf
            key={`${document.url}-${index}`}
            title={documentLabel(document, index)}
            subtitle={t('rentalAgreements.uploadedAt', {
              datetime: formatDateTimeAmPm(document.uploadedAt),
            })}
            resolveUri={() => Promise.resolve(document.url)}
          />
        ))}
        {otherDocuments.map((document, index) => (
          <Pressable
            key={`${document.url}-${index}`}
            onPress={() => openDocument(document)}
            accessibilityRole="button"
            style={[
              styles.fileRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Icon
              name="file-document-outline"
              size={24}
              color={colors.primary}
            />
            <View style={styles.fileText}>
              <Text
                numberOfLines={1}
                style={[styles.fileName, { color: colors.text }]}
              >
                {documentLabel(document, index)}
              </Text>
              <Text
                numberOfLines={1}
                style={[typography.caption, { color: colors.textMuted }]}
              >
                {t('rentalAgreements.uploadedAt', {
                  datetime: formatDateTimeAmPm(document.uploadedAt),
                })}
              </Text>
            </View>
            <Icon name="open-in-new" size={20} color={colors.textSecondary} />
          </Pressable>
        ))}
      </View>
    );
  });

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  errorBlock: {
    gap: spacing.xs,
  },
  fileRow: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fileText: {
    flex: 1,
    gap: spacing.xxs,
  },
  fileName: {
    ...typography.bodySmall,
    fontWeight: '700',
  },
});
