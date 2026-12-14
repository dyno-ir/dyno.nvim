if vim.g.loaded_dyno then
  return
end
vim.g.loaded_dyno = true

vim.api.nvim_create_user_command('DynoBuildParser', function()
  require('dyno').build()
end, { desc = 'Generate and compile the dyno tree-sitter parser' })
