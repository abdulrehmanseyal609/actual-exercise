import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { WelcomeBackPanel } from './page-models/welcome-back';

test.describe('Welcome back panel', () => {
  let page: Page;
  let configurationPage: ConfigurationPage;
  let welcomeBack: WelcomeBackPanel;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    configurationPage = new ConfigurationPage(page);
    welcomeBack = new WelcomeBackPanel(page);

    await page.goto('/');
    await configurationPage.createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('shows after 8 days away with the uncategorized count', async () => {
    await addUncategorizedTransactionsAndOnBudgetTransfer(page, 3);
    await welcomeBack.setLastSeenDaysAgo(8);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.locator).toBeVisible();
    await expect(welcomeBack.uncategorizedCount).toHaveText(
      '3 transactions need a category',
    );
  });

  test('does not show on the first open of a budget', async () => {
    await welcomeBack.waitForVisitRecorded();

    await expect(welcomeBack.locator).toBeHidden();
  });

  test('does not show after 6 days away', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await welcomeBack.setLastSeenDaysAgo(6);

    await welcomeBack.reopenBudget();

    await expect.poll(() => welcomeBack.lastSeen()).toBe(today);
    await expect(welcomeBack.locator).toBeHidden();
  });

  test('does not show again after a reload', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await welcomeBack.setLastSeenDaysAgo(8);
    await welcomeBack.reopenBudget();
    await expect(welcomeBack.locator).toBeVisible();
    await expect.poll(() => welcomeBack.lastSeen()).toBe(today);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.locator).toBeHidden();
  });

  test('closes when dismissed', async () => {
    await welcomeBack.setLastSeenDaysAgo(8);
    await welcomeBack.reopenBudget();
    await expect(welcomeBack.locator).toBeVisible();

    await welcomeBack.dismiss();

    await expect(welcomeBack.locator).toBeHidden();
  });
});

/**
 * Adds `count` uncategorized transactions plus a transfer between two
 * on-budget accounts, which never needs a category and must not be counted.
 */
async function addUncategorizedTransactionsAndOnBudgetTransfer(
  page: Page,
  count: number,
) {
  await page.evaluate(async count => {
    const $send = (
      window as unknown as {
        $send: <T>(type: string, args?: unknown) => Promise<T>;
      }
    ).$send;
    const accounts =
      await $send<{ id: string; name: string }[]>('accounts-get');
    const payees =
      await $send<{ id: string; transfer_acct: string | null }[]>('payees-get');
    const bankOfAmerica = accounts.find(a => a.name === 'Bank of America');
    const allySavings = accounts.find(a => a.name === 'Ally Savings');
    const allySavingsPayee = payees.find(
      p => p.transfer_acct === allySavings?.id,
    );
    if (!bankOfAmerica || !allySavings || !allySavingsPayee) {
      throw new Error('Missing test accounts');
    }

    await $send('transaction-add', {
      id: crypto.randomUUID(),
      account: bankOfAmerica.id,
      date: '2000-01-01',
      amount: -1234,
      payee: allySavingsPayee.id,
    });
    await $send('transactions-batch-update', {
      added: Array.from({ length: count }, (_, i) => ({
        id: crypto.randomUUID(),
        account: bankOfAmerica.id,
        date: `2000-01-${String(i + 2).padStart(2, '0')}`,
        amount: -100 * (i + 1),
      })),
    });
  }, count);
}
