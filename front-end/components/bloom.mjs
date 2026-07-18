/**
 * Create a bloom component
 * @param {string} template - The ID of the template to clone
 * @param {Object} bloom - The bloom data
 * @returns {DocumentFragment} - The bloom fragment of UI, for items in the Timeline
 * btw a bloom object is composed thus
 * {"id": Number,
 * "sender": username,
 * "content": "string from textarea",
 * "sent_timestamp": "datetime as ISO 8601 formatted string"}

 */
import {apiService, state} from "../index.mjs";

const createBloom = (template, bloom) => {
  if (!bloom) return;
  const bloomFrag = document.getElementById(template).content.cloneNode(true);
  const bloomParser = new DOMParser();

  const bloomArticle = bloomFrag.querySelector("[data-bloom]");
  const bloomUsername = bloomFrag.querySelector("[data-username]");
  const bloomTime = bloomFrag.querySelector("[data-time]");
  const bloomTimeLink = bloomFrag.querySelector("a:has(> [data-time])");
  const bloomContent = bloomFrag.querySelector("[data-content]");
  const rebloomButton = bloomFrag.querySelector("[data-action='rebloom']");
  const rebloomCount = bloomFrag.querySelector("[data-rebloom-count]");
  const rebloomAttribution = bloomFrag.querySelector(
    "[data-rebloom-attribution]"
  );
  const originalSender = bloomFrag.querySelector("[data-original-sender]");

  bloomArticle.setAttribute("data-bloom-id", bloom.id);
  bloomUsername.setAttribute("href", `/profile/${bloom.sender}`);
  bloomUsername.textContent = bloom.sender;
  bloomTime.textContent = _formatTimestamp(bloom.sent_timestamp);
  bloomTimeLink.setAttribute("href", `/bloom/${bloom.id}`);
  bloomContent.replaceChildren(
    ...bloomParser.parseFromString(_formatHashtags(bloom.content), "text/html")
      .body.childNodes
  );
  rebloomButton.setAttribute("data-bloom-id", bloom.id);
  rebloomButton.hidden = !state.isLoggedIn;
  rebloomButton.addEventListener("click", handleRebloom);

  if (bloom.rebloom_count > 0) {
    rebloomCount.hidden = false;
    rebloomCount.textContent = `${bloom.rebloom_count} ${
      bloom.rebloom_count === 1 ? "rebloom" : "reblooms"
    }`;
  }

  if (bloom.rebloom_of !== null && bloom.rebloom_of !== undefined) {
    rebloomAttribution.hidden = false;
    originalSender.setAttribute("href", `/profile/${bloom.original_sender}`);
    originalSender.textContent = bloom.original_sender;
  }

  return bloomFrag;
};

async function handleRebloom(event) {
  const bloomId = event.currentTarget.getAttribute("data-bloom-id");
  if (!bloomId) return;

  await apiService.rebloom(bloomId);
}

function _formatHashtags(text) {
  if (!text) return text;
  return text.replace(
    /#[A-Za-z0-9_]+/g,
    (match) => `<a href="/hashtag/${match.slice(1)}">${match}</a>`
  );
}

function _formatTimestamp(timestamp) {
  if (!timestamp) return "";

  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diffSeconds = Math.floor((now - date) / 1000);

    // Less than a minute
    if (diffSeconds < 60) {
      return `${diffSeconds}s`;
    }

    // Less than an hour
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) {
      return `${diffMinutes}m`;
    }

    // Less than a day
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours}h`;
    }

    // Less than a week
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) {
      return `${diffDays}d`;
    }

    // Format as month and day for older dates
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(date);
  } catch (error) {
    console.error("Failed to format timestamp:", error);
    return "";
  }
}

export {createBloom, handleRebloom};
