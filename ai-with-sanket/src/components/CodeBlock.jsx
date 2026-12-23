import { useState, useMemo } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

function highlightPython(code) {
  const escaped = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const pattern = /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|class|return|import|from|as|for|in|if|elif|else|while|and|or|not|True|False|None|with|lambda|range|len|zip|enumerate|break|continue|pass|try|except)\b|\b(\d+(?:\.\d+)?(?:e-?\d+)?)\b|\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*\()/gm;

  return escaped.replace(pattern, (match, comment, str, kw, num, fn) => {
    if (comment) return `<span class="tok-com">${comment}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    if (fn) return `<span class="tok-fn">${fn}</span>`;
    return match;
  });
}

export function CodeBlock({ code, filename = 'algorithm.py' }) {
  const [copied, setCopied] = useState(false);
  const html = useMemo(() => highlightPython(code), [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="code-box">
      <div className="code-head">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Terminal size={14} color="#35D8FF" />
          {filename}
        </span>
        <button className="copy-btn" onClick={handleCopy} type="button">
          {copied ? <Check size={13} color="#22E5A8" /> : <Copy size={13} />}
          {copied ? 'Copied!' : 'Copy Code'}
        </button>
      </div>
      <pre className="code-pre">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
