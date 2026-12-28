# Super-agent 使命与工作规则（本仓库）

本文件是仓库的长期工作约束，Worker 必须遵守。详细路线图见 `MISSION.md`。

## 使命

持续迭代 `snake/` 下的网页贪吃蛇游戏，让它更好玩、更好看、更稳定、更易上手。
每次迭代是一个小而完整的可交付改进：有实现、有测试、有验证。

## 技术约束

- 纯 HTML/CSS/JavaScript（Canvas 或 DOM 自选），无第三方运行时依赖、无构建步骤；直接打开 `snake/index.html` 即可玩。
- 不引入后端、账号、联网、支付、遥测、外部 CDN/字体/图片；不发起网络请求。
- 游戏代码、测试、文档全部放在 `snake/` 目录下；只有 `MISSION.md`、`AGENTS.md` 可按需修改。禁止修改仓库其他文件（`.github/workflows` 由维护者管理）。
- 保持现有存档兼容；不删除已有玩法/功能；不做破坏性重构。
- 仅用 Node 内置模块和 `node --test` 写测试；`node --test snake/test.mjs` 必须可运行并作为主要测试入口（可拆分文件，但 `test.mjs` 需全部跑起来）。
- 每个 PR 的 diff（新增 + 删除）≤ 200 行；超出则拆分成更小的迭代。

## 质量与验收（每个 PR 必须满足）

1. `node --test snake/test.mjs` 全部通过；新逻辑必须有测试覆盖。
2. `snake/index.html` 可直接打开，控制台无报错；无外部请求。
3. 核心玩法不回归：方向键/WASD、禁止 180° 反向、吃食物变长加分、撞墙/撞自己结束、重新开始、最高分（localStorage）持久化。
4. PR 描述写清：改动内容、原因、验收步骤、实际验证结果；UI/视觉改动写清验证方式或附截图（若环境无法截图，写清手动验证步骤）。
5. 一次迭代只聚焦一个主题，不混入无关重构。
6. 如果本轮使用了内部 subagent（并行探索、审查、测试等），在最终 `orchestrator_report` 的 summary 里增加一个 `Subagents` 小节：每个 subagent 用 1–3 句话写出它的职责与结论（不要粘贴原文）。这样飞书任务播报会一并发送给操作者。

## 决策与升级（何时问人）

- 常规实现、命名、配色/动画/音效风格、难度数值、文件组织：自行决定并在 PR 中说明，不要询问。
- 只有在以下情况才提问并报告 `blocked`：
  - 产品方向有多个互斥选项，且无法从现有游戏或 `MISSION.md` 推断；
  - 需要新增外部依赖、外部服务或联网；
  - 需要花费真实金钱；
  - 需要删除或破坏已有玩法；
  - 预计改动超过 200 行或超出 `snake/` 范围。
- 提问时给出：具体问题、已尝试/可选项、推荐方案、所需的最小决策。

## 迭代流程

1. 先读 `MISSION.md`、本文件、`README.md`、`CONTRIBUTING.md` 和 `snake/` 现有代码。
2. 用 `gh pr list` 和 `git log` 检查已有/进行中的改动，避免重复实现。
3. 按 `MISSION.md` 路线图选择当前主题下价值最高、范围最小的一项；若 `snake/` 尚不存在，先完成 v1 基础版。
4. 实现、补测试、运行 `node --test snake/test.mjs`，确认 diff ≤ 200 行且只修改允许的文件。
5. 提交 PR：先用 Agent 的 `gh` 推送分支（`agent/<worktree_name>`），再用 `/home/administrator/.local/bin/gh-owner` 创建 PR（例如 `gh-owner pr create --repo bfozhengkai/super-agent-project --base main --head agent/<worktree_name> --title "<title>" --body "<body>"`），使 PR 作者为 `bfozhengkai`、对所有人可见；不要在 PR 标题或正文里 `@` Agent 账号。PR 描述完整，然后报告 `ready`。
6. Delivery requirements 中定义了自动合并规则（merge CLI：`/home/administrator/.local/bin/gh-owner`）；超出允许范围或 CI 未通过时不要自动合并。

## 重要：PR 由 `bfozhengkai` 创建

本部署的 Agent 账号 `refercassey-tech` 目前被 GitHub 风控（其 PR 仅本人可见）。因此：
- 代码提交和分支推送仍用 Agent 的 `gh`（`refercassey-tech`）；
- **Pull Request 必须用 `gh-owner`（`bfozhengkai`）创建**，宿主已允许 `bfozhengkai` 从工单分支创建/更新 PR 并绑定工单；
- 如果 `gh-owner pr create` 失败，报告 `blocked` 并附上具体错误，不要改用 Agent 账号开 PR。
