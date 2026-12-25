/**
 * @file SCSS grammar for tree-sitter
 * @author Amaan Qureshi <amaanq12@gmail.com>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const CSS = require("./grammar/css");

module.exports = grammar(CSS, {
  name: "scss",

  externals: ($, original) => original.concat([$._concat]),

  // `@at-root #{...} {`: a lone interpolation, or the start of a longer selector.
  conflicts: ($) => [
    [$.at_root_statement, $._concatenated_identifier],
    [$._named_query, $._concatenated_identifier],
    [$.parenthesized_query, $._value],
  ],

  rules: {
    _top_level_item: ($, original) =>
      choice(
        original,
        $.postcss_statement,
        $.use_statement,
        $.forward_statement,
        $.mixin_statement,
        $.include_statement,
        $.function_statement,
        $.return_statement,
        $.extend_statement,
        $.error_statement,
        $.warn_statement,
        $.debug_statement,
        $.at_root_statement,
        $.if_statement,
        $.each_statement,
        $.for_statement,
        $.while_statement,
        $.content_statement,
        // Sass skips an empty statement.
        ";",
      ),

    _block_item: ($, original) =>
      choice(
        original,
        $.mixin_statement,
        $.include_statement,
        $.function_statement,
        $.return_statement,
        $.extend_statement,
        $.error_statement,
        $.warn_statement,
        $.debug_statement,
        $.at_root_statement,
        $.if_statement,
        $.each_statement,
        $.for_statement,
        $.while_statement,
        $.content_statement,
        // A stray `;`, as after `--x: { ... };`.
        ";",
      ),

    // Backslash escapes (`.sm\:block`, `\f26e`) and non-ASCII letters are part of a name.
    identifier: (_) => /(--|-?([a-zA-Z_\u0080-\uffff]|\\[^\n]))([a-zA-Z0-9-_\u0080-\uffff]|\\[^\n])*/,

    // `%` is also the modulo operator: written against a number it is the unit.
    unit: (_) => token.immediate(prec(1, /[a-zA-Z%]+/)),

    // At-rules

    keyframes_statement: ($) =>
      seq(
        choice("@keyframes", alias(/@[-a-z]+keyframes/, $.at_keyword)),
        choice(alias(choice($.identifier, $._concatenated_identifier), $.keyframes_name), $.string_value, $.variable),
        $.keyframe_block_list,
      ),

    keyframe_block: ($) =>
      seq(sep1(",", choice($.from, $.to, $.integer_value, $.float_value, $._interpolated_percentage)), $.block),

    _interpolated_percentage: ($) => seq($.interpolation, optional(token.immediate("%"))),

    content_statement: ($) => seq("@content", optional(alias($._include_arguments, $.arguments)), ";"),

    // The last statement of a block may leave out its `;`.
    block: ($) =>
      seq(
        "{",
        repeat($._block_item),
        optional(
          choice(
            alias($.last_declaration, $.declaration),
            alias($._last_include_statement, $.include_statement),
            alias($._last_return_statement, $.return_statement),
          ),
        ),
        "}",
      ),

    last_declaration: ($) =>
      prec(
        1,
        seq(
          alias(choice($.identifier, $.variable, $._concatenated_identifier), $.property_name),
          ":",
          $._value,
          repeat(seq(optional(","), $._value)),
          optional($.important),
        ),
      ),

    // Selectors

    _selector: ($, original) =>
      choice(original, alias($._concatenated_identifier, $.tag_name), $.placeholder, $.suffixed_selector),

    // `[type]#{$suffix}`: an interpolation glued to an attribute selector.
    suffixed_selector: ($) => seq($.attribute_selector, $._concat, $.interpolation),

    class_selector: ($) =>
      prec(
        1,
        seq(
          optional($._selector),
          choice(".", $.nesting_selector),
          alias(choice($.identifier, $._concatenated_identifier), $.class_name),
        ),
      ),

    pseudo_class_selector: ($) =>
      seq(
        optional($._selector),
        alias($._pseudo_class_selector_colon, ":"),
        alias(choice($.identifier, $._concatenated_identifier), $.class_name),
        optional(alias($.pseudo_class_arguments, $.arguments)),
      ),

    pseudo_element_selector: ($) =>
      seq(
        optional($._selector),
        "::",
        alias(choice($.identifier, $._concatenated_identifier), $.tag_name),
        optional(alias($.pseudo_element_arguments, $.arguments)),
      ),

    id_selector: ($) =>
      seq(optional($._selector), "#", alias(choice($.identifier, $._concatenated_identifier), $.id_name)),

    attribute_selector: ($) =>
      seq(
        optional($._selector),
        "[",
        alias(choice($.identifier, $._concatenated_identifier, $.namespace_selector), $.attribute_name),
        optional(seq(choice("=", "~=", "^=", "|=", "*=", "$="), $._value, optional($.attribute_flag))),
        "]",
      ),

    attribute_flag: (_) => choice("i", "I", "s", "S"),

    // `>>>` and `/deep/` are the deep combinators of Vue and early Shadow DOM.
    child_selector: ($) => prec.left(seq(optional($._selector), choice(">", ">>>", "/deep/"), $._selector)),

    sibling_selector: ($) => prec.left(seq(optional($._selector), "~", $._selector)),

    adjacent_sibling_selector: ($) => prec.left(seq(optional($._selector), "+", $._selector)),

    // Declarations

    declaration: ($) =>
      seq(
        alias(choice($.identifier, $.variable, $._concatenated_identifier), $.property_name),
        ":",
        // A block in place of or after the value makes it a nested property: `margin: 0 { left: 1px; }`.
        choice(
          seq($._value, repeat(seq(optional(","), $._value)), optional($.important), choice(";", $.block)),
          $.block,
          // An empty value: `--x:;`.
          ";",
        ),
      ),

    // `!important` is matched case-insensitively.
    important: (_) => token(prec(1, /![iI][mM][pP][oO][rR][tT][aA][nN][tT]/)),

    default: (_) => "!default",
    global: (_) => "!global",

    // Comma-separated imports, or one import followed by media queries.
    import_statement: ($) => seq("@import", $._value, choice(repeat1(seq(",", $._value)), sep(",", $._query)), ";"),

    at_rule: ($) =>
      choice(
        seq($.at_keyword, sep(",", choice($._query, $.call_expression, $._named_query)), choice(";", $.block)),
        // Layer names may be dotted: `@layer framework.base, theme;`.
        seq(
          alias("@layer", $.at_keyword),
          sep(",", alias(choice($.identifier, $._dotted_name), $.keyword_query)),
          choice(";", $.block),
        ),
        // Its own branch so that `wide:left` is not read as one query word.
        seq(alias("@page", $.at_keyword), sep(",", $._page), $.block),
      ),

    _page: ($) => choice(alias($.identifier, $.tag_name), alias($._page_selector, $.pseudo_class_selector)),

    // `@container name (min-width: 1px)`.
    _named_query: ($) =>
      seq(
        choice(alias($.identifier, $.keyword_query), $.interpolation),
        choice($.feature_query, $.parenthesized_query, alias($._feature_pair, $.binary_query)),
      ),

    _feature_pair: ($) =>
      prec.left(
        seq(
          choice($.feature_query, $.parenthesized_query, alias($._feature_pair, $.binary_query)),
          choice("and", "or"),
          choice($.feature_query, $.parenthesized_query),
        ),
      ),

    // `@page :first` and `@page wide:left`.
    _page_selector: ($) =>
      seq(
        optional(alias($.identifier, $.tag_name)),
        alias($._pseudo_class_selector_colon, ":"),
        alias($.identifier, $.class_name),
      ),

    // Media queries

    _query: ($, original) => choice(original, prec(-1, $.interpolation), $.function_query),

    // The `style()` and `scroll-state()` tests of `@container`.
    function_query: ($) =>
      seq(
        alias(token(prec(3, choice("style(", "scroll-state("))), $.function_name),
        choice($._query, seq(alias($.identifier, $.feature_name), ":", repeat1($._value))),
        ")",
      ),

    _dotted_name: (_) => token(/-?[a-zA-Z_][a-zA-Z0-9-_]*(\.-?[a-zA-Z_][a-zA-Z0-9-_]*)+/),

    grid_value: ($) => seq("[", $._value, repeat(seq(optional(","), $._value)), "]"),

    media_statement: ($) => seq("@media", sep1(",", choice($._query, $.variable)), $.block),

    // Also the range syntax: `(width >= 576px)`.
    parenthesized_query: ($) => seq("(", choice($._query, $.binary_expression, $.variable), ")"),

    // Property Values

    _value: ($, original) =>
      choice(
        original,
        prec(
          -1,
          choice(
            $.nesting_selector,
            $._concatenated_identifier,
            $.list_value,
            $.map_value,
            $.unary_expression,
            $.default,
            $.global,
          ),
        ),
        $.variable,
        // `not` with no operand is an ordinary keyword value, not the unary operator.
        prec(-2, alias("not", $.plain_value)),
      ),

    string_value: ($) =>
      choice(seq("'", repeat($._single_quoted_part), "'"), seq('"', repeat($._double_quoted_part), '"')),

    // A `#` that does not open an interpolation is matched on its own, so it cannot take the closing quote.
    _single_quoted_part: ($) =>
      choice(
        alias(token.immediate(prec(1, /([^#'\n\\]|\\(.|\n))+/)), $.string_content),
        alias(token.immediate("#"), $.string_content),
        $.interpolation,
      ),

    _double_quoted_part: ($) =>
      choice(
        alias(token.immediate(prec(1, /([^#"\n\\]|\\(.|\n))+/)), $.string_content),
        alias(token.immediate("#"), $.string_content),
        $.interpolation,
      ),

    use_statement: ($) => seq("@use", $._value, optional($.as_clause), optional($.with_clause), ";"),

    as_clause: ($) => seq("as", choice("*", $.identifier, $.plain_value)),

    with_clause: ($) => seq("with", $.with_parameters),

    with_parameters: ($) =>
      seq("(", sep1(",", seq($.variable, ":", $._value, optional($.default))), optional(","), ")"),

    visibility_clause: ($) => seq(choice("hide", "show"), $.visibility_parameters),

    visibility_parameters: ($) => sep1(",", choice($.identifier, $.variable)),

    forward_statement: ($) =>
      seq("@forward", $._value, optional($.as_clause), optional($.visibility_clause), optional($.with_clause), ";"),

    mixin_statement: ($) => seq("@mixin", field("name", $.identifier), optional($.parameters), $.block),

    // `@include module.name(args) using ($param) { ... }`
    include_statement: ($) =>
      seq(
        "@include",
        optional(seq(field("module", alias($.identifier, $.module)), token.immediate("."))),
        $.identifier,
        optional(alias($._include_arguments, $.arguments)),
        choice(seq(optional($.using_clause), $.block), ";"),
      ),

    _last_include_statement: ($) =>
      seq(
        "@include",
        optional(seq(field("module", alias($.identifier, $.module)), token.immediate("."))),
        $.identifier,
        optional(alias($._include_arguments, $.arguments)),
      ),

    _last_return_statement: ($) => seq("@return", $._values),

    using_clause: ($) => seq("using", $.parameters),

    _include_arguments: ($) =>
      seq(token.immediate("("), optional(seq(sep1(",", alias($._include_argument, $.argument)), optional(","))), ")"),

    _include_argument: ($) =>
      seq(optional(seq(field("name", $.variable), ":")), repeat1(field("value", $._value)), optional("...")),

    function_statement: ($) => seq("@function", field("name", $.identifier), optional($.parameters), $.block),

    parameters: ($) => seq("(", optional(seq(sep1(",", $.parameter), optional(","))), ")"),

    parameter: ($) =>
      choice(seq($.variable, optional("..."), optional(seq(":", repeat1(field("default", $._value))))), "..."),

    return_statement: ($) => seq("@return", $._values, ";"),

    // Values separated by spaces or commas, as in `@return 1px solid, 2px;`.
    _values: ($) => seq($._value, repeat(seq(optional(","), $._value))),

    extend_statement: ($) =>
      seq("@extend", sep1(",", choice($._value, $.class_selector, $.placeholder)), optional($.optional), ";"),

    optional: (_) => "!optional",

    error_statement: ($) => seq("@error", $._values, ";"),

    warn_statement: ($) => seq("@warn", $._values, ";"),

    debug_statement: ($) => seq("@debug", $._values, ";"),

    at_root_statement: ($) =>
      seq("@at-root", optional(choice($.selectors, prec.dynamic(1, $.interpolation), $.map_value)), $.block),

    if_statement: ($) =>
      seq("@if", field("condition", $._value), $.block, repeat($.else_if_clause), optional($.else_clause)),

    else_if_clause: ($) => seq("@else", "if", field("condition", $._value), $.block),

    else_clause: ($) => seq("@else", $.block),

    each_statement: ($) =>
      seq("@each", optional(seq(field("key", $.variable), ",")), field("value", $.variable), "in", $._value, $.block),

    for_statement: ($) =>
      seq(
        "@for",
        $.variable,
        "from",
        field("from", $._value),
        choice(seq("through", field("through", $._value)), seq("to", field("to", $._value))),
        $.block,
      ),

    while_statement: ($) => seq("@while", $._value, $.block),

    call_expression: ($) =>
      choice(
        seq(alias(choice($.identifier, $.plain_value), $.function_name), $.arguments),
        // An unquoted `url()` may hold `;` and `,`.
        seq(alias(token(prec(3, "url(")), $.function_name), alias($._url_arguments, $.arguments)),
      ),

    _url_arguments: ($) => seq(choice($._unquoted_url, repeat($._value)), ")"),

    _unquoted_url: ($) =>
      seq(
        alias(token.immediate(prec(3, /[^)("'#$\s]*[:\/.;,][^)("'#\s]*/)), $.plain_value),
        repeat(seq($.interpolation, optional(alias(token.immediate(prec(3, /[^)("'#\s]+/)), $.plain_value)))),
      ),

    // Only numbers and selectors: a value word would swallow `input:disabled` in `:has(input:disabled)`.
    pseudo_class_arguments: ($) =>
      seq(token.immediate("("), sep(",", choice($._selector, repeat1($._pseudo_value))), ")"),

    _pseudo_value: ($) =>
      choice(
        $.integer_value,
        $.float_value,
        $.variable,
        // `#{$i}n + 2`: the step is read as a name, the offset apart from it.
        seq($._concatenated_identifier, alias(token(prec(1, /[+-]\s*\d+/)), $.plain_value)),
        // `n+2` of `:nth-child()`.
        alias(token(prec(1, /-?n\s*[+-]\s*\d+/)), $.plain_value),
        alias($._pseudo_sum, $.binary_expression),
      ),

    _pseudo_sum: ($) => prec.left(2, seq($.integer_value, choice("+", "-"), $.integer_value)),

    binary_expression: ($) =>
      prec.left(
        1,
        seq($._value, choice("+", "-", "*", "/", "%", "=", "==", "<", ">", "!=", "<=", ">=", "and", "or"), $._value),
      ),

    unary_expression: ($) => seq(choice("-", "+", "/", "not"), $._value),

    parenthesized_value: ($) => prec(1, seq("(", $._value, ")")),

    // `()`, `(a,)`, `(a b)`, `(1px 2px, 3px 4px)`.
    list_value: ($) =>
      seq(
        "(",
        optional(
          choice(
            // A single value without a comma is a `parenthesized_value`, which takes precedence.
            seq(repeat1($._value), optional(",")),
            seq(repeat1($._value), repeat1(seq(",", repeat1($._value))), optional(",")),
          ),
        ),
        ")",
      ),

    map_value: ($) =>
      seq("(", sep1(",", seq(field("key", $._value), ":", repeat1(field("value", $._value)))), optional(","), ")"),

    interpolation: ($) => seq("#{", $._values, "}"),

    placeholder: ($) => seq("%", choice($.identifier, $._concatenated_identifier)),

    arguments: ($) =>
      seq(
        token.immediate("("),
        optional(
          seq(
            sep1(
              choice(",", ";"),
              choice(seq(repeat1($._value), optional("...")), alias($._keyword_argument, $.argument)),
            ),
            optional(","),
          ),
        ),
        ")",
      ),

    // `$name: value`, and the `condition: value` branches of `if()`.
    _keyword_argument: ($) =>
      seq(
        field("name", choice($.variable, $.call_expression, alias("else", $.plain_value))),
        ":",
        repeat1(field("value", $._value)),
        optional("..."),
      ),

    _concatenated_identifier: ($) =>
      choice(
        seq($.identifier, repeat1(seq($._concat, choice($.interpolation, $.identifier, $._name_part)))),
        seq($.interpolation, repeat(seq($._concat, choice($.interpolation, $.identifier, $._name_part)))),
      ),

    // What follows an interpolation may start with a digit or `-`: `#{$name}-500px`.
    _name_part: ($) => alias(token.immediate(/([a-zA-Z0-9_-]|\\[^\n])+/), $.identifier),

    variable: (_) => /([a-zA-Z_][a-zA-Z0-9_-]*\.)?\$[a-zA-Z-_][a-zA-Z0-9-_]*/,

    plain_value: (_) =>
      token(
        seq(
          repeat(
            choice(
              /[-_]/,
              /\/[^\*'"\s,;!{}()\[\]]/, // Slash not followed by a '*' (which would be a comment)
            ),
          ),
          /[a-zA-Z]/,
          choice(
            /[^/#'"\s,:;!{}()\[\]]/, // Not a slash, not a delimiter character (no colon)
            /#[^{/#'"\s,:;!{}()\[\]]/, // `#` that does not open an interpolation
            /\/[^\*'"\s,:;!{}()\[\]]/, // Slash not followed by a '*' (which would be a comment) (no colon)
            seq(
              repeat1(
                choice(
                  /[^/#'"\s,;!{}()\[\]]/, // Not a slash, not a delimiter character
                  /#[^{/#'"\s,;!{}()\[\]]/,
                  /\/[^\*'"\s,;!{}()\[\]]/, // Slash not followed by a '*' (which would be a comment)
                ),
              ),
              choice(
                /[^/#'"\s,:;!{}()\[\]]/, // Not a slash, not a delimiter character (no colon)
                /\/[^\*'"\s,:;!{}()\[\]]/, // Slash not followed by a '*' (which would be a comment) (no colon)
              ),
            ),
          ),
        ),
      ),
  },
});

/**
 * Creates a rule to optionally match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} separator
 *
 * @param {RuleOrLiteral} rule
 *
 * @return {ChoiceRule}
 *
 */
function sep(separator, rule) {
  return optional(sep1(separator, rule));
}

/**
 * Creates a rule to match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} separator
 *
 * @param {RuleOrLiteral} rule
 *
 * @return {SeqRule}
 *
 */
function sep1(separator, rule) {
  return seq(rule, repeat(seq(separator, rule)));
}
