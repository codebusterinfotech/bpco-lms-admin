// e2e-real/guide.real.spec.ts: OP97 Admin guide, part 1 (page frame).
// The guide is static, inside the admin app at /guide and /guide/:topic, for every role that can open
// the admin panel. "Show for" starts on the person's own role (admins on Everyone).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const PASSWORD = 'Guide@12345';

async function signIn(page: Page, email: string, password: string) {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** A new member with these roles, made through the admin API. */
async function member(roles: string[], label: string) {
  const email = `op97.${label}.${Date.now()}@e2eco.test`;
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const add = await admin.post('/api/v1/users', { data: { email, name: `OP97 ${label}`, roles: ['learner', ...roles], password: PASSWORD, mustChangePassword: false } });
  expect(add.ok()).toBe(true);
  await admin.dispose();
  return email;
}

const showFor = (page: Page) => page.getByTestId('guide-show-for');
const topics = (page: Page) => page.getByTestId('guide-topics');

test('OP97-01 an admin opens the guide from the side menu and the top bar; topics, groups and Show for', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);

  await page.getByTestId('nav-guide').click();
  await expect(page).toHaveURL(adminUrl('/guide'));
  await expect(page).toHaveTitle('Guide · ElevityHub Admin');
  await expect(page.getByRole('heading', { name: 'What do you want to do?' })).toBeVisible();

  // 12 topics in 5 groups, home active; the admin starts on Everyone.
  await expect(topics(page).locator('.topic')).toHaveCount(12);
  await expect(topics(page).locator('.gnav__glabel')).toHaveText(['Start here', 'Build courses', 'Run training', 'Settings and safety', 'Reference']);
  await expect(topics(page).locator('.topic.is-active')).toHaveAttribute('data-topic', 'home');
  await expect(showFor(page).getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true');

  // The "?" in the top bar opens the guide from any page.
  await page.goto(adminUrl('/users'));
  await page.getByTestId('topbar-guide').click();
  await expect(page).toHaveURL(adminUrl('/guide'));
});

test('OP97-02 topic pages: Quizzes is written (topic g), previous and next, and a wrong address opens the home', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);

  // Topic g Quizzes, written after the quiz audit (OP160, batch 40).
  await page.goto(adminUrl('/guide/quizzes'));
  await expect(page.getByRole('heading', { level: 1, name: 'Quizzes' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Give one more attempt' })).toBeVisible();
  await expect(page.getByText('Allow retakes after passing').first()).toBeVisible();
  await expect(topics(page).locator('.topic.is-active')).toHaveAttribute('data-topic', 'quizzes');
  await expect(topics(page).locator('.topic[data-topic="quizzes"] .soon')).toHaveCount(0);

  await page.getByTestId('guide-next').click();
  await expect(page).toHaveURL(adminUrl('/guide/enrolments'));
  await page.getByTestId('guide-prev').click();
  await expect(page).toHaveURL(adminUrl('/guide/quizzes'));

  for (const wrong of ['/guide/no-such-topic', '/guide/home']) {
    await page.goto(adminUrl(wrong));
    await expect(page).toHaveURL(adminUrl('/guide'));
    await expect(page.getByRole('heading', { name: 'What do you want to do?' })).toBeVisible();
  }
});

test('OP97-03 Show for: picking a role greys out the topics that are not for it', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));
  await expect(topics(page).locator('.topic.is-dim')).toHaveCount(0);

  await showFor(page).getByRole('radio', { name: 'Manager' }).click();
  // Not for managers: Courses and content, Publishing, Drip, Quizzes, Certificates, Storage.
  await expect(topics(page).locator('.topic.is-dim')).toHaveCount(6);
  await expect(topics(page).locator('.topic[data-topic="enrolments"]')).not.toHaveClass(/is-dim/);
  await expect(topics(page).locator('.topic[data-topic="certificates"]')).toHaveClass(/is-dim/);
});

