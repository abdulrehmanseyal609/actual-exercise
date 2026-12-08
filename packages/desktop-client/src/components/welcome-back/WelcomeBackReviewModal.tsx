import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import type { CategoryEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { MobileSheet } from '#components/mobile/MobileSheet';

import { WelcomeBackReviewRow } from './WelcomeBackReviewRow';

/**
 * Lists every uncategorized transaction with a suggested category, which
 * can be changed before anything is applied.
 */
export function WelcomeBackReviewModal() {
  const { t } = useTranslation();
  const { data: suggestions, isPending } = useQuery({
    queryKey: ['welcome-back', 'category-suggestions'],
    queryFn: () => send('transactions-suggest-categories'),
    // Uncategorized transactions change all the time; always ask afresh.
    gcTime: 0,
  });
  // Categories picked by hand, by transaction id, over the suggestions.
  const [chosenCategories, setChosenCategories] = useState<
    Record<string, CategoryEntity['id'] | null>
  >({});

  return (
    <MobileSheet
      name="welcome-back-review"
      title={t('Review uncategorized transactions')}
      isLoading={isPending}
    >
      <View role="list" style={{ paddingInline: 13, paddingBottom: 13 }}>
        {suggestions?.map(transaction => (
          <WelcomeBackReviewRow
            key={transaction.id}
            transaction={transaction}
            category={
              transaction.id in chosenCategories
                ? chosenCategories[transaction.id]
                : transaction.suggestedCategory
            }
            onCategoryChange={category =>
              setChosenCategories(chosen => ({
                ...chosen,
                [transaction.id]: category,
              }))
            }
          />
        ))}
      </View>
    </MobileSheet>
  );
}
