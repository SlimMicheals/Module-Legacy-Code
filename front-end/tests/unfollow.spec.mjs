import {test, expect} from "@playwright/test";

const currentUsername = "sample";
const profileUsername = "OtherUser";

async function mockApi(page) {
  let isFollowing = false;

  await page.route("http://localhost:3000/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (path === "/login") {
      await route.fulfill({json: {success: true, token: "test-token"}});
      return;
    }
    if (path === "/follow") {
      isFollowing = true;
      await route.fulfill({json: {success: true}});
      return;
    }
    if (path === `/unfollow/${profileUsername}`) {
      isFollowing = false;
      await route.fulfill({json: {success: true}});
      return;
    }
    if (path === `/profile/${profileUsername}`) {
      await route.fulfill({
        json: {
          username: profileUsername,
          recent_blooms: [],
          follows: [],
          followers: isFollowing ? [currentUsername] : [],
          is_following: isFollowing,
          is_self: false,
          total_blooms: 0,
        },
      });
      return;
    }
    if (path === `/profile/${currentUsername}`) {
      await route.fulfill({
        json: {
          username: currentUsername,
          recent_blooms: [],
          follows: isFollowing ? [profileUsername] : [],
          followers: [],
          is_following: false,
          is_self: true,
          total_blooms: 0,
        },
      });
      return;
    }
    if (path === "/home" || path.startsWith("/suggested-follows/")) {
      await route.fulfill({json: []});
      return;
    }

    await route.fulfill({status: 404, json: {success: false}});
  });
}

async function loginAndOpenProfile(page) {
  await page.goto("/");
  await page.fill('[data-form="login"] input[name="username"]', currentUsername);
  await page.fill('[data-form="login"] input[name="password"]', "sosecret");
  await page.click('[data-form="login"] [data-submit]');
  await page.goto(`/#/profile/${profileUsername}`);
}

test.describe("Unfollow", () => {
  test.beforeEach(async ({page}) => {
    await mockApi(page);
  });

  test("toggles follow and unfollow actions", async ({page}) => {
    await loginAndOpenProfile(page);

    const followButton = page.locator(
      "#profile-container [data-action='follow']"
    );
    const unfollowButton = page.locator(
      "#profile-container [data-action='unfollow']"
    );

    await expect(followButton).toBeVisible();
    await expect(unfollowButton).toBeHidden();

    await followButton.click();
    await expect(unfollowButton).toBeVisible();
    await expect(followButton).toBeHidden();

    await unfollowButton.click();
    await expect(followButton).toBeVisible();
    await expect(unfollowButton).toBeHidden();
  });

  test("unfollowing a user who is not followed succeeds", async ({page}) => {
    await loginAndOpenProfile(page);

    const response = await page.evaluate(async (username) => {
      const {apiService} = await import("/lib/api.mjs");
      return apiService.unfollowUser(username);
    }, profileUsername);

    expect(response).toEqual({success: true});
  });
});