test('OP97-05 on a short screen the side menu scrolls and Guide and Switch to learner stay visible', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/users'));
  for (const id of ['nav-guide', 'switch-to-learner']) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box, id).not.toBeNull();
    expect(box!.y + box!.height, `${id} bottom edge`).toBeLessThanOrEqual(640);
  }
  const scrolls = await page.locator('.sidebar-nav').evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(scrolls).toBe(true);
});

test('OP97-04 an instructor and a manager open the guide; Show for starts on their own role', async ({ page, browser }) => {
  const instructor = await member(['instructor'], 'instructor');
  await signIn(page, instructor, PASSWORD);
  await page.getByTestId('nav-guide').click();
  await expect(page).toHaveURL(adminUrl('/guide'));
  await expect(showFor(page).getByRole('radio', { name: 'Instructor' })).toHaveAttribute('aria-checked', 'true');

  const manager = await member(['manager'], 'manager');
  const other = await browser.newPage();
  await signIn(other, manager, PASSWORD);
  await other.goto(adminUrl('/guide/enrolments'));
  await expect(other.getByRole('heading', { level: 1, name: 'Enrolments' })).toBeVisible();
  await expect(showFor(other).getByRole('radio', { name: 'Manager' })).toHaveAttribute('aria-checked', 'true');
  await other.close();
});

// ---- Part 2: written topics (content blocks), glossary words, copy link, "On this page" ----

const article = (page: Page) => page.getByTestId('guide-article');
const sectionIds = (page: Page) => article(page).locator('section[data-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-section')));
const rail = (page: Page) => page.getByTestId('guide-on-this-page');

test('OP97-06 Getting around: sections, menu cards with Open links, and a glossary word with its meaning', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/getting-around'));

  await expect(page.getByRole('heading', { level: 1, name: 'Getting around' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  await expect(topics(page).locator('.topic[data-topic="getting-around"] .soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['who', 'menu', 'topbar', 'messages', 'fixes']);
  await expect(rail(page).locator('a')).toHaveText(['Who can open it', 'The side menu', 'The top bar', 'Messages you may see', "Why can't I…?"]);

  // A menu card opens its page.
  const users = article(page).locator('[data-card="Users"]');
  await expect(users.getByRole('link', { name: 'Open Users' })).toHaveAttribute('href', '/admin/users');

  // A glossary word: dotted, its meaning on hover, links to the Glossary.
  const term = article(page).locator('a.term[data-term="department"]');
  await expect(term).toHaveAttribute('href', '/admin/guide/glossary#g-department');
  await term.scrollIntoViewIfNeeded();
  await term.hover();
  await expect(term.locator('.term__pop')).toBeVisible();
  await expect(term.locator('.term__pop')).toContainText('Each person can be in one department, or none.');

  // The quick-start step goes to its section.
  await article(page).getByRole('link', { name: 'Tour the menu' }).click();
  await expect(page).toHaveURL(adminUrl('/guide/getting-around#menu'));
});

test('OP97-07 a direct link opens at its section, and On this page follows', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 860 }); // "On this page" shows on screens wider than 1280 px
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/getting-around#messages'));

  const messages = article(page).locator('section[data-section="messages"]');
  await expect(messages).toBeInViewport();
  await expect(rail(page).locator('a.is-active')).toHaveText('Messages you may see');

  await rail(page).getByRole('link', { name: 'Who can open it' }).click();
  await expect(page).toHaveURL(adminUrl('/guide/getting-around#who'));
  await expect(article(page).locator('section[data-section="who"]')).toBeInViewport();
  await expect(rail(page).locator('a.is-active')).toHaveText('Who can open it');
});

test('OP97-08 Show for one role hides other roles\' sections, cards and empty headings; Show everything brings them back', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/getting-around'));

  await showFor(page).getByRole('radio', { name: 'Instructor' }).click();
  await expect(page.getByTestId('guide-filtered')).toContainText('Showing the Instructor view.');
  expect(await sectionIds(page)).toEqual(['who', 'menu', 'topbar', 'fixes']);
  await expect(rail(page).locator('a')).toHaveCount(4);
  await expect(article(page).locator('[data-card="Users"]')).toHaveCount(0);
  await expect(article(page).locator('[data-card="Courses"]')).toHaveCount(1);
  await expect(article(page).locator('h3', { hasText: 'Workspace' })).toHaveCount(0); // all its cards are hidden
  await expect(article(page).locator('.rolecard')).toHaveCount(1);

  await page.getByRole('button', { name: 'Show everything' }).click();
  await expect(showFor(page).getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true');
  expect(await sectionIds(page)).toEqual(['who', 'menu', 'topbar', 'messages', 'fixes']);
  await expect(page.getByTestId('guide-filtered')).toHaveCount(0);
});

test.describe('copy link', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('OP97-09 the link button on a heading copies a direct link to that section', async ({ page }) => {
    await signIn(page, fx.users.admin.email, fx.users.admin.password);
    await page.goto(adminUrl('/guide/getting-around'));
    const heading = article(page).locator('section[data-section="menu"] h2');
    await heading.hover();
    await heading.getByTestId('guide-copy-link').click();
    await expect(page.getByText('Link copied')).toBeVisible();
    // The workspace address is plain http (no clipboard API there, so the page copies another way);
    // read the clipboard from a localhost page, which the browser treats as secure.
    const reader = await page.context().newPage();
    await reader.goto('http://localhost:4200/admin/login');
    expect(await reader.evaluate(() => navigator.clipboard.readText())).toBe(adminUrl('/guide/getting-around#menu'));
    await reader.close();
  });
});

