# Distill Project Lessons · From download to first use

[中文](usage.md) · [Skill home](../README.md) · [Configuration template](../config.example.json)

**You can skip configuration on your first run.** Install the review tool, open a project you worked on with an AI assistant, and send a message. After a successful archive, open `当前可用经验.md` (current lessons) to find a reusable prompt.

For mixed conversations, duplicate skills and the reasons behind a merge, jump to [section 8, Design and implementation](#8-design-and-implementation).

There are two separate installation steps. **Installing the review tool** makes `distill-project-lessons` available in your assistant. **Automatic installation of generated skills** makes workflows learned during a review available in other projects. The second step is off by default.

## 1　Download and install

Use a local Codex or Claude Code client that can access your project. Run the following line in a terminal or PowerShell. We recommend Node.js 24 LTS. Plain logs require 18.18 or later. Compressed `.jsonl.zst` logs also need [built-in Zstandard support](https://nodejs.org/api/zlib.html#zlibcreatezstddecompressoptions). If the command is unavailable, install [Node.js LTS](https://nodejs.org/en/download) and reopen your client. You can skip npm install. Your project does not need to have used OpenSpec or Spec Kit.

```sh
node --version
```

1. Open [however-ant/skills](https://github.com/however-ant/skills), select **Code → Download ZIP**, and extract the archive. If you already have the ZIP for just this skill, extract it directly. [GitHub download instructions](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives)
2. Look inside `skills-main` for `distill-project-lessons`. It should directly contain `SKILL.md`, `config.example.json`, `scripts`, and `references`. Copy the **entire distill-project-lessons folder**. Leave other skills in place.
3. Pick one destination per app below. On Windows, press `Win + R`, enter `%USERPROFILE%`, press Enter, and open or create the listed subfolders. In Finder on macOS, press `⌘⇧G` to enter the path. Here `~` means your home directory.
4. Paste the folder inside the destination's `skills` directory. Start a new chat in your project and search for the skill with `$` or `/`. If it is missing, check the folder layout and restart the client.

| Scope | Where to copy the folder | In chat |
| --- | --- | --- |
| Codex personal directory tested on Windows | `%USERPROFILE%\.codex\skills\` | `$distill-project-lessons` |
| [Documented personal directory for Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$distill-project-lessons` |
| [Claude Code personal skill](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/distill-project-lessons` |
| One repository | `.agents/skills/` for Codex or `.claude/skills/` for Claude Code inside that project | Same invocation |

### Do I need to register the skill by hand?

**Check whether the client lists the skill first.** In an isolated test on one Windows machine running Codex CLI 0.144.4, the client listed only the sample under `.codex/skills` out of three test locations. No registration entry was needed. The official guide lists `.agents/skills`, with a final s in agents. Community reports discuss [discovery differences](https://github.com/openai/codex/issues/28505) and [installer locations](https://github.com/openai/skills/issues/420). Prefer a location your client has already loaded. Keep one copy per client.

1. With the default home in that Windows setup, the entry file is `%USERPROFILE%\.codex\skills\distill-project-lessons\SKILL.md`. If you set `CODEX_HOME`, check the home the client actually uses and its `skills` directory. Keep the complete skill in its own subfolder.
2. Start a new chat. Search for `distill-project-lessons` with `$` or use `/skills` if supported. Restart the client if the list has not refreshed. Check the file extension, folder structure and the `name` and `description` fields. For a disabled skill, check the skill manager or look for `enabled = false` in a matching `[[skills.config]]` entry in the active `config.toml`. Only change the matching entry as needed.
3. If the skill is still missing, verify the client version, user account and actual search paths. Move the folder to a supported location and retest. If listed but never selected automatically, invoke the skill explicitly as shown in section 2. If the skill starts and a script fails, check Node.js and the scripts folder.

`skill_paths.codex` in `config.json` sets the installation and sync destination for generated skills. It has no effect on discovery or automatic selection of this tool.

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

### My project or chats are gone, or I just want to correct the library

If you still have the library, you can send these messages from any project. Point to the previous configuration if needed. Check that the library path is correct.

```text
$distill-project-lessons Read only my existing library. Show up to five reusable requirements and one prompt for preparing exam booklets across subjects. Skip history, writes and installation.
```

```text
$distill-project-lessons I dropped the previous ordering requirement for exam booklets. Preview which rules, replacement text, prompts and skills would change. After I confirm, back up and update the library only.
```

Older entries may have no activity label. The assistant checks the matching rules and keywords too. Specify which clause to withdraw so compatible requirements survive. A library-only request leaves existing copies in place. See section 4 to enable client updates. If the library is gone too, recovery depends on backups or remaining exports and material you can provide.

### Review a workspace with several projects

For a single project, use the messages above. To include an entire workspace and its nested repositories, open their common parent. Check that all projects under it are within the intended review, then send this message.

```text
$distill-project-lessons Review this entire workspace including its subprojects. Combine sessions for the same project and split conversations when the project changes. Archive each project separately and list uncertain turns. Compare similar tasks across projects and prioritize the requirements still in force. Do not install skills.
```

Suppose three sessions cover project A and two cover B. A sixth conversation starts with A and switches to B. Each project gets its own report and prompts, including the relevant turns from that sixth conversation. An ambiguous “change it again” can stay pending. Only explicitly shared turns appear on both sides. The assistant compares tasks across projects before archiving each source. Two projects can share a single reusable prompt.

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

### Diagnose an installation or settings mismatch

```text
$distill-project-lessons Check my installation and settings without writing files. Show the active entry, selected config, other copies, both platform switches and library path. Explain invalid settings or a switch to an empty library.
```

You can also open a terminal in the active skill folder and run `node scripts/library.mjs doctor`. This read-only check never writes settings, creates targets or moves a library. Start with `activeEntry` and `configPath`. The `source` field reports `beside-skill` for a personal config beside the entry, `defaults` for no personal file, or `explicit` for a supplied file.

**A Windows example** assumes your client loads skills from `.codex/skills`.

| Location or symptom | What to check |
| --- | --- |
| `.codex/distill-project-lessons/config.json` | This copy is missing the `skills` level. Its switches have no effect on the copy being run. |
| `.codex/skills/distill-project-lessons/config.json` | Edit this file in this example. Back it up first and carry over only the settings you intend to use. |
| `skill_paths.codex` ends at `.codex` | Use the skills parent, for example `C:/Users/Alex/.codex/skills`. Leave off the skill name and `SKILL.md`. Use your own absolute path. |
| JSON error | Check the line and column. [JSON requires escaping backslashes](https://www.rfc-editor.org/rfc/rfc8259#section-7). Use forward slashes, lowercase booleans and unique keys. |
| Directory junction or symbolic link | Verify the physical location. If a Desktop folder points to `D:/code`, use `D:/code/AI-Library` and keep accessing it from the Desktop. |
| `INVALID_TARGET` | Check the platform, folder depth, absolute path, write access and overlap with another client or the library. Invalid destinations are skipped. |

`copies` shows discovered copies and their settings files. `MISPLACED_COPY` flags a questionable location. `POSSIBLE_DUPLICATE` indicates a potential duplicate. `OTHER_CLIENT_COPY` may represent an intentional second client. Read both `warnings` and `errors`. `ok=true` means no blocking configuration error was found. An invalid config or enabled target makes doctor exit with code 2. Lists, previews and submissions also surface `notices`.

Checks cover common user roots, the area around the running copy, configured client homes and entry headers directly under skills folders. A renamed folder can still match by `name`. The check never scans the whole drive, assumes precedence, fills in installation paths or deletes copies. Compare the results with the client's list. See the [official guide](https://learn.chatgpt.com/docs/build-skills) and [community troubleshooting example](https://github.com/openai/codex/issues/28505).

To compare a downloaded copy, supply its folder explicitly. `--check-copy` is for comparison. Only `--config` changes which file is used for this invocation.

```sh
node scripts/library.mjs doctor --check-copy "D:/Downloads/distill-project-lessons"
node scripts/library.mjs doctor --config "D:/Private/lessons.json"
```

### The personal configuration file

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
  "generate_multiple_skills": true,
  "auto_update": {
    "enabled": true,
    "on_lesson_added": true,
    "on_lesson_modified": true,
    "on_lesson_retired": true,
    "on_lesson_merged": true,
    "sync_installed_skills": true,
    "protect_manual_changes": true
  }
}
```

## 4　Choose where generated skills go

Each app needs three things. Turn on the master switch, turn on the app, and enter the absolute path to its skills directory. Duplicate checks only report what they find. Supply each destination yourself. Asking to skip installation overrides both apps for that run without changing your config.

| Goal | auto_install | install_targets.codex | install_targets.claude | Fill in under skill_paths |
| --- | --- | --- | --- | --- |
| Archive only | false | false | false | Leave both blank |
| Codex only | true | true | false | codex |
| Claude Code only | true | false | true | claude |
| Both clients | true | true | true | Both paths separately |

**Example for Codex only.** The example assumes a Windows user named Alex with a working Codex skills directory at the location shown. Replace it with your verified directory before saving.

```json
{
  "output_dir": "",
  "auto_install": true,
  "install_targets": {
    "codex": true,
    "claude": false
  },
  "skill_paths": {
    "codex": "C:/Users/Alex/.codex/skills",
    "claude": ""
  },
  "on_conflict": "ask",
  "generate_multiple_skills": true,
  "auto_update": {
    "enabled": true,
    "on_lesson_added": true,
    "on_lesson_modified": true,
    "on_lesson_retired": true,
    "on_lesson_merged": true,
    "sync_installed_skills": true,
    "protect_manual_changes": true
  }
}
```

- End each `skill_paths` value at `skills`. Leave off `distill-project-lessons` and `SKILL.md`. Examples for Claude Code include `C:/Users/Alex/.claude/skills`, `/Users/alex/.claude/skills` on macOS, and `/home/alex/.claude/skills` on Linux.
- Use absolute paths. JSON settings do not expand `~`, `%USERPROFILE%`, or placeholders. Windows users can use forward slashes or escape backslashes as `\\`. A valid but mistyped path may create a new directory, so check it first.
- Leaving `output_dir` empty selects the default personal library. Keep the library and both installation locations separate. Avoid symlinks and directory junctions in those paths.
- `generate_multiple_skills` defaults to true. A review can yield zero, one, or multiple skills. Setting it to false limits new proposals to one per actual project. Revisions can still flag several existing dependent skills. Other lessons can appear in the handbook.
- `on_conflict` defaults to `ask`. The assistant keeps the current version, completes unaffected work and asks you to decide. `skip` leaves conflicting copies alone without asking.

**Project limits apply first.** A skill that uses any project-only lesson stays in the library. Its receipt shows `local-only` for enabled clients. To use it in that project, check the content and copy the skill folder only to that project's `.agents/skills/` or `.claude/skills/`. One-off constraints cannot enter skills.

**Verify the saved settings.** Repeat the first chat message in section 2. With Codex alone enabled, `targets` should contain only `codex` with your chosen path. With defaults, `targets` is `{}`. A `null` value for `config` means no personal file was loaded. Look at `skipped` for the reasons an app was excluded.

### Will existing skills follow changes to my lessons?

**Checks run during reviews, library curation and explicit reassessment.** No background service is installed. Saving a config, editing notes or deleting a chat does not publish anything. v4.2 accepts older configurations. An omitted `auto_update` block uses the defaults above. To turn off automatic maintenance, add `"auto_update": {"enabled": false}` at the top level of your personal configuration.

| Option under `auto_update` | Default behavior when enabled |
| --- | --- |
| `enabled` | Check existing library skills for outdated dependencies and missing rules during a review or curation. Read-only checks and explicit manual reassessment remain possible when disabled. |
| `on_lesson_added` | Find candidates, including lessons for the same activity. The assistant selects relevant ones and excludes unrelated suggestions. |
| `on_lesson_modified` | Rebuild the skills referencing a lesson after its revision is approved. |
| `on_lesson_retired` | Drop withdrawn dependencies. A skill without usable rules displays a pause notice. |
| `on_lesson_merged` | Follow the source links of a consolidation and let the assistant evaluate replacement rules. |
| `sync_installed_skills` | Update recognized copies on enabled clients. Turn it off to keep installed copies unchanged. |
| `protect_manual_changes` | Skip edited or unknown client copies during maintenance. Even with this off, overwriting one requires individual approval in ask mode. |

**Which switches control installation and updates?** A platform write still requires `auto_install`, its `install_targets` switch and its explicit `skill_paths` value. Updating existing copies also requires automatic updates and sync. Enable Codex alone to leave Claude Code untouched. The library can update even with both clients off. Disabled targets, edited copies and other computers may retain old rules. Check the results. To install a missing copy of an older skill, ask for it by name.

### Three messages for upgrading an existing skill

```text
$distill-project-lessons Reassess all generated skills using only the current library. Preview missing, changed, retired and uncertain requirements. Do not write files or collect chats.
```

```text
$distill-project-lessons Update format-exam-booklets using applicable requirements for printable self-test papers. Keep the command name. Update the library only. Skip client installation and sync.
```

```text
$distill-project-lessons Sync format-exam-booklets to both configured clients. Install this skill if missing. Preserve manual edits. Report the versions and backups.
```

In Claude Code, start the message with `/distill-project-lessons`. Original projects and transcripts are optional. Generated client copies carry only `SKILL.md`. Keep IDs, decisions and backups in the private library.

## 5　Know which files affect future work

Generated filenames and some report labels are in Chinese. This guide shows the exact names so you can find them even when your assistant writes the content in English.

```text
library/
├── 索引.md
├── 当前可用经验.md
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
└── backups/
```

| Location | What it contains | What changes do |
| --- | --- | --- |
| Installed `distill-project-lessons/` | The review tool. `SKILL.md` gives instructions, `scripts/` handles files, and `references/` holds guides. | Preserve your personal config when updating. Edit `config.json` for preferences. |
| `当前可用经验.md` | Start here. Up to five points and one prompt per activity, with project limits marked. | Refreshed after a successful v4.2 archive or an approved library update. Other valid items remain in the full lists. |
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

### Did my lessons disappear after a directory change?

`MIGRATION_NEEDED` means another location contains earlier data and the selected directory has a missing or empty registry. `counts` includes historical entries. Use list for current totals. `LIBRARY_SWITCH` means both locations contain data. Neither notice automatically copies, deletes or merges anything. Compare two populated libraries before making changes.

1. Check `library.dir` and `library.state`. Run `node scripts/library.mjs doctor --previous-library "D:/Private/Old-Library"` to name the old directory even without a saved location.
2. Stop active writers. Back up the old config and entire library. Copy the contents into a private, empty destination, including `registry.json`, `projects`, `skills`, `backups` and every generated view. Keep the registry directly under `output_dir`.
3. Verify file counts and contents. Update `output_dir` in the active config. Check counts, skill versions and sources with doctor, list and inspect. Old receipts retain historical paths. After verification, archive the previous library or redundant tool copies outside the client's search locations.
4. If an old skill needs to be installed, use the request in section 4, then verify the installed file and the client's list.

With defaults or a config beside the tool, a successful submission records the last library in `.last-library.local.json` beside the tool. Checks use that hint, the default library and any explicitly supplied previous path. External configs leave this record untouched. Diagnostics never create the record. An earlier path may be unknown after a reinstall or before the first write. Keep settings, the location record and library contents private.

### Do I need a combined review?

A single review still combines evidence from related chats. **Use one current list by activity.** There is no need for an extra combined report or periodic rescans of old projects. Historical snapshots can contain withdrawn advice. Upgrading leaves existing libraries and files untouched.

- The read-only `digest` prioritizes transferable rules, then the number of distinct projects supporting the current revision. It shows up to five lessons and favors a portable prompt covering more of them.
- The assistant previews changes with `curate-plan`. After approval, `curate-apply` checks the version, backs up the existing registry and generated pages to `backups/curation-…/` and refreshes the index and views. Changes to the library require a fresh preview. Historical snapshots stay in place. Section 4 describes which generated skills and client copies are updated.
- Back up the entire library, including `registry.json` and `skills/`. Deleting a chat leaves previously archived quotes in the private library.

## 6　Reuse a lesson in a new project

### Find a preference or prompt

```text
$distill-project-lessons Search the library for my report-writing preferences and prompts. Separate reusable material from project-only requirements. Do not collect history or write files.
```

There are five scopes in v4. They cover personal defaults, task types, domains, technology stacks and individual projects. **One-off requirements are project constraints** marked for their original task only. “Use my wording in future reports” can apply across reports. “Keep this one to three paragraphs” stays out of lasting prompts. The assistant should use examples before inferring specific style preferences.

Two games may share verified state-testing practices while C memory rules and Java framework-specific UI guidance stay separate. A rule against spending gems belongs to its project. A request to consult community forums can transfer if you make it general or several independent projects support that interpretation.

### Choose how to reuse the results

Suppose an order export once included only the current page. You corrected it to include all filtered results.

- **For a one-off prompt**, check `当前可用经验.md` or `精华提示词库.md` for the current wording. Replace variables and paste a relevant passage into a new chat. For example, “Export every filtered record this user may access across all pages. Test with more than one page and check each ID for missing or duplicate records.” No project files need to move.
- **For context**, compare the historical `share/经验手册.md` with current requirements. If the next task only exports checked rows, the all-pages rule would be wrong. When adding a handbook to a project, ask the assistant to read it explicitly.
- **For frequent use**, if the review actually generated and installed `verify-table-export`, invoke `$verify-table-export` or `/verify-table-export` in the next project. With automatic installation off, you can review and copy the current library version of `SKILL.md` into your client's `skills/verify-table-export/` folder.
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
| The review skill is missing | Check the loaded root, folder layout, filename, enabled status and client refresh in section 1. |
| Settings seem unchanged | Check the active installation, external config override, and accidental config.json.txt. You may have edited a different copy. |
| Sessions are missing | Check `compressed`, `unsupportedZstd` and `unreadable` for discovered compressed files, missing decompression support and read errors. Retry with Node.js 24 LTS if needed. Include the previous root if the project moved. Cloud-only, deleted, damaged or differently rooted sessions may be unavailable. |
| The handbook exists but there is no new skill | A one-off or unverified lesson may only warrant a written note. |
| The report exists but no client skill appears | Check the receipt, both switches, path and write access. Staging and preview alone do not install anything. |
| You want to upgrade the tool from GitHub | Back up the active copy and personal config. Update the installed tool files, retain your config.json and verify settings again. Downloading a release alone does not update an installation. |

**Optional read-only check.** Open a terminal in the folder containing `SKILL.md`. These commands show settings and search the library without reviewing or installing anything.

```sh
node scripts/library.mjs doctor
node scripts/library.mjs list
node scripts/library.mjs search --query "report"
```

The technical sequence is `collect → split → render → plan → apply`. The first four stages collect, split, stage and preview. The last stage archives results and installs skills when configured. Run `node tests/review.mjs`, `node tests/library.mjs` and `node tests/knowledge.mjs` to test with synthetic data and temporary folders. The [collection notes](collection.md), [merging rules](knowledge.md) and [output schema](delivery.md) are in Chinese.

**Privacy.** Scripts process local files. The assistant running the review still receives selected material. Keep personal settings, raw conversations, local files, backups, and temporary data private. Inspect share files for sensitive details before sharing them. Publishing here writes to the local library and enabled directories. It does not push to GitHub.

## 8 Design and implementation

**How can two projects keep separate histories and share a useful prompt?** The review makes two decisions. First it assigns each turn to a project so you can trace the evidence. Then it decides how broadly each lesson applies. Two projects can reuse the same advice and still keep their own exceptions.

The reports, games and clan workbench below are fictional examples of how v4 works. The names are illustrative. The assistant and scripts handle the fields in the tables for you.

### 8.1 Does a lesson have to be a step in a workflow?

“Keep more of my wording in future reports and make them sound less like AI” already expresses a preference. You can keep it on its own or combine it with other requirements.

| What gets saved | Report-writing example | How to reuse it |
| --- | --- | --- |
| Lesson L | Preserve the author's voice when writing reports. | Lab reports and course reports can both refer to this rule. |
| Prompt P | Edit the report using my template and writing sample. Keep my wording. Flag missing experiment notes instead of inventing events. | Paste it into a new chat together with the template, sample and notes. |
| Skill S | `write-personal-report` applies selected writing conventions when drafting or revising a personal report. | Install it and invoke it for relevant work. A few style instructions can be enough. |

Prompts and skills both link directly to lessons. Two skills can reference the same writing preference. Editing the exported prompt alone will leave both skills unchanged. You can keep a prompt even if no skill is worth installing. Internally, v4 groups skills into preferences, constraints, prompts and workflows. An ordered procedure makes sense when the order matters.

**What does “less like AI” mean?** The assistant can look at writing you approved, your edits and your feedback. If that phrase is the only evidence, it should preserve the request without inventing a personal ban on lists or summaries. A direct request can establish a preference. Claims about technical results need evidence of the outcome.

### 8.2 What if one project spans several chats and one chat switches projects?

Imagine a `Games` workspace with a C Snake project and a Java 2048 project. A review starting at the workspace root might group six sessions like this.

| Session | Evidence | Result |
| --- | --- | --- |
| A and B | Both start in `snake/` and cover the same work. | Combine both in the Snake review. |
| C | Starts in `tiles/`. | Include it in the 2048 review. |
| D and E | Both start in the parent directory. D edits files under `snake/` and E under `tiles/`. | Use the relevant turn's edit path to identify each project. |
| First two turns of F | The first names snake and the next switches to tiles. | Split F into two segments, one per project. |
| Later turns of F | “Check boundaries in both projects” or “change it again.” | Explicitly share the first after review. Keep the second pending if context does not resolve it. |

One invocation can handle multiple projects. The assistant compares activities and final decisions across projects first. It then finishes extraction, comparison and archiving for one project before processing the next, so later projects see earlier lessons. Session F appears in both reviews. Adding their session counts can therefore exceed the number of distinct sessions.

1. **Select sessions.** `history.mjs` filters local logs by starting directory, joins parts of the same session and links forks through `family`. It also checks working directories during collection. Starting with only `snake/` can miss D and F, which began in the parent. Use the workspace option in section 2 to include them.
2. **Suggest a project for each turn.** `routing.mjs` uses directories, build markers, structured edits, some tool working directories and project names or aliases in the message. A single candidate becomes the suggestion. Conflicting candidates, or no match among known subprojects, produce `pending`. With no detected subprojects, `main` is the default and the assistant still checks the actual goal.
3. **Review assignments.** The assistant can override individual turn references (`ref`) in `decisions.json`. `split.mjs` groups consecutive turns with the same destination within a chat, then gathers all turns for each project. It cannot split sentences inside one turn. Hold an inseparable mixture of unrelated requests for review. Files named `batch-*.jsonl` simply divide the reading into manageable chunks.
4. **Choose the archive.** For a discovered single-folder project, the physical path determines the project key. Reviewing that folder directly or through its parent can reach the same archive. A user-defined map uses the workspace path and project id, so several directories can form one project. Changing the map does not move old records.

### 8.3 Will both games become one skill? Where do one-off requests go?

**Decide rule by rule.** These examples assume the evidence supports the requirement or method. There is no fixed number of skills for two games.

| Scope | Possible lesson | Where it belongs |
| --- | --- | --- |
| Personal `personal` | “Answer me in Chinese by default.” | Across tasks when the user explicitly wants that default. |
| Task type `task` | “Keep my voice in lab reports.” | Similar reports. Ordinary coding tasks need no such instruction. |
| Domain `domain` | Separate changes to game state from drawing the display so state changes can be tested independently. | Both games may share this rule, possibly through `test-game-state`. |
| Technology `stack` | C memory bounds and Java Swing UI-thread requirements. | Keep them separate. The Swing rule applies only where Swing is used. |
| Project `project` | Collision behavior for one game and tile-merging rules for the other. | Keep each with its own project, even when the testing method transfers. |

**A clan workbench example.** “Never spend gems” is a standing constraint for that project. Any generated skill that uses it stays in the local library during automatic installation. If you also ask for community feedback and open-source implementations to be checked across all development work, those two practices can form a reusable research skill. Check whether the restriction depends on the specific resources or permissions involved.

**One-off requirements are project constraints.** “Keep this report to three paragraphs” uses `scope=project` and `once=true`. The flag records how long the rule applies. The requirement stays in the project record and cannot enter a skill. A prompt linked to it stays in the private review. To keep a lasting writing preference, separate it from this length limit and link the reusable prompt only to the lasting preference.

**Can two subjects share exam preparation rules?** A subject identifies the source. The deliverable determines when to reuse a rule. For two subjects with printable self-test booklets, use the same `review.activity` label and `task` scope for applicable practices. A diagram check requested for just one subject can help the next subject if it has diagrams. An archival facsimile has a different goal.

| What to verify | Where it applies |
| --- | --- |
| Put all papers first, free of answers. Put solutions after the papers. | Self-test collections |
| Give each major question a page with working space. | Self-test collections |
| Match fonts, sizes, headers, titles and name and date fields. | When a sample is available |
| Supply missing steps without copying questions. Check numbering, formulas, matrices, choices and diagram subscripts. | When the corresponding material exists |
| Separate years searched from years obtained. Distinguish originals from recalled papers. | Source collection |

A one-time range of years stays with that project. If the user drops a fixed answer and solution order and a restriction on printed corrections, remove both defaults. Avoid inferring an opposite preference. Keep compatible requirements such as supplying the missing steps even if they appeared in the same sentence.

### 8.4 If I repeat myself five times, is that five lessons or five successes?

Collection filters recognizable duplicates and some fork replays. During review the assistant checks whether several corrections express a single rule. “Don't spend gems” and “never use gems under any circumstances” can support the same project constraint. New evidence can reinforce the existing entry.

- `sources` counts distinct source events. An explicitly shared turn keeps the same event identifier.
- `projects` counts distinct projects associated with a lesson. `verifiedProjects` counts projects with user confirmation, a passed check or visible output for the current revision.
- An explicit requirement can establish a preference or constraint. An assistant's claim, user silence or a successful command exit alone cannot prove that a feature worked. Neither the source count nor the project count measures independent successes.

**What keeps an old decision from returning?** The assistant checks your current correction, later messages, applicability and evidence. The script lists potential changes as `decisionRefs`. Each needs a decision of withdrawn, replaced, unclear, confirmed or unrelated before rendering. The first three exclude the affected old candidates and prompts that depend on them from shared results. Existing entries require a separate library preview. The program checks retired IDs, affected prompts and registered withdrawal phrases for that activity. Paraphrases, implied changes and conflicting branches still require judgment. Unresolved evidence stays private.

**Can a task have more than five lessons?** Yes. A draft with more than five primary lessons or two prompts needs an explanation. Combine checks that can be performed together. One-off details, failed attempts and withdrawn proposals belong in the local record. The historical count, active count and number displayed can differ.

### 8.5 Who names a skill? Does a different English name create a duplicate?

The reviewing model proposes a command name, display name, purpose, trigger conditions, tags and aliases based on the task. It can work directly from a Chinese request without a word-for-word translation or a manually maintained registry. The script checks for 1 to 64 lowercase English letters, digits and single hyphens, excluding reserved names.

**How IDs start.** The script prefixes the first 16 hexadecimal characters of a SHA-256 digest with the entry type.

| ID | Inputs at creation | What happens on reuse |
| --- | --- | --- |
| Lesson L | Scope, normalized context, project key when applicable, source event for a one-off requirement, and normalized rule. | Equivalent wording can be saved as a variant. An approved revision keeps the L ID and advances its revision. |
| Prompt P | Project key when applicable, usage condition, prompt text and exception. | Changing only the title does not create a new P. An equivalent prompt may explicitly reuse an existing P when its current lesson links match. |
| Skill S | The initial canonical English command name. | Matching an existing skill keeps its S ID and command name. A proposed new name can become an alias. |

Suppose the library already contains `write-personal-report` and another project suggests `polish-lab-report`. Within the same project restriction, the script looks for overlap among names, display names and aliases, identical normalized bodies, or a match on both purpose and trigger conditions. If they represent the same skill, the assistant can identify it by the existing S ID. You still invoke `write-personal-report`.

An identical name with a different purpose and body needs review. If one skill checks formatting and another revises tone, give them separate names and explain the difference. Resolve ambiguous matches before merging. Renaming a folder by hand can break version tracking.

### 8.6 How does the tool compare wording and avoid merging opposite rules?

The scripts search local text and the reviewing assistant judges meaning. The scripts normalize character forms, case and some spacing, stripping certain list markers and terminal punctuation. Within the same applicability boundary, a normalized rule or a recorded variant can be reused directly.

These are actual v4 `score()` results, rounded to two decimals. The score uses the exact Chinese strings below. Assume each pair initially appears to apply to the same situation.

| First wording | Second wording | Score | How to decide |
| --- | --- | --- | --- |
| 报告中保留本人的原话。 | 报告中保留本人的原话！ | 1.00 | Both ask to keep the author's wording. Only the final punctuation changed. Normalization makes them identical. |
| 报告限 3000 字 | 报告限 5000 字 | 0.75 | The limits are 3000 and 5000 characters. Check whether these are two courses or a change to one course. |
| 别花宝石 | 任何情况下都不要消耗宝石 | 0.14 | “Don't spend gems” and “never spend gems under any circumstances” share little wording. If both ban all gem spending in the same project, keep the evidence together. |

The last example shows why text search can miss a paraphrase. Try a shared keyword such as “宝石” (gems) and check the original requests. When saving lesson variants, the script also checks digits and some negative phrases. It may recognize only one way of expressing a prohibition. Preserve both quotations and reuse the canonical rule only after verifying it. Never drop a restriction to pass validation. Spelled-out numbers, implicit exceptions and translations still need review.

- `sameAs` reuses an equivalent entry. `distinct` explains why two entries should stay separate.
- `conflict` holds an unresolved contradiction out of the old rule. `revise` proposes a real change to the old rule for preview and approval.
- **How the score works.** The script builds sets of adjacent Chinese character pairs and runs of other letters or numbers. The score is twice the number of shared tokens divided by the sum of the two set sizes. Search takes the best field score, giving 1 for a field containing the full query, and lists up to 20 results per category. Within matching boundaries, new lessons trigger a near-match check at 0.72 or above. For new skills the check triggers above 0.62 for purpose or above 0.75 for body text. A threshold signals review. It never authorizes a merge or estimates the chance of success.

### 8.7 Does the registry change how Codex or Claude Code recognizes a skill?

`registry.json` keeps the local relationships between lessons, prompts and skills. On load, the tool checks managed versions against each skill's `state.json` and `SKILL.md`. The generated skill installed in a client contains a stand-alone `SKILL.md`. Here is a simplified example.

```markdown
---
name: write-personal-report
description: Use the supplied template and writing sample when drafting or editing personal reports.
---

- Report writing · Keep the author's voice and flag missing experiment notes.
```

Place the file in `write-personal-report/`. Internal IDs, aliases, conversation records and the registry stay private. Check for sensitive material before sharing. The recipient still supplies their template and sample. The review tool itself uses scripts, so install its complete directory.

A client can list a skill and still miss it during automatic selection. Invoke `$write-personal-report` in Codex or `/write-personal-report` in Claude Code when it matters. See the [Agent Skills specification](https://agentskills.io/specification), [Codex guide](https://learn.chatgpt.com/docs/build-skills) and [Claude Code guide](https://code.claude.com/docs/en/skills). Examples of missed selection appear in the [Codex community report](https://github.com/openai/codex/issues/67374) and [Claude Code community report](https://github.com/anthropics/claude-code/issues/21947).

### 8.8 What if I change a preference used by two skills?

Suppose a lab-report skill and a course-report skill both use “keep the first person.” Later you want impersonal prose in lab reports. Check the scope first. If the change is limited to lab reports, record that condition and adjust only the lab skill's links. If both kinds of report should change, revise the shared lesson.

1. The assistant drafts against the current registry. The scripts verify references, applicability and revisions. `plan` shows the old and new rules, affected skills and client differences.
2. Approved lesson revisions update managed dependencies according to the configuration. An explicitly proposed full replacement needs separate approval. Project-scoped skills only update inside the library. Rework prompts that reference outdated rules.
3. `apply` verifies the plan, archives the review and backs up replacements. `staleSkills` and `stalePrompts` flag changed lesson dependencies. `syncStatus` compares a client copy with the library file. Even a `synced` file can still rely on an outdated lesson.

**Why are there five exam lessons but only three in the old skill?**

Suppose `format-exam-booklets` already uses paper order, pagination and sample layout. Two more rules cover original sources and checking diagrams and solutions. The first three still apply, so checking their IDs alone misses both additions. The tool now checks two things.

1. **Validity.** Compare linked IDs and revisions for edits, merges and withdrawals. Refresh approved revisions and remove withdrawn dependencies. If none survive, keep the folder and replace the instructions with a pause notice. Check the introduction and active rules before resuming.
2. **Coverage.** Find candidates through prior links, activities, tags, context and merge sources. The assistant can add source and proofing checks while leaving topic frequency analysis to a different task. Exclusions are versioned. Older skills can inherit an activity from existing dependencies. A legacy skill with no identity needs a review of its original text before binding.

The assistant previews with `update-plan` and submits the same plan with `update-apply`. Changes to the plan, library or target files invalidate the preview. This example moves from 1.0 to 1.1. A second pass with the same content leaves the version unchanged. Reviews and curation run the same checks. Scripts surface new candidates. The assistant decides what belongs in the skill.

**Read the result.** `coverage.unreviewed` lists candidates, `staleSkills` identifies outdated or suspended skills and `syncStatus` compares actual copies. Unsynced client files may still be active. Check `backups/update-…/` or the publication receipt for backup paths. Keep the library file and matching state together when recovering.

**Ask the assistant to explain a particular decision.**

```text
$distill-project-lessons Inspect the library for report-writing lessons in read-only mode. Show the rules, scope, evidence and linked skills. Explain which variants were combined, kept separate or left in conflict. Distinguish recorded reasons from your inferences. Do not collect history, edit files or install anything.
```

**Follow the implementation.** See [diagnostics.mjs](../scripts/diagnostics.mjs), [diagnostic instructions](diagnostics.md) and [diagnostic tests](../tests/diagnostics.mjs). See [maintenance instructions](updates.md), [reconcile.mjs](../scripts/reconcile.mjs) and [sync tests](../tests/reconcile.mjs) for reassessment. For decisions and library maintenance see the [review schema](review.md), [review.mjs](../scripts/review.mjs) and [regression tests](../tests/review.mjs). See [history.mjs](../scripts/history.mjs), [routing.mjs](../scripts/routing.mjs) and [split.mjs](../scripts/split.mjs) for session selection and grouping. [catalog.mjs](../scripts/catalog.mjs) handles identity and comparison. [render.mjs](../scripts/render.mjs) and [library.mjs](../scripts/library.mjs) handle export and publication. The [synthetic tests](../tests/knowledge.mjs) exercise the key behaviors.
