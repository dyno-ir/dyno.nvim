local M = {}

M.root = vim.fn.fnamemodify(debug.getinfo(1, 'S').source:sub(2), ':p:h:h:h')

local function run(cmd)
  local res = vim.system(cmd, { cwd = M.root, text = true }):wait()
  if res.code ~= 0 then
    vim.notify(
      ('dyno: `%s` failed:\n%s'):format(table.concat(cmd, ' '), res.stderr or ''),
      vim.log.levels.ERROR
    )
    return false
  end
  return true
end

function M.build()
  if vim.fn.executable('tree-sitter') ~= 1 then
    vim.notify('dyno: tree-sitter CLI not found in PATH', vim.log.levels.ERROR)
    return false
  end
  vim.fn.mkdir(M.root .. '/parser', 'p')
  if not run({ 'tree-sitter', 'generate' }) then
    return false
  end
  if not run({ 'tree-sitter', 'build', '-o', 'parser/dyno.so' }) then
    return false
  end
  vim.notify('dyno: parser built')
  return true
end

function M.has_parser()
  local ok, added = pcall(vim.treesitter.language.add, 'dyno')
  return ok and (added == true or vim.fn.has('nvim-0.11') == 0)
end

function M.attach(buf)
  if not M.has_parser() then
    vim.notify_once('dyno: parser missing, run :DynoBuildParser', vim.log.levels.WARN)
    return
  end
  require('dyno.scope').register()
  vim.treesitter.start(buf, 'dyno')
end

return M
