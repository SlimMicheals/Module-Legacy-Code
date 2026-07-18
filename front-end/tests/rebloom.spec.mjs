import {test, expect} from "@playwright/test";

test.describe.configure({mode: "serial"});

const currentUsername = "sample";
const originalUsername = "OriginalUser";
const originalBloom = {
  id: 10,
  sender: originalUsername,
  content: "A bloom worth sharing",
  sent_timestamp: new Date().toISOString(),
  rebloom_of: null,
  original_sender: null,
  rebloom_count: 0,
};

async function mockApi(page) {
  let hasRebloomed = false;

  await page.route("http://localhost:3000/**", async (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path === "/login") {
      await route.fulfill({json: {success: true, token: "test-token"}});
      return;
    }
    if (path === `/rebloom/${originalBloom.id}`) {
      hasRebloomed = true;
      await route.fulfill({json: {success: true}});
      return;
    }
    if (path === "/home") {
      const rebloom = {
        ...originalBloom,
        id: 11,
        sender: currentUsername,
        rebloom_of: originalBloom.id,
        original_sender: originalUsername,
      };
      await route.fulfill({
        json: hasRebloomed ? [rebloom, originalBloom] : [originalBloom],
      });
      return;
    }
    if (path === `/profile/${currentUsername}`) {
      const rebloom = {
        ...originalBloom,
        id: 11,
        sender: currentUsername,
        rebloom_of: originalBloom.id,
        original_sender: originalUsername,
      };
      await route.fulfill({
        json: {
          username: currentUsername,
          recent_blooms: hasRebloomed ? [rebloom] : [],
          follows: [],
          followers: [],
          is_following: false,
          is_self: true,
          total_blooms: hasRebloomed ? 1 : 0,
        },
      });
      return;
    }
    if (path.startsWith("/suggested-follows/")) {
      await route.fulfill({json: []});
      return;
    }

    await route.fulfill({status: 404, json: {success: false}});
  });
}

async function login(page) {
  await page.goto("/");
  await page.fill('[data-form="login"] input[name="username"]', currentUsername);
  await page.fill('[data-form="login"] input[name="password"]', "sosecret");
  await page.click('[data-form="login"] [data-submit]');
}

test.describe("Rebloom", () => {
  test.beforeEach(async ({page}) => {
    await mockApi(page);
  });

  test("shows the Rebloom button for a logged-in user", async ({page}) => {
    await login(page);

    await expect(
      page.locator(`[data-bloom-id="${originalBloom.id}"] [data-action="rebloom"]`)
    ).toBeVisible();
  });

  test("creates an attributed rebloom on the user's profile", async ({page}) => {
    await login(page);
    await page
      .locator(`[data-bloom-id="${originalBloom.id}"] [data-action="rebloom"]`)
      .click();
    await page.goto(`/#/profile/${currentUsername}`);

    const rebloom = page.locator('article[data-bloom-id="11"]');
    await expect(rebloom).toContainText(originalBloom.content);
    await expect(rebloom.locator("[data-rebloom-attribution]")).toContainText(
      "Rebloomed from"
    );
    await expect(rebloom.locator("[data-original-sender]")).toHaveText(
      originalUsername
    );
    await expect(rebloom.locator("[data-original-sender]")).toHaveAttribute(
      "href",
      `/profile/${originalUsername}`
    );
  });
});
