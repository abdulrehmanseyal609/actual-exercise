import type { ObjectExpression } from './query';

/**
 * The single definition of "an uncategorized transaction": one in an
 * on-budget account that has no category and isn't a split parent (its
 * children carry the categories). Everything that counts or lists
 * uncategorized transactions filters with this.
 */
export function uncategorizedTransactionsFilter(): ObjectExpression {
  return {
    'account.offbudget': false,
    category: null,
    is_parent: false,
  };
}
