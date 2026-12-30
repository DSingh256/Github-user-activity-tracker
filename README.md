# github-activity

A small command-line tool that shows the recent public GitHub activity of a user, right in your terminal.

It asks the GitHub API for the user's last events. Then it prints each event as one short, readable line.

It uses JavaScript and Node.js. It uses only built-in Node.js modules, so there is nothing to install.

## Requirements

- Node.js 18 or newer
- An internet connection

## Run it

Open a terminal in the project folder and run:

```
node github-activity.js <username>
```

Example:

```
node github-activity.js sindresorhus
```

To use the shorter `github-activity` command, run `npm link` once in the project folder. After that you can run:

```
github-activity <username>
```

## Filter by event type

Add `--type <EventType>` to show only one kind of activity. The filter works before or after the username.

```
github-activity sindresorhus --type PushEvent
github-activity --type CreateEvent sindresorhus
github-activity sindresorhus --type=WatchEvent
```

Valid event types:

- `CommitCommentEvent`
- `CreateEvent`
- `DeleteEvent`
- `DiscussionEvent`
- `DiscussionCommentEvent`
- `ForkEvent`
- `GollumEvent`
- `IssueCommentEvent`
- `IssuesEvent`
- `MemberEvent`
- `PublicEvent`
- `PullRequestEvent`
- `PullRequestReviewEvent`
- `PullRequestReviewCommentEvent`
- `PullRequestReviewThreadEvent`
- `PushEvent`
- `ReleaseEvent`
- `SponsorshipEvent`
- `WatchEvent`

If the type is not in this list, the tool prints an error and exits with code 1.

## Sample output

```
$ node github-activity.js sindresorhus
Recent activity for sindresorhus:
- Deleted branch ss/investigate-preferspread-autofix-conflict in sindresorhus/eslint-plugin-unicorn
- Pushed to branch main in sindresorhus/eslint-plugin-unicorn
- Created branch ss/investigate-preferspread-autofix-conflict in sindresorhus/eslint-plugin-unicorn
- Pushed to branch add-text-lens in sindresorhus/awesome-mac
```

With a type filter:

```
$ node github-activity.js sindresorhus --type CreateEvent
Recent activity for sindresorhus (CreateEvent):
- Created branch ss/investigate-preferspread-autofix-conflict in sindresorhus/eslint-plugin-unicorn
- Created branch ss/fix-betterdomtraversing-suggestions in sindresorhus/eslint-plugin-unicorn
- Created branch add-text-lens in sindresorhus/awesome-mac
```

When the user has no matching activity:

```
$ node github-activity.js torvalds --type WatchEvent
No WatchEvent activity for torvalds.
```

## Errors

The tool prints a clear error and exits with code 1 when:

- the username is missing or not valid
- the user does not exist
- the `--type` value is unknown or missing
- the GitHub API refuses the request, hits the rate limit, or is down
- the network request fails or times out

## Note about push events

The GitHub API no longer sends the commit count for push events to programs that do not log in. When the count is missing, the tool prints `Pushed to branch <name> in <owner>/<repo>`. If the API sends a count, the tool prints `Pushed N commits to <owner>/<repo>`.

## Help

```
$ node github-activity.js --help
Usage: github-activity <username> [--type <EventType>]
```
