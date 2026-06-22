import { useEffect, useRef, useState } from 'react'

import {
  buildFallbackReply,
  quickQuestions,
  welcomeMessage,
} from '@/components/chat/faqFallback'

type ChatRole = 'user' | 'assistant'
type MessageSource = 'user' | 'assistant' | 'fallback' | 'system'
type AssistantMode = 'unknown' | 'assistant' | 'fallback'

type ChatMessage = {
  role: ChatRole
  content: string
  ts: number
  source: MessageSource
}

type AssistantApiResponse = {
  success: boolean
  message: string | string[]
  data?: {
    mode: 'assistant' | 'local_fallback'
    fallback_required: boolean
    answer: string | null
    model: string | null
    message: string | null
  }
}

function createInitialMessage(): ChatMessage {
  return {
    role: 'assistant',
    content: welcomeMessage,
    ts: Date.now(),
    source: 'system',
  }
}

export default function FaqChatbot() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isThinking, setIsThinking] = useState(false)
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('unknown')
  const [messages, setMessages] = useState<ChatMessage[]>([createInitialMessage()])

  const listRef = useRef<HTMLDivElement | null>(null)
  const activeRequestRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) return

    const element = listRef.current
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  }, [open, messages.length, isThinking])

  function addMessage(
    role: ChatRole,
    content: string,
    source: MessageSource,
  ) {
    setMessages((previous) => [
      ...previous,
      { role, content, ts: Date.now(), source },
    ])
  }

  function buildHistoryPayload() {
    return messages
      .filter((message) => message.source !== 'system')
      .slice(-6)
      .map((message) => ({
        role: message.role,
        content: message.content,
      }))
  }

  async function fetchAssistantReply(
    userText: string,
    signal?: AbortSignal,
  ) {
    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/api/ai/assistant`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal,
        body: JSON.stringify({
          message: userText,
          history: buildHistoryPayload(),
        }),
      },
    )

    if (!response.ok) {
      throw new Error(`Assistant request failed with status ${response.status}`)
    }

    const payload: AssistantApiResponse = await response.json()

    if (!payload.success) {
      throw new Error('Assistant request was not successful.')
    }

    return payload.data
  }

  function replyWithFallback(userText: string, reason?: string | null) {
    setAssistantMode('fallback')

    const fallbackText = buildFallbackReply(userText)
    const prefix = reason
      ? `${reason}\n\n`
      : 'I am using the local guide fallback right now.\n\n'

    addMessage('assistant', `${prefix}${fallbackText}`, 'fallback')
  }

  function resetConversation() {
    activeRequestRef.current?.abort()
    activeRequestRef.current = null
    setIsThinking(false)
    setAssistantMode('unknown')
    setInput('')
    setMessages([createInitialMessage()])
  }

  async function handleSend(text?: string) {
    const userText = (text ?? input).trim()
    if (!userText || isThinking) return

    addMessage('user', userText, 'user')
    setInput('')

    if (assistantMode === 'fallback') {
      replyWithFallback(userText)
      return
    }

    setIsThinking(true)
    const controller = new AbortController()
    activeRequestRef.current = controller

    try {
      const assistantResponse = await fetchAssistantReply(
        userText,
        controller.signal,
      )

      if (assistantResponse?.mode === 'assistant' && assistantResponse.answer) {
        setAssistantMode('assistant')
        addMessage('assistant', assistantResponse.answer, 'assistant')
      } else {
        replyWithFallback(userText, assistantResponse?.message)
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return
      }

      replyWithFallback(userText)
    } finally {
      activeRequestRef.current = null
      setIsThinking(false)
    }
  }

  const assistantStatusLabel =
    assistantMode === 'assistant'
      ? 'AI assistant'
      : assistantMode === 'fallback'
        ? 'FAQ fallback'
        : 'Smart guide'
  const hasConversationHistory = messages.length > 1

  return (
    <>
      <button
        onClick={() => setOpen((value) => !value)}
        style={{
          position: 'fixed',
          right: 18,
          bottom: 18,
          zIndex: 9999,
          borderRadius: 999,
          padding: '12px 14px',
          border: 'none',
          cursor: 'pointer',
          boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          fontWeight: 900,
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        }}
        aria-label="Open chatbot"
      >
        {open ? 'Close X' : 'Help'}
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            right: 18,
            bottom: 70,
            width: 380,
            maxWidth: 'calc(100vw - 36px)',
            height: 520,
            maxHeight: 'calc(100vh - 120px)',
            background: '#fff',
            borderRadius: 18,
            boxShadow: '0 18px 45px rgba(0,0,0,0.18)',
            zIndex: 9999,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: 14,
              borderBottom: '1px solid #eee',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 900 }}>Hajj & Umrah Assistant</div>
              <div style={{ fontSize: 12, opacity: 0.72 }}>
                {assistantStatusLabel}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <button
                onClick={resetConversation}
                disabled={!hasConversationHistory && !isThinking}
                style={{
                  border: '1px solid #eee',
                  background: '#fff',
                  borderRadius: 10,
                  padding: '6px 10px',
                  cursor:
                    !hasConversationHistory && !isThinking
                      ? 'not-allowed'
                      : 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  opacity: !hasConversationHistory && !isThinking ? 0.55 : 1,
                }}
              >
                Clear
              </button>
              <button
                onClick={() => setOpen(false)}
                style={{
                  border: '1px solid #eee',
                  background: '#fff',
                  borderRadius: 10,
                  padding: '6px 10px',
                  cursor: 'pointer',
                }}
              >
                X
              </button>
            </div>
          </div>

          <div
            style={{
              padding: 10,
              borderBottom: '1px solid #f0f0f0',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            {quickQuestions.map((question) => (
              <button
                key={question}
                onClick={() => {
                  void handleSend(question)
                }}
                disabled={isThinking}
                style={{
                  border: '1px solid #eee',
                  background: '#fafafa',
                  borderRadius: 999,
                  padding: '6px 10px',
                  cursor: isThinking ? 'not-allowed' : 'pointer',
                  fontSize: 12,
                  opacity: isThinking ? 0.6 : 1,
                }}
              >
                {question}
              </button>
            ))}
          </div>

          <div
            ref={listRef}
            style={{
              padding: 12,
              overflowY: 'auto',
              flex: 1,
              background: '#fbfbfb',
            }}
          >
            {messages.map((message) => (
              <div
                key={message.ts + message.role}
                style={{
                  display: 'flex',
                  justifyContent:
                    message.role === 'user' ? 'flex-end' : 'flex-start',
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    maxWidth: '85%',
                    whiteSpace: 'pre-wrap',
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: message.role === 'user' ? '#111' : '#fff',
                    color: message.role === 'user' ? '#fff' : '#111',
                    border:
                      message.role === 'user' ? 'none' : '1px solid #eee',
                    lineHeight: 1.45,
                    fontSize: 14,
                  }}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {isThinking && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    maxWidth: '85%',
                    whiteSpace: 'pre-wrap',
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: '#fff',
                    color: '#111',
                    border: '1px solid #eee',
                    lineHeight: 1.45,
                    fontSize: 14,
                  }}
                >
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              padding: 10,
              borderTop: '1px solid #eee',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void handleSend()
                }
              }}
              placeholder="Ask about Hajj, Umrah, hotels, or packages..."
              disabled={isThinking}
              style={{
                flex: 1,
                border: '1px solid #ddd',
                borderRadius: 12,
                padding: '10px 12px',
                outline: 'none',
              }}
            />
            <button
              onClick={() => {
                void handleSend()
              }}
              disabled={isThinking}
              style={{
                border: 'none',
                borderRadius: 12,
                padding: '10px 14px',
                cursor: isThinking ? 'not-allowed' : 'pointer',
                fontWeight: 900,
                opacity: isThinking ? 0.65 : 1,
              }}
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  )
}
