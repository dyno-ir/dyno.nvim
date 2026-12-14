(identifier) @variable

((identifier) @keyword
  (#any-of? @keyword "for" "while" "fn" "enum"))

[
  "let"
  "struct"
  "ir_match"
  "ir_emit"
  "def"
  "use"
] @keyword

"return" @keyword.return

[
  "if"
  "else"
] @keyword.conditional

(ir_reject) @keyword

"cpp_macro" @function.macro

(auto) @type.builtin

(builtin_type) @type.builtin

(boolean) @boolean

(integer) @number

(string) @string

(code_literal) @string.special

(comment) @comment @spell

(unit) @constant.builtin

((identifier) @function
  (#dyno-kind? @function "function"))

(member_expression
  member: (identifier) @property)

(call_expression
  function: (identifier) @function.call)

(call_expression
  function: (member_expression
    member: (identifier) @function.method.call))

(application
  function: (identifier) @function.call)

(application
  function: (member_expression
    member: (identifier) @function.method.call))

(annotation
  type: (identifier) @type)

(binary_expression
  operator: _ @operator)

(unary_expression
  operator: _ @operator)

(assignment
  "=" @operator)

(function
  "->" @operator)

(regex_alternation
  "|" @operator)

(regex_unordered
  "/" @operator)

(array_dimension
  "+:" @operator)

(annotation
  ":" @punctuation.delimiter)

[
  ","
  ";"
  "."
] @punctuation.delimiter

[
  "("
  ")"
  "{"
  "}"
  "["
  "]"
] @punctuation.bracket

(regex_any) @character.special

(regex_repeat
  operator: _ @character.special)

(regex_binding
  name: (pct_identifier) @variable
  ":" @punctuation.delimiter)

(ir_value
  "#" @punctuation.special)

(pct_identifier) @variable

(ir_variable
  member: (ir_member) @variable.member)

((pct_identifier) @variable.parameter
  (#dyno-kind? @variable.parameter "param"))

((pct_identifier) @variable.member
  (#dyno-kind? @variable.member "member"))

(ir_named_operand
  name: (ir_variable
    member: (ir_member) @variable))

(ir_opcode
  dialect: (identifier) @module)

(ir_opcode
  name: (opcode_name) @function)

(ir_type
  dialect: (identifier) @module)

(ir_type
  name: (identifier) @type)

(ir_constant
  "#" @punctuation.special)

(ir_named_operand
  [
    ":"
    "?"
  ] @punctuation.delimiter)

(ir_anonymous_def
  ":" @punctuation.delimiter)

(key_value
  key: (string) @property
  ":" @punctuation.delimiter)

(source_locations
  [
    "["
    "]"
    ","
    (string)
  ] @comment)

[
  "[{"
  "}]"
] @punctuation.special

((cpp_capture) @variable.parameter
  (#set! priority 110))

((identifier) @variable.parameter
  (#dyno-kind? @variable.parameter "param"))
