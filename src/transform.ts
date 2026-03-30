// Unicode space characters to normalize to ASCII space (U+0020)
const UNICODE_SPACES: Record<string, string> = {
  '\u00A0': ' ',  // Non-breaking space
  '\u2002': ' ',  // En space
  '\u2003': ' ',  // Em space
  '\u2004': ' ',  // Three-per-em space
  '\u2005': ' ',  // Four-per-em space
  '\u2006': ' ',  // Six-per-em space
  '\u2007': ' ',  // Figure space
  '\u2008': ' ',  // Punctuation space
  '\u2009': ' ',  // Thin space
  '\u200A': ' ',  // Hair space
  '\u200B': '',   // Zero-width space (remove entirely)
  '\u205F': ' ',  // Medium mathematical space
  '\u3000': ' ',  // Ideographic space
};

// Dash characters to normalize to ASCII hyphen-minus (U+002D)
const DASHES: Record<string, string> = {
  '\u2013': '-',  // En dash
  '\u2014': '-',  // Em dash
  '\u2015': '-',  // Horizontal bar
  '\u2010': '-',  // Hyphen
  '\u2011': '-',  // Non-breaking hyphen
  '\u2012': '-',  // Figure dash
};

// Quote and punctuation replacements (only outside code blocks)
const QUOTES_AND_PUNCTUATION: Record<string, string> = {
  '\u201C': '"',  // Left double quote
  '\u201D': '"',  // Right double quote
  '\u201E': '"',  // Double low-9 quote (German/Eastern European opening)
  '\u2018': "'",  // Left single quote
  '\u2019': "'",  // Right single quote
  '\u201A': "'",  // Single low-9 quote (German/Eastern European opening)
  '\u2026': '...', // Ellipsis
  '\u2022': '-',  // Bullet
  '\u2023': '-',  // Triangular bullet
  '\u2043': '-',  // Hyphen bullet
};

interface CodeBlock {
  start: number;
  end: number;
}

function findCodeBlocks(content: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];

  // Find fenced code blocks (``` or ~~~)
  const fencedRegex = /^(```|~~~).*$\n?[\s\S]*?^\1\s*$/gm;
  let match;
  while ((match = fencedRegex.exec(content)) !== null) {
    blocks.push({ start: match.index, end: match.index + match[0].length });
  }

  // Find inline code spans
  const inlineRegex = /`[^`\n]+`/g;
  while ((match = inlineRegex.exec(content)) !== null) {
    blocks.push({ start: match.index, end: match.index + match[0].length });
  }

  return blocks.sort((a, b) => a.start - b.start);
}

function isInCodeBlock(index: number, blocks: CodeBlock[]): boolean {
  return blocks.some(block => index >= block.start && index < block.end);
}

function replaceOutsideCodeBlocks(
  content: string,
  replacements: Record<string, string>,
  blocks: CodeBlock[]
): string {
  let result = '';
  let lastIndex = 0;

  // Process character by character, but efficiently by finding all occurrences
  const chars = Object.keys(replacements);
  const regex = new RegExp(`[${chars.map(c => c.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')).join('')}]`, 'g');

  let match;
  while ((match = regex.exec(content)) !== null) {
    const idx = match.index;
    if (!isInCodeBlock(idx, blocks)) {
      result += content.slice(lastIndex, idx);
      result += replacements[match[0]];
      lastIndex = idx + match[0].length;
    }
  }

  result += content.slice(lastIndex);
  return result;
}

function normalizeDoubleDashes(content: string, blocks: CodeBlock[]): string {
  const regex = /(?<!-)--(?!-)(?=[\w \n]|$)/gm;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const idx = match.index;

    // Skip inside code blocks
    if (isInCodeBlock(idx, blocks)) continue;

    // Skip lines that are only dashes (setext headings, horizontal rules)
    const lineStart = content.lastIndexOf('\n', idx - 1) + 1;
    const lineEnd = content.indexOf('\n', idx);
    const line = content.slice(lineStart, lineEnd === -1 ? content.length : lineEnd);
    if (/^\s*-+\s*$/.test(line)) continue;

    result += content.slice(lastIndex, idx);
    result += '-';
    lastIndex = idx + 2;
  }

  result += content.slice(lastIndex);
  return result;
}

function replaceGlobally(content: string, replacements: Record<string, string>): string {
  let result = content;
  for (const [from, to] of Object.entries(replacements)) {
    result = result.split(from).join(to);
  }
  return result;
}

export interface CleanOptions {
  noWhitespaceNormalization?: boolean;
}

export function clean(content: string, options: CleanOptions = {}): string {
  let result = content;

  // Normalize line endings (CRLF → LF) - applies everywhere including code blocks
  result = result.replace(/\r\n/g, '\n');

  // Unicode space normalization - applies everywhere including code blocks
  result = replaceGlobally(result, UNICODE_SPACES);

  // Dash normalization - applies everywhere including code blocks
  result = replaceGlobally(result, DASHES);

  // Find code blocks for selective processing
  const codeBlocks = findCodeBlocks(result);

  // Quote and punctuation normalization - only outside code blocks
  result = replaceOutsideCodeBlocks(result, QUOTES_AND_PUNCTUATION, codeBlocks);

  // Double-dash normalization (-- → -)
  // Recalculate code blocks since prior replacements may have shifted positions
  const codeBlocksForDashes = findCodeBlocks(result);
  result = normalizeDoubleDashes(result, codeBlocksForDashes);

  // Whitespace cleanup (unless disabled)
  if (!options.noWhitespaceNormalization) {
    // Process line by line to handle whitespace properly
    const lines = result.split('\n');
    const processedLines: string[] = [];

    // Track if we're inside a fenced code block
    let inFencedBlock = false;
    let fenceChar = '';

    for (const line of lines) {
      // Check for fence start/end
      const fenceMatch = line.match(/^(```|~~~)/);
      if (fenceMatch) {
        if (!inFencedBlock) {
          inFencedBlock = true;
          fenceChar = fenceMatch[1];
          processedLines.push(line);
        } else if (line.startsWith(fenceChar)) {
          inFencedBlock = false;
          fenceChar = '';
          processedLines.push(line);
        } else {
          processedLines.push(line);
        }
        continue;
      }

      if (inFencedBlock) {
        // Don't modify lines inside fenced code blocks
        processedLines.push(line);
      } else {
        // Remove trailing whitespace
        let processed = line.replace(/\s+$/, '');

        // Convert multiple consecutive spaces to single space (except leading whitespace)
        const leadingMatch = processed.match(/^(\s*)/);
        const leading = leadingMatch ? leadingMatch[1] : '';
        const rest = processed.slice(leading.length);
        processed = leading + rest.replace(/ {2,}/g, ' ');

        processedLines.push(processed);
      }
    }

    result = processedLines.join('\n');

    // Remove excessive blank lines (more than 2 consecutive)
    result = result.replace(/\n{4,}/g, '\n\n\n');
  }

  return result;
}
