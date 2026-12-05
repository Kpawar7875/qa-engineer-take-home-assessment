
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// 1. Define TypeScript interfaces
interface VisibilityLogic {
    enabled: boolean;
    targetQuestion?: string;
    condition?: string;
    value?: string;
}

interface SurveyQuestion {
    questionId: string;
    questionText: string;
    inputType: string;
    options: string[];
    visibilityLogic: VisibilityLogic;
}

interface SurveySection {
    sectionId: string;
    title: string;
    questions: SurveyQuestion[];
}

interface SurveyData {
    title: string;
    sections: SurveySection[];
}

// 2. Read JSON fixture
const survey = JSON.parse(
    readFileSync('web-tests/fixtures/sample-survey.json', 'utf-8')
) as { surveyData: SurveyData };

// 3. Render survey before each test
test.beforeEach(async ({ page }) => {

    await page.setContent(`
    <!DOCTYPE html>
    <html>
      <body>
        <h1 id="survey-title"></h1>
        <form id="survey-form"></form>
      </body>
    </html>
  `);

    await page.evaluate((surveyData: SurveyData) => {

        const form = document.querySelector<HTMLFormElement>(
            '#survey-form'
        )!;

        const title = document.querySelector<HTMLHeadingElement>(
            '#survey-title'
        )!;

        title.textContent = surveyData.title;

        const answers: Record<string, string> = {};

        for (const section of surveyData.sections) {

            const heading = document.createElement('h2');
            heading.textContent = section.title;
            form.appendChild(heading);

            for (const question of section.questions) {

                const wrapper = document.createElement('div');
                wrapper.dataset.questionId = question.questionId;

                const label = document.createElement('label');
                label.textContent = question.questionText;
                label.htmlFor = question.questionId;

                let input: HTMLInputElement | HTMLSelectElement;

                // Create dropdown or text input
                if (question.inputType === 'Dropdown') {

                    const select = document.createElement('select');

                    for (const option of question.options) {
                        const optionElement = document.createElement('option');

                        optionElement.value = option;
                        optionElement.textContent = option;

                        select.appendChild(optionElement);
                    }

                    input = select;

                } else {

                    const textInput = document.createElement('input');
                    textInput.type = 'text';

                    input = textInput;
                }

                input.id = question.questionId;

                wrapper.appendChild(label);
                wrapper.appendChild(input);

                // Hide dependent question initially
                if (question.visibilityLogic?.enabled) {
                    wrapper.hidden = true;
                }

                form.appendChild(wrapper);

                // Handle visibility changes
                input.addEventListener('change', () => {
                    answers[question.questionId] = input.value;
                    for (const dependentSection of surveyData.sections) {

                        for (const dependentQuestion of dependentSection.questions) {

                            const logic = dependentQuestion.visibilityLogic;

                            if (
                                logic?.enabled &&
                                logic.targetQuestion === question.questionId &&
                                logic.condition === 'equals'
                            ) {

                                const dependentElement =
                                    form.querySelector<HTMLElement>(
                                        `[data-question-id="${dependentQuestion.questionId}"]`
                                    );

                                if (dependentElement) {
                                    dependentElement.hidden =
                                        answers[question.questionId] !== logic.value;
                                }
                            }
                        }
                    }
                });
            }
        }

    }, survey.surveyData);
});

// TC_WEB_001: Hobby field initially hidden
test('TC_WEB_001 - Hobby question should be hidden initially', async ({ page }) => {

    await expect(
        page.getByLabel('What is your hobby? (If Yes)')
    ).toBeHidden();

});

// TC_WEB_002: Yes displays hobby field
test('TC_WEB_002 - Hobby question should appear when answer is Yes', async ({ page }) => {

    await page.getByLabel('Do you have a hobby?').selectOption('Yes');

    await expect(
        page.getByLabel('What is your hobby? (If Yes)')
    ).toBeVisible();

});

// TC_WEB_003: No keeps hobby field hidden
test('TC_WEB_003 - Hobby question should remain hidden when answer is No', async ({ page }) => {

    await page.getByLabel('Do you have a hobby?').selectOption('No');

    await expect(
        page.getByLabel('What is your hobby? (If Yes)')
    ).toBeHidden();

});

// TC_WEB_004: Changing Yes to No hides hobby field
test('TC_WEB_004 - Hobby question should disappear when Yes changes to No', async ({ page }) => {

    const hobbyQuestion = page.getByLabel(
        'What is your hobby? (If Yes)'
    );

    await page.getByLabel('Do you have a hobby?').selectOption('Yes');

    await expect(hobbyQuestion).toBeVisible();

    await hobbyQuestion.fill('Drawing');

    await page.getByLabel('Do you have a hobby?').selectOption('No');

    await expect(hobbyQuestion).toBeHidden();

});



// --------------------------------------------------
// TC_WEB_005 - No to Yes should display the hobby field
// --------------------------------------------------

test('TC_WEB_005 - Hobby question should appear when answer changes from No to Yes', async ({ page }) => {
  const hobbyQuestion = page.getByLabel('What is your hobby? (If Yes)');
  const hobbyDropdown = page.getByLabel('Do you have a hobby?');

  await hobbyDropdown.selectOption('No');
  await expect(hobbyQuestion).toBeHidden();

  await hobbyDropdown.selectOption('Yes');
  await expect(hobbyQuestion).toBeVisible();
});

// --------------------------------------------------
// TC_WEB_006 - Entered value should remain when hidden and shown again
// --------------------------------------------------

test('TC_WEB_006 - Hobby answer should be retained when field is hidden and shown again', async ({ page }) => {
  const hobbyDropdown = page.getByLabel('Do you have a hobby?');
  const hobbyQuestion = page.getByLabel('What is your hobby? (If Yes)');

  await hobbyDropdown.selectOption('Yes');
  await expect(hobbyQuestion).toBeVisible();

  await hobbyQuestion.fill('Drawing');

  await hobbyDropdown.selectOption('No');
  await expect(hobbyQuestion).toBeHidden();

  await hobbyDropdown.selectOption('Yes');
  await expect(hobbyQuestion).toBeVisible();

  await expect(hobbyQuestion).toHaveValue('Drawing');
});

// --------------------------------------------------
// TC_WEB_007 - Unrelated questions should remain visible
// --------------------------------------------------



test('TC_WEB_007 - Unrelated questions should remain visible', async ({ page }) => {

  const hobbyDropdown = page.getByLabel('Do you have a hobby?');
  const hobbyQuestion = page.getByLabel('What is your hobby? (If Yes)');

  // Get the first question wrapper in the rendered form
  const unrelatedQuestion = page.locator(
    '#survey-form [data-question-id]'
  ).first();

  await expect(unrelatedQuestion).toBeVisible();

  await hobbyDropdown.selectOption('Yes');
  await expect(hobbyQuestion).toBeVisible();
  await expect(unrelatedQuestion).toBeVisible();

  await hobbyDropdown.selectOption('No');
  await expect(hobbyQuestion).toBeHidden();
  await expect(unrelatedQuestion).toBeVisible();
});
