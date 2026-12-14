/**
 * @file Dyno grammar for tree-sitter
 * @author dyno-ir
 * @license Apache 2.0
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  ASSIGN: 1,
  FUNC: 2,
  TUPLE: 3,
  ANNOTATE: 4,
  BIT_OR: 5,
  BIT_AND: 6,
  EQUALITY: 7,
  RELATIONAL: 8,
  SHIFT: 9,
  ADD: 10,
  MUL: 11,
  APPLY: 12,
  UNARY: 13,
  POSTFIX: 14,
};

const BINARY_OPS = [
  ['*', PREC.MUL],
  ['+', PREC.ADD],
  ['-', PREC.ADD],
  ['<<', PREC.SHIFT],
  ['>>', PREC.SHIFT],
  ['<', PREC.RELATIONAL],
  ['>', PREC.RELATIONAL],
  ['<=', PREC.RELATIONAL],
  ['>=', PREC.RELATIONAL],
  ['==', PREC.EQUALITY],
  ['!=', PREC.EQUALITY],
  ['&', PREC.BIT_AND],
  ['|', PREC.BIT_OR],
];

const BUILTIN_TYPES = [
  'typeof',
  'int',
  'uint',
  'int8',
  'int16',
  'int32',
  'int64',
  'uint8',
  'uint16',
  'uint32',
  'uint64',
  'bool',
  'string',
  'typename',
  'ir_ref',
  'ir_opcode',
  'ir_update',
];

const commaSep1 = (rule) => seq(rule, repeat(seq(',', rule)));

const operatorRules = (operand) => ({
  assignment: $ => prec.right(PREC.ASSIGN, seq(
    field('left', operand($)),
    '=',
    field('right', operand($)),
  )),

  function: $ => prec.right(PREC.FUNC, seq(
    field('parameter', operand($)),
    '->',
    field('body', operand($)),
  )),

  tuple: $ => prec.left(PREC.TUPLE, seq(operand($), ',', operand($))),

  annotation: $ => prec.left(PREC.ANNOTATE, seq(
    field('value', operand($)),
    ':',
    field('type', operand($)),
  )),

  binary_expression: $ => choice(...BINARY_OPS.map(([op, p]) =>
    prec.left(p, seq(
      field('left', operand($)),
      field('operator', op),
      field('right', operand($)),
    )),
  )),

  application: $ => prec.left(PREC.APPLY, seq(
    field('function', operand($)),
    field('argument', $._argument),
  )),
});

const OPERATORS = Object.keys(operatorRules(() => blank()));

const conditionRules = Object.fromEntries(
  Object.entries(operatorRules($ => $._condition))
    .map(([name, rule]) => [`_condition_${name}`, rule]),
);

const member = ($, object) => prec(PREC.POSTFIX, seq(
  field('object', object),
  '.',
  field('member', $._name),
));

const call = ($, fn) => prec(PREC.POSTFIX, seq(
  field('function', fn),
  $._call_paren,
  optional(field('argument', $._expression)),
  ')',
));

const postfixChain = (prefix, head) => {
  const chain = $ => $[`_${prefix}_postfix`];
  return {
    [`_${prefix}_postfix`]: $ => choice(
      alias($[`_${prefix}_member`], $.member_expression),
      alias($[`_${prefix}_call`], $.call_expression),
    ),
    [`_${prefix}_member`]: $ => member($, choice(head($), chain($))),
    [`_${prefix}_call`]: $ => call($, choice(head($), chain($))),
  };
};

const qualified = ($, name) => seq(
  optional(seq(field('dialect', $.identifier), '.')),
  field('name', name),
);

export default grammar({
  name: 'dyno',

  word: $ => $.identifier,

  extras: $ => [/\s/, $.comment],

  supertypes: $ => [$._expression, $._regex_atom],

  conflicts: $ => [
    [$.ir_opcode, $._name],
    [$.ir_opcode, $.ir_type],
    [$.ir_instruction],
    [$.block, $.ir_block],
  ],

  rules: {
    source_file: $ => repeat(choice($._statement, $.ir_instruction, $.ir_block)),

    comment: _ => token(choice(
      seq('//', /[^\n]*/),
      seq('/*', /[^*]*\*+([^/*][^*]*\*+)*/, '/'),
    )),

    identifier: _ => /[a-zA-Z_][a-zA-Z0-9_]*/,
    opcode_name: _ => token(prec(1, /[A-Z][A-Z0-9_]*/)),
    pct_identifier: _ => /%[a-zA-Z0-9_]+/,

    ir_variable: $ => prec.right(seq(
      field('name', $.pct_identifier),
      repeat1(seq(
        token.immediate(prec(1, '.')),
        field('member', alias(token.immediate(/[a-zA-Z0-9_]+/), $.ir_member)),
      )),
    )),
    integer: _ => /[0-9]+('([hdob][0-9a-fA-FxXzZ_]+(\?[0-9a-fA-FxXzZ_]+)?)?)?/,
    string: _ => /"([^"\\]|\\(.|\n))*"/,

    code_literal: _ => /\[\{([^}]|\}+[^}\]])*\}+\]/,

    _name: $ => choice($.identifier, alias($.opcode_name, $.identifier)),

    _statement: $ => choice(
      $.return_statement,
      $.let_statement,
      $.expression_statement,
      prec(1, $.if_expression),
    ),

    return_statement: $ => seq('return', optional($._expression), ';'),

    let_statement: $ => seq('let', $._expression, ';'),

    expression_statement: $ => seq($._expression, ';'),

    block: $ => seq(
      '{',
      repeat($._statement),
      optional(field('value', $._expression)),
      '}',
    ),

    _expression: $ => choice(
      ...OPERATORS.map(name => $[name]),
      $.instance,
      $._instance_postfix,
      $.unary_expression,
      $._postfix_expression,
    ),

    _condition: $ => choice(
      ...OPERATORS.map(name => alias($[`_condition_${name}`], $[name])),
      $.unary_expression,
      $._postfix_expression,
    ),

    ...operatorRules($ => $._expression),
    ...conditionRules,

    instance: $ => prec.left(PREC.APPLY, seq(
      field('base', $._expression),
      field('body', $.block),
    )),

    unary_expression: $ => prec(PREC.UNARY, seq(
      field('operator', choice('-', '!')),
      field('operand', choice($.unary_expression, $._postfix_expression)),
    )),

    _postfix_expression: $ => choice($._argument, $.block, $._block_postfix),

    _argument: $ => choice(
      $._primary,
      $.member_expression,
      $.call_expression,
    ),

    member_expression: $ => member($, $._argument),

    call_expression: $ => call($, $._argument),

    ...postfixChain('block', $ => $.block),
    ...postfixChain('instance', $ => $.instance),

    _call_paren: _ => token.immediate(prec(1, '(')),

    _primary: $ => choice(
      $._name,
      $.integer,
      $.string,
      $.boolean,
      $.unit,
      $.parenthesized_expression,
      $.auto,
      $.builtin_type,
      $.struct_expression,
      $.match_pattern,
      $.emit_pattern,
      $.ir_reject,
      $.cpp_macro,
      $.if_expression,
    ),

    boolean: _ => choice('true', 'false'),

    unit: _ => seq('(', ')'),

    auto: _ => 'auto',

    builtin_type: _ => choice(...BUILTIN_TYPES),

    parenthesized_expression: $ => seq('(', $._expression, ')'),

    struct_expression: $ => seq('struct', field('body', $.block)),

    if_expression: $ => prec.right(seq(
      'if',
      field('condition', $._condition),
      field('consequence', $.block),
      optional(seq(
        'else',
        field('alternative', choice($.block, $.if_expression)),
      )),
    )),

    ir_reject: _ => 'ir_reject',

    cpp_macro: $ => seq(
      'cpp_macro',
      '[{',
      optional(alias(repeat1($._cpp_piece), $.cpp_code)),
      '}]',
    ),

    _cpp_piece: $ => choice($.cpp_capture, token(prec(1, /[^$}]+/)), '}', '$'),

    cpp_capture: _ => /\$[a-zA-Z0-9_]+/,

    match_pattern: $ => seq('ir_match', $._pattern_body),

    emit_pattern: $ => seq('ir_emit', $._pattern_body),

    _pattern_body: $ => seq('{', repeat($.pattern_instruction), '}'),

    pattern_instruction: $ => prec.right(seq(
      field('opcode', $._regex_or),
      optional(field('operands', $._regex)),
      optional(';'),
    )),

    _regex: $ => choice($.regex_sequence, $._regex_unordered),

    regex_sequence: $ => seq(
      $._regex_unordered,
      repeat1(seq(',', $._regex_unordered)),
    ),

    _regex_unordered: $ => choice($.regex_unordered, $._regex_or),

    regex_unordered: $ => seq(
      $._regex_or,
      repeat1(seq('/', $._regex_or)),
    ),

    _regex_or: $ => choice($.regex_alternation, $._regex_postfix),

    regex_alternation: $ => prec.right(1, seq(
      $._regex_postfix,
      repeat1(seq('|', $._regex_postfix)),
    )),

    _regex_postfix: $ => choice($.regex_repeat, $._regex_atom),

    regex_repeat: $ => prec(2, seq(
      field('pattern', $._regex_postfix),
      field('operator', choice('*', '+')),
    )),

    _regex_atom: $ => choice(
      $.regex_any,
      $.regex_binding,
      $.regex_group,
      $.regex_def,
      $.regex_use,
      $.ir_value,
      $.pct_identifier,
      $.ir_variable,
      $.ir_opcode,
      $.ir_object,
    ),

    regex_any: _ => '.',

    regex_binding: $ => prec.right(seq(
      field('name', $.pct_identifier),
      ':',
      field('pattern', $._regex_or),
    )),

    regex_group: $ => seq('(', optional($._regex), ')'),

    regex_def: $ => seq('def', field('pattern', $.regex_group)),

    regex_use: $ => seq('use', field('pattern', $.regex_group)),

    ir_value: $ => seq('#', field('value', $._postfix_expression)),

    ir_instruction: $ => prec.dynamic(1, seq(
      field('opcode', $.ir_opcode),
      optional(field('operands', $.ir_operands)),
      repeat(field('body', $.ir_block)),
      optional(field('locations', $.source_locations)),
      repeat(';'),
    )),

    ir_operands: $ => prec.right(commaSep1($._ir_operand)),

    ir_block: $ => seq('{', repeat($.ir_instruction), '}'),

    source_locations: $ => seq('[', optional(commaSep1($.string)), ']'),

    _ir_operand: $ => choice(
      $.ir_constant,
      $.ir_named_operand,
      $.ir_anonymous_def,
      $.ir_object,
    ),

    ir_constant: $ => seq('#', $.integer),

    ir_named_operand: $ => prec.right(seq(
      field('name', choice($.pct_identifier, $.ir_variable)),
      optional(seq(
        ':',
        optional(field('forward', '?')),
        optional(field('object', $.ir_object)),
      )),
    )),

    ir_anonymous_def: $ => seq(':', field('object', $.ir_object)),

    ir_opcode: $ => qualified($, $.opcode_name),

    ir_type: $ => qualified($, $.identifier),

    ir_object: $ => prec.right(seq(
      field('type', $.ir_type),
      optional(field('arguments', $.object_arguments)),
    )),

    object_arguments: $ => seq(
      choice('(', alias($._call_paren, '(')),
      optional(commaSep1($._object_argument)),
      optional(','),
      ')',
    ),

    _object_argument: $ => choice($.key_value, $._object_value),

    key_value: $ => seq(
      field('key', $.string),
      ':',
      field('value', $._object_value),
    ),

    _object_value: $ => choice(
      $.string,
      $.code_literal,
      $.integer,
      $.ir_constant,
      $.ir_named_operand,
      $.ir_anonymous_def,
      $.ir_object,
      $.ir_opcode,
      $.array_type,
      alias($.object_arguments, $.object_tuple),
    ),

    array_type: $ => seq(
      field('element', choice($.ir_object, $.ir_named_operand)),
      repeat1($.array_dimension),
    ),

    array_dimension: $ => seq(
      '[',
      $._ir_operand,
      optional(seq('+:', $._ir_operand)),
      ']',
    ),
  },
});
