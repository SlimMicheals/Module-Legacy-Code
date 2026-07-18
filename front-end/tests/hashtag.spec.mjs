import {test, expect} from "@playwright/test";

async function renderBloom(page, content) {
  await page.goto("/");
  await page.evaluate(async (bloomContent) => {
    const {createBloom} = await import("/components/bloom.mjs");
    const bloom = createBloom("bloom-template", {
      id: 1,
      sender: "sample",
      content: bloomContent,
      sent_timestamp: new Date().toISOString(),
    });
    document.getElementById("timeline-container").append(bloom);
  }, content);
}

test.describe("Hashtag links", () => {
  test("links a hashtag in the middle of a sentence", async ({page}) => {
    // Given a bloom has a hashtag in the middle of a sentence
    await renderBloom(page, "Let's get some #SwizBiz love!!");

    // Then only the hashtag is included in the link
    const hashtagLink = page.locator(
      '[data-content] a[href="/hashtag/SwizBiz"]'
    );
    await expect(hashtagLink).toHaveText("#SwizBiz");
  });

  test("does not include punctuation or trailing text in a hashtag link", async ({
    page,
  }) => {
    // Given a bloom has punctuation and text after a hashtag
    await renderBloom(page, "Testing #hashtag_link, with trailing text");

    // Then only the hashtag is included in the link
    const hashtagLink = page.locator(
      '[data-content] a[href="/hashtag/hashtag_link"]'
    );
    await expect(hashtagLink).toHaveText("#hashtag_link");
    await expect(page.locator("[data-content]")).toHaveText(
      "Testing #hashtag_link, with trailing text"
    );
  });
});
