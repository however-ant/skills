# Distill Project Lessons · From download to first use

[中文](usage.md) · [Skill home](../README.md) · [Configuration template](../config.example.json)

**You can skip configuration on your first run.** Install the review tool, open a project you worked on with an AI assistant, and send a message. After a successful archive, open `索引.md` (the index) to find a reusable prompt.

There are two separate installation steps. **Installing the review tool** makes `distill-project-lessons` available in your assistant. **Automatic installation of generated skills** makes workflows learned during a review available in other projects. The second step is off by default.

## 1　Download and install

Use a local Codex or Claude Code client that can access your project. Run the following line in a terminal or PowerShell. You need version 18.18.0 or later. If the command is unavailable, install [Node.js LTS](https://nodejs.org/en/download) and reopen your client. You can skip npm install. Your project does not need to have used OpenSpec or Spec Kit.

```sh
node --version
```

1. Open [however-ant/skills](https://github.com/however-ant/skills), select **Code → Download ZIP**, and extract the archive. If you already have the ZIP for just this skill, extract it directly. [GitHub download instructions](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives)
2. Look inside `skills-main` for `distill-project-lessons`. It should directly contain `SKILL.md`, `config.example.json`, `scripts`, and `references`. Copy the **entire distill-project-lessons folder**. Leave other skills in place.
3. Pick one destination per app below. On Windows, press `Win + R`, enter `%USERPROFILE%`, press Enter, and open or create the listed subfolders. In Finder on macOS, press `⌘⇧G` to enter the path. Here `~` means your home directory.
4. Paste the folder inside the destination's `skills` directory. Start a new chat in your project and search for the skill with `$` or `/`. If it is missing, check the folder layout and restart the client.

| Scope | Where to copy the folder | In chat |
| --- | --- | --- |
| [Codex personal skill](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$distill-project-lessons` |
| [Claude Code personal skill](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/distill-project-lessons` |
| One repository | `.agents/skills/` for Codex or `.claude/skills/` for Claude Code inside that project | Same invocation |

If your existing Codex installation already loads this skill from `~/.codex/skills/`, keep using that location. Installing two copies for one client can produce duplicate entries. [Community report](https://github.com/openai/codex/issues/44172)

**Check the folder layout.** You should see the entry file as soon as you open `distill-project-lessons`. Extra levels such as `skills-main` or a second nested folder with the same name may prevent discovery.

```text
skills/
└── distill-project-lessons/
    ├── SKILL.md
    ├── config.example.json
    ├── scripts/
    └── references/
```

## 2　Run a first review with default settings

Send the following messages in your assistant's chat. Open a project with existing conversations. The first message checks the configuration without collecting conversations or installing skills.

**Check which copy is active**

```text
$distill-project-lessons Check settings only. Show the active SKILL.md path, personal configuration file, library location, and enabled installation targets. Do not review sessions or write files.
```

**Review a project with Codex**

```text
$distill-project-lessons Review this project. Find the corrections I kept making and draft an opening prompt for the next project. Archive the results without installing new skills. Show the full paths to the index and prompt file.
```

**Review a project with Claude Code**

```text
/distill-project-lessons Review this project and include its local Claude Code session history. Archive the results without installing skills. Tell me where to find the results.
```

By default the tool searches active and archived local Codex logs. Explicitly request Claude Code history to include those sessions. **The history source, the assistant running the review, and the installation targets are independent choices.** You can use a prompt in Claude on the web without granting access to Claude history.

After a successful archive, open `~/.distill-project-lessons/library/索引.md` by default. Windows users can paste the following into the File Explorer address bar.

```text
%USERPROFILE%\.distill-project-lessons\library
```

If only project artifacts remain, the assistant may provide tentative recommendations in chat or as Markdown. This fallback does not install skills and may leave you without an index.

### Review a workspace with several projects

For a single project, use the messages above. To include an entire workspace and its nested repositories, open their common parent. Check that all projects under it are within the intended review, then send this message.

```text
$distill-project-lessons Review this entire workspace including its subprojects. Combine sessions for the same project and split conversations when the project changes. Archive each project separately and list uncertain turns. Prioritize my preferences, constraints and reusable prompts. Do not install skills.
```

Suppose three sessions cover project A and two cover B. A sixth conversation starts with A and switches to B. Each project gets its own report and prompts, including the relevant turns from that sixth conversation. An ambiguous “change it again” can stay pending. Only explicitly shared turns appear on both sides. The assistant reviews the suggested groups before archiving.

The initial filter uses the session's starting directory. Git mode includes registered worktrees and excludes independent nested repositories. Workspace mode includes repositories under the selected directory. Build files, turn directories, structured edit paths and aliases inform suggestions. The assistant checks goals and context. A folder name, language or conversation title alone can mislead. Sessions that started outside the selected area may be missed.

**Correct a grouping** by asking “Assign the second pending turn and its next two follow-ups to B. Split the original collection again and show me the groups first.” Keep the private collection for that review. Earlier archives stay intact. For a recurring workspace, save a separate UTF-8 file such as `D:/Private/games.json` and say “Group this review using D:/Private/games.json.” Leave config.json unchanged.

```json
{
  "workspace": "D:/Games",
  "projects": [
    {"id":"snake-game","paths":["snake/**"],"aliases":["贪吃蛇","snake"]},
    {"id":"tiles-game","paths":["tiles/**"],"aliases":["2048","tiles"]}
  ]
}
```

An automatically discovered single-folder project shares its archive with a direct review of that folder. The map is optional. Supply an absolute workspace path and relative project folders, optionally ending in /**. Keep each id stable. Use lowercase letters, digits and single hyphens. The names main and pending are reserved. A map replaces automatic folder discovery. Changes to the root or id change the archive group. A map mentioned in an old chat is never selected automatically.

## 3　Create or edit the right configuration file

| Question | Answer |
| --- | --- |
| Why does the download only contain `config.example.json`? | The template ships with the tool. Keep it intact. The tool uses defaults when no personal configuration exists. |
| Where do I create my settings? | Find the **active SKILL.md** from the previous check. Duplicate `config.example.json` beside it and name the copy `config.json`. If it exists, back it up before editing. |
| How do I edit it on Windows? | Show file extensions in Explorer, open the file in Notepad or VS Code, and save as UTF-8 plain text. Check for an accidental `.txt` extension. Keep the template unchanged. |
| I have downloaded, personal and project copies. Which wins? | The copy loaded for that invocation reads its own settings. Editing the download does not update an installed copy. |
| What if I specify an external file? | The explicit JSON file takes precedence for that run. Missing values come from defaults. The two personal configurations are not combined. A missing explicit file causes an error. |
| How can two clients share settings? | Name the same external configuration in each request, for example “Use D:/Private/lessons.json for this run.” Separate configurations can also share a library by pointing to the same output_dir. |
| When do changes take effect? | Each script reads settings when it starts. Finish any active review before switching paths, then save and repeat the settings check. |

**To change only the archive location**, this is a complete personal config. Choose a private folder you can write to.

```json
{
  "output_dir": "D:/AI-Library"
}
```

**Full defaults.** Use lowercase `true` or `false` without quotes. JSON does not allow comments or trailing commas.

```json
{
  "output_dir": "",
  "auto_install": false,
  "install_targets": {
    "codex": false,
    "claude": false
  },
  "skill_paths": {
    "codex": "",
    "claude": ""
  },
  "on_conflict": "ask",
  "generate_multiple_skills": true
}
```

## 4　Choose where generated skills go

Each app needs three things. Turn on the master switch, turn on the app, and enter the absolute path to its skills directory. The program never discovers or fills in the two destinations. Asking to skip installation overrides both apps for that run without changing your config.

| Goal | auto_install | install_targets.codex | install_targets.claude | Fill in under skill_paths |
| --- | --- | --- | --- | --- |
| Archive only | false | false | false | Leave both blank |
| Codex only | true | true | false | codex |
| Claude Code only | true | false | true | claude |
| Both clients | true | true | true | Both paths separately |

**Example for Codex only.** The example assumes a Windows user named Alex with a working Codex skills directory at the location shown. Replace it with your verified directory before saving. If your installation uses `.codex`, use that actual location.

```json
{
  "output_dir": "",
  "auto_install": true,
  "install_targets": {
    "codex": true,
    "claude": false
  },
  "skill_paths": {
    "codex": "C:/Users/Alex/.agents/skills",
    "claude": ""
  },
  "on_conflict": "ask",
  "generate_multiple_skills": true
}
```

- End each `skill_paths` value at `skills`. Leave off `distill-project-lessons` and `SKILL.md`. Examples for Claude Code include `C:/Users/Alex/.claude/skills`, `/Users/alex/.claude/skills` on macOS, and `/home/alex/.claude/skills` on Linux.
- Use absolute paths. JSON settings do not expand `~`, `%USERPROFILE%`, or placeholders. Windows users can use forward slashes or escape backslashes as `\\`. A valid but mistyped path may create a new directory, so check it first.
- Leaving `output_dir` empty selects the default personal library. Keep the library and both installation locations separate. Avoid symlinks and directory junctions in those paths.
- `generate_multiple_skills` defaults to true. A review can yield zero, one, or multiple skills. Setting it to false limits new proposals to one per actual project. Revisions can still flag several existing dependent skills. Other lessons can appear in the handbook.
- `on_conflict` defaults to `ask`. The assistant keeps the current version, completes unaffected work and asks you to decide. `skip` leaves conflicting copies alone without asking.

**Project limits apply first.** A skill that uses any project-only lesson stays in the library. Its receipt shows `local-only` for enabled clients. To use it in that project, check the content and copy the skill folder only to that project's `.agents/skills/` or `.claude/skills/`. One-off constraints cannot enter skills.

**Verify the saved settings.** Repeat the first chat message in section 2. With Codex alone enabled, `targets` should contain only `codex` with your chosen path. With defaults, `targets` is `{}`. A `null` value for `config` means no personal file was loaded. Look at `skipped` for the reasons an app was excluded.

## 5　Know which files affect future work

Generated filenames and some report labels are in Chinese. This guide shows the exact names so you can find them even when your assistant writes the content in English.

```text
library/
├── 索引.md
├── 个人偏好.md
├── 经验库.md
├── 精华提示词库.md
├── registry.json
├── projects/
│   └── project-key/run-id/
│       ├── local/
│       └── share/
├── skills/skill-name/
│   ├── SKILL.md
│   └── state.json
└── backups/batch/skill-name/source/
```

| Location | What it contains | What changes do |
| --- | --- | --- |
| Installed `distill-project-lessons/` | The review tool. `SKILL.md` gives instructions, `scripts/` handles files, and `references/` holds guides. | Preserve your personal config when updating. Edit `config.json` for preferences. |
| `索引.md` | The index with review titles, project groups and current skill versions. | Rebuilt on archive. Keep personal notes elsewhere. |
| `个人偏好.md`, `经验库.md`, `精华提示词库.md` | Current preferences, scoped lessons and reusable prompts. | Automatically generated. Share only selected, reviewed excerpts and honor project limits. |
| `registry.json` | IDs, revisions, evidence and relationships for lessons, prompts and skills. | Private. Do not edit or install it. A generated skill can run independently. |
| `projects/…/local/` | `项目复盘.md` (review), `关键原话.md` (quotes), source mapping, manifest, and receipts. | Private. Check `发布记录-*.private.json` for updates, skips, errors and backup paths. |
| `projects/…/share/` | `给其他AI的提示词.md` (prompts), `经验手册.md` (lessons) and optional skill candidates. | A snapshot. Edits do not sync to the library or clients. Edit a copy to preserve manifest checks. |
| `library/skills/skill-name/` | The current reusable version and its revision record. | Editing or moving only one managed file can block further updates. |
| `your-skills-directory/skill-name/SKILL.md` | The copy a client can call in other projects. | Only the generated skill's SKILL.md is installed. Manual edits can trigger a conflict and do not flow back to the library. |
| `backups/` | Previous files saved before replacement. | Restore a library skill with its matching state.json from the same batch. A client copy only needs its own SKILL.md. |
| `project-lessons-…` in the system temporary directory | Conversation extracts, draft and staged results. | Private. Confirm archiving succeeded and conflicts are resolved before cleaning up that run's temporary files. |

Index dates use UTC. Two projects with the same name at different paths have separate archives. Changing `output_dir` switches future reads and writes without moving earlier data. To migrate, finish active reviews, back up and copy the entire library, then change the setting and verify the index and versions before retiring the old copy.

## 6　Reuse a lesson in a new project

### Find a preference or prompt

```text
$distill-project-lessons Search the library for my report-writing preferences and prompts. Separate reusable material from project-only requirements. Do not collect history or write files.
```

There are five scopes in v4. They cover personal defaults, task types, domains, technology stacks and individual projects. **One-off requirements are project constraints** marked for their original task only. “Use my wording in future reports” can apply across reports. “Keep this one to three paragraphs” stays out of lasting prompts. The assistant should use examples before inferring specific style preferences.

Two games may share verified state-testing practices while C memory rules and Java framework-specific UI guidance stay separate. A rule against spending gems belongs to its project. A request to consult community forums can transfer if you make it general or several independent projects support that interpretation.

### Choose how to reuse the results

Suppose an order export once included only the current page. You corrected it to include all filtered results.

- **For a one-off prompt**, open `share/给其他AI的提示词.md`. Replace variables and paste a relevant passage into a new chat. For example, “Export every filtered record this user may access across all pages. Test with more than one page and check each ID for missing or duplicate records.” No project files need to move.
- **For context**, open `share/经验手册.md`. If the next task only exports checked rows, the all-pages rule would be wrong. When adding a handbook to a project, ask the assistant to read it explicitly.
- **For frequent use**, if the review actually generated and installed `verify-table-export`, invoke `$verify-table-export` or `/verify-table-export` in the next project. With automatic installation off, you can review and copy the whole `share/verify-table-export/` directory into your client's skills directory.
- **If you enable installation later**, saving the config does not backfill the library. Ask the assistant to compare the stored skill with the enabled copies and sync just that workflow while keeping local edits. For a manual copy, prefer the current library's SKILL.md over a candidate awaiting review.

## 7　Updates, backups and troubleshooting

### Automatic names, duplicates and conflicts

The assistant suggests a command name, a display name, purpose, aliases and tags. The tool assigns stable IDs for lessons (L), prompts (P) and skills (S). Many skills can use the same lesson. Preferences, constraints, prompt collections and workflows all export as standard `SKILL.md` files. Aliases help search the library. Invoke a skill with its actual name. Automatic selection can miss a relevant skill, so mention it explicitly for important work.

Matching scope, conditions and normalized wording reuse the lesson. Search scores suggest candidates. The assistant reviews different wording, conditions and exceptions. Unresolved conflicts stay in the review. Evidence, source projects and verification are tracked separately. Repetition alone does not prove independent successes. Use alternate keywords or an ID when a search misses a paraphrase or translation.

A revision to an existing rule requires explicit approval. The preview lists affected skills. Unapproved replacements keep their earlier version. `staleSkills` and `stalePrompts` identify dependencies that need review. Ask “Check the affected skills and outdated prompts. Show changes before syncing.” Old installations remain active until updated.

Back up the whole library and personal config before upgrading. Existing managed v3 skills appear under their original names. Old reports remain readable. Run a new review to capture individually linked lessons and prompts from earlier projects. Update all tool scripts and guides together, keeping your config.json.

The first library version is 1.0. New supported lessons can raise it to 1.1, 1.2 and so on. Identical content does not advance the version. Replacements are backed up first. A library conflict blocks that skill on all targets. A client conflict affects only that client.

**Read sync status.** `installed` only means a file with the same name exists. Under `syncStatus`, `synced` means content matches, `older-version` is a known previous version, `modified-or-unmanaged` is a different local copy, `unmanaged` is outside the library and `not-installed` means absent from that client. Turning off automatic installation does not uninstall existing copies.

| Symptom | What to check |
| --- | --- |
| The review skill is missing | Check the folder layout, filename, Node.js and local client. Start a fresh chat. |
| Settings seem unchanged | Check the active installation, external config override, and accidental config.json.txt. You may have edited a different copy. |
| Sessions are missing | Name the project root and any previous folder. Cloud-only, deleted, damaged or differently rooted sessions may be unavailable. |
| The handbook exists but there is no new skill | A one-off or unverified lesson may only warrant a written note. |
| The report exists but no client skill appears | Check the receipt, both switches, path and write access. Staging and preview alone do not install anything. |
| You want to upgrade the tool from GitHub | Back up the active copy and personal config. Update the installed tool files, retain your config.json and verify settings again. Downloading a release alone does not update an installation. |

**Optional read-only check.** Open a terminal in the folder containing `SKILL.md`. These commands show settings and search the library without reviewing or installing anything.

```sh
node scripts/library.mjs list
node scripts/library.mjs search --query "report"
```

The technical sequence is `collect → split → render → plan → apply`. The first four stages collect, split, stage and preview. The last stage archives results and installs skills when configured. Run `node tests/library.mjs` and `node tests/knowledge.mjs` to test with synthetic data and temporary folders. The [collection notes](collection.md), [merging rules](knowledge.md) and [output schema](delivery.md) are in Chinese.

**Privacy.** Scripts process local files. The assistant running the review still receives selected material. Keep personal settings, raw conversations, local files, backups, and temporary data private. Inspect share files for sensitive details before sharing them. Publishing here writes to the local library and enabled directories. It does not push to GitHub.
