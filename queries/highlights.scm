[
  "@at-root"
  "@debug"
  "@error"
  "@extend"
  "@forward"
  "@mixin"
  "@use"
  "@warn"
] @keyword

"@function" @keyword.function

"@return" @keyword.return

"@include" @keyword.import

[
  "@if"
  "@else"
] @keyword.conditional

[
  "@while"
  "@each"
  "@for"
  "from"
  "through"
  "in"
] @keyword.repeat

(js_comment) @comment @spell

(function_name) @function

[
  ">="
  "<="
] @operator

(mixin_statement
  name: (identifier) @function)

(mixin_statement
  (parameters
    (parameter) @variable.parameter))

(function_statement
  name: (identifier) @function)

(function_statement
  (parameters
    (parameter) @variable.parameter))

(plain_value) @string

(keyword_query) @function

(identifier) @variable

(variable) @variable

(placeholder) @variable

(argument) @variable.parameter

(arguments
  (variable) @variable.parameter)

[
  "["
  "]"
] @punctuation.bracket

(include_statement
  (identifier) @function)

(at_keyword) @keyword

[
  "@charset"
  "@content"
  "@keyframes"
  "@media"
  "@namespace"
  "@supports"
  "as"
  "hide"
  "show"
  "to"
  "using"
  "with"
] @keyword

"@import" @keyword.import

(module) @module

[
  (attribute_flag)
  (default)
  (global)
  (important)
  (optional)
] @keyword.modifier
