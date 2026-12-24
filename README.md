# tree-sitter-scss

[![CI](https://github.com/grammar-grove/tree-sitter-scss/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-scss/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for SCSS, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [tree-sitter-grammars/tree-sitter-scss](https://github.com/tree-sitter-grammars/tree-sitter-scss) at commit
`5da5ba71`, without its history, which holds sample stylesheets with no license. Upstream changes are applied by hand,
never merged; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced commit.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Known limitations

- Only the `.scss` syntax is parsed, not the indented `.sass` syntax, which is another language.
- Templates that generate SCSS (such as ERB `<%= ... %>` in `.scss.erb` files) need their template language run first.
- To tell `a:hover {` from `name:value;` the scanner reads ahead to the next `{`, `;` or `}`. A generated line with
  thousands of colons before the next of these takes quadratic time (20,000 colons: about 7 seconds).

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

[MIT](LICENSE), with the upstream authors' copyright retained. `grammar/css.js`, which `grammar.js` extends, is
vendored from [tree-sitter-css](https://github.com/tree-sitter/tree-sitter-css) (MIT, Max Brunsfeld), and the external
scanner derives from its scanner.
