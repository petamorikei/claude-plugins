# claude-plugins

petamorikei's plugins for Claude. The repository is also a Claude Code plugin marketplace, named `petamorikei`.

## Plugins

| Plugin                              | Kind        | What it does                                                                                                                                                    |
| ----------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [tool-hints](plugins/tool-hints/)   | Mod         | Stops commands you don't want run (`find`, `grep`, `npm`, `npx`, `python3`) and answers with what to use instead (`fd`, `rg`, the repository's package manager) |
| [vp-reporter](plugins/vp-reporter/) | Skill + Mod | Reports progress and results by voice through vpsay (VOICEPEAK). When a turn ends, it reads out a completion line and a summary of the answer                   |
| [vv-reporter](plugins/vv-reporter/) | Skill + Mod | Reports progress and results by voice through vvsay (VOICEVOX). When a turn ends, it reads out a completion line and a summary of the answer                    |
| [linear-band](plugins/linear-band/) | Mod         | Shows the Linear issue named in the current branch in a band above the prompt                                                                                   |

A mod is a plugin with hooks (TypeScript under `hooks/`) that change how Claude Code behaves or looks, so it runs only in Claude Code. A skill works in other AI tools too. Each plugin's README lists what it needs and how to use it; the reporter skills speak and write Japanese.

## Install

You don't need to clone the repository. Install a plugin from the Claude Code prompt:

```text
/plugin install tool-hints --marketplace petamorikei/claude-plugins
```

Or add the marketplace first, then install from the shell:

```bash
claude plugin marketplace add petamorikei/claude-plugins
claude plugin install linear-band@petamorikei
```

### From settings

Declared in `~/.claude/settings.json`, the marketplace and its enabled plugins install in the background after a session starts, on a new machine too. Marketplaces other than Anthropic's don't auto-update by default, so turn on `autoUpdate`:

```json
{
  "extraKnownMarketplaces": {
    "petamorikei": {
      "source": { "source": "github", "repo": "petamorikei/claude-plugins" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "tool-hints@petamorikei": true
  }
}
```

### Skills only (other AI tools)

The vp-reporter and vv-reporter skills also install with `gh skill`. This installs the skill alone, without the mod that speaks when a turn ends:

```bash
gh skill install petamorikei/claude-plugins plugins/vp-reporter/skills/vp-reporter
```

## Development

[docs/design.md](docs/design.md) (in Japanese) describes the workflow, the tools (mise, Bun, Biome, TypeScript) and the design of each plugin.

```bash
mise run validate   # validate the marketplace and every plugin
mise run test       # run the mods' tests
mise run types      # lay the mods' type definitions (after a Claude Code update)
bun run typecheck   # type-check the mods
```

## License

[MIT](LICENSE)