test('OP97-10 Open links show only for pages the reader may open', async ({ page }) => {
  const instructor = await member(['instructor'], 'open-links');
  await signIn(page, instructor, PASSWORD);
  await page.goto(adminUrl('/guide/getting-around'));
  await showFor(page).getByRole('radio', { name: 'Everyone' }).click();

  await expect(article(page).locator('[data-card="Courses"]').getByRole('link', { name: 'Open Courses' })).toHaveCount(1);
  await expect(article(page).locator('[data-card="Users"]')).toHaveCount(1);
  await expect(article(page).locator('[data-card="Users"]').getByRole('link')).toHaveCount(0);
});

// ---- Part 3: Guide home with "How do I…?" recipes and "Why can't I…?" fixes ----

const recipe = (page: Page, id: string) => article(page).locator(`[data-recipe="${id}"]`);
const fix = (page: Page, id: string) => article(page).locator(`[data-fix="${id}"]`);

test('OP97-11 Guide home: recipes open into steps one at a time, with Open links and a next recipe', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));
  await expect(page.getByRole('heading', { name: 'What do you want to do?' })).toBeVisible();

  expect(await sectionIds(page)).toEqual(['how', 'fixes', 'topics']);
  await expect(article(page).locator('[data-recipe]')).toHaveCount(5);
  await expect(article(page).locator('.recipe__steps')).toHaveCount(0);

  await recipe(page, 'first-course').locator('.recipe__head').click();
  await expect(recipe(page, 'first-course').locator('.recipe__head')).toHaveAttribute('aria-expanded', 'true');
  await expect(recipe(page, 'first-course').locator('.step')).toHaveCount(4);
  await expect(recipe(page, 'first-course').locator('.step').first()).toContainText('New course');
  await expect(recipe(page, 'first-course').getByRole('link', { name: 'Open Courses' })).toHaveAttribute('href', '/admin/courses');

  // "Next" opens the following job and closes this one.
  await recipe(page, 'first-course').getByRole('button', { name: /Next: Assign a course to a department/ }).click();
  await expect(recipe(page, 'assign-department').locator('.step')).toHaveCount(4);
  await expect(recipe(page, 'first-course').locator('.recipe__steps')).toHaveCount(0);

  // A second click closes it.
  await recipe(page, 'assign-department').locator('.recipe__head').click();
  await expect(article(page).locator('.recipe__steps')).toHaveCount(0);
});

