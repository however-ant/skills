# 项目复盘技能使用说明

在要复盘的项目里发一句话即可。即使过去没用过 OpenSpec 或 Spec Kit，也可以复盘。

```text
$distill-project-lessons 复盘这个项目，找出我反复纠正的地方，给出下次开场就能用的提示词，并把成熟流程合并进经验库。
```

首次使用无需配置。每次复盘会归档，自动安装默认关闭。需要 Node.js 18.18 或更新版本，脚本只使用标准库。语义分析由调用技能的 AI 完成。

## 先找到真正生效的配置

在**当前调用的** `distill-project-lessons` 文件夹里找 `config.json`，它与 `SKILL.md` 同级。缺失时，将 `config.example.json` 复制为 `config.json` 再编辑。仓库仅分发空模板。个人配置不应提交。

本机已通过 Codex 全局副本调用时，改全局副本旁的配置。编辑桌面源码副本不会自动更新该配置。也可以在复盘请求中指定自己的外部 JSON 文件，便于几个工具共用。指定的外部文件只对本次运行生效。

## 唯一需要手填的是你要使用的路径

下面是默认值。空的 `output_dir` 表示使用个人经验库。两个 `skill_paths` 字段始终留给使用者自己填写，程序不会搜索或猜测它们。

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

| 你的目标 | auto_install | install_targets.codex | install_targets.claude |
| --- | --- | --- | --- |
| 只归档，不安装 | false | false | false |
| 只安装到 Codex | true | true | false |
| 只安装到 Claude Code | true | false | true |
| 两边都安装 | true | true | true |

**每个启用的平台还要填写对应的技能父目录。** 填到 `skills` 这一层即可，不要填到某个技能或 SKILL.md。目录不存在时，完成预览并发布后才会创建。禁用的平台不会读取或更新。关掉自动安装不会删除已经安装的版本。

### 去哪里确认自己的目录

| 工具 | 可以手动检查的位置 | 安装后怎样调用 |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | 官方用户目录 `~/.agents/skills`。部分安装环境使用 `~/.codex/skills`，自定义 CODEX_HOME 时以实际生效目录为准。选择一个已确认的目录即可。 | `$技能名` |
| [Claude Code](https://code.claude.com/docs/en/skills) | 个人目录通常为 `~/.claude/skills`，使用自定义配置时以自己的实际路径为准。 | `/技能名` |

表中 `~` 代表用户主目录，仅便于阅读。**配置必须填写完整绝对路径**，不展开 `~`、环境变量或占位符。Windows 可从文件资源管理器复制地址，把反斜杠换成正斜杠，例如 `C:/Users/你的用户名/.claude/skills`。若使用反斜杠，在 JSON 中写成双反斜杠。不要直接照抄示例中的用户名。个人目录与经验库必须分开，避免同一技能在两个 Codex 位置重复出现。

### 一个具体设置例子

如果只希望安装到 Codex，先把 `auto_install` 和 `install_targets.codex` 都改为 `true`，保持 `install_targets.claude` 为 `false`。再把已经核实的绝对路径填到 `skill_paths.codex`。保存后输入：

```text
$distill-project-lessons 只检查当前配置，告诉我经验库位置、已启用的目标和缺少的路径。不要复盘或安装。
```

启用但未填写路径、相对路径、路径重叠、目录联接或符号链接会被跳过并说明原因。总开关和平台开关均为布尔值，不要加引号。配置文件语法错误会中止运行，请对照模板修正。

## 复盘后打开什么

默认经验库位于用户主目录下的 `.distill-project-lessons/library`。可将 `output_dir` 改为自选的私人绝对路径，例如 `D:/AI经验库`。更改目录只影响以后的读写，不会自动搬走旧资料。不要把经验库放进公开仓库或自动同步的共享目录。

```text
经验库/
├── 索引.md
├── projects/
│   └── 项目名-路径标识/每次复盘的时间与编号/
│       ├── local/     关键原话、证据位置、项目复盘、发布记录
│       └── share/     经验手册、可复制的提示词、可选技能草稿
├── skills/
│   └── 技能名/        当前版本的 SKILL.md 和版本记录 state.json
└── backups/
    └── 更新批次/技能名/来源/     旧版 SKILL.md，库版本另有 state.json
```

- **想马上用**，打开 `索引.md` 找项目，复制 `share/给其他AI的提示词.md` 中适合的段落，替换变量，提供必要材料。普通网页聊天也可以用。
- **想长期用**，启用某个平台后，只有本次生成且通过审查的技能会同步，之后可在该平台的其他项目里调用。不会批量安装旧库中的无关技能。未启用安装时，也可只复制 `share/技能名/`。冲突未决时，share 中的候选可能尚未合入库，以发布记录为准。
- **想核对证据**，看 `local/项目复盘.md` 和 `local/关键原话.md`。local、采集临时目录、备份与配置都应留在本机。脚本会遮盖部分常见敏感信息，分享前仍需检查。
- 在 Claude 网页版只用分享文档即可。本地 Claude Code 技能文件夹不会自动同步到网页。

## 多项目复用与更新

`generate_multiple_skills` 默认开启。一次复盘可生成零个、一个或多个技能。关闭后助手只选择最有用的一项，其余经验保留为文字。

第一次入库记为 1.0。同义建议先由助手筛选，脚本再排除重复文本。新增经验基于旧版逐条追加，产生 1.1、1.2 等版本。新内容与旧版一致时不增加版本。每次实际替换前先备份旧文件。已安装的受管旧版可自动同步，个人手改过的版本会独立报告冲突。

`on_conflict` 可选 `ask` 或 `skip`。前者保留原版并说明差异，等你明确同意后再替换。后者直接跳过冲突。两者都会尽量先完成文档归档与没有冲突的任务。手动改动了库内受管文件而与版本记录不符时，程序停止该次发布以保护原件。要恢复旧版，请先核对发布记录中的备份路径，库文件需与同一批次的 state.json 一起恢复。只恢复某个平台时只处理它的 SKILL.md。

## 其他常见请求

```text
$distill-project-lessons 复盘当前仓库，只归档，不要安装。
$distill-project-lessons 只复盘这个子目录，不扩大到整个仓库。
$distill-project-lessons 项目以前在 D:/archive/demo-v1，请把旧目录的同项目会话也算进去。
$distill-project-lessons 只查看经验库里已有的模型训练流程及其版本。
```

默认检查本机 Codex 会话及归档。想把 Claude Code 历史也纳入复盘时需明确说明。历史记录来源与技能安装目标是两个独立设置。跨目录启动、仅云端保留、已经删除或损坏的记录可能缺失。明细见 [采集说明](collection.md) 和 [导出说明](delivery.md)。

## 排查与预览

在技能文件夹内运行 `node scripts/library.mjs list` 可核对生效配置、经验库与启用目标。它不会写入文件。需要审查具体流程时运行 `node scripts/library.mjs inspect --name 技能名`。渲染后先执行 `node scripts/library.mjs plan --from "结果目录"` 查看差异，实际归档和安装由助手在核对后执行。只运行采集或渲染命令不会触发全局安装。

## 检查同步结果

`list` 的 installed 表示目标目录中存在文件。syncStatus 中 synced 表示内容与库内一致，older-version 是已知旧版，modified-or-unmanaged 代表存在本地修改或外部副本，unmanaged 尚未归入库，not-installed 没有安装。不要仅凭同名文件判断已经同步。

在技能目录执行 `node tests/library.mjs` 可运行隔离测试。测试使用虚构记录和系统临时目录，未连接真实用户配置和项目。
