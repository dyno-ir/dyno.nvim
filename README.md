# dyno.nvim

Tree-sitter grammar and Neovim plugin for Dyno-IR covering:
- the DSL (`.dysl`)
- raw dyno IR (`.dyno`, `.dyir`)
- IR patterns embedded in the DSL (`ir_match { ... }`, `ir_emit { ... }`)
- `cpp_macro [{ ... }]` bodies, highlighted by injecting the `cpp` parser (if installed).

Raw IR parsing is based on the naming convention that opcodes are `UPPER_CASE` and
IR types are `lower_case`, since the grammar does not have a dialect/type
registry like the real `DynoLexer`.

Currently provides:
- highlighting
- folds

## Requirements

- Neovim >= 0.10
- `tree-sitter` CLI and a C compiler (to build the parser)

## Install

lazy.nvim:

```lua
{ 'dyno-ir/dyno.nvim' }
```
lazy.nvim clones and builds the parser automatically.
Lazy-loading available via `ft = 'dyno'`.

For a local checkout of the main monorepo (which includes this repo as a submodule):

```lua
{ dir = '/path/to/dyno-monorepo/tools/editors/nvim', name = 'dyno.nvim' }
```
lazy.nvim does not build automatically in this case. Run `:Lazy build dyno.nvim`.
Without a plugin manager, add this directory to `runtimepath` and run `:DynoBuildParser`.
