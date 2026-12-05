/**
 * Zero-dependency, XSS-safe Markdown renderer + deterministic task checklist toggler.
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Escape raw HTML characters before rendering Markdown syntax.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function isSafeUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('legacy/')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function renderInline(escapedText) {
  // Extract inline code spans first so formatting inside backticks isn't mutated
  const codeTokens = [];
  let text = escapedText.replace(/`([^`]+)`/g, (_, code) => {
    const token = `\u0000CODE${codeTokens.length}\u0000`;
    codeTokens.push(`<code>${code}</code>`);
    return token;
  });

  // Safe links [label](url)
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const decoded = url.replace(/&amp;/g, '&');
    if (!isSafeUrl(decoded)) {
      return `${label} (${url})`;
    }
    const isExternal = /^https?:/i.test(decoded);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${url}"${attrs}>${label}</a>`;
  });

  // Bold and italic
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');

  // Restore inline code
  return text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
}

const CHECKLIST_RE = /^(\s*[-*]\s+\[)([ xX])(\]\s+)(.*)$/;

/**
 * Render Markdown text into sanitized HTML.
 * @param {string} markdown
 * @returns {string}
 */
export function renderMarkdown(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;
  let taskIndex = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = escapeHtml(fenceMatch[1]);
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(escapeHtml(lines[i]));
        i += 1;
      }
      i += 1; // consume closing ```
      const langAttr = lang ? ` data-lang="${lang}"` : '';
      html.push(`<pre${langAttr}><code>${codeLines.join('\n')}</code></pre>`);
      continue;
    }

    // Blank line
    if (/^\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:---+|===+|\*\*\*+)\s*$/.test(line)) {
      html.push('<hr>');
      i += 1;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length + 1; // h2..h5 inside room body (h1 is room title)
      const tag = `h${Math.min(level, 6)}`;
      html.push(`<${tag}>${renderInline(escapeHtml(headingMatch[2]))}</${tag}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(renderInline(escapeHtml(lines[i].replace(/^\s*>\s?/, ''))));
        i += 1;
      }
      html.push(`<blockquote><p>${quoteLines.join('<br>')}</p></blockquote>`);
      continue;
    }

    // Simple Markdown pipe table (header + separator + rows)
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const splitCells = (rowLine) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => renderInline(escapeHtml(cell.trim())));

      const headers = splitCells(line);
      i += 2; // skip header and separator
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) {
        rows.push(splitCells(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`
        : '';
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list or checklist
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      let hasTasks = false;
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const taskMatch = lines[i].match(CHECKLIST_RE);
        if (taskMatch) {
          hasTasks = true;
          const checked = taskMatch[2].toLowerCase() === 'x';
          const content = renderInline(escapeHtml(taskMatch[4]));
          items.push(
            `<li class="task-item"><label><input type="checkbox" data-task-index="${taskIndex}"${checked ? ' checked' : ''}><span>${content}</span></label></li>`
          );
          taskIndex += 1;
        } else {
          const content = renderInline(escapeHtml(lines[i].replace(/^\s*[-*]\s+/, '')));
          items.push(`<li>${content}</li>`);
        }
        i += 1;
      }
      const cls = hasTasks ? ' class="checklist"' : '';
      html.push(`<ul${cls}>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const content = renderInline(escapeHtml(lines[i].replace(/^\s*\d+\.\s+/, '')));
        items.push(`<li>${content}</li>`);
        i += 1;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (consume until blank line or block boundary)
    const paraLines = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*(?:---+|===+|\*\*\*+)\s*$/.test(lines[i])
    ) {
      paraLines.push(renderInline(escapeHtml(lines[i])));
      i += 1;
    }
    html.push(`<p>${paraLines.join('<br>')}</p>`);
  }

  return html.join('\n');
}

/**
 * Toggle the Nth checklist item (`data-task-index`) in raw Markdown outside fenced code blocks.
 * @param {string} markdown
 * @param {number} targetIndex
 * @returns {string}
 */
export function toggleChecklistAt(markdown, targetIndex) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  let inFence = false;
  let currentIdx = 0;

  for (let i = 0; i < lines.length; i += 1) {
    if (/^```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = lines[i].match(CHECKLIST_RE);
    if (match) {
      if (currentIdx === targetIndex) {
        const nextMark = match[2].toLowerCase() === 'x' ? ' ' : 'x';
        lines[i] = `${match[1]}${nextMark}${match[3]}${match[4]}`;
        break;
      }
      currentIdx += 1;
    }
  }

  return lines.join('\n');
}
