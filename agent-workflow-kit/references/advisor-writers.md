# Advisor writers

`tools/write-lanes.mjs` is the one source of the advisor's variant set and lanes; each row below names a variant's lane and its writer — a harness or kit form's file, a chat apply's writers or writer mode — or `agent step`, a chat step with no writer that the agent carries on the user's yes, or `user step`.

| variant | lane | writer |
| --- | --- | --- |
| velocity-core | harness | velocity-profile.mjs |
| core-seeds | harness | core-seeds/cli.mjs |
| kit-tools-tier | harness | velocity-profile.mjs |
| bridge-tier | harness | velocity-profile.mjs |
| autonomy-policy | chat | set-autonomy |
| autonomy-render | harness | velocity-profile.mjs |
| sandbox-provision | user | user step |
| sandbox-provision.installable | user | user step |
| review-recipe | chat | agent step |
| gates-declaration | chat | gates-init.mjs |
| gates-inert | chat | gates-init.mjs, upgrade |
| gates-inert.unfillable | chat | agent step |
| gates-inert.no-verification | chat | gates-init.mjs |
| gates-inert.undeclared-check | chat | agent step |
| gates-inert.producer-unrecognized | chat | agent step |
| gates-inert.coverage-domain-narrow | chat | ack-write.mjs |
| source-size | chat | source-size-check.mjs |
| source-size.unminted | chat | source-size-check.mjs |
| source-size.adopted-elsewhere | chat | ack-write.mjs |
| source-size.id-squatter | chat | agent step |
| source-size.schema-1 | chat | source-size-check.mjs |
| source-size.layout | chat | source-size-check.mjs |
| source-size.piles | chat | source-size/piles-cli.mjs |
| kit-lint | chat | kit-lint-adopt/cli.mjs |
| kit-lint.stale | chat | kit-lint-adopt/cli.mjs |
| kit-lint.versions | chat | kit-lint-adopt/cli.mjs |
| kit-lint.lost | chat | agent step |
| script-gate | chat | script-gate/cli.mjs |
| gate-hook | harness | gate-hook.mjs |
| gate-hook.not-current | kit | gate-hook.mjs |
| commit-guard | harness | git-hooks.mjs |
| hook-checks | harness | git-hooks.mjs |
| enforcement | harness | git-hooks.mjs |
| read-lane | chat | gate-hook.mjs |
| state-block | harness | state-block-hook.mjs |
| state-block.not-current | kit | state-block-hook.mjs |
| stage-guard | harness | stage-write-guard/cli.mjs |
| stage-guard.not-current | kit | stage-write-guard/cli.mjs |
| agent-model | harness | agent-model-report/cli.mjs |
| agent-model.not-current | kit | agent-model-report/cli.mjs |
| memory-note | harness | memory-note-check/cli.mjs |
| memory-note.not-current | kit | memory-note-check/cli.mjs |
| mcp-channel | harness | mcp.mjs |
| mcp-channel.differing | harness | mcp.mjs |
| agents | harness | cheap-agents.mjs |
| agents.not-current | kit | cheap-agents.mjs |
| executor-vehicle | harness | cheap-agents.mjs |
| attribution | harness | attribution.mjs |
| footprint-global | harness | hide-footprint.mjs |
| family-freshness | user | user step |
| sandbox-masks | chat | sandbox-masks.mjs |
| sandbox-masks.unfenced-mount | chat | sandbox-masks.mjs |
| worktrees-dir | harness | velocity-profile.mjs |
| worktrees-dir.home | chat | agent step |
| spec-adoption | chat | ensure-configs.mjs |
| profile-gap | chat | tier-preview.mjs, checker-gates.mjs |
| jev-connect | user | user step |
| jev-skill | harness | jev-skill.mjs |
| jev-skill.not-current | kit | jev-skill.mjs |
| spec-adoption.adopting | chat | ack-write.mjs |
