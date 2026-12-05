
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>HFC Validation</title>
      </head>
      <body>
        <h1>HFC Validation Form</h1>

        <form id="hfc-form">
          <label for="age">Age</label>
          <input
            id="age"
            type="number"
            min="0"
            max="120"
            required
          />

          <br /><br />

          <label for="education">Education</label>
          <select id="education" required>
            <option value="">Select Education</option>
            <option value="School">School</option>
            <option value="College">College</option>
          </select>

          <br /><br />

          <button type="submit">Submit</button>
        </form>

        <p id="message" data-testid="hfc-message"></p>
        <p id="flag-status" data-testid="flag-status">
          No HFC flag recorded
        </p>

        <script>
          const form = document.querySelector('#hfc-form');
          const ageInput = document.querySelector('#age');
          const educationInput = document.querySelector('#education');
          const message = document.querySelector('#message');
          const flagStatus = document.querySelector('#flag-status');

          // Simulated HFC rule state
          let reasked = false;
          let flagRecorded = false;

          form.addEventListener('submit', (event) => {
            event.preventDefault();

            const age = Number(ageInput.value);
            const education = educationInput.value;

            // HFC rule:
            // Age < 15 AND Education = College
            const ruleMatched =
              age < 15 && education === 'College';

            if (ruleMatched) {
              // reask_and_flag:
              // Always record a flag when the rule matches.
              flagRecorded = true;

              if (!reasked) {
                reasked = true;

                message.textContent =
                  'Age and education combination is unusual. Please confirm.';

                message.dataset.state = 'reask';
              } else {
                // One confirmation maximum prevents an endless prompt loop.
                message.textContent =
                  'Response accepted after confirmation. HFC flag recorded.';

                message.dataset.state = 'flagged';
              }
            } else {
              message.textContent =
                'Response accepted. No HFC rule matched.';

              message.dataset.state = 'accepted';
            }

            flagStatus.textContent = flagRecorded
              ? 'HFC flag recorded'
              : 'No HFC flag recorded';
          });
        </script>
      </body>
    </html>
  `);
});

// --------------------------------------------------
// TC_HFC_001 - Age below 15 AND College should trigger HFC
// --------------------------------------------------

test('TC_HFC_001 - Age below 15 with College should trigger reask and flag', async ({ page }) => {
  await page.locator('#age').fill('14');
  await page.locator('#education').selectOption('College');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'reask');

  await expect(page.getByTestId('hfc-message'))
    .toContainText('Please confirm');

  await expect(page.getByTestId('flag-status'))
    .toHaveText('HFC flag recorded');
});

// --------------------------------------------------
// TC_HFC_002 - Age 16 and College should not trigger HFC
// --------------------------------------------------

test('TC_HFC_002 - Age 16 with College should be accepted', async ({ page }) => {
  await page.locator('#age').fill('16');
  await page.locator('#education').selectOption('College');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'accepted');

  await expect(page.getByTestId('flag-status'))
    .toHaveText('No HFC flag recorded');
});

// --------------------------------------------------
// TC_HFC_003 - Age 14 and School should not trigger HFC
// --------------------------------------------------

test('TC_HFC_003 - Age 14 with School should be accepted', async ({ page }) => {
  await page.locator('#age').fill('14');
  await page.locator('#education').selectOption('School');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'accepted');

  await expect(page.getByTestId('flag-status'))
    .toHaveText('No HFC flag recorded');
});

// --------------------------------------------------
// TC_HFC_004 - Boundary value Age 15 and College
// --------------------------------------------------

test('TC_HFC_004 - Age 15 with College should not trigger HFC', async ({ page }) => {
  await page.locator('#age').fill('15');
  await page.locator('#education').selectOption('College');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'accepted');

  await expect(page.getByTestId('flag-status'))
    .toHaveText('No HFC flag recorded');
});

// --------------------------------------------------
// TC_HFC_005 - Correct invalid answer
// --------------------------------------------------

test('TC_HFC_005 - Correcting education should stop the HFC condition from matching', async ({ page }) => {
  await page.locator('#age').fill('14');
  await page.locator('#education').selectOption('College');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'reask');

  // Correct the answer
  await page.locator('#education').selectOption('School');

  await page.getByRole('button', { name: 'Submit' }).click();

  await expect(page.getByTestId('hfc-message'))
    .toHaveAttribute('data-state', 'accepted');

  await expect(page.getByTestId('hfc-message'))
    .toContainText('No HFC rule matched');
});

// --------------------------------------------------
// TC_HFC_006 - Prevent repeated re-asking
// --------------------------------------------------

test('TC_HFC_006 - HFC should not repeatedly ask the same confirmation', async ({ page }) => {
  await page.locator('#age').fill('14');
  await page.locator('#education').selectOption('College');

  const submitButton = page.getByRole('button', { name: 'Submit' });
  const message = page.getByTestId('hfc-message');

  // First submission: ask for confirmation
  await submitButton.click();

  await expect(message).toHaveAttribute('data-state', 'reask');

  // Second submission: accept after confirmation and retain flag
  await submitButton.click();

  await expect(message).toHaveAttribute('data-state', 'flagged');

  await expect(message)
    .toContainText('Response accepted after confirmation');

  await expect(page.getByTestId('flag-status'))
    .toHaveText('HFC flag recorded');

  // Further submission must not create another re-ask
  await submitButton.click();

  await expect(message).toHaveAttribute('data-state', 'flagged');
});

