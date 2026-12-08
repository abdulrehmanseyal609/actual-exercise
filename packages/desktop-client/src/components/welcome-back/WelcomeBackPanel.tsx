import { useId } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useSheetValue } from '#hooks/useSheetValue';
import * as bindings from '#spreadsheet/bindings';

type WelcomeBackPanelProps = {
  onDismiss: () => void;
};

export function WelcomeBackPanel({ onDismiss }: WelcomeBackPanelProps) {
  const { isNarrowWidth } = useResponsive();
  const headingId = useId();
  const uncategorizedCount: number | null = useSheetValue(
    bindings.uncategorizedCount(),
  );

  return (
    <section
      aria-labelledby={headingId}
      style={{
        position: 'fixed',
        zIndex: 1001,
        ...(isNarrowWidth
          ? {
              // Just below the mobile page header.
              top: 'calc(50px + env(safe-area-inset-top) + 8px)',
              left: 13,
              right: 13,
            }
          : {
              // Just below the title bar.
              top: 'calc(36px + env(safe-area-inset-top) + 8px)',
              right: 13,
              width: 360,
            }),
      }}
    >
      <View
        style={{
          gap: 8,
          padding: 14,
          borderRadius: 8,
          backgroundColor: theme.tooltipBackground,
          border: `1px solid ${theme.tooltipBorder}`,
          color: theme.tooltipText,
          ...styles.shadowLarge,
        }}
      >
        <Text id={headingId} style={{ ...styles.mediumText, fontWeight: 600 }}>
          <Trans>Welcome back</Trans>
        </Text>
        {uncategorizedCount !== null && uncategorizedCount > 0 && (
          <Text data-testid="welcome-back-uncategorized-count">
            <Trans count={uncategorizedCount}>
              {{ count: uncategorizedCount }} transactions need a category
            </Trans>
          </Text>
        )}
        <Button style={{ alignSelf: 'flex-end' }} onPress={onDismiss}>
          <Trans>Dismiss</Trans>
        </Button>
      </View>
    </section>
  );
}
