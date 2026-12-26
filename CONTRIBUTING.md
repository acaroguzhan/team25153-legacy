# How to change the website

**Nobody pushes to `main`. `main` is the live site (team25153.com).** Every change goes through a pull request (PR) that Oğuzhan reviews and merges.

## One-time setup

1. Make a GitHub account and send your username to Oğuzhan (`acaroguzhan`). Accept the invite.
2. Install [Git](https://git-scm.com/downloads) and [Node.js 22](https://nodejs.org).
3. Run these in a terminal. The download is large (around 1 GB), so give it time.

```bash
git clone https://github.com/acaroguzhan/team25153-legacy
cd team25153-legacy
npm install
npm run dev:full
```

Open the address the terminal shows. Press `Ctrl+C` to stop.

## Every change

1. Pick a GitHub Issue and comment "I'm taking it". Only one person per issue.
2. Make your branch. It is always named `issue-<number>`, for example `issue-12`.

```bash
git checkout main && git pull && git checkout -b issue-<number>
```

3. Edit, then run the site locally and check that it works.
4. Save and upload your work:

```bash
git add -A
git restore --staged node_modules dist
git status          # only the files you meant to change should be listed
git commit -m "Short description of the change"
git push -u origin issue-<number>
```

5. Open a PR on GitHub. Put `Closes #<number>` at the top.
6. Wait for the green check.
7. If you get review comments, fix them and push to the same branch. The PR updates itself.

## Where things are

| Folder or file | What it is |
|---|---|
| `site/` and `site/tr/` | Pages in English and Turkish. Change both. |
| `src/` | The React app |
| `server/` | The backend |
| `public/` | Images and files |
| `CMS.md` | How content editing works |
| `DEPLOYMENT.md` | How the site is deployed |

Files in `src/content/` are only used the first time the server starts. Changing them does not change the live site. Live content is edited in the admin panel, so ask Oğuzhan.

## Using AI

AI is allowed. But:

- Write the "What did you change" part of the PR yourself.
- Fill in the "AI use" section.
- Read the diff (`git diff`) before you push.
- Never paste keys, passwords or `.env` into an AI.

## Tasks

- Tasks come from GitHub Issues.
- Changes to text, awards or sponsors need a captain's or mentor's approval written in the issue.
- Only Oğuzhan adds or removes sponsor logos.

## Rules

- Keep PRs small.
- Only Oğuzhan merges changes to `server/`, `.github/`, Docker files, `start.sh` and the Judge Room.
- No names, photos or personal pages of team members.
- Update English and Turkish together.
- Never commit secrets, `.env` or `users.json`.
- Don't delete pages or rename URLs.
- Compress images before adding them.
- Stuck for more than 30 minutes? Ask.
