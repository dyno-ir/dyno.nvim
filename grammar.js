/**
 * @file Dyno grammar for tree-sitter
 * @author dyno-ir
 * @license Apache 2.0
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

export default grammar({
  name: "dyno",

  rules: {
    // TODO: add the actual grammar rules
    source_file: $ => "hello"
  }
});
