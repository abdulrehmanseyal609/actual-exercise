import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { BudgetPage } from './budget-page';

const LAST_SEEN_PREF = 'welcomeBack.lastSeen';

export class WelcomeBackPanel {
  readonly page: Page;
  readonly locator: Locator;
  readonly uncategorizedCount: Locator;
  readonly dismissButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.locator = page.getByRole('region', { name: 'Welcome back' });
    this.uncategorizedCount = this.locator.getByTestId(
      'welcome-back-uncategorized-count',
    );
    this.dismissButton = this.locator.getByRole('button', { name: 'Dismiss' });
  }

  /**
   * The last visit recorded for the open budget on this device, as the
   * `YYYY-MM-DD` string the app stores, or null when none is stored.
   */
  async lastSeen(): Promise<string | null> {
    return this.page.evaluate(prefName => {
      const key = Object.keys(localStorage).find(k =>
        k.endsWith(`-${prefName}`),
      );
      const raw = key ? localStorage.getItem(key) : null;
      const value: unknown = raw ? JSON.parse(raw) : null;
      return typeof value === 'string' ? value : null;
    }, LAST_SEEN_PREF);
  }

  /**
   * Waits until the app has recorded a visit for the open budget, which it
   * does right after deciding whether to show the panel, and returns it.
   */
  async waitForVisitRecorded(): Promise<string> {
    await expect.poll(() => this.lastSeen()).not.toBeNull();
    const lastSeen = await this.lastSeen();
    if (!lastSeen) {
      throw new Error('No visit recorded for the open budget');
    }
    return lastSeen;
  }

  /**
   * Pretends the last visit was `days` days before the visit the app just
   * recorded (the app's "today"), the way the client's QA tooling does.
   */
  async setLastSeenDaysAgo(days: number) {
    const today = await this.waitForVisitRecorded();
    const [year, month, day] = today.split('-').map(Number);
    const lastSeen = new Date(Date.UTC(year, month - 1, day - days))
      .toISOString()
      .slice(0, 10);

    await this.page.evaluate(
      ({ prefName, value }) => {
        const key = Object.keys(localStorage).find(k =>
          k.endsWith(`-${prefName}`),
        );
        if (!key) {
          throw new Error(`No ${prefName} stored`);
        }
        localStorage.setItem(key, JSON.stringify(value));
      },
      { prefName: LAST_SEEN_PREF, value: lastSeen },
    );
  }

  /** Reloads the app, which reopens the same budget. */
  async reopenBudget() {
    await this.page.reload();
    await new BudgetPage(this.page).waitFor();
  }

  async dismiss() {
    await this.dismissButton.click();
  }
}
