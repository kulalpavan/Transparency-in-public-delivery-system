import React from 'react'

interface MarkdownRendererProps {
  content: string
  className?: string
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  const renderContent = () => {
    // Split content into lines
    const lines = content.split('\n')
    const elements: React.ReactNode[] = []
    let listItems: string[] = []
    let listType: 'bullet' | 'number' | null = null
    let currentParagraph: string[] = []

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        elements.push(
          <p key={`p-${elements.length}`} className="mb-4 leading-relaxed text-black">
            {formatInlineText(currentParagraph.join(' '))}
          </p>
        )
        currentParagraph = []
      }
    }

    const flushList = () => {
      if (listItems.length > 0) {
        if (listType === 'bullet') {
          elements.push(
            <ul key={`ul-${elements.length}`} className="mb-4 space-y-2 ml-6">
              {listItems.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0"></span>
                  <span className="flex-1 text-black">{formatInlineText(item)}</span>
                </li>
              ))}
            </ul>
          )
        } else {
          elements.push(
            <ol key={`ol-${elements.length}`} className="mb-4 space-y-2 ml-6">
              {listItems.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="text-primary font-bold min-w-[24px]">{i + 1}.</span>
                  <span className="flex-1 text-black">{formatInlineText(item)}</span>
                </li>
              ))}
            </ol>
          )
        }
        listItems = []
        listType = null
      }
    }

    lines.forEach((line, index) => {
      const trimmedLine = line.trim()

      // Headings
      if (trimmedLine.startsWith('### ')) {
        flushParagraph()
        flushList()
        elements.push(
          <h3 key={`h3-${index}`} className="text-lg font-bold text-black mb-2 mt-4">
            {formatInlineText(trimmedLine.substring(4))}
          </h3>
        )
      } else if (trimmedLine.startsWith('## ')) {
        flushParagraph()
        flushList()
        elements.push(
          <h2 key={`h2-${index}`} className="text-xl font-bold text-black mb-3 mt-6">
            {formatInlineText(trimmedLine.substring(3))}
          </h2>
        )
      } else if (trimmedLine.startsWith('# ')) {
        flushParagraph()
        flushList()
        elements.push(
          <h1 key={`h1-${index}`} className="text-2xl font-bold text-black mb-4 mt-6">
            {formatInlineText(trimmedLine.substring(2))}
          </h1>
        )
      }
      // Bullet list
      else if (trimmedLine.match(/^[•\-\*]\s+/)) {
        flushParagraph()
        if (listType !== 'bullet') {
          flushList()
          listType = 'bullet'
        }
        listItems.push(trimmedLine.replace(/^[•\-\*]\s+/, ''))
      }
      // Numbered list
      else if (trimmedLine.match(/^\d+\.\s+/)) {
        flushParagraph()
        if (listType !== 'number') {
          flushList()
          listType = 'number'
        }
        listItems.push(trimmedLine.replace(/^\d+\.\s+/, ''))
      }
      // Bold section headers (lines ending with colon)
      else if (trimmedLine.endsWith(':') && trimmedLine.length < 80 && !trimmedLine.includes('.')) {
        flushParagraph()
        flushList()
        elements.push(
          <div key={`bold-${index}`} className="font-bold text-black mb-2 mt-3">
            {formatInlineText(trimmedLine)}
          </div>
        )
      }
      // Empty line
      else if (trimmedLine === '') {
        flushParagraph()
        flushList()
      }
      // Regular paragraph
      else {
        if (listType !== null) {
          flushList()
        }
        currentParagraph.push(line)
      }
    })

    // Flush any remaining content
    flushParagraph()
    flushList()

    return elements
  }

  const formatInlineText = (text: string) => {
    const parts: React.ReactNode[] = []
    let remaining = text
    let key = 0

    // Process **bold** text
    const boldRegex = /\*\*(.+?)\*\*/g
    let lastIndex = 0
    let match

    while ((match = boldRegex.exec(remaining)) !== null) {
      // Add text before the match
      if (match.index > lastIndex) {
        parts.push(
          <span key={`text-${key++}`}>
            {processItalicsAndCode(remaining.substring(lastIndex, match.index))}
          </span>
        )
      }
      // Add bold text
      parts.push(
        <strong key={`bold-${key++}`} className="font-black text-neutral-900">
          {processItalicsAndCode(match[1])}
        </strong>
      )
      lastIndex = match.index + match[0].length
    }

    // Add remaining text
    if (lastIndex < remaining.length) {
      parts.push(
        <span key={`text-${key++}`}>
          {processItalicsAndCode(remaining.substring(lastIndex))}
        </span>
      )
    }

    return parts.length > 0 ? parts : remaining
  }

  const processItalicsAndCode = (text: string): React.ReactNode => {
    const parts: React.ReactNode[] = []
    let key = 0

    // Process `code` text
    const codeRegex = /`(.+?)`/g
    let lastIndex = 0
    let match

    while ((match = codeRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index))
      }
      parts.push(
        <code key={`code-${key++}`} className="px-2 py-0.5 rounded bg-neutral-100 text-primary font-mono text-xs">
          {match[1]}
        </code>
      )
      lastIndex = match.index + match[0].length
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex))
    }

    return parts.length > 0 ? parts : text
  }

  return (
    <div className={`markdown-content ${className}`}>
      {renderContent()}
    </div>
  )
}
