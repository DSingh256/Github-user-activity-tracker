#!/usr/bin/env node

import https from "node:https";

const API_HOST = "api.github.com";
const MAX_EVENTS = 30;

// Event types that the GitHub events API can return.
const EVENT_TYPES = [
  "CommitCommentEvent",
  "CreateEvent",
  "DeleteEvent",
  "DiscussionEvent",
  "DiscussionCommentEvent",
  "ForkEvent",
  "GollumEvent",
  "IssueCommentEvent",
  "IssuesEvent",
  "MemberEvent",
  "PublicEvent",
  "PullRequestEvent",
  "PullRequestReviewEvent",
  "PullRequestReviewCommentEvent",
  "PullRequestReviewThreadEvent",
  "PushEvent",
  "ReleaseEvent",
  "SponsorshipEvent",
  "WatchEvent",
];

function fetchJson(path) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        host: API_HOST,
        path,
        headers: {
          "User-Agent": "github-activity-cli",
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        timeout: 15000,
      },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          if (status < 200 || status >= 300) {
            reject(new ApiError(status, res.headers, body));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error("The GitHub API returned a response that is not valid JSON."));
          }
        });
      },
    );

    req.on("timeout", () => {
      req.destroy(new Error("The request to the GitHub API timed out."));
    });
    req.on("error", (err) => {
      reject(new Error(`Could not reach the GitHub API: ${err.message}`));
    });
  });
}

class ApiError extends Error {
  constructor(status, headers, body) {
    super(`GitHub API error (HTTP ${status}).`);
    this.status = status;
    this.headers = headers;
    this.body = body;
  }
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function formatEvent(event) {
  const repo = event.repo?.name ?? "an unknown repository";
  const payload = event.payload ?? {};

  switch (event.type) {
    case "PushEvent": {
      const count = payload.size ?? payload.commits?.length;
      if (typeof count === "number") {
        return `- Pushed ${plural(count, "commit")} to ${repo}`;
      }
      // The public events API now removes commit counts from push events.
      const branch = branchName(payload.ref);
      return `- Pushed to ${branch ? `branch ${branch}` : "a branch"} in ${repo}`;
    }
    case "IssuesEvent":
      return `- ${capitalize(payload.action ?? "Updated")} an issue in ${repo}`;
    case "IssueCommentEvent":
      return `- Commented on an issue in ${repo}`;
    case "PullRequestEvent":
      return `- ${capitalize(payload.action ?? "Updated")} a pull request in ${repo}`;
    case "PullRequestReviewEvent":
      return `- Reviewed a pull request in ${repo}`;
    case "PullRequestReviewCommentEvent":
      return `- Commented on a pull request in ${repo}`;
    case "WatchEvent":
      return `- Starred ${repo}`;
    case "ForkEvent":
      return `- Forked ${repo}`;
    case "CreateEvent": {
      const kind = payload.ref_type ?? "object";
      if (kind === "repository") return `- Created repository ${repo}`;
      return `- Created ${kind} ${payload.ref ?? ""} in ${repo}`.replace(/\s+/g, " ");
    }
    case "DeleteEvent":
      return `- Deleted ${payload.ref_type ?? "ref"} ${payload.ref ?? ""} in ${repo}`.replace(/\s+/g, " ");
    case "ReleaseEvent":
      return `- ${capitalize(payload.action ?? "Published")} a release in ${repo}`;
    case "PublicEvent":
      return `- Made ${repo} public`;
    case "MemberEvent":
      return `- ${capitalize(payload.action ?? "Updated")} a collaborator in ${repo}`;
    case "CommitCommentEvent":
      return `- Commented on a commit in ${repo}`;
    case "GollumEvent":
      return `- Updated the wiki in ${repo}`;
    case "SponsorshipEvent":
      return `- Started sponsoring in ${repo}`;
    default:
      return `- ${event.type ?? "Unknown event"} in ${repo}`;
  }
}

function branchName(ref) {
  if (typeof ref !== "string") return "";
  return ref.replace(/^refs\/(heads|tags)\//, "");
}

function capitalize(text) {
  const s = String(text);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function usage() {
  return "Usage: github-activity <username> [--type <EventType>]";
}

function parseArgs(args) {
  let username;
  let type;
  let typeGiven = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--help" || arg === "-h") {
      return { help: true };
    }

    let rawType;
    if (arg === "--type") {
      rawType = args[++i];
      if (rawType === undefined) {
        fail(`The --type option needs an event type.\n${usage()}`);
      }
    } else if (arg.startsWith("--type=")) {
      rawType = arg.slice("--type=".length);
    }

    if (rawType !== undefined) {
      typeGiven = true;
      type = rawType.trim();
      continue;
    }

    if (arg.startsWith("-")) {
      fail(`Unknown option "${arg}".\n${usage()}`);
    }

    if (username !== undefined) {
      fail(`Give only one username.\n${usage()}`);
    }
    username = arg.trim();
  }

  return { username, type, typeGiven };
}

async function main() {
  const args = process.argv.slice(2);
  const parsed = parseArgs(args);

  if (parsed.help) {
    console.log(usage());
    return;
  }

  const { username, type, typeGiven } = parsed;
  if (!username) {
    fail(`You must give a GitHub username.\n${usage()}`);
  }
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(username)) {
    fail(`"${username}" is not a valid GitHub username.`);
  }
  if (typeGiven) {
    if (!type) {
      fail(`The --type option needs an event type.\n${usage()}`);
    }
    if (!EVENT_TYPES.includes(type)) {
      fail(
        `Unknown event type "${type}".\nValid types: ${EVENT_TYPES.join(", ")}`,
      );
    }
  }

  const path = `/users/${encodeURIComponent(username)}/events?per_page=${MAX_EVENTS}`;

  let events;
  try {
    events = await fetchJson(path);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 404) {
        fail(`The GitHub user "${username}" was not found.`);
      }
      if (err.status === 403 || err.status === 429) {
        const reset = Number(err.headers?.["x-ratelimit-reset"]);
        const remaining = err.headers?.["x-ratelimit-remaining"];
        if (remaining === "0" && Number.isFinite(reset) && reset > 0) {
          const when = new Date(reset * 1000).toLocaleTimeString();
          fail(`The GitHub API rate limit is used up. Try again after ${when}.`);
        }
        fail("The GitHub API refused the request (HTTP 403). Try again later.");
      }
      if (err.status >= 500) {
        fail(`The GitHub API has a server problem (HTTP ${err.status}). Try again later.`);
      }
      fail(`The GitHub API returned HTTP ${err.status}.`);
    }
    fail(err.message);
  }

  if (!Array.isArray(events)) {
    fail("The GitHub API returned an unexpected response.");
  }

  const shown = type ? events.filter((event) => event.type === type) : events;

  if (shown.length === 0) {
    if (type) {
      console.log(`No ${type} activity for ${username}.`);
    } else {
      console.log(`No recent public activity for ${username}.`);
    }
    return;
  }

  console.log(`Recent activity for ${username}${type ? ` (${type})` : ""}:`);
  for (const event of shown) {
    console.log(formatEvent(event));
  }
}

main();
