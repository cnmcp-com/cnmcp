import entities from '../lib/html-entities.json';
import { marked } from '../vendor/marked/marked.mjs';

function decode(value = '') {
  return value.replace(/&(#(?:x[0-9a-f]+|[0-9]+)|[a-z][a-z0-9]+);/gi, (raw, key) => {
    if (key[0] !== '#') return entities[key + ';'] ?? raw;
    const n = key[1]?.toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '\ufffd';
  });
}
function safeUrl(value, image = false) {
  value = decode(value);
  if (!image && value.startsWith('#')) return value;
  if (/^\/(?!\/)/.test(value) && !/[\\\u0000-\u0020]/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return undefined;
}
function inline(tokens = []) {
  return tokens.map((t, i) => {
    const children = t.tokens ? inline(t.tokens) : decode(t.text);
    switch (t.type) {
      case 'strong': return <strong key={i}>{children}</strong>;
      case 'em': return <em key={i}>{children}</em>;
      case 'del': return <del key={i}>{children}</del>;
      case 'codespan': return <code key={i}>{t.text}</code>;
      case 'br': return <br key={i} />;
      case 'link': {
        if (t.raw === t.href) {
          const splitMatch = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/.exec(t.href);
          if (splitMatch && splitMatch.index > 0) {
            const cleanPart = t.href.slice(0, splitMatch.index).replace(/[.,;:!?)]+$/, '');
            const restPart = t.href.slice(cleanPart.length);
            const safe = safeUrl(cleanPart);
            return safe
              ? <span key={i}><a href={safe} rel="ugc noreferrer noopener">{cleanPart}</a>{decode(restPart)}</span>
              : <span key={i}>{decode(t.text)}</span>;
          }
        }
        const safe = safeUrl(t.href);
        return safe ? <a key={i} href={safe} title={t.title || undefined} rel="ugc noreferrer noopener">{children}</a> : <span key={i}>{children}</span>;
      }
      case 'image': {
        const src = safeUrl(t.href, true);
        return src ? <img key={i} src={src} alt={decode(t.text) || '文章配图'} title={t.title || undefined} loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span key={i}>{t.text}</span>;
      }
      // Preserve entities as text through React, and never execute embedded HTML.
      case 'html': return null;
      case 'escape': return t.text;
      default: return <span key={i}>{children ?? t.raw}</span>;
    }
  });
}
function blocks(tokens) {
  return tokens.map((t, i) => {
    switch (t.type) {
      case 'space': case 'html': return null;
      case 'heading': { const Tag = 'h' + Math.min(6, t.depth); return <Tag key={i}>{inline(t.tokens)}</Tag>; }
      case 'paragraph': return <p key={i}>{inline(t.tokens)}</p>;
      case 'text': return <span key={i}>{t.tokens ? inline(t.tokens) : t.text}</span>;
      case 'code': return <pre key={i}><code className={t.lang ? 'language-' + t.lang.split(/\s/)[0] : undefined}>{t.text}</code></pre>;
      case 'hr': return <hr key={i} />;
      case 'blockquote': return <blockquote key={i}>{blocks(t.tokens)}</blockquote>;
      case 'list': {
        const Tag = t.ordered ? 'ol' : 'ul';
        return <Tag key={i} start={t.ordered ? t.start : undefined}>{t.items.map((item, j) => <li key={j} className={item.task ? 'task-list-item' : undefined}>{item.task && <input type="checkbox" checked={item.checked} disabled aria-label={item.checked ? '已完成' : '未完成'} />}{blocks(item.tokens)}</li>)}</Tag>;
      }
      case 'table': return <div key={i} className="markdown-table" role="region" aria-label="内容表格" tabIndex={0}><table><thead><tr>{t.header.map((cell, j) => <th key={j} style={{textAlign: t.align[j] || undefined}}>{inline(cell.tokens)}</th>)}</tr></thead><tbody>{t.rows.map((row, j) => <tr key={j}>{row.map((cell, k) => <td key={k} style={{textAlign: t.align[k] || undefined}}>{inline(cell.tokens)}</td>)}</tr>)}</tbody></table></div>;
      default: return <p key={i}>{t.text || ''}</p>;
    }
  });
}
export function Markdown({ text = '' }) {
  return <div className="prose">{blocks(marked.lexer(String(text).replace(/\r\n?/g, '\n'), { gfm: true, breaks: true }))}</div>;
}
