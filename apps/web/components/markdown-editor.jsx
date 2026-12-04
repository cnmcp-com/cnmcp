import { useRef, useState } from 'react';
import { Markdown } from './markdown.jsx';
import { uploadImage } from '../lib/images.mjs';

export function MarkdownEditor({ id, value, onChange, maxLength = 12000, rows = 14, placeholder = '', onUploadState = () => {} }) {
  const [preview, setPreview] = useState(false), [uploading, setUploading] = useState(false), [error, setError] = useState('');
  const textarea = useRef(null), input = useRef(null), current = useRef(value);
  current.current = value;
  function insert(text, start = textarea.current?.selectionStart ?? current.current.length, end = textarea.current?.selectionEnd ?? start) {
    const next = current.current.slice(0, start) + text + current.current.slice(end);
    if ([...next].length > maxLength) { setError('插入后超过字数上限，请先精简正文。'); return; }
    onChange(next);
    requestAnimationFrame(() => { textarea.current?.focus(); textarea.current?.setSelectionRange(start + text.length, start + text.length); });
  }
  async function upload(file) {
    if (!file || uploading) return;
    setUploading(true); onUploadState(true); setError('');
    try {
      const image = await uploadImage(file);
      // Append to the current value, so typing during upload cannot be overwritten.
      insert('\n\n' + image.markdown + '\n', current.current.length, current.current.length);
    } catch (e) { setError(e.message); }
    finally { setUploading(false); onUploadState(false); if (input.current) input.current.value = ''; }
  }
  return <div className="editor" aria-busy={uploading}>
    <div className="editor-toolbar">
      <div className="editor-tools">
        <button type="button" disabled={preview || uploading} onClick={() => insert('**加粗文字**')}>加粗</button>
        <button type="button" disabled={preview || uploading} onClick={() => insert('\n\n## 小标题\n')}>标题</button>
        <button type="button" disabled={preview || uploading} onClick={() => insert('\n\n```\n代码\n```\n')}>代码</button>
        <button type="button" disabled={uploading} onClick={() => input.current?.click()}>{uploading ? '图片上传中…' : '上传图片'}</button>
      </div>
      <button type="button" className="text-button" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? '继续编辑' : '预览'}</button>
    </div>
    <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="选择上传图片" onChange={e => upload(e.target.files?.[0])} />
    {preview ? <div className="markdown-preview"><Markdown text={value || '暂无正文，返回编辑后开始书写。'} /></div> : <textarea ref={textarea} id={id} value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} rows={rows} placeholder={placeholder} onPaste={e => {
      const file = [...e.clipboardData.items].find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile();
      if (file) { e.preventDefault(); upload(file); }
    }} onDragOver={e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); }} onDrop={e => {
      if (e.dataTransfer.files.length) { e.preventDefault(); upload(e.dataTransfer.files[0]); }
    }} />}
    <div className="editor-help">支持 Markdown 标题、列表、表格、代码块和图片；可粘贴或拖入图片，单张不超过 5 MB。</div>
    {error && <p className="editor-error" role="alert">{error}</p>}
  </div>;
}
