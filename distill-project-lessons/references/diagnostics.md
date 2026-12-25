# 安装、配置与经验库切换检查

诊断使用当前执行的技能副本。用户只问原因、预览或要求检查时，只运行只读命令，不复盘、不安装、不迁移、不修正配置。参数中的目录均由用户明确提供。脚本不自动选择安装位置。

```text
node "S/scripts/library.mjs" doctor
node "S/scripts/library.mjs" doctor --check-copy "候选技能文件夹" --previous-library "旧经验库"
node "S/scripts/library.mjs" doctor --config "另行指定的个人配置文件"
node "S/scripts/library.mjs" list
```

- 先看 activeEntry、configPath、source、library.dir、auto_install、install_targets、targets 与 skipped。若指定 --config，后续命令保持一致。默认在执行副本旁读 config.json。不能把模板、历史命令、其他副本或上一库记录当作授权。
- doctor 返回 2 表示配置或已启用目标有错误，先看 errors。出现 JSON 行列错误，注意 Windows 反斜杠，优先使用正斜杠。核对布尔开关、字段、路径层级、两端目录、符号链接、目录联接及写入权限。核实物理路径后才使用它。errors 之外还要检查 warnings。list 和发布命令通过 notices 提醒。不在错误目标上试写文件。
- 检查 copies 中标签。脚本只检查常见根目录、当前目录附近、环境变量指定的根、技能父目录直接子目录的文件头及显式 --check-copy。它不确定宿主是否启用这些副本。有宿主技能列表时对照实际加载路径。同名目录可能属于另一客户端。先看各自配置和差异。不推测哪一份更新，不自动删除或覆盖。
- MIGRATION_NEEDED 表示另有历史库而目标没有注册表，LIBRARY_SWITCH 表示发现两个库。默认库、当前安装副本的本地上次成功位置和用户给出的旧路径都可提供线索。外部 --config 不会写入位置记录。记录文件只是提示，未保存时请显式指定旧路径。
- 用户已要求迁移时，停止并发写入，检查旧库完整性、目标物理路径和隐私边界。先核实目标为空，备份旧配置和整个库，再完整复制包括 projects、skills、backups、registry.json 及视图。逐文件核对数量与摘要。两个不同的非空库不能直接覆盖。更新用户指定的生效配置并复跑 doctor、list、inspect。核对索引、规则条数、版本与引用，历史回执中的旧绝对路径按当时记录保留。
- 需要补装时仅对已授权的技能用 [升级流程](updates.md) 的 --install-missing 和 --name。核对目标文件摘要与宿主是否加载。仅在用户要求清理时把已确认的多余副本移到技能扫描范围外的私人备份位置。不要把私人库、配置、位置记录或备份纳入分享包、GitHub 或技能目录。