test("OP97-12 Why can't I: fixes open to the reason and the fix, on the home and in their topic", async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  const home = article(page).locator('section[data-section="fixes"] [data-fix]');
  await expect(home).toHaveCount(4);
  await expect(fix(page, 're-enrol-greyed').locator('.fix__topic')).toHaveText('Enrolments');
  await expect(fix(page, 're-enrol-greyed').locator('.fix__body')).toBeHidden();
  await fix(page, 're-enrol-greyed').locator('summary').click();
  await expect(fix(page, 're-enrol-greyed').locator('.fix__body')).toBeVisible();
  await expect(fix(page, 're-enrol-greyed').locator('.fix__body')).toContainText('Open current enrolment');

  await page.goto(adminUrl('/guide/getting-around'));
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(4);
  await expect(article(page).locator('section[data-section="fixes"] .fix__topic')).toHaveCount(0);
});

test('OP97-13 a direct link opens a recipe or a fix', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);

  await page.goto(adminUrl('/guide#r-re-enrol'));
  await expect(recipe(page, 're-enrol').locator('.step')).toHaveCount(3);
  await expect(recipe(page, 're-enrol')).toBeInViewport();

  await page.goto(adminUrl('/guide#f-certificate-waiting'));
  await expect(fix(page, 'certificate-waiting').locator('.fix__body')).toBeVisible();
  await expect(fix(page, 'certificate-waiting')).toBeInViewport();
});

test("OP97-14 Show for one role keeps only that role's recipes and fixes on the home", async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  await showFor(page).getByRole('radio', { name: 'Instructor' }).click();
  await expect(article(page).locator('[data-recipe]')).toHaveCount(1);
  await expect(recipe(page, 'first-course')).toHaveCount(1);
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(1);
  await expect(article(page).locator('[data-topic-card="certificates"]')).toHaveClass(/is-dim/);

  await showFor(page).getByRole('radio', { name: 'Manager' }).click();
  await expect(article(page).locator('[data-recipe]')).toHaveCount(0);
  await expect(page.getByTestId('guide-recipes-empty')).toBeVisible();
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(2);
});

// ---- Part 4: search ----

const search = (page: Page) => page.getByTestId('guide-search');
const results = (page: Page) => page.getByTestId('guide-search-results');

test('OP97-15 search: a job finds its recipe; arrows and Enter open it with its steps', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/getting-around'));

  await search(page).fill('signature');
  await expect(results(page).locator('.results__label').first()).toHaveText('How do I…?');
  await expect(results(page).locator('[role="option"]').first()).toContainText('Change who signs certificates');
  await expect(search(page)).toHaveAttribute('aria-expanded', 'true');

  // Arrow down, then back up, then Enter opens the first result.
  await search(page).press('ArrowDown');
  await expect(results(page).locator('[role="option"]').nth(1)).toHaveAttribute('aria-selected', 'true');
  await search(page).press('ArrowUp');
  await search(page).press('Enter');
  await expect(page).toHaveURL(adminUrl('/guide#r-signatory'));
  await expect(article(page).locator('[data-recipe="signatory"] .step')).toHaveCount(3);
  await expect(results(page)).toHaveCount(0);
  await expect(search(page)).toHaveValue('');
});

test('OP97-16 search: other words count, matches are marked, and a menu result opens its section', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  await search(page).fill('2FA');
  await expect(results(page).locator('.results__label')).toContainText(["Why can't I…?", 'Menu']);
  await expect(results(page).locator('mark').first()).toHaveText(/two-factor/i);

  await results(page).locator('[role="option"][data-kind="menu"]', { hasText: 'General' }).click();
  await expect(page).toHaveURL(adminUrl('/guide/getting-around#menu'));
  await expect(article(page).locator('section[data-section="menu"]')).toBeInViewport();
});

test('OP97-17 search: Ctrl K and / jump to the box; Esc clears it and closes the results', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/getting-around'));
  await expect(page.getByRole('heading', { level: 1, name: 'Getting around' })).toBeVisible();

  await page.locator('body').press('Control+k');
  await expect(search(page)).toBeFocused();
  await page.keyboard.type('cohort');
  await expect(results(page).locator('[role="option"]').first()).toBeVisible();
  await search(page).press('Escape');
  await expect(search(page)).toHaveValue('');
  await expect(results(page)).toHaveCount(0);

  await search(page).blur();
  await page.locator('body').press('/');
  await expect(search(page)).toBeFocused();
});

