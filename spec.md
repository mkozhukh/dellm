# dellm Specification

Remove LLM artifacts and normalize formatting in markdown files.

## Unicode Space Normalization

Convert Unicode space characters to ASCII space (U+0020):

| Character | Code Point | Action |
|-----------|------------|--------|
| Non-breaking space | U+00A0 | → space |
| En space | U+2002 | → space |
| Em space | U+2003 | → space |
| Three-per-em space | U+2004 | → space |
| Four-per-em space | U+2005 | → space |
| Six-per-em space | U+2006 | → space |
| Figure space | U+2007 | → space |
| Punctuation space | U+2008 | → space |
| Thin space | U+2009 | → space |
| Hair space | U+200A | → space |
| Zero-width space | U+200B | → remove |
| Medium mathematical space | U+205F | → space |
| Ideographic space | U+3000 | → space |

## Dash Normalization

Convert dash characters to ASCII hyphen-minus (U+002D):

| Character | Code Point | Action |
|-----------|------------|--------|
| Hyphen | U+2010 | → `-` |
| Non-breaking hyphen | U+2011 | → `-` |
| Figure dash | U+2012 | → `-` |
| En dash | U+2013 | → `-` |
| Em dash | U+2014 | → `-` |
| Horizontal bar | U+2015 | → `-` |

## Quote and Punctuation Normalization

Applied **outside code blocks only**:

| Character | Code Point | Action |
|-----------|------------|--------|
| Left double quote | U+201C | → `"` |
| Right double quote | U+201D | → `"` |
| Left single quote | U+2018 | → `'` |
| Right single quote | U+2019 | → `'` |
| Ellipsis | U+2026 | → `...` |
| Bullet | U+2022 | → `-` |
| Triangular bullet | U+2023 | → `-` |
| Hyphen bullet | U+2043 | → `-` |

## Whitespace Cleanup

Applied **outside code blocks only**:

- Normalize line endings: CRLF → LF
- Remove trailing whitespace from lines
- Convert multiple consecutive spaces to single space (preserves leading indentation)
- Remove excessive blank lines (more than 2 consecutive → 2)

## Code Block Preservation

The following are preserved without quote/punctuation/whitespace modifications:

- Fenced code blocks: ` ``` ` or `~~~`
- Inline code spans: `` `code` ``

Unicode spaces and dashes are normalized everywhere including code blocks.
