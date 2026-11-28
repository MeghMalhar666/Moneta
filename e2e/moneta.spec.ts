import { test, expect, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SCREENSHOT_DIR = join(process.cwd(), 'screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page, label: string) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  expect(overflow, `Horizontal overflow detected on ${label}`).toBe(false);
}

async function simulateWisprDictation(
  page: import('@playwright/test').Page,
  text: string,
  pressEnter = false
) {
  const box = page.locator('textarea[data-capture-box="true"]');
  await box.evaluate((el: HTMLTextAreaElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    setter?.call(el, value);
    el.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertFromPaste',
        data: value,
      })
    );
  }, text);

  if (pressEnter) {
    await box.press('Enter');
  }
}

test.describe('Moneta end-to-end & visual audit', () => {
  test('desktop full workflow (1440x900): onboarding, Wispr capture, offline outbox, day, tags, search, palace, settings & screenshots', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // 1. Onboarding 3 steps
    await expect(page.getByText('Speak a note, Moneta keeps it.')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Try Wispr Flow')).toBeVisible();
    await page.getByLabel('Practice Wispr Flow box').fill('Hello Moneta');
    await expect(page.getByText('Text arrived. That works just like Capture.')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Reminders and privacy')).toBeVisible();
    await page.getByRole('button', { name: "You're set!" }).click();

    // 2. Capture screen focused automatically & Wispr simulated input + Enter
    const box = page.locator('textarea[data-capture-box="true"]');
    await expect(box).toBeVisible();
    await expect(box).toBeFocused();
    await expect(page.getByRole('button', { name: 'Speak note' })).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, '01-desktop-capture-light.png') });
    await assertNoHorizontalOverflow(page, 'desktop capture');

    await simulateWisprDictation(
      page,
      'Doctor said to take the blue tablet after dinner. Tag medicine.',
      true
    );
    await expect(page.getByText(/Saved .*New tag: medicine/)).toBeVisible();
    await expect(box).toHaveValue('');
    await expect(box).toBeFocused();

    // 3. Draft persistence across reload + Restored banner + Discard/Undo
    await simulateWisprDictation(page, 'My sister is visiting on Sunday', false);
    await page.waitForTimeout(450); // let 300ms debounce write to IndexedDB
    await page.reload();
    await expect(page.locator('textarea[data-capture-box="true"]')).toHaveValue(
      'My sister is visiting on Sunday'
    );
    await expect(page.getByText(/Restored your unsaved note from/)).toBeVisible();

    await page.getByRole('button', { name: 'Discard note' }).click();
    await expect(page.locator('textarea[data-capture-box="true"]')).toHaveValue('');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('textarea[data-capture-box="true"]')).toHaveValue(
      'My sister is visiting on Sunday'
    );
    await page.getByRole('button', { name: 'Discard note' }).click();
    // Dismiss toast so it doesn't sit in later screenshots
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    // 4. Offline save -> waiting chip -> reconnect syncs
    await context.setOffline(true);
    await simulateWisprDictation(page, 'Offline check: locked the back gate.', true);
    await expect(page.getByText(/1 note waiting to sync/)).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByText(/waiting to sync/)).toBeHidden({ timeout: 5000 });
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    // 5. Settings: Load demo data + Test reminder banner screenshot
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop settings');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '06-desktop-settings-light.png') });

    await page.getByRole('button', { name: 'Load demo data' }).click();
    await page.getByRole('button', { name: 'Replace with demo data' }).click();
    await expect(page.getByText('Demo notes and Home palace loaded')).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    // Trigger test reminder banner & verify sticky visibility
    await page.getByRole('button', { name: 'Send a test reminder' }).click();
    await expect(page.getByText('You have an unsaved note')).toBeVisible();
    await page.screenshot({ path: join(SCREENSHOT_DIR, '07-desktop-reminder-banner.png') });
    await page.getByRole('button', { name: 'Keep editing' }).click();

    // 6. Day view + calendar dots + edit time/date + delete/Undo
    await page.getByRole('link', { name: 'Day' }).first().click();
    await expect(page.getByText('Nothing recorded on this day.')).toBeVisible();
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.locator('article').first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop day');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '02-desktop-day-light.png') });

    // Open calendar popover & confirm dots exist
    await page.getByRole('button', { name: 'Calendar' }).click();
    await expect(page.locator('.moneta-day-has-notes').first()).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // Edit entry time + date across day boundary
    await page.locator('article').first().getByRole('button', { name: 'Edit' }).click();
    const editDateInput = page.getByLabel('Date');
    const currentEditDate = await editDateInput.inputValue();
    const prevDayObj = new Date(currentEditDate + 'T12:00:00');
    prevDayObj.setDate(prevDayObj.getDate() - 1);
    const prevDayStr = prevDayObj.toISOString().slice(0, 10);
    await editDateInput.fill(prevDayStr);
    await page.getByLabel('Time').fill('23:45');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(/Moved to /)).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    // Delete + Undo on Day view
    const initialCount = await page.locator('article').count();
    if (initialCount > 0) {
      await page.locator('article').first().getByRole('button', { name: 'Delete' }).click();
      await expect(page.locator('article')).toHaveCount(initialCount - 1);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(page.locator('article')).toHaveCount(initialCount);
      await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});
    }

    // 7. Search screen + Groq Ask Q&A
    await page.getByLabel('Search all notes').fill('blue tablet');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.getByRole('heading', { name: 'Search notes' })).toBeVisible();
    await expect(page.getByText('Took the blue tablet after breakfast.').first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop search');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '05-desktop-search-light.png') });

    // Verify Groq status & Whisper transcribe endpoint & Ask Q&A
    const aiStatus = await page.evaluate(async () => {
      const r = await fetch('/api/ai/status');
      return r.json() as Promise<{ configured: boolean; whisperModel: string }>;
    });
    expect(aiStatus.configured).toBe(true);
    expect(aiStatus.whisperModel).toBe('whisper-large-v3-turbo');

    await page.getByRole('button', { name: /Turn on Q&A/i }).click();
    await page.getByLabel('Question about your notes').fill('Where are my keys?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByText(/bowl/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('From your notes')).toBeVisible();

    // 8. Tags list + merge + detail
    await page.getByRole('link', { name: 'Tags' }).first().click();
    await expect(page.getByRole('heading', { name: 'Tags' })).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop tags');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '03-desktop-tags-light.png') });

    // Create temp tag and merge it into medicine
    await page.getByLabel('New tag name').fill('meds-temp');
    await page.getByRole('button', { name: 'Create tag' }).click();
    await expect(page.getByText('meds-temp')).toBeVisible();
    const tempRow = page.locator('li', { hasText: 'meds-temp' });
    await tempRow.getByRole('button', { name: 'Merge' }).click();
    const mergeSelect = page.getByLabel('Merge into');
    const medOptionValue = await mergeSelect
      .locator('option', { hasText: /medicine/i })
      .first()
      .getAttribute('value');
    if (medOptionValue) {
      await mergeSelect.selectOption(medOptionValue);
    }
    await page.getByRole('button', { name: 'Merge tags' }).click();
    await expect(page.getByText(/Merged "meds-temp"/)).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    await page.getByRole('link', { name: /medicine/i }).first().click();
    await expect(page.getByRole('heading', { name: 'medicine' })).toBeVisible();
    await page.getByRole('button', { name: 'All time' }).click();
    await expect(page.getByText(/Took the blue tablet after breakfast/).first()).toBeVisible();

    // 9. Palaces: open Home, inspect Kitchen, edit note, link entry, reload
    await page.getByRole('link', { name: 'Palaces' }).first().click();
    await expect(page.getByRole('heading', { name: 'Memory palaces' })).toBeVisible();
    await page.getByRole('link', { name: /Home/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
    await expect(page.getByText('Kitchen')).toBeVisible();
    await page.getByText('Kitchen').click();
    await expect(page.getByLabel('What to remember here')).toHaveValue(/Pill box/);
    await assertNoHorizontalOverflow(page, 'desktop palace');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '04-desktop-palace-light.png') });
    await page.getByLabel('What to remember here').fill('Pill box on the top shelf, blue tablet after dinner and morning water.');
    await page.waitForTimeout(1200);

    // Link another note to Kitchen
    await page.getByRole('button', { name: 'Link note' }).click();
    await page.getByRole('button', { name: 'Link', exact: true }).first().click();
    await expect(page.getByText('Note linked to place')).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    await page.reload();
    await page.getByText('Kitchen').click();
    await expect(page.getByLabel('What to remember here')).toHaveValue(/morning water/);

    // 10. Dark mode & Extra large text screenshots on Capture
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SCREENSHOT_DIR, '08b-desktop-palace-dark.png') });
    await page.getByRole('link', { name: 'Capture' }).first().click();
    await expect(page.locator('textarea[data-capture-box="true"]')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SCREENSHOT_DIR, '08-desktop-capture-dark.png') });

    await page.emulateMedia({ colorScheme: 'light' });
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Extra large/i }).click();
    await page.getByRole('link', { name: 'Capture' }).first().click();
    await expect(page.locator('textarea[data-capture-box="true"]')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'desktop capture xlarge');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '09-desktop-capture-xlarge.png') });

    expect(errors).toEqual([]);
  });

  test('phone (iPhone 14 viewport 390x844): capture, day, palace & reminder banner', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      ...devices['iPhone 14'],
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto('/');
    // Skip onboarding
    await page.getByRole('button', { name: 'Skip to capture' }).click();
    await expect(page.locator('textarea[data-capture-box="true"]')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'phone capture');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '10-phone-capture-light.png') });

    // Load demo data so Day & Palace look rich on phone
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: 'Load demo data' }).click();
    await page.getByRole('button', { name: 'Replace with demo data' }).click();
    await expect(page.getByText('Demo notes and Home palace loaded')).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss notification' }).click().catch(() => {});

    // Phone reminder banner screenshot
    await page.getByRole('button', { name: 'Send a test reminder' }).click();
    await expect(page.getByText('You have an unsaved note')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'phone reminder banner');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '13-phone-reminder-banner.png') });
    await page.getByRole('button', { name: 'Keep editing' }).click();

    // Phone Day view screenshot
    await page.getByRole('link', { name: 'Day' }).first().click();
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.locator('article').first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'phone day');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '11-phone-day-light.png') });

    // Phone Palace screenshot
    await page.getByRole('link', { name: 'Palaces' }).first().click();
    await page.getByRole('link', { name: /Home/ }).first().click();
    await expect(page.getByText('Kitchen')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'phone palace');
    await page.screenshot({ path: join(SCREENSHOT_DIR, '12-phone-palace-light.png') });

    expect(errors).toEqual([]);
    await context.close();
  });
});