test('OP97-18 search: nothing found offers words to try, and one role can widen to everyone', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  await search(page).fill('xyzzy');
  await expect(page.getByTestId('guide-search-empty')).toContainText('No results for "xyzzy"');
  await page.getByTestId('guide-search-empty').getByRole('button', { name: 'cohort' }).click();
  await expect(search(page)).toHaveValue('cohort');
  await expect(results(page).locator('[role="option"]').first()).toBeVisible();

  // The default signatory is an admin job (the glossary word itself is for everyone): nothing in the
  // Manager view, until searching everyone.
  await search(page).fill('');
  await showFor(page).getByRole('radio', { name: 'Manager' }).click();
  await search(page).fill('default signatory');
  await expect(page.getByTestId('guide-search-empty')).toBeVisible();
  await page.getByRole('button', { name: "Search everyone's parts, not only this role" }).click();
  await expect(showFor(page).getByRole('radio', { name: 'Everyone' })).toHaveAttribute('aria-checked', 'true');
  await expect(results(page).locator('[role="option"]').first()).toContainText('Change who signs certificates');
});

// ---- Part 5: Glossary and What's new (with the blue "something new" dot) ----

test('OP97-19 Glossary: A to Z, a card per word, direct links, and dotted words lead here', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/glossary'));

  await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  const cards = article(page).locator('[data-term-card]');
  await expect(cards).toHaveCount(15);
  await expect(cards.first().locator('dt')).toHaveText('Archived');
  await expect(article(page).getByRole('button', { name: 'Words starting with X' })).toBeDisabled();
  await expect(article(page).locator('[data-term-card="cohort"]').getByRole('link', { name: 'People' })).toHaveAttribute('href', '/admin/guide/people');

  await article(page).getByRole('button', { name: 'Words starting with V' }).click();
  await expect(article(page).locator('[data-term-card="validity"]')).toBeInViewport();

  // A dotted word in a topic opens its card.
  await page.goto(adminUrl('/guide/getting-around'));
  await article(page).locator('a.term[data-term="department"]').click();
  await expect(page).toHaveURL(adminUrl('/guide/glossary#g-department'));
  await expect(article(page).locator('[data-term-card="department"]')).toBeInViewport();
});

test("OP97-20 What's new: entries by date, and the blue dot until it is opened", async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/users'));

  // A browser that has never opened What's new sees the dot on the Guide button.
  await expect(page.getByTestId('guide-new-dot')).toBeVisible();
  await page.getByTestId('topbar-guide').click();
  await expect(page.getByTestId('guide-news-dot')).toBeVisible();

  await topics(page).locator('.topic[data-topic="whats-new"]').click();
  await expect(page.getByRole('heading', { level: 1, name: "What's new" })).toBeVisible();
  await expect(article(page).locator('.release__date').first()).toHaveText('27 Nov 2026');
  await expect(article(page).locator('[data-news="guide"] .kind')).toHaveText('New');
  await expect(page.getByTestId('guide-new-dot')).toHaveCount(0);
  await expect(page.getByTestId('guide-news-dot')).toHaveCount(0);

  // Remembered in this browser.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: "What's new" })).toBeVisible();
  await expect(page.getByTestId('guide-new-dot')).toHaveCount(0);

  // "Read more" opens the fix it points to.
  await article(page).locator('[data-news="re-enrol-offered"]').getByRole('link').click();
  await expect(page).toHaveURL(adminUrl('/guide#f-re-enrol-greyed'));
  await expect(article(page).locator('[data-fix="re-enrol-greyed"] .fix__body')).toBeVisible();
});

test("OP97-21 search finds What's new entries and glossary words, and opens them", async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));
  await expect(page.getByRole('heading', { name: 'What do you want to do?' })).toBeVisible();

  await search(page).fill('reorder');
  await results(page).locator('[role="option"][data-kind="news"]').first().click();
  await expect(page).toHaveURL(adminUrl('/guide/whats-new#n-course-order'));
  await expect(article(page).locator('[data-news="course-order"]')).toBeInViewport();

  await search(page).fill('cohort');
  await results(page).locator('[role="option"][data-kind="term"]').first().click();
  await expect(page).toHaveURL(adminUrl('/guide/glossary#g-cohort'));
  await expect(article(page).locator('[data-term-card="cohort"]')).toBeInViewport();
});

