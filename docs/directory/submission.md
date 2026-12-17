# Plugin directory submission notes

Draft answers for the Claude plugin directory's submission form, so submitting is copy-paste. Based on the [submit guide](https://claude.com/docs/plugins/submit) and [pre-submission checklist](https://claude.com/docs/plugins/pre-submission-checklist). Owner to review before submitting.

## Source

| Field | Value |
| --- | --- |
| Repository | `nolawi/codegrowth` |
| Plugin path | `directory-plugin` (the skills-only version; see below) |
| Branch or tag | `main` (the default, so the field can stay empty). The portal pins a tag to the commit it saw, but follows a branch: it scans new commits on `main` about every 6 hours, or within minutes once the Claude GitHub App is connected on the plugin's page (#140). |

## Listing

| Field | Value |
| --- | --- |
| Description | Same as `description` in `directory-plugin/.claude-plugin/plugin.json`. It leads with the README chart, the main use. |
| Main use to show | `/codegrowth:snapshot readme` adds a light/dark growth chart to the repo's README. |

## Data handling

| Question | Answer |
| --- | --- |
| Does the plugin read or store personal data? | No. It reads the user's git history and file contents locally to count lines. It doesn't collect names, emails or other personal data. Git commit authors are never read or stored. |
| Does it send data to services other than its declared connectors? | No. It makes no network requests at all and declares no connectors or MCP servers. |
| How long does it keep data? | The directory version keeps nothing itself: it has no hooks. The `codegrowth` command it runs writes only into the user's own repository (the README block, `.codegrowth/*.svg`, `.codegrowth.json`), and only when they ask. |
| Is it intended for people under 18? | No. It's a developer tool, not aimed at minors. |

## Compliance

- Contact email: nolpetros@gmail.com
- Four acknowledgements: owner to read and accept in the form.

## Why a separate folder

The directory accepts command hooks, scripts and tool grants beyond Read, Grep, Glob and LS only from Verified organizations (validation on 2026-12-09, issues #130 to #140). So the directory lists `directory-plugin/`, which holds only Markdown, JSON and the icon:

- the same `snapshot` and `prune` skills, run as `codegrowth <command>` with a `codegrowth` command the user installs from npm (the skills link to the npm page and stop if it's missing; they never install it)
- the same read-only `prune-checker` agent, with Read, Grep, Glob and LS
- no session warning, since that needs hooks

The full plugin at the repository root (bundled CLI plus session hooks) stays on the self-hosted marketplace. `test/directory-plugin.test.js` keeps the folder inside the directory's rules and on the release version.

## What reviewers will see

- **Hooks, scripts, MCP servers:** none.
- **Tool grants:** `allowed-tools: Read, Grep, Glob, LS` in both skills; the agent has the same four tools.
- **Behavior:** the skills ask Claude to run the user's installed `codegrowth` command, which is read-only on git history, makes no network requests and reads no credentials. See "What runs on your machine" in the README.
- **Privacy policy:** https://github.com/nolawi/codegrowth#what-runs-on-your-machine (also `privacyPolicyUrl` in plugin.json).
- **Needs:** the `codegrowth` command from npm, Node 22+ and git on PATH.
