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

test('OP97-02 topic pages: coming soon, previous and next, and a wrong address opens the home', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);

  await page.goto(adminUrl('/guide/certificates'));
  await expect(page.getByRole('heading', { level: 1, name: 'Certificates' })).toBeVisible();
  await expect(page.getByTestId('guide-soon')).toContainText('Coming soon');
  await expect(topics(page).locator('.topic.is-active')).toHaveAttribute('data-topic', 'certificates');

  await page.getByTestId('guide-next').click();
  await expect(page).toHaveURL(adminUrl('/guide/people'));
  await page.getByTestId('guide-prev').click();
  await expect(page).toHaveURL(adminUrl('/guide/certificates'));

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
