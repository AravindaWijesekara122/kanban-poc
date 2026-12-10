import { renderMarkdown } from '../../../shared/lib/markdown'
import { cn } from '../../../shared/lib/utils'

/** Renders user Markdown. The HTML is sanitized by DOMPurify inside `renderMarkdown` (XSS-safe). */
export function MarkdownView({ source, className }: { source: string; className?: string }) {
  return <div className={cn('markdown', className)} dangerouslySetInnerHTML={{ __html: renderMarkdown(source) }} />
}
