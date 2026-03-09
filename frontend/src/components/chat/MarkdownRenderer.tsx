"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import type { Components } from "react-markdown";

interface MarkdownRendererProps {
  content: string;
}

/**
 * Pre-process inline citations [公司名，第X页] into <cite> HTML tags
 * so they don't conflict with Markdown link syntax.
 */
function preprocessCitations(text: string): string {
  return text.replace(
    /\[([^[\]]+?)[，,]\s*第(\d+)页\]/g,
    '<cite data-company="$1" data-page="$2"></cite>'
  );
}

const components: Components = {
  // Citation badges
  cite: ({ node, ...props }) => {
    const company = (props as Record<string, string>)["data-company"] ?? "";
    const page = (props as Record<string, string>)["data-page"] ?? "";
    return (
      <span className="mx-0.5 inline-flex items-center gap-0.5 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 align-baseline font-display text-[11px] font-medium text-[var(--ink-muted)]">
        {company}
        <span className="text-[var(--ink-faint)]">p.{page}</span>
      </span>
    );
  },

  // Table
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-md border border-[var(--border)]">
      <table className="w-full text-[13px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[var(--surface-sunken)]">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="border-b border-[var(--border)] px-3 py-2 text-left font-medium text-[var(--ink)]">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-[var(--border)] px-3 py-2 text-[var(--ink-secondary)]">
      {children}
    </td>
  ),

  // Headings
  h1: ({ children }) => (
    <h1 className="mb-2 mt-4 text-[18px] font-semibold text-[var(--ink)]">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-3 text-[16px] font-semibold text-[var(--ink)]">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-1.5 mt-2.5 text-[15px] font-medium text-[var(--ink)]">{children}</h3>
  ),

  // Lists
  ul: ({ children }) => (
    <ul className="my-1.5 ml-4 list-disc space-y-0.5 text-[var(--ink-secondary)]">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-1.5 ml-4 list-decimal space-y-0.5 text-[var(--ink-secondary)]">{children}</ol>
  ),

  // Code
  code: ({ className, children, ...props }) => {
    const isBlock = className?.includes("language-");
    if (isBlock) {
      return (
        <code className={`${className} block`} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-[var(--surface-sunken)] px-1 py-0.5 text-[12px] font-mono text-[var(--ink)]" {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-md bg-[var(--surface-sunken)] p-3 text-[12px] leading-relaxed">
      {children}
    </pre>
  ),

  // Paragraph
  p: ({ children }) => <p className="my-1.5 leading-relaxed">{children}</p>,

  // Strong
  strong: ({ children }) => (
    <strong className="font-semibold text-[var(--ink)]">{children}</strong>
  ),
};

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const processed = preprocessCitations(content);

  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={components}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
