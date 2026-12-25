# Distill Project Lessons · 项目复盘

[中文新手手册](references/usage.md)　|　[English guide](references/usage.en.md)　|　[config.example.json](config.example.json)

从同一项目的本地会话提炼提示词、解决办法和可选的新技能。第一次使用可以保留全部默认值。**默认归档，自动安装关闭。**

Turn local project conversations into reusable prompts, lessons, and optional skills. **Archiving is on by default. Automatic installation is off.** You can run your first review without creating a config file.

## 从 GitHub 开始 · Start from GitHub

1. 安装 [Node.js LTS](https://nodejs.org/en/download)，解压仓库，找到含 `SKILL.md`、`scripts` 和 `references` 的 `distill-project-lessons` 文件夹。  
   Install Node.js LTS, extract the repository, and find the complete `distill-project-lessons` folder containing `SKILL.md`, `scripts` and `references`.
2. 将整个文件夹复制到常用工具的技能目录。Codex 可用 `~/.agents/skills/`，Claude Code 可用 `~/.claude/skills/`。每个平台只装一份。  
   Copy the entire folder into one skills directory per app. Use `~/.agents/skills/` for Codex or `~/.claude/skills/` for Claude Code. Here `~` means your home folder.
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

## 文件放在哪里 · Where the files live

| 文件或位置 · File or location | 作用 · Purpose |
| --- | --- |
| `SKILL.md` | 复盘工具的入口 · Instructions for the assistant |
| `config.example.json` | 随包模板，保留原样 · Shipped template, keep it intact |
| `config.json` | 可选的个人配置，放在生效副本的 `SKILL.md` 旁边 · Optional personal settings beside the active `SKILL.md` |
| `~/.distill-project-lessons/library/索引.md` | 首次成功归档后的默认入口 · Default index after the first successful archive |

**要跨工具使用结果？** 从 `share/` 复制需要的提示词即可。个人配置、`local/`、备份和临时材料应留在本机。启用自动安装前，请在[中文手册](references/usage.md)中核对目标路径。

**Using the results in another assistant?** Copy a reviewed prompt from `share/`. Keep your configuration, `local/`, backups, and staging files private. See the [English guide](references/usage.en.md) for manual paths, updates, and recovery.
