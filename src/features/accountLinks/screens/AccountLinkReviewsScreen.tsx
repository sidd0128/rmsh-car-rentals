import React, { useCallback, useEffect } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { spacing, typography } from '@app/theme';
import { useThemeContext } from '@contextApis/theme/useThemeContext';
import { formatDateTimeAmPm } from '@core/helpers/date';
import { useTranslation } from '@core/i18n';
import { ScreenLayout } from '@shared/layouts/ScreenLayout';
import { screenStyles } from '@shared/layouts/screenStyles';
import { AppButton, EmptyState, StatusBadge } from '@shared/ui';
import type {
  AccountLinkBlockReason,
  AccountLinkCandidate,
  AccountLinkReview,
} from '../services/accountLinkReviewService';
import { useAccountLinkReviewStore } from '../store/useAccountLinkReviewStore';

const blockReasonKey: Record<AccountLinkBlockReason, string> = {
  LOGIN_REMOVED: 'accountLinks.loginRemoved',
  PROFILE_DISABLED: 'accountLinks.profileDisabled',
  ALREADY_CLAIMED: 'accountLinks.alreadyClaimed',
  MISSING: 'accountLinks.customerMissing',
};

export const AccountLinkReviewsScreen = () => {
  const { t } = useTranslation();
  const { colors } = useThemeContext();
  const reviews = useAccountLinkReviewStore(state => state.reviews);
  const loading = useAccountLinkReviewStore(state => state.loading);
  const deciding = useAccountLinkReviewStore(state => state.deciding);
  const error = useAccountLinkReviewStore(state => state.error);
  const hydrate = useAccountLinkReviewStore(state => state.hydrate);
  const approve = useAccountLinkReviewStore(state => state.approve);
  const reject = useAccountLinkReviewStore(state => state.reject);
  const pending = reviews.filter(review => review.status === 'pending');
  const declined = reviews.filter(review => review.status === 'rejected');

  useEffect(() => {
    hydrate().catch(() => undefined);
  }, [hydrate]);

  const showError = useCallback((detail?: string) => {
    Alert.alert(t('accountLinks.actionFailedTitle'), detail);
  }, [t]);

  const handleApprove = (review: AccountLinkReview, candidate: AccountLinkCandidate) => {
    const name = candidate.name || t('accountLinks.unnamedCustomer');
    Alert.alert(
      t('accountLinks.approveTitle'),
      t('accountLinks.approveMessage', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('accountLinks.linkProfile'),
          onPress: () => {
            approve(review.id, candidate.id).then(result => {
              if (!result.success) showError(result.error);
            });
          },
        },
      ],
    );
  };

  const handleDecline = (review: AccountLinkReview) => {
    Alert.alert(
      t('accountLinks.declineTitle'),
      t('accountLinks.declineMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('accountLinks.decline'),
          style: 'destructive',
          onPress: () => {
            reject(review.id).then(result => {
              if (!result.success) showError(result.error);
            });
          },
        },
      ],
    );
  };

  const reasonText = (review: AccountLinkReview): string => {
    if (review.reason === 'disabled') return t('accountLinks.disabledReason');
    if (review.candidates.length > 1) return t('accountLinks.conflictingReason');
    return t('accountLinks.emailOnlyReason');
  };

  const renderReview = (review: AccountLinkReview) => (
    <View
      key={review.id}
      style={[
        screenStyles.surfaceCard,
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.borderLight },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.titleBlock}>
          <Text style={typography.h4}>{review.email}</Text>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            {t('accountLinks.submittedLicence', { licence: review.licenseNumber })}
          </Text>
        </View>
        <StatusBadge
          label={review.status === 'rejected' ? t('accountLinks.declined') : t('accountLinks.pending')}
          variant={review.status === 'rejected' ? 'not_paid' : 'pending'}
        />
      </View>
      <Text style={[styles.line, { color: colors.textSecondary }]}>{reasonText(review)}</Text>
      {review.updatedAt ? (
        <Text style={[styles.line, { color: colors.textMuted }]}>
          {formatDateTimeAmPm(review.updatedAt)}
        </Text>
      ) : null}
      {!review.loginActive ? (
        <Text style={[styles.line, { color: colors.error }]}>{t('accountLinks.loginRemoved')}</Text>
      ) : null}

      {review.candidates.map(candidate => {
        const name = candidate.name || t('accountLinks.unnamedCustomer');
        return (
          <View
            key={candidate.id}
            style={[styles.candidate, { borderColor: colors.borderLight }]}
          >
            <Text style={typography.body}>{name}</Text>
            <Text style={[styles.line, { color: colors.textSecondary }]}>
              {candidate.email
                ? t(candidate.matchesEmail ? 'accountLinks.emailMatches' : 'accountLinks.emailDiffers', { email: candidate.email })
                : t('accountLinks.emailEmpty')}
            </Text>
            <Text style={[styles.line, { color: colors.textSecondary }]}>
              {candidate.licenseNumber
                ? t(candidate.matchesLicense ? 'accountLinks.licenceMatches' : 'accountLinks.licenceDiffers', { licence: candidate.licenseNumber })
                : t('accountLinks.licenceEmpty')}
            </Text>
            {candidate.phone ? (
              <Text style={[styles.line, { color: colors.textSecondary }]}>{candidate.phone}</Text>
            ) : null}
            {candidate.blacklisted ? (
              <StatusBadge label={t('accountLinks.blacklisted')} variant="not_paid" />
            ) : null}
            {candidate.canApprove ? (
              <AppButton
                label={t('accountLinks.linkProfile')}
                onPress={() => handleApprove(review, candidate)}
                disabled={deciding}
                fullWidth
              />
            ) : (
              <Text style={[styles.line, { color: colors.error }]}>
                {t(blockReasonKey[candidate.blockReason ?? 'MISSING'])}
              </Text>
            )}
          </View>
        );
      })}

      {review.status === 'pending' ? (
        <AppButton
          label={t('accountLinks.decline')}
          variant="outline"
          onPress={() => handleDecline(review)}
          disabled={deciding}
          fullWidth
        />
      ) : null}
    </View>
  );

  return (
    <ScreenLayout onRefresh={hydrate} refreshing={loading}>
      <Text style={typography.h2}>{t('accountLinks.title')}</Text>
      <Text style={[styles.lead, { color: colors.textSecondary }]}>
        {t('accountLinks.subtitle')}
      </Text>
      {error && reviews.length === 0 ? (
        <EmptyState
          title={t('accountLinks.actionFailedTitle')}
          description={error}
          actionLabel={t('accountLinks.retry')}
          onAction={hydrate}
        />
      ) : pending.length === 0 && declined.length === 0 ? (
        <EmptyState title={t('accountLinks.emptyTitle')} description={t('accountLinks.emptyDescription')} />
      ) : (
        <>
          {pending.map(renderReview)}
          {declined.length > 0 ? (
            <Text style={[typography.h3, styles.section]}>{t('accountLinks.declinedSection')}</Text>
          ) : null}
          {declined.map(renderReview)}
        </>
      )}
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  lead: {
    ...typography.bodySmall,
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  card: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  cardHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
  },
  line: {
    ...typography.bodySmall,
  },
  candidate: {
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    paddingTop: spacing.sm,
  },
  section: {
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
});
