#include <stdio.h>
#include <stdlib.h>

// System cmark-gfm is used only by the macOS acceptance harness.
extern char *cmark_markdown_to_html(const char *text, size_t length, int options);

int main(void) {
    char input[16384];
    size_t size = fread(input, 1, sizeof(input), stdin);
    if (ferror(stdin) || (size == sizeof(input) && fgetc(stdin) != EOF)) return 1;
    char *html = cmark_markdown_to_html(input, size, 0);
    if (!html) return 1;
    int result = fputs(html, stdout);
    free(html);
    return result == EOF;
}
