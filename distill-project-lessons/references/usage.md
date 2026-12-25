# 项目复盘技能 · 从下载到第一次复用

[English](usage.en.md) · [技能首页](../README.md) · [配置模板](../config.example.json)

**第一次使用可以跳过配置。** 把复盘工具装好，打开一个过去用 AI 做过的项目，发送一条消息。成功归档后，从 `索引.md` 打开可复制的提示词。

请先分清两件事。**安装复盘工具**让你能调用 `distill-project-lessons`。**自动安装新技能**决定复盘总结出的流程是否也出现在其他项目的技能列表中。后一个功能默认关闭。

## 1　从 GitHub 下载并安装

**准备。** 使用能读取本地项目的 Codex 或 Claude Code。在终端或 Windows PowerShell 里运行下面一行。看到 v18.18.0 或更高版本即可。如果找不到命令，安装 [Node.js 的 LTS 版本](https://nodejs.org/en/download)，再重新打开工具。无需运行 npm install，也不要求原项目使用过任何规格工具。

```sh
node --version
```

1. 打开 [however-ant/skills](https://github.com/however-ant/skills)，点击 **Code → Download ZIP**。在电脑上解压。只下载本技能的压缩包时，直接解压即可。[GitHub 下载说明](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives)
2. 在解压后的 `skills-main` 里找到 `distill-project-lessons`。打开它应直接看到 `SKILL.md`、`config.example.json`、`scripts` 和 `references`。复制**整个 distill-project-lessons 文件夹**，其他技能可以留在原处。
3. 选择下表中的一个目标。Windows 用户按 `Win + R`，输入 `%USERPROFILE%` 后回车，在打开的主目录中依次进入相应文件夹，缺少时可新建。macOS 用户可在 Finder 用 `⌘⇧G` 输入表中路径。下表的 `~` 表示你的用户主目录。
4. 在目标的 `skills` 文件夹里粘贴。打开目标项目的新会话，输入 `$` 或 `/` 搜索技能名称。没有出现时，重启客户端并检查层级。

| 使用场景 | 放入整个文件夹的位置 | 在聊天框中调用 |
| --- | --- | --- |
| [Codex 个人技能](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/` | `$distill-project-lessons` |
| [Claude Code 个人技能](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `/distill-project-lessons` |
| 只给一个项目使用 | 该项目下的 `.agents/skills/` 或 `.claude/skills/`，按工具选择 | 同上 |

如果现有 Codex 已经从 `~/.codex/skills/` 加载了这份技能，沿用生效的位置即可。同一工具装两份可能出现两个同名条目。[社区报告](https://github.com/openai/codex/issues/44172)

**核对最终层级**。打开 `distill-project-lessons` 后就应该看见入口文件。把 `skills-main` 或两个同名文件夹嵌套进去都可能导致找不到技能。

```text
skills/
└── distill-project-lessons/
    ├── SKILL.md
    ├── config.example.json
    ├── scripts/
    └── references/
```

## 2　第一次运行，用默认值就够了

下面几段是发给 AI 的消息。先在你做过的项目中打开聊天。只想试一下配置检查时，可以直接用第一条，检查过程不会采集会话或安装技能。

**先检查实际位置**

```text
$distill-project-lessons 只检查当前配置。告诉我正在使用的 SKILL.md 完整路径、个人配置文件、经验库位置和启用的安装目标。不要复盘或写入。
```

**用 Codex 复盘**

```text
$distill-project-lessons 复盘当前项目，重点找出我反复纠正的要求。写出一条重做时能直接用的开场提示词，归档结果，不安装新技能。告诉我索引和提示词文件的完整路径。
```

**用 Claude Code 复盘**

```text
/distill-project-lessons 请复盘当前项目，并把这个项目的 Claude Code 本地历史会话纳入分析。只归档，不安装技能。告诉我结果在哪里。
```

默认查询本机 Codex 普通与归档记录。要合并 Claude Code 的会话，需要像上面那样明确说明。**会话来源、运行复盘的工具和新技能的安装目标分别设置**。把结果拿给 Claude 网页版使用，无须让工具读取 Claude 历史。

成功归档后，默认打开 `~/.distill-project-lessons/library/索引.md`。Windows 可把以下路径粘贴到文件资源管理器地址栏。

```text
%USERPROFILE%\.distill-project-lessons\library
```

如果只有成品、缺少可用历史，助手可能仅在聊天中给出标为待验证的建议，或直接输出 Markdown。这种情况下不会自动安装技能，也可能没有索引。

## 3　配置文件该改哪一份

| 问题 | 答案 |
| --- | --- |
| GitHub 下载包里只有 `config.example.json`，缺文件吗？ | 这是正常的。保留模板原样。没有个人配置时，工具采用默认值。 |
| 想改设置，第一步做什么？ | 找到上一步确认的 **正在生效的 SKILL.md**，在它旁边复制一份 `config.example.json`，将副本命名为 `config.json`。如果已存在，先备份再编辑。 |
| Windows 上怎么编辑？ | 在资源管理器中显示文件扩展名，用记事本或 VS Code 打开，保存为 UTF-8 纯文本。确认文件名没有多出 `.txt`，也没有覆盖模板。 |
| 下载目录、全局目录、项目目录各有一份，哪份生效？ | 以当前助手实际加载的技能目录为准。修改下载副本不会自动同步到已经安装的副本。 |
| 指定外部配置会怎样？ | 明确指定的外部 JSON 优先于本次调用的本地配置。缺省字段沿用模板默认值，不会和另一份个人配置叠加。指定不存在的文件会报错。 |
| 两个工具如何共用设置？ | 可以让每次调用都明确指定同一份外部文件，例如「本次使用 D:/Private/lessons.json」。也可各自维护配置。如果指向同一个 output_dir，就会使用同一经验库。 |
| 什么时候生效？ | 保存后再执行一次配置检查。脚本每次启动时重新读取配置。运行中的任务请先完成，避免中途切换目录。 |

**只改归档位置**时，下面就是一份完整、有效的个人配置。请先选择自己有权限写入的私人目录。

```json
{
  "output_dir": "D:/AI-Library"
}
```

**默认设置**与完整模板一致。布尔值用小写 `true` 或 `false`，不加引号。JSON 不支持注释和末尾多余的逗号。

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

## 4　选择新技能要安装到哪里

每个平台都需要同时满足三个条件。总开关开启、这个平台开启、使用者填写了有效的技能父目录。程序不会探测或自动补全安装路径。若本次明确说了「不要安装」，该次运行跳过两个平台，不改个人配置。

| 希望得到的结果 | auto_install | install_targets.codex | install_targets.claude | 手填 skill_paths |
| --- | --- | --- | --- | --- |
| 只归档 | false | false | false | 均留空 |
| 只给 Codex | true | true | false | codex |
| 只给 Claude Code | true | false | true | claude |
| 两个平台 | true | true | true | 分别填写两个目录 |

**示例，只有 Codex 自动安装。** 假设 Windows 用户名是 Alex，且 Codex 正从下方目录加载技能。使用前务必将路径换成自己的实际目录。若你的技能在 `.codex` 下，就按实际位置填写。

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

- `skill_paths` 填到 `skills` 这一层，末尾不要加 `distill-project-lessons` 或 `SKILL.md`。Claude Code 示例为 `C:/Users/Alex/.claude/skills`。macOS 示例为 `/Users/alex/.claude/skills`，Linux 示例为 `/home/alex/.claude/skills`。
- 必须手填完整绝对路径。JSON 里不能用 `~`、`%USERPROFILE%` 或变量占位。Windows 推荐正斜杠，反斜杠要写成 `\\`。即使填错位置，格式合法的目录也可能被创建，务必先检查。
- `output_dir` 留空使用默认私人库。经验库与两个安装目录要相互独立。路径中不要使用符号链接或目录联接。
- `generate_multiple_skills` 默认开启。一次可生成零个、一个或多个技能。关掉后最多生成一个，其他经验仍可写入手册。
- `on_conflict` 默认 `ask`。发现冲突时先保留原版，完成其余能处理的项目，再请你决定。`skip` 会跳过冲突，不询问、也不强制覆盖。

**改完后先检查。** 重发第 2 节的第一条消息。只开 Codex 时，期望 `targets` 中只有 `codex` 和刚填的目录。默认模式下 `targets` 为空对象 `{}`，说明不自动安装。若 `config` 为 `null`，表示没有使用个人配置。`skipped` 列出未启用或跳过的原因。

## 5　哪些文件会影响下一次任务

```text
library/
├── 索引.md
├── projects/
│   └── 项目名-路径标识/时间与编号/
│       ├── local/
│       └── share/
├── skills/技能名/
│   ├── SKILL.md
│   └── state.json
└── backups/更新批次/技能名/来源/
```

| 位置 | 用途 | 修改或移动的影响 |
| --- | --- | --- |
| 已安装的 `distill-project-lessons/` | 复盘工具本身。`SKILL.md` 是入口，`scripts/` 处理文件，`references/` 存放说明 | 升级工具时保留个人配置。编辑偏好只改 `config.json`。 |
| `索引.md` | 导航页，按项目列出复盘标题和当前技能版本 | 归档时重建。自己的补充笔记请另存。 |
| `projects/…/local/` | 项目复盘、关键原话、证据位置、发布清单和发布记录 | 私人材料。发布记录显示哪些目标成功、跳过、出错以及旧版备份位置。 |
| `projects/…/share/` | 本次生成的提示词、手册和可选技能候选 | 属于这次复盘的快照。修改它不会同步到经验库或平台。建议复制后编辑，避免破坏清单校验。 |
| `library/skills/技能名/` | 多个项目积累的当前版本和版本记录 | 不要直接编辑或单独移动受管文件。校验不符会阻止更新。 |
| `你填写的技能父目录/技能名/SKILL.md` | 该平台在其他项目里调用的技能副本 | 正常更新只复制该技能的 SKILL.md。手改过的版本可能产生冲突，不会自动回写经验库。 |
| `backups/` | 替换前的旧版本 | 恢复库版本时保持 SKILL.md 和同次的 state.json 成对。恢复平台副本只用对应平台的 SKILL.md。 |
| 系统临时目录下的 `project-lessons-…` | 索引、提取后的会话片段、分析草稿及暂存结果 | 属于私密中间材料。先确认归档成功、没有待处理冲突，再清理本次临时文件。 |

索引中的时间采用 UTC，名称相同、路径不同的项目会分开归档。换 `output_dir` 只改变以后访问的库，不会迁移旧资料。确实要搬迁时，先停下正在执行的复盘，备份并复制整个经验库，修改路径并验证索引和版本后再处理原件。

## 6　下一个项目怎么用

以订单导出为例。上个项目中，你纠正了「只导出当前页」的问题。

- **只想复用一句话。** 打开 `share/给其他AI的提示词.md`，选中需要的一段，换掉花括号变量后粘到新对话。比如「导出当前用户有权查看、符合筛选条件的全部记录，跨越分页。用超过一页的样例逐项检查遗漏和重复。」无需搬整个项目。
- **想查看适用边界。** 打开 `share/经验手册.md`。如果这次只导出勾选项，就不要照搬全部记录的规则。把手册放进项目时，明确告诉助手阅读它。
- **已经安装新技能。** 假设本次实际生成并安装了 `verify-table-export`，在其他项目用 `$verify-table-export` 或 `/verify-table-export` 即可。未自动安装时，也可以核对内容后将 `share/verify-table-export/` 整个文件夹复制到平台的技能父目录。
- **后来才打开自动安装。** 保存配置本身不会回填旧库。可以说「从经验库读取 verify-table-export，检查与已启用平台的差异，只同步这个技能，保留我手改的版本」。若需要手动复制，优先使用当前库版本的 SKILL.md，避免把未通过审核的候选装进去。

## 7　更新、备份和常见问题

首次入库版本为 1.0。追加有依据的新经验会产生 1.1、1.2 等版本。内容相同不加版本。程序在实际替换前保存旧版。库里的冲突会阻止该技能向下同步，单个平台的冲突只影响该平台。

**检查同步状态。** `installed` 只说明发现了同名文件。`syncStatus` 中，`synced` 表示一致，`older-version` 表示已知旧版，`modified-or-unmanaged` 表示本机有差异，`unmanaged` 表示库外版本，`not-installed` 表示该平台没有安装。关闭开关不会卸载已有技能。

| 现象 | 下一步 |
| --- | --- |
| 找不到复盘工具 | 检查目录层级、文件名和 Node.js。确认打开的是本地客户端，重新打开会话。 |
| 改完配置没有变化 | 检查当前加载路径、是否指定外部配置、是否保存成 config.json.txt。不要修改下载目录中的另一份。 |
| 找不到旧会话 | 指明实际项目根目录，迁过目录时补充旧路径。仅云端、已删除、在其他目录启动或损坏的记录可能缺失。 |
| 只有手册，没有新技能 | 合理结果。单次临时做法或缺少验证的经验可能只生成文字。 |
| 本地有报告，平台没安装 | 查发布记录、总开关、平台开关、绝对路径与写入权限。仅生成暂存结果或预览时不会安装。 |
| 想升级 GitHub 下载的工具 | 先备份生效目录和个人配置，下载新版后更新工具文件，保留自己的 config.json，再检查实际配置。下载新版不会自动替换安装副本。 |

**可选的只读检查。** 在含 `SKILL.md` 的目录打开终端，运行以下命令。它只显示当前设置和已有技能，不会复盘或安装。

```sh
node scripts/library.mjs list
```

技术流程为 `collect → render → plan → apply`。前三步采集、生成暂存文件和预览差异，最后一步才归档并按配置安装。`node tests/library.mjs` 使用虚构数据和临时目录进行隔离测试。详见[采集说明](collection.md)和[导出说明](delivery.md)。

**隐私提示。** 脚本只在本地处理文件，参与复盘的 AI 仍会读取筛选出的材料。不要上传个人配置、完整历史、local、备份或临时文件。分享 share 前检查是否残留私人信息。这里的「发布」指写入本机经验库和启用的目录，不会自动推送到 GitHub。
