(function (root) {
  'use strict';

  /**
   * Escape HTML special characters so untrusted text cannot execute as markup.
   */
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Sanitize URLs for links and images, blocking javascript:/data: payloads.
   */
  function sanitizeUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '#';
    if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
      return escapeHtml(trimmed);
    }
    if (/^(https?:|mailto:)/i.test(trimmed)) {
      return escapeHtml(trimmed);
    }
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      return escapeHtml(trimmed);
    }
    return '#';
  }

  function slugify(text) {
    return String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  }

  /**
   * Parse YAML-style key/value frontmatter delimited by --- lines.
   */
  function parseFrontmatter(raw) {
    const normalized = String(raw || '').replace(/\r\n?/g, '\n');
    const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) {
      return { meta: {}, body: normalized };
    }

    const meta = {};
    const lines = match[1].split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const key = line.slice(0, colonIdx).trim().toLowerCase();
      let value = line.slice(colonIdx + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      if (key === 'tags') {
        const cleaned = value.replace(/^\[/, '').replace(/\]$/, '');
        meta.tags = cleaned
          .split(',')
          .map(function (t) {
            return t.trim().replace(/^["']|["']$/g, '');
          })
          .filter(Boolean);
      } else {
        meta[key] = value;
      }
    }

    return { meta: meta, body: match[2] };
  }

  /**
   * Parse inline Markdown syntax safely after protecting inline code spans.
   */
  function parseInline(rawText) {
    const codeTokens = [];
    let text = String(rawText || '');

    // Protect inline code before HTML escaping or emphasis matching.
    text = text.replace(/`([^`\n]+)`/g, function (_, code) {
      const idx = codeTokens.length;
      codeTokens.push('<code>' + escapeHtml(code) + '</code>');
      return '\u0000CODE' + idx + '\u0000';
    });

    text = escapeHtml(text);

    // Images: ![alt](url)
    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (_, alt, url) {
      return '<img src="' + sanitizeUrl(url) + '" alt="' + alt + '" loading="lazy">';
    });

    // Links: [label](url)
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, url) {
      const safeUrl = sanitizeUrl(url);
      const isExternal = /^https?:/i.test(safeUrl);
      const extra = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + safeUrl + '"' + extra + '>' + label + '</a>';
    });

    // Strikethrough: ~~text~~
    text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');

    // Bold + Italic: ***text*** or ___text___
    text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');

    // Bold: **text** or __text__
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/(^|[^\w])__([^_]+)__([^\w]|$)/g, '$1<strong>$2</strong>$3');

    // Italic: *text* or _text_ (protect snake_case identifiers)
    text = text.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    text = text.replace(/(^|[^\w])_([^_\n]+)_([^\w]|$)/g, '$1<em>$2</em>$3');

    // Restore inline code tokens
    text = text.replace(/\u0000CODE(\d+)\u0000/g, function (_, idx) {
      return codeTokens[Number(idx)] || '';
    });

    return text;
  }

  function isTableSeparator(line) {
    return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
  }

  function splitTableRow(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
    return trimmed.split('|').map(function (cell) {
      return cell.trim();
    });
  }

  function parseTableAlignments(separatorLine) {
    return splitTableRow(separatorLine).map(function (cell) {
      const left = cell.startsWith(':');
      const right = cell.endsWith(':');
      if (left && right) return 'center';
      if (right) return 'right';
      return 'left';
    });
  }

  /**
   * Convert Markdown source (without frontmatter) into semantic HTML.
   */
  function parseMarkdown(markdown) {
    const normalized = String(markdown || '').replace(/\r\n?/g, '\n');
    const codeBlocks = [];

    // Extract fenced code blocks before block parsing.
    const withPlaceholders = normalized.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
      const idx = codeBlocks.length;
      const cleanLang = escapeHtml((lang || 'text').trim());
      const cleanCode = escapeHtml(code.replace(/\n$/, ''));
      codeBlocks.push(
        '<div class="code-block">' +
          '<div class="code-header">' +
            '<span>' + cleanLang + '</span>' +
            '<button type="button" class="code-copy-btn">Copy</button>' +
          '</div>' +
          '<pre><code>' + cleanCode + '</code></pre>' +
        '</div>'
      );
      return '\n\u0000BLOCK' + idx + '\u0000\n';
    });

    const lines = withPlaceholders.split('\n');
    const htmlParts = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        htmlParts.push(codeBlocks[Number(blockMatch[1])] || '');
        i += 1;
        continue;
      }

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed.replace(/\s+/g, ''))) {
        htmlParts.push('<hr>');
        i += 1;
        continue;
      }

      // Heading (# to ######)
      const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2];
        const id = slugify(stripMarkdown(text));
        htmlParts.push('<h' + level + ' id="' + id + '">' + parseInline(text) + '</h' + level + '>');
        i += 1;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trimmed)) {
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }
        const innerParagraphs = quoteLines
          .join('\n')
          .split(/\n{2,}/)
          .map(function (p) {
            return '<p>' + parseInline(p.replace(/\n/g, ' ')) + '</p>';
          })
          .join('');
        htmlParts.push('<blockquote>' + innerParagraphs + '</blockquote>');
        continue;
      }

      // Table (header row + separator row)
      if (trimmed.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        const headers = splitTableRow(lines[i]);
        const aligns = parseTableAlignments(lines[i + 1]);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) {
          rows.push(splitTableRow(lines[i]));
          i += 1;
        }
        let tableHtml = '<div class="table-wrap"><table><thead><tr>';
        for (let h = 0; h < headers.length; h += 1) {
          const align = aligns[h] ? ' style="text-align:' + aligns[h] + '"' : '';
          tableHtml += '<th' + align + '>' + parseInline(headers[h]) + '</th>';
        }
        tableHtml += '</tr></thead><tbody>';
        for (let r = 0; r < rows.length; r += 1) {
          tableHtml += '<tr>';
          for (let c = 0; c < headers.length; c += 1) {
            const cellAlign = aligns[c] ? ' style="text-align:' + aligns[c] + '"' : '';
            tableHtml += '<td' + cellAlign + '>' + parseInline(rows[r][c] || '') + '</td>';
          }
          tableHtml += '</tr>';
        }
        tableHtml += '</tbody></table></div>';
        htmlParts.push(tableHtml);
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push('<li>' + parseInline(lines[i].trim().replace(/^[-*+]\s+/, '')) + '</li>');
          i += 1;
        }
        htmlParts.push('<ul>' + items.join('') + '</ul>');
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const orderedItems = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          orderedItems.push('<li>' + parseInline(lines[i].trim().replace(/^\d+\.\s+/, '')) + '</li>');
          i += 1;
        }
        htmlParts.push('<ol>' + orderedItems.join('') + '</ol>');
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\u0000BLOCK\d+\u0000$/.test(lines[i].trim()) &&
        !/^(#{1,6})\s+/.test(lines[i]) &&
        !/^>\s?/.test(lines[i].trim()) &&
        !/^[-*+]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim()) &&
        !/^([-*_])\1{2,}$/.test(lines[i].trim().replace(/\s+/g, '')) &&
        !(lines[i].indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        paraLines.push(lines[i].trim());
        i += 1;
      }
      if (paraLines.length > 0) {
        htmlParts.push('<p>' + parseInline(paraLines.join(' ')) + '</p>');
      }
    }

    return htmlParts.join('\n');
  }

  function stripMarkdown(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^>\s?/gm, '')
      .replace(/(^|[^\w])_+|_+([^\w]|$)/g, '$1$2')
      .replace(/[*~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function estimateReadTime(text) {
    const words = stripMarkdown(text).split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.ceil(words / 210));
    return minutes + ' min read';
  }

  /**
   * Parse a full Markdown document (frontmatter + body) into structured article data.
   */
  function parseDocument(raw, slug) {
    const parsed = parseFrontmatter(raw);
    const meta = parsed.meta;
    let body = parsed.body.trim();

    let title = meta.title || '';
    const leadingHeading = body.match(/^#\s+(.+)\n*/);
    if (!title && leadingHeading) {
      title = stripMarkdown(leadingHeading[1]);
      body = body.slice(leadingHeading[0].length).trim();
    } else if (title && leadingHeading && stripMarkdown(leadingHeading[1]).toLowerCase() === title.toLowerCase()) {
      body = body.slice(leadingHeading[0].length).trim();
    }

    if (!title) {
      title = slug ? slug.replace(/-/g, ' ') : 'Untitled Post';
    }

    let summary = meta.summary || '';
    if (!summary) {
      const blocks = body.split(/\n{2,}/);
      for (let i = 0; i < blocks.length; i += 1) {
        const candidate = blocks[i].trim();
        if (candidate && !candidate.startsWith('#') && !candidate.startsWith('```') && !candidate.startsWith('|')) {
          const plain = stripMarkdown(candidate);
          summary = plain.length > 180 ? plain.slice(0, 177).trimEnd() + '...' : plain;
          break;
        }
      }
    }

    return {
      slug: slug || slugify(title),
      title: title,
      date: meta.date || '',
      summary: summary,
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      author: meta.author || 'Microwave8027',
      readTime: estimateReadTime(body),
      html: parseMarkdown(body)
    };
  }

  const api = {
    parseDocument: parseDocument,
    parseMarkdown: parseMarkdown,
    parseFrontmatter: parseFrontmatter,
    estimateReadTime: estimateReadTime,
    stripMarkdown: stripMarkdown
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.MarkdownParser = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
