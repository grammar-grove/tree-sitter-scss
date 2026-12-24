#include "tree_sitter/parser.h"

#include <wctype.h>

enum TokenType {
    DESCENDANT_OP,
    PSEUDO_CLASS_SELECTOR_COLON,
    ERROR_RECOVERY,
    CONCAT,
};

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

// A declaration cannot hold this many colons outside brackets and strings, so a line that does is a selector list.
#define MAX_COLONS 256

// Reads ahead to the `{`, `;` or `}` that ends a selector or declaration and tells whether it is the `{` of a selector.
// The braces of `#{...}` interpolations, strings and comments do not end it. Each `a:hover` in a selector list reads
// ahead again, so the read stops after MAX_COLONS colons to keep a long list from taking quadratic time.
static bool is_selector_ahead(TSLexer *lexer) {
    int32_t quote = 0;
    uint32_t depth = 0;
    uint32_t parens = 0;
    uint32_t colons = 0;
    while (!lexer->eof(lexer)) {
        int32_t c = lexer->lookahead;
        if (depth == 0 && !quote && (c == '{' || c == ';' || c == '}')) {
            return c == '{';
        }
        if (c == ':' && depth == 0 && parens == 0 && !quote && ++colons > MAX_COLONS) {
            return true;
        }
        advance(lexer);
        if (c == '#' && lexer->lookahead == '{') {
            advance(lexer);
            depth++;
        } else if (c == '}' && depth > 0) {
            depth--;
        } else if (c == '(' && !quote) {
            parens++;
        } else if (c == ')' && !quote && parens > 0) {
            parens--;
        } else if (c == '/' && lexer->lookahead == '/' && !quote && parens == 0) {
            // A line comment, but not the `//` of `url(//host)`.
            while (!lexer->eof(lexer) && lexer->lookahead != '\n') {
                advance(lexer);
            }
        } else if (c == '\\' && !lexer->eof(lexer)) {
            advance(lexer);
        } else if (quote) {
            if (c == quote || c == '\n') {
                quote = 0;
            }
        } else if (c == '"' || c == '\'') {
            quote = c;
        } else if (c == '/' && lexer->lookahead == '*') {
            advance(lexer);
            int32_t previous = 0;
            while (!lexer->eof(lexer) && !(previous == '*' && lexer->lookahead == '/')) {
                previous = lexer->lookahead;
                advance(lexer);
            }
        }
    }
    return false;
}

void *tree_sitter_scss_external_scanner_create() { return NULL; }

void tree_sitter_scss_external_scanner_destroy(void *payload) {}

void tree_sitter_scss_external_scanner_reset(void *payload) {}

unsigned tree_sitter_scss_external_scanner_serialize(void *payload, char *buffer) { return 0; }

void tree_sitter_scss_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {}

bool tree_sitter_scss_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
    if (valid_symbols[ERROR_RECOVERY]) {
        return false;
    }

    if (valid_symbols[CONCAT]) {
        if (iswalnum(lexer->lookahead) || lexer->lookahead == '#' || lexer->lookahead == '-' ||
            lexer->lookahead == '_' || lexer->lookahead == '\\' || lexer->lookahead >= 0x80) {
            lexer->result_symbol = CONCAT;
            if (lexer->lookahead == '#') {
                lexer->mark_end(lexer);
                advance(lexer);
                return lexer->lookahead == '{';
            }
            return true;
        }
    }

    if (iswspace(lexer->lookahead) && valid_symbols[DESCENDANT_OP]) {
        lexer->result_symbol = DESCENDANT_OP;

        skip(lexer);
        while (iswspace(lexer->lookahead)) {
            skip(lexer);
        }
        lexer->mark_end(lexer);

        if (lexer->lookahead == '#' || lexer->lookahead == '.' || lexer->lookahead == '[' || lexer->lookahead == '-' ||
            lexer->lookahead == '*' || lexer->lookahead == '&' || iswalnum(lexer->lookahead)) {
            return true;
        }

        if (lexer->lookahead == ':') {
            advance(lexer);
            if (iswspace(lexer->lookahead)) {
                return false;
            }
            return is_selector_ahead(lexer);
        }
    }

    if (valid_symbols[PSEUDO_CLASS_SELECTOR_COLON]) {
        while (iswspace(lexer->lookahead)) {
            skip(lexer);
        }
        if (lexer->lookahead == ':') {
            advance(lexer);
            // Sass reads `name: {` and `name: value {` as nested properties, not as a selector.
            if (lexer->lookahead == ':' || lexer->lookahead == '{' || iswspace(lexer->lookahead)) {
                return false;
            }
            lexer->mark_end(lexer);
            // We need a { to be a pseudo class selector, a ; indicates a property
            if (is_selector_ahead(lexer)) {
                lexer->result_symbol = PSEUDO_CLASS_SELECTOR_COLON;
                return true;
            }
            return false;
        }
    }

    return false;
}
