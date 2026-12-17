/**
 * Split a markdown document into chunks that keep meaning together.
 *
 * Strategy: split on headings first (one topic per section), then pack
 * paragraphs into chunks of up to `maxChars`, carrying the section heading
 * into every chunk so each one makes sense on its own.
 */
export function chunkMarkdown(markdown, { maxChars = 900 } = {}) {
  const sections = markdown.split(/\n(?=#{1,3} )/);
  const chunks = [];

  for (const section of sections) {
    const lines = section.trim().split('\n');
    const heading = lines[0].startsWith('#') ? lines[0].replace(/^#+\s*/, '') : '';
    const body = heading ? lines.slice(1).join('\n') : section;
    const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

    let current = '';
    for (const p of paragraphs) {
      if (current && current.length + p.length > maxChars) {
        chunks.push(withHeading(heading, current));
        current = '';
      }
      current += (current ? '\n\n' : '') + p;
    }
    if (current) chunks.push(withHeading(heading, current));
  }
  return chunks;
}

function withHeading(heading, text) {
  return heading ? `${heading}\n${text}` : text;
}
