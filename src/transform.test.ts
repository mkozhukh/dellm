import { test, expect, describe } from "bun:test";
import { clean } from "./transform";

describe("Unicode Space Normalization", () => {
  test("converts non-breaking space to regular space", () => {
    expect(clean("hello\u00A0world")).toBe("hello world");
  });

  test("converts em space to regular space", () => {
    expect(clean("hello\u2003world")).toBe("hello world");
  });

  test("removes zero-width space", () => {
    expect(clean("hello\u200Bworld")).toBe("helloworld");
  });

  test("converts ideographic space to regular space", () => {
    expect(clean("hello\u3000world")).toBe("hello world");
  });
});

describe("Dash Normalization", () => {
  test("converts en dash to hyphen", () => {
    expect(clean("2020\u20132024")).toBe("2020-2024");
  });

  test("converts em dash to hyphen", () => {
    expect(clean("hello\u2014world")).toBe("hello-world");
  });

  test("converts figure dash to hyphen", () => {
    expect(clean("123\u2012456")).toBe("123-456");
  });
});

describe("Quote and Punctuation Normalization", () => {
  test("converts smart double quotes to straight quotes", () => {
    expect(clean("\u201CHello\u201D")).toBe('"Hello"');
  });

  test("converts smart single quotes to straight quotes", () => {
    expect(clean("\u2018Hello\u2019")).toBe("'Hello'");
  });

  test("converts ellipsis to three periods", () => {
    expect(clean("Wait\u2026")).toBe("Wait...");
  });

  test("converts bullet to hyphen", () => {
    expect(clean("\u2022 Item")).toBe("- Item");
  });
});

describe("Line Ending Normalization", () => {
  test("converts CRLF to LF", () => {
    expect(clean("line1\r\nline2")).toBe("line1\nline2");
  });
});

describe("Whitespace Cleanup", () => {
  test("removes trailing whitespace", () => {
    expect(clean("hello   \nworld  ")).toBe("hello\nworld");
  });

  test("converts multiple spaces to single space", () => {
    expect(clean("hello    world")).toBe("hello world");
  });

  test("preserves leading whitespace", () => {
    expect(clean("    indented")).toBe("    indented");
  });

  test("removes excessive blank lines", () => {
    const input = "line1\n\n\n\n\nline2";
    const result = clean(input);
    expect(result).toBe("line1\n\n\nline2");
  });

  test("can be disabled with option", () => {
    const input = "hello   world   ";
    const result = clean(input, { noWhitespaceNormalization: true });
    expect(result).toBe("hello   world   ");
  });
});

describe("Double-Dash Normalization", () => {
  test("converts -- to - in regular text", () => {
    expect(clean("hello -- world")).toBe("hello - world");
  });

  test("converts -- to - when attached to words", () => {
    expect(clean("hello--world")).toBe("hello-world");
  });

  test("converts -- at end of line", () => {
    expect(clean("important --\nthe takeaway")).toBe("important -\nthe takeaway");
  });

  test("converts -- at start of line", () => {
    expect(clean("text\n-- side note")).toBe("text\n- side note");
  });

  test("does not touch --- (horizontal rule / yaml frontmatter)", () => {
    expect(clean("---\ntitle: test\n---")).toBe("---\ntitle: test\n---");
  });

  test("does not touch ---- or longer sequences", () => {
    expect(clean("--------")).toBe("--------");
  });

  test("does not shorten --- or longer runs inline", () => {
    expect(clean("text --- text")).toBe("text --- text");
    expect(clean("text ----- text")).toBe("text ----- text");
    expect(clean("text ---")).toBe("text ---");
    expect(clean("--- text")).toBe("--- text");
  });

  test("does not touch setext heading underline", () => {
    expect(clean("Heading\n--")).toBe("Heading\n--");
  });

  test("does not touch table separators", () => {
    expect(clean("| a | b |\n|--|--|\n| 1 | 2 |")).toBe("| a | b |\n|--|--|\n| 1 | 2 |");
  });

  test("preserves -- inside fenced code blocks", () => {
    const input = "```\nfoo -- bar\n--flag value\n```";
    expect(clean(input)).toBe("```\nfoo -- bar\n--flag value\n```");
  });

  test("preserves -- inside inline code", () => {
    expect(clean("use `--verbose` flag")).toBe("use `--verbose` flag");
    expect(clean("use `foo -- bar` here")).toBe("use `foo -- bar` here");
  });
});

describe("Code Block Preservation", () => {
  test("preserves smart quotes in inline code", () => {
    expect(clean("Use `\u201Cquotes\u201D` here")).toBe('Use `\u201Cquotes\u201D` here');
  });

  test("preserves smart quotes in fenced code blocks", () => {
    const input = "```\n\u201CHello\u201D\n```";
    const result = clean(input);
    expect(result).toBe("```\n\u201CHello\u201D\n```");
  });

  test("normalizes quotes outside code blocks while preserving inside", () => {
    const input = '\u201COutside\u201D and `\u201Cinside\u201D`';
    const result = clean(input);
    expect(result).toBe('"Outside" and `\u201Cinside\u201D`');
  });

  test("preserves whitespace in fenced code blocks", () => {
    const input = "```\n    indented code   \n```";
    const result = clean(input);
    expect(result).toBe("```\n    indented code   \n```");
  });

  test("handles tilde-fenced code blocks", () => {
    const input = "~~~\n\u201CHello\u201D\n~~~";
    const result = clean(input);
    expect(result).toBe("~~~\n\u201CHello\u201D\n~~~");
  });
});

describe("Integration", () => {
  test("processes mixed content correctly", () => {
    const input = `# Hello\u00A0World

This is a \u201Cquote\u201D with an em\u2014dash.

\`\`\`javascript
const x = \u201Ccode quote\u201D;
\`\`\`

Regular text with inline \`\u201Ccode\u201D\` preserved.`;

    const expected = `# Hello World

This is a "quote" with an em-dash.

\`\`\`javascript
const x = \u201Ccode quote\u201D;
\`\`\`

Regular text with inline \`\u201Ccode\u201D\` preserved.`;

    expect(clean(input)).toBe(expected);
  });
});