// ---- Topic b: Courses and content (lists, a table, links to other topics) ----

test('OP97-22 Courses and content: written, with its sections, the 8 content types table and links to other topics', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));
  await topics(page).locator('.topic[data-topic="courses"]').click();
  await expect(page).toHaveURL(adminUrl('/guide/courses'));

  await expect(page.getByRole('heading', { level: 1, name: 'Courses and content' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  await expect(topics(page).locator('.topic[data-topic="courses"] .soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['who', 'list', 'create', 'inside', 'basics', 'modules', 'types', 'limits', 'replace', 'collaborators']);
  await expect(article(page).locator('.qstep')).toHaveCount(5);
  // Every section is for the same roles as the topic, so the headings repeat no role tags.
  await expect(article(page).locator('section[data-section] h2 .rtag')).toHaveCount(0);

  // The 8 content types, one row each, in the order of the lesson type picker.
  const types = article(page).locator('section[data-section="types"] table');
  await expect(types.locator('thead th')).toHaveText(['Type', 'What you add', 'Done when (Completion switch on, the default)']);
  await expect(types.locator('tbody th')).toHaveText(['Video', 'PDF', 'Audio', 'Text', 'Gallery', 'YouTube', 'Link', 'Quiz']);
  // OP164 to OP167: the Completion switch Off is explained under the table.
  await expect(article(page).locator('section[data-section="types"]')).toContainText('Switched off, the lesson is marked complete as soon as the learner opens it');

  // Bullet lists, glossary words and the Open link.
  await expect(article(page).locator('section[data-section="create"] ul.list li')).toHaveCount(4);
  await expect(article(page).locator('a.term[data-term="slug"]')).toHaveAttribute('href', '/admin/guide/glossary#g-slug');
  await expect(article(page).locator('[data-card="Courses"]').getByRole('link', { name: 'Open Courses' })).toHaveAttribute('href', '/admin/courses');

  // A link to another topic shows its title and opens it.
  const quizzes = types.locator('a.tlink[data-topic-link="quizzes"]');
  await expect(quizzes).toHaveText('Quizzes');
  await quizzes.click();
  await expect(page).toHaveURL(adminUrl('/guide/quizzes'));
  await expect(page.getByRole('heading', { level: 1, name: 'Quizzes' })).toBeVisible();
});

test('OP97-23 an instructor reads Courses and content with an Open Courses link; a manager sees it greyed out', async ({ page, browser }) => {
  const instructor = await member(['instructor'], 'instructor-b');
  await signIn(page, instructor, PASSWORD);
  await page.goto(adminUrl('/guide/courses'));
  await expect(topics(page).locator('.topic[data-topic="courses"]')).not.toHaveClass(/is-dim/);
  await expect(article(page).locator('section[data-section]')).toHaveCount(10);
  await expect(article(page).locator('[data-card="Courses"]').getByRole('link', { name: 'Open Courses' })).toBeVisible();

  const manager = await member(['manager'], 'manager-b');
  const other = await browser.newPage();
  await signIn(other, manager, PASSWORD);
  await other.goto(adminUrl('/guide'));
  await expect(topics(other).locator('.topic[data-topic="courses"]')).toHaveClass(/is-dim/);
  await other.close();
});

test('OP97-24 search finds Courses and content by the words people use, and opens the right section', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  await search(page).fill('mp4');
  const hit = results(page).locator('[role="option"][data-kind="section"]', { hasText: 'The 8 content types' });
  await expect(hit).toBeVisible();
  await hit.click();
  await expect(page).toHaveURL(adminUrl('/guide/courses#types'));
  await expect(article(page).locator('section[data-section="types"]')).toBeInViewport();

  await search(page).fill('slug');
  await expect(results(page).locator('[role="option"][data-kind="term"]', { hasText: 'Slug' })).toBeVisible();
  await expect(results(page).locator('[role="option"][data-kind="section"]', { hasText: 'Create a course' })).toBeVisible();
});

// ---- Topic c: Publishing (states table, checklist, archiving, its own fixes) ----

test('OP97-25 Publishing: written, with the three states, the checklist, archiving and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/publishing'));

  await expect(page.getByRole('heading', { level: 1, name: 'Publishing' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  await expect(topics(page).locator('.topic[data-topic="publishing"] .soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['states', 'checklist', 'publish', 'editing', 'archive', 'fixes']);
  await expect(article(page).locator('.qstep')).toHaveCount(3);

  const states = article(page).locator('section[data-section="states"] table');
  await expect(states.locator('tbody th')).toHaveText(['Draft', 'Published', 'Archived']);
  // The table fits its box (a glossary word's hidden pop-up in a cell made it scroll sideways), and the
  // word's meaning shows on hover.
  // The box cannot scroll sideways: either it is not a scroll box, or its content fits. (Headless scrollbars
  // take no space, so the scrollbar itself cannot be measured.)
  expect(await states.evaluate((t) => {
    const box = t.parentElement!;
    return getComputedStyle(box).overflowX !== 'visible' && box.scrollWidth > box.clientWidth;
  })).toBe(false);
  const slug = states.locator('a.term[data-term="slug"]');
  await slug.hover();
  await expect(slug.locator('.term__pop')).toBeVisible();
  await expect(article(page).locator('section[data-section="archive"] .callout--warn')).toContainText('No undo');
  await expect(article(page).locator('a.term[data-term="archived"]').first()).toHaveAttribute('href', '/admin/guide/glossary#g-archived');

  // Its fixes open to the reason and the fix.
  const fixes = article(page).locator('section[data-section="fixes"] [data-fix]');
  await expect(fixes).toHaveCount(3);
  const cantPublish = article(page).locator('[data-fix="cant-publish"]');
  await expect(cantPublish.locator('.fix__body')).toBeHidden();
  await cantPublish.locator('summary').click();
  await expect(cantPublish.locator('.fix__body')).toContainText('Something in the publish checklist is still red.');
});

test('OP97-26 search: a publishing problem finds its fix and opens it in the Publishing topic', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide'));

  await search(page).fill("why can't I publish");
  const hit = results(page).locator('[role="option"][data-kind="fix"]').first();
  await expect(hit).toContainText("I can't click Publish course");
  await hit.click();
  await expect(page).toHaveURL(adminUrl('/guide/publishing#f-cant-publish'));
  await expect(article(page).locator('[data-fix="cant-publish"] .fix__body')).toBeVisible();
  await expect(article(page).locator('[data-fix="cant-publish"] .fix__body')).toContainText('The number on the');
});

// ---- Topic d: Drip and unlock rules ----

test('OP97-27 Drip and unlock rules: written, with the five modes, scheduled settings, the example and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/drip'));

  await expect(page.getByRole('heading', { level: 1, name: 'Drip and unlock rules' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  await expect(topics(page).locator('.topic[data-topic="drip"] .soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['modes', 'scheduled', 'example', 'learners', 'changing', 'fixes']);
  await expect(article(page).locator('section[data-section="modes"] tbody th')).toHaveText(['Free (new courses start here)', 'Sequential by lesson', 'Sequential by module', 'Scheduled', 'Scheduled + sequential']);
  await expect(article(page).locator('section[data-section="scheduled"] ul.list li')).toHaveCount(6);
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(2);

  await article(page).getByRole('link', { name: 'Days or a date' }).click();
  await expect(page).toHaveURL(adminUrl('/guide/drip#scheduled'));
});

// ---- Topic e: Enrolments ----

test('OP97-28 Enrolments: written, with the ways to enrol, statuses, cancel, re-enrol, validity and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/enrolments'));

  await expect(page.getByRole('heading', { level: 1, name: 'Enrolments' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['ways', 'outcomes', 'due', 'statuses', 'tab', 'cancel', 're-enrol', 'validity', 'notices', 'fixes']);
  await expect(article(page).locator('section[data-section="statuses"] tbody th')).toHaveText(['Active', 'Completed', 'Expired', 'Cancelled']);
  await expect(article(page).locator('section[data-section="ways"] [data-card]')).toHaveCount(3);
  await expect(article(page).locator('[data-card="Courses"]').getByRole('link', { name: 'Open Courses' })).toHaveAttribute('href', '/admin/courses');
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(3);
});

test('OP97-29 the department recipe names the Enrolments tab and the Review counts', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide#r-assign-department'));
  const steps = article(page).locator('[data-recipe="assign-department"] .step');
  await expect(steps.nth(1)).toContainText('Open the Enrolments tab');
  await expect(steps.nth(3)).toContainText('Will create');
});

// ---- Topic h: Certificates ----

test('OP97-30 Certificates: written, with signatories, issuing, per-course settings, re-issue and revoke and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/certificates'));

  await expect(page.getByRole('heading', { level: 1, name: 'Certificates' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['certificate', 'signatories', 'issued', 'course', 'reissue', 'fixes']);
  await expect(article(page).locator('[data-card="Certificates"]').getByRole('link', { name: 'Open Certificates' })).toHaveAttribute('href', '/admin/settings/certificates');
  await expect(article(page).locator('section[data-section="reissue"] .callout--warn')).toContainText('Revoke is permanent');
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(2);

  // Topic c no longer mentions a certificate given on passing a quiz (no such setting on screen).
  await page.goto(adminUrl('/guide/publishing#checklist'));
  await expect(article(page).locator('section[data-section="checklist"]')).not.toContainText('passing a quiz');
});

// ---- Topic i: People ----

test('OP97-31 People: written, with users, deactivating, the user limit, departments, cohorts, My Team and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/people'));

  await expect(page.getByRole('heading', { level: 1, name: 'People' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['users', 'deactivate', 'limit', 'departments', 'cohorts', 'my-team', 'fixes']);
  await expect(article(page).locator('[data-card="Users"]').getByRole('link', { name: 'Open Users' })).toHaveAttribute('href', '/admin/users');
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(2);

  // The glossary word Department now allows no department.
  const dept = article(page).locator('a.term[data-term="department"]').first();
  await dept.scrollIntoViewIfNeeded();
  await dept.hover();
  await expect(dept.locator('.term__pop')).toContainText('one department, or none');
});

test('OP97-32 Show for one role leaves out quick-start steps that link to sections it hides', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/people'));
  await expect(article(page).locator('.qstep')).toHaveCount(3);

  await showFor(page).getByRole('radio', { name: 'Manager' }).click();
  await expect(article(page).locator('section[data-section]')).toHaveCount(1);
  await expect(article(page).locator('.qstep')).toHaveCount(0);

  // Enrolments: every step links to a part managers also see.
  await page.goto(adminUrl('/guide/enrolments'));
  await expect(article(page).locator('.qstep')).toHaveCount(3);
});

// ---- Topic f: Storage and deleting ----

test('OP97-33 Storage and deleting: written, with what counts, low storage, replacing, deleting, keep time and its fixes', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/guide/storage'));

  await expect(page.getByRole('heading', { level: 1, name: 'Storage and deleting' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toHaveCount(0);
  expect(await sectionIds(page)).toEqual(['counts', 'low', 'replace', 'delete-lesson', 'delete-course', 'keep', 'fixes']);
  await expect(article(page).locator('section[data-section="replace"]')).toContainText('7 days');
  await expect(article(page).locator('section[data-section="keep"]')).toContainText('30 days unless you change it, from 1 to 3650');
  await expect(article(page).locator('section[data-section="delete-course"] .callout--warn')).toContainText('No restore');
  await expect(article(page).locator('[data-card="General"]').getByRole('link', { name: 'Open General' })).toHaveAttribute('href', '/admin/settings');
  await expect(article(page).locator('section[data-section="fixes"] [data-fix]')).toHaveCount(2);

  // Every topic is written now (Quizzes last, after the quiz audit OP160).
  await expect(topics(page).locator('.topic .soon')).toHaveCount(0);
});
