# Distill Project Lessons · 项目复盘

[中文新手手册](references/usage.md)　|　[English guide](references/usage.en.md)　|　[config.example.json](config.example.json)

[设计与实现 · 八个常见问题](references/usage.md#8-设计与实现)　|　[Design and implementation · Eight questions](references/usage.en.md#8-design-and-implementation)

v4.3 按实际项目拆分混合对话，合并多次会话，优先提炼个人偏好、项目约束和精华提示词。第一次使用可以保留全部默认值。**默认归档，自动安装关闭。**

v4.3 groups sessions by project, splits mixed conversations, and distills personal preferences, scoped constraints, prompts and optional skills. **Archiving is on by default. Automatic installation is off.** You can run your first review without creating a config file.

## 从 GitHub 开始 · Start from GitHub

1. 建议安装 [Node.js 24 LTS](https://nodejs.org/en/download)，解压仓库，找到含 `SKILL.md`、`scripts` 和 `references` 的 `distill-project-lessons` 文件夹。  
   Use Node.js 24 LTS for compressed logs, extract the repository, and find the complete `distill-project-lessons` folder containing `SKILL.md`, `scripts` and `references`.
2. 将整个文件夹复制到常用工具的技能目录。Windows Codex CLI 0.144.4 实测为 `~/.codex/skills/`，[Codex 文档](https://learn.chatgpt.com/docs/build-skills)列出 `~/.agents/skills/`。按第 1 节核对实际加载目录，每个平台只装一份。Claude Code 使用 `~/.claude/skills/`。  
   Copy the entire folder into one skills directory per app. On Windows we verified `~/.codex/skills/` with Codex CLI 0.144.4. Codex documents `~/.agents/skills/`. Check which root your client loads in section 1. Claude Code uses `~/.claude/skills/`.
3. 在要复盘的项目里打开新对话，选择对应的一行。下列是发给 AI 的消息。  
   Open a new chat in the project you want to review. Send the matching line to the assistant.

**Codex**

```text
$distill-project-lessons 复盘当前项目，只归档，不安装新技能。告诉我索引在哪里。
```

**Claude Code**

```text
/distill-project-lessons Review this project using its local Claude Code history. Archive the results without installing skills. Show me the index path.
```

## 配置检查 · Check settings

```text
$distill-project-lessons 只读检查实际配置、重复副本、安装目录和经验库迁移提醒。
/distill-project-lessons Check the active configuration, copies, installation paths and library switch warnings without writing files.
```

在技能文件夹执行 `node scripts/library.mjs doctor` 也可以。先核对实际入口，再改它旁边的 `config.json`。修改 `output_dir` 不会搬迁历史库。详见手册第 3、5 节。

You can also run `node scripts/library.mjs doctor` from the skill folder. Check the active entry before editing its `config.json`. Changing `output_dir` leaves the original library in place. See sections 3 and 5.

## 复用已有经验 · Reuse lessons

打开 `当前可用经验.md`，每个任务最多展示 5 条要点和 1 段提示词。助手先核对最终决定，按用途跨项目提炼。旧项目或会话已删除时，仍可直接查询和整理经验库。停用旧规则前先预览，确认后备份再更新。无需另做合并复盘。

Open `当前可用经验.md` for up to five points and one prompt per activity. Compare final decisions across projects. The library can be searched and curated without the original projects or chats. Preview retirements first. Approved changes are backed up before writing.

```text
$distill-project-lessons 只查询个人写作偏好和报告提示词，不采集、不安装。
/distill-project-lessons Search for my writing preferences and report prompts without collecting or installing anything.
```

临时要求归入项目约束并标为仅限本次。注册表自动维护 ID、别名、范围和关联。项目专属技能不会全局安装。  
One-off requirements stay within the original project and task. A private registry tracks IDs, aliases, scope and dependencies. Project-specific skills stay out of global installations.

## 更新旧技能 · Maintain existing skills

利用现有库检查遗漏，按修订和撤回更新受管内容。默认开启本地维护，平台安装默认关闭。不会后台运行，配置方法见中英文手册第 4 节，升级示例见第 8.8 节。

Check for missing rules, revisions and retirements using the existing library. Local maintenance is on by default. Client installation is off. Checks run on invocation. See sections 4 and 8.8 of either guide.

```text
$distill-project-lessons 只用现有经验库重新评估旧技能，更新适用规则，按配置同步已安装副本，保留手改内容。
/distill-project-lessons Reassess existing skills from the library. Update applicable rules and sync configured copies while preserving manual edits.
```

## 文件放在哪里 · Where the files live

| 文件或位置 · File or location | 作用 · Purpose |
| --- | --- |
| `SKILL.md` | 复盘工具的入口 · Instructions for the assistant |
| `config.example.json` | 随包模板，保留原样 · Shipped template, keep it intact |
| `config.json` | 可选的个人配置，放在生效副本的 `SKILL.md` 旁边 · Optional personal settings beside the active `SKILL.md` |
| `~/.distill-project-lessons/library/索引.md` | 首次成功归档后的默认入口 · Default index after the first successful archive |

**要跨工具使用结果？** 从当前清单或提示词库复制有效内容，旧快照仅供追溯。个人配置、`local/`、备份和临时材料应留在本机。启用自动安装前，请在[中文手册](references/usage.md)中核对目标路径。

**Using the results in another assistant?** Copy a reviewed prompt from the current list. Old snapshots may contain withdrawn advice. Keep your configuration, `local/`, backups, and staging files private. See the [English guide](references/usage.en.md) for manual paths, updates, and recovery.
