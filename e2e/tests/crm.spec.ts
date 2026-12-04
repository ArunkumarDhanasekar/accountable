import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

async function dragElementTo(page: Page, source: Locator, target: Locator) {
  const srcBox = await source.boundingBox();
  const dstBox = await target.boundingBox();
  if (!srcBox || !dstBox) {
    throw new Error('Missing bounding box for drag operation');
  }
  const startX = srcBox.x + srcBox.width / 2;
  const startY = srcBox.y + srcBox.height / 2;
  const endX = dstBox.x + dstBox.width / 2;
  const endY = dstBox.y + Math.min(dstBox.height / 2, 80);

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Move past dnd-kit activationConstraint (6px) in steps
  await page.mouse.move(startX + 10, startY + 10, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 12 });
  await page.mouse.up();
}

test.describe('Accountable CRM End-to-End', () => {
  test('Dashboard, CRUD, Pipeline DnD, and Activity Roll-up with zero console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 1. Dashboard landing & Mark done persistence
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sales Dashboard' })).toBeVisible();
    await expect(page.getByTestId('kpi-open-pipeline')).toBeVisible();
    await expect(page.getByTestId('kpi-expected-revenue')).toBeVisible();
    await expect(page.getByTestId('kpi-won-revenue')).toBeVisible();
    await expect(page.getByTestId('kpi-open-deals')).toBeVisible();

    await expect(page.getByRole('heading', { name: 'Won Revenue by Month' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Deals Won by Month' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sales Pipeline Funnel' })).toBeVisible();

    const firstFollowUp = page.locator('[data-testid^="follow-up-"]').first();
    await expect(firstFollowUp).toBeVisible();
    const firstFollowUpId = await firstFollowUp.getAttribute('data-testid');
    await firstFollowUp.getByRole('button', { name: 'Mark done' }).click();
    await expect(page.getByTestId(firstFollowUpId!)).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId(firstFollowUpId!)).toHaveCount(0);

    // 2. Organizations CRUD + inline validation + search/sort + reload persistence
    await page.getByRole('link', { name: 'Organizations' }).click();
    await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible();

    await page.getByRole('button', { name: 'Add organization' }).click();
    const orgDialog = page.getByRole('dialog');
    await orgDialog.getByRole('button', { name: 'Create organization' }).click();
    await expect(orgDialog.getByText('Organization name is required')).toBeVisible();

    await orgDialog.getByLabel('Name *').fill('Zephyr Robotics');
    await orgDialog.getByLabel('Industry').fill('Robotics');
    await orgDialog.getByLabel('Website').fill('https://zephyr.example.com');
    await orgDialog.getByRole('button', { name: 'Create organization' }).click();
    await expect(page.getByRole('link', { name: 'Zephyr Robotics' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('link', { name: 'Zephyr Robotics' })).toBeVisible();

    // Edit organization
    await page.getByRole('button', { name: 'Edit Zephyr Robotics' }).click();
    await orgDialog.getByLabel('Industry').fill('Autonomous Systems');
    await orgDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Autonomous Systems')).toBeVisible();

    // 3. Contacts: standalone lead + status filter + delete impact
    await page.getByRole('link', { name: 'Contacts' }).click();
    await page.getByRole('button', { name: 'Add contact' }).click();
    const contactDialog = page.getByRole('dialog');
    await contactDialog.getByLabel('Name *').fill('Avery Standalone');
    await contactDialog.getByLabel('Email').fill('avery@standalone.example.com');
    await contactDialog.getByRole('button', { name: 'Create contact' }).click();
    await expect(page.getByRole('link', { name: 'Avery Standalone' })).toBeVisible();

    await page.getByRole('tab', { name: 'Lead' }).click();
    await expect(page.getByRole('link', { name: 'Avery Standalone' })).toBeVisible();
    await page.getByRole('tab', { name: 'Customer' }).click();
    await expect(page.getByRole('link', { name: 'Avery Standalone' })).toHaveCount(0);
    await page.getByRole('tab', { name: 'All' }).click();

    await page.getByRole('button', { name: 'Delete Avery Standalone' }).click();
    const delContactDialog = page.getByRole('dialog');
    await expect(delContactDialog.getByText('0 linked deal(s) will be unlinked (kept intact)')).toBeVisible();
    await delContactDialog.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('link', { name: 'Avery Standalone' })).toHaveCount(0);

    // 4. Deals list: late indicator + inline validation
    await page.getByRole('link', { name: 'Deals' }).click();
    await expect(page.locator('.badge-late').first()).toBeVisible();

    await page.getByRole('button', { name: 'Add deal' }).click();
    const dealDialog = page.getByRole('dialog');
    await dealDialog.getByLabel('Deal name *').fill('Validation Test Deal');
    await dealDialog.getByLabel('Organization *').selectOption({ label: 'Zephyr Robotics' });
    await dealDialog.getByLabel('Value (USD) *').fill('120.50');
    await dealDialog.getByRole('button', { name: 'Create deal' }).click();
    await expect(dealDialog.getByText('Enter a non-negative whole dollar amount')).toBeVisible();
    await dealDialog.getByRole('button', { name: 'Cancel' }).click();

    // 5. Pipeline board: column quick-add, cross-column drag to Won, intra-column reorder
    await page.getByRole('link', { name: 'Pipeline' }).click();
    await expect(page.getByRole('heading', { name: 'Pipeline' })).toBeVisible();
    await expect(page.locator('.pipeline-card.is-late').first()).toBeVisible();

    const openTotalBefore = await page.getByTestId('pipeline-open-total').innerText();

    // Quick-add deal directly into New column
    await page.getByRole('button', { name: 'Add deal to New' }).click();
    await page.getByLabel('Deal name *').fill('Zephyr Fleet Pilot');
    await page.getByLabel('Organization *').selectOption({ label: 'Zephyr Robotics' });
    await page.getByLabel('Value (USD) *').fill('50000');
    await page.getByRole('button', { name: 'Create deal' }).click();

    const newCol = page.getByTestId('pipeline-col-New');
    const newCardLink = newCol.getByRole('link', { name: 'Zephyr Fleet Pilot' });
    await expect(newCardLink).toBeVisible();

    const openTotalWithNew = await page.getByTestId('pipeline-open-total').innerText();
    expect(openTotalWithNew).not.toBe(openTotalBefore);

    // Drag Zephyr Fleet Pilot from New -> Won
    const zephyrCard = newCol.locator('.pipeline-card', { hasText: 'Zephyr Fleet Pilot' });
    const wonCol = page.getByTestId('pipeline-col-Won');
    await dragElementTo(page, zephyrCard, wonCol);
    await expect(wonCol.getByRole('link', { name: 'Zephyr Fleet Pilot' })).toBeVisible();

    // Open total should drop back since Won is excluded from Open Pipeline
    await expect(page.getByTestId('pipeline-open-total')).toHaveText(openTotalBefore);

    // Intra-column reorder in Qualified: drag 3rd card onto 1st card
    const qualCol = page.getByTestId('pipeline-col-Qualified');
    const qualCards = qualCol.locator('.pipeline-card');
    const thirdCardId = await qualCards.nth(2).getAttribute('data-testid');
    await dragElementTo(page, qualCards.nth(2), qualCards.nth(0));

    await page.reload();
    const firstCardIdAfterReload = await page
      .getByTestId('pipeline-col-Qualified')
      .locator('.pipeline-card')
      .nth(0)
      .getAttribute('data-testid');
    expect(firstCardIdAfterReload).toBe(thirdCardId);

    // Verify stage_change entry on Zephyr Fleet Pilot detail page
    await page
      .getByTestId('pipeline-col-Won')
      .getByRole('link', { name: 'Zephyr Fleet Pilot' })
      .click();
    await expect(page.getByText('Moved from New to Won')).toBeVisible();
    await expect(page.getByText('100%')).toBeVisible();

    // 6. Log an activity with follow-up on a Deal and verify roll-up onto Deal, Contact, Org, Dashboard
    await page.getByRole('link', { name: 'Deals', exact: true }).click();
    await page.getByRole('link', { name: 'Fleet Dispatch Annual Contract' }).click();
    await page.getByRole('button', { name: 'Log activity' }).click();
    const actDialog = page.getByRole('dialog');
    await actDialog.getByLabel('Type *').selectOption('call');
    await actDialog.getByLabel('Description *').fill('E2E roll-up verification call');
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    await actDialog.getByLabel('Follow-up date').fill(todayIso);
    await actDialog.getByRole('button', { name: 'Log activity' }).click();

    await expect(page.getByText('E2E roll-up verification call')).toBeVisible();

    // Navigate to linked Contact and verify roll-up
    await page.getByRole('link', { name: 'Priya Nair' }).first().click();
    await expect(page.getByText('E2E roll-up verification call')).toBeVisible();

    // Navigate to linked Organization and verify roll-up
    await page.getByRole('link', { name: 'Harborline Logistics' }).first().click();
    await expect(page.getByText('E2E roll-up verification call')).toBeVisible();

    // Verify on Dashboard follow-ups queue
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(
      page
        .locator('[data-testid^="follow-up-"]')
        .getByText('E2E roll-up verification call'),
    ).toBeVisible();

    // Clean up Zephyr Robotics org (tests cascade delete in UI too)
    await page.getByRole('link', { name: 'Organizations', exact: true }).click();
    await page.getByRole('button', { name: 'Delete Zephyr Robotics' }).click();
    const delOrgDialog = page.getByRole('dialog');
    await expect(delOrgDialog.getByText('1 linked deal(s) will be deleted')).toBeVisible();
    await delOrgDialog.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('link', { name: 'Zephyr Robotics' })).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Dark mode toggle works across sections, persists on reload, and captures screenshots', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    const screenshotsDir = path.resolve(
      process.cwd(),
      '..',
      'docs',
      'changes',
      'dark-mode',
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sales Dashboard' })).toBeVisible();

    // Light mode is default
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)');
    await page.screenshot({
      path: path.join(screenshotsDir, 'dashboard-light.png'),
      fullPage: true,
    });

    // Toggle to dark mode
    const toggle = page.getByTestId('theme-toggle');
    await expect(toggle).toContainText('Dark mode');
    await toggle.click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toContainText('Light mode');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 35, 46)');
    await expect(page.locator('.btn-mark-done').first()).toHaveCSS(
      'background-color',
      'rgb(0, 0, 0)',
    );
    await page.screenshot({
      path: path.join(screenshotsDir, 'dashboard-dark.png'),
      fullPage: true,
    });

    // Reload and verify dark mode is remembered
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sales Dashboard' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByTestId('theme-toggle')).toContainText('Light mode');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 35, 46)');

    // Navigate to Pipeline in dark mode
    await page.getByRole('link', { name: 'Pipeline' }).click();
    await expect(page.getByRole('heading', { name: 'Pipeline' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({
      path: path.join(screenshotsDir, 'pipeline-dark.png'),
      fullPage: true,
    });

    // Toggle back to light mode on Pipeline
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)');
    await expect(page.locator('.pipeline-column').first()).toHaveCSS(
      'background-color',
      'rgb(246, 249, 250)',
    );
    await page.screenshot({
      path: path.join(screenshotsDir, 'pipeline-light.png'),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
