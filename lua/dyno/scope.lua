local M = {}

local text = vim.treesitter.get_node_text

local function field(node, name)
  return node:field(name)[1]
end

local function is_field(parent, name, child)
  local target = field(parent, name)
  return target ~= nil and target:equal(child)
end

local function parents(node)
  return function(_, cur) return cur:parent() end, nil, node
end

local function has_pct(node, src, query, name, limit)
  for _, pct in vim.treesitter.query.parse('dyno', query):iter_captures(node, src) do
    if select(3, pct:start()) > limit then
      return false
    end
    if text(pct, src) == name then
      return true
    end
  end
  return false
end

local function binds(node, src, name)
  local t = node:type()
  if t == 'identifier' then
    return text(node, src) == name
  elseif t == 'annotation' then
    return binds(field(node, 'value'), src, name)
  elseif t == 'match_pattern' then
    return has_pct(node, src, '(pct_identifier) @pct', '%' .. name, math.huge)
  elseif t == 'tuple' or t == 'parenthesized_expression' then
    return vim.iter(node:named_children()):any(function(child)
      return binds(child, src, name)
    end)
  end
  return false
end

local function assignment_kind(assignment)
  local right = field(assignment, 'right')
  return right and right:type() == 'function' and 'function' or 'value'
end

local function binder_kind(node)
  local parent = node:parent()
  local t = parent:type()
  if t == 'tuple' or t == 'parenthesized_expression'
    or (t == 'annotation' and is_field(parent, 'value', node)) then
    return binder_kind(parent)
  end
  if t == 'assignment' and is_field(parent, 'left', node) then
    return assignment_kind(parent)
  end
  if t == 'function' and is_field(parent, 'parameter', node) then
    return 'param'
  end
end

local function statement_kind(stmt, src, name)
  local t = stmt:type()
  local assignment = (t == 'let_statement' or t == 'expression_statement') and stmt:named_child(0)
  if assignment and assignment:type() == 'assignment' and binds(field(assignment, 'left'), src, name) then
    return assignment_kind(assignment)
  end
end

local function resolve(node, src, name)
  local forward
  local child = node
  for scope in parents(node) do
    local t = scope:type()
    if t == 'block' or t == 'source_file' then
      local visible = true
      for stmt in scope:iter_children() do
        visible = visible and not stmt:equal(child)
        local kind = statement_kind(stmt, src, name)
        if kind and visible then
          return kind
        end
        forward = forward or kind
      end
    elseif t == 'function' and not is_field(scope, 'parameter', child)
      and binds(field(scope, 'parameter'), src, name) then
      return 'param'
    end
    child = scope
  end
  return forward
end

local function identifier_kind(node, src)
  local parent = node:parent()
  local t = parent:type()
  if t == 'ir_type' or t == 'ir_opcode' or is_field(parent, 'member', node) then
    return nil
  end
  return binder_kind(node) or resolve(node, src, text(node, src))
end

local function pct_kind(node, src)
  for pattern in parents(node) do
    local t = pattern:type()
    if t == 'emit_pattern' then
      local bindings = '(regex_binding name: (pct_identifier) @pct)'
      local shadowed = has_pct(pattern, src, bindings, text(node, src), select(3, node:start()))
      return not shadowed and resolve(node, src, text(node, src):sub(2)) or nil
    end
    if t == 'match_pattern' then
      local owner = pattern:parent()
      if owner:type() == 'annotation' and is_field(owner, 'type', pattern) then
        return binder_kind(owner) == 'param' and 'member' or nil
      end
      return binder_kind(pattern)
    end
  end
end

local kinds = {
  identifier = identifier_kind,
  pct_identifier = pct_kind,
}

function M.register()
  vim.treesitter.query.add_predicate('dyno-kind?', function(match, _, src, pred)
    local node = match[pred[2]] and match[pred[2]][1]
    local kind = node and kinds[node:type()]
    return kind ~= nil and kind(node, src) == pred[3]
  end, { force = true, all = true })
end

return M
