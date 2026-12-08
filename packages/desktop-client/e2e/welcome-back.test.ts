import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { Navigation } from './page-models/navigation';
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

  test('lists the categories overspent this month with amounts', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await setOverspending(page, today.slice(0, 7), [
      { name: 'Overspent A', amount: 1234 },
      { name: 'Overspent B', amount: 5000 },
    ]);
    await welcomeBack.setLastSeenDaysAgo(8);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.overspentCategoryNames).toHaveText([
      'Overspent A',
      'Overspent B',
    ]);
    await expect(welcomeBack.overspentCategoryAmounts).toHaveText([
      '12.34',
      '50.00',
    ]);
  });

  test('lists the first 5 overspent categories and how many more', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await setOverspending(
      page,
      today.slice(0, 7),
      ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(letter => ({
        name: `Overspent ${letter}`,
        amount: 100,
      })),
    );
    await welcomeBack.setLastSeenDaysAgo(8);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.overspentCategoryNames).toHaveText([
      'Overspent A',
      'Overspent B',
      'Overspent C',
      'Overspent D',
      'Overspent E',
    ]);
    await expect(welcomeBack.moreOverspent).toHaveText('and 2 more');
  });

  test('links the overspent categories to the budget page', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await setOverspending(page, today.slice(0, 7), [
      { name: 'Overspent A', amount: 1234 },
    ]);
    await welcomeBack.setLastSeenDaysAgo(8);
    await welcomeBack.reopenBudget();
    await new Navigation(page).goToReportsPage();
    await expect(page).toHaveURL(/\/reports$/);

    await welcomeBack.goToBudget();

    await expect(page).toHaveURL(/\/budget$/);
  });

  test('hides the overspent section when nothing is overspent', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await addUncategorizedTransactionsAndOnBudgetTransfer(page, 1);
    await setOverspending(page, today.slice(0, 7), []);
    await welcomeBack.setLastSeenDaysAgo(8);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.uncategorizedCount).toBeVisible();
    await expect(welcomeBack.overspentSection).toBeHidden();
  });

  test('says all caught up when nothing needs attention', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await setOverspending(page, today.slice(0, 7), []);
    await welcomeBack.setLastSeenDaysAgo(8);

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.allCaughtUp).toHaveText("You're all caught up.");
    await expect(welcomeBack.dismissButton).toBeVisible();
    await expect(welcomeBack.uncategorizedCount).toBeHidden();
    await expect(welcomeBack.overspentSection).toBeHidden();
  });

  test('never says all caught up while categories are overspent', async () => {
    const today = await welcomeBack.waitForVisitRecorded();
    await setOverspending(page, today.slice(0, 7), [
      { name: 'Overspent A', amount: 1234 },
    ]);
    await welcomeBack.setLastSeenDaysAgo(8);
    await welcomeBack.watchForAllCaughtUp();

    await welcomeBack.reopenBudget();

    await expect(welcomeBack.overspentCategoryNames).toHaveText([
      'Overspent A',
    ]);
    expect(await welcomeBack.hasShownAllCaughtUp()).toBe(false);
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

/**
 * Makes `overspending` the only overspent categories in `month`: budgets
 * enough in every existing category to cover what it spent, then adds a new
 * category per entry with a transaction that overspends it by exactly
 * `amount` (in cents). The new categories appear in the budget in the order
 * given.
 */
async function setOverspending(
  page: Page,
  month: string,
  overspending: { name: string; amount: number }[],
) {
  await page.evaluate(
    async ({ month, overspending }) => {
      const $send = (
        window as unknown as {
          $send: <T>(type: string, args?: unknown) => Promise<T>;
        }
      ).$send;
      const { list: categories } = await $send<{
        list: { id: string; is_income: boolean }[];
      }>('get-categories');
      for (const category of categories.filter(c => !c.is_income)) {
        await $send('budget/budget-amount', {
          month,
          category: category.id,
          amount: 100_000_000,
        });
      }

      const accounts =
        await $send<{ id: string; name: string }[]>('accounts-get');
      const bankOfAmerica = accounts.find(a => a.name === 'Bank of America');
      if (!bankOfAmerica) {
        throw new Error('Missing test account');
      }
      const groupId = await $send<string>('category-group-create', {
        name: 'Welcome back test',
      });
      // New categories go to the top of their group, so add them last first.
      for (const { name, amount } of [...overspending].reverse()) {
        const categoryId = await $send<string>('category-create', {
          name,
          groupId,
        });
        await $send('transaction-add', {
          id: crypto.randomUUID(),
          account: bankOfAmerica.id,
          date: `${month}-01`,
          amount: -amount,
          category: categoryId,
        });
      }
    },
    { month, overspending },
  );
}
