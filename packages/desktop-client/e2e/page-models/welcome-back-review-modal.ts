import type { Locator, Page } from '@playwright/test';

export class WelcomeBackReviewModal {
  readonly page: Page;
  readonly locator: Locator;
  readonly rows: Locator;

  constructor(page: Page) {
    this.page = page;
    this.locator = page.getByTestId('welcome-back-review-modal');
    this.rows = this.locator.getByTestId('welcome-back-review-row');
  }

  /** The row of the transaction from `payeeName`. */
  row(payeeName: string) {
    return this.rows.filter({ hasText: payeeName });
  }

  /** The category field of the transaction from `payeeName`. */
  category(payeeName: string) {
    return this.row(payeeName).getByRole('textbox', { name: 'Category' });
  }
}
