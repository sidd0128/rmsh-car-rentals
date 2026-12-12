import React, { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { radius, spacing, typography } from '@app/theme';
import { useThemeContext } from '@contextApis/theme/useThemeContext';
import { useTranslation } from '@core/i18n';
import { AppButton, CollapsibleSection } from '@shared/ui';
import { AgreementPdfView } from './AgreementPdfView';

interface ExpandableAgreementPdfProps {
  title: string;
  subtitle?: string;
  resolveUri: () => Promise<string>;
  /** Refetch when the section is opened again after this many milliseconds. */
  uriTtlMs?: number;
}

export function ExpandableAgreementPdf({
  title,
  subtitle,
  resolveUri,
  uriTtlMs,
}: ExpandableAgreementPdfProps) {
  const { t } = useTranslation();
  const { colors } = useThemeContext();
  const [expanded, setExpanded] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const fetchedAt = useRef(0);
  const requestId = useRef(0);
  const expandedRef = useRef(false);
  const resolveUriRef = useRef(resolveUri);
  resolveUriRef.current = resolveUri;
  expandedRef.current = expanded;

  const load = async (force = false) => {
    const fresh =
      !force &&
      Boolean(uri) &&
      (uriTtlMs == null || Date.now() - fetchedAt.current < uriTtlMs);
    if (fresh) {
      setFailed(false);
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    setFailed(false);
    try {
      const nextUri = await resolveUriRef.current();
      if (requestId.current !== id) return;
      fetchedAt.current = Date.now();
      setUri(nextUri);
    } catch {
      if (requestId.current !== id) return;
      setFailed(true);
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  };

  const toggle = () => {
    if (expanded) {
      requestId.current += 1;
      setExpanded(false);
      setLoading(false);
      return;
    }
    setExpanded(true);
    load();
  };

  return (
    <CollapsibleSection
      title={title}
      subtitle={subtitle}
      expanded={expanded}
      onToggle={toggle}
      containerStyle={styles.section}
    >
      {loading ? (
        <View
          style={[
            styles.placeholder,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
      {!loading && failed ? (
        <View style={styles.errorBlock}>
          <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
            {t('rentalAgreements.pdfDisplayFailed')}
          </Text>
          <AppButton
            label={t('rentalAgreements.retryPdf')}
            variant="outline"
            onPress={() => load(true)}
          />
        </View>
      ) : null}
      {!loading && !failed && uri ? (
        <AgreementPdfView
          uri={uri}
          onError={() => {
            if (!expandedRef.current) return;
            fetchedAt.current = 0;
            setFailed(true);
          }}
        />
      ) : null}
    </CollapsibleSection>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 0,
  },
  placeholder: {
    height: 160,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBlock: {
    gap: spacing.sm,
  },
});
