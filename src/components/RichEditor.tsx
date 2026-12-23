import { ListItem } from '@tiptap/extension-list'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useRef } from 'react'
import { fromDocument, toDocument } from '../lib/richText'
import { Icon } from './ui'

// רק מה שאפשר לשמור בטקסט פשוט. ראו lib/richText
const extensions = [
  StarterKit.configure({
    heading: { levels: [4] },
    listItem: false,
    orderedList: false,
    italic: false,
    strike: false,
    underline: false,
    link: false,
    code: false,
    codeBlock: false,
    blockquote: false,
    horizontalRule: false,
    hardBreak: false,
    trailingNode: false,
  }),
  ListItem.extend({ content: 'paragraph' }), // בלי רשימה בתוך רשימה
]

export default function RichEditor({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const latest = useRef(value)
  const editor = useEditor({
    extensions,
    content: toDocument(value),
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'min-h-24 focus:outline-none' } },
    onUpdate: ({ editor }) => {
      latest.current = fromDocument(editor.getJSON())
      onChange(latest.current)
    },
  })
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({ bold: editor.isActive('bold'), heading: editor.isActive('heading'), list: editor.isActive('bulletList') }),
  })

  // הערך השתנה מבחוץ, למשל אחרי מחיקת קטע או יצירה מחדש
  useEffect(() => {
    if (value === latest.current) return
    latest.current = value
    editor.commands.setContent(toDocument(value), { emitUpdate: false })
  }, [editor, value])

  const buttons = [
    { icon: 'format_bold', name: 'הדגשה', on: active.bold, run: () => editor.chain().focus().toggleBold().run() },
    { icon: 'title', name: 'כותרת משנה', on: active.heading, run: () => editor.chain().focus().toggleHeading({ level: 4 }).run() },
    { icon: 'format_list_bulleted', name: 'רשימה', on: active.list, run: () => editor.chain().focus().toggleBulletList().run() },
  ]
  return (
    <div className="rounded-md border border-outline-strong bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
      <div role="toolbar" aria-label="עיצוב הטקסט" className="flex gap-1 border-b border-outline p-1.5">
        {buttons.map((button) => (
          <button
            key={button.icon}
            type="button"
            title={button.name}
            aria-label={button.name}
            aria-pressed={button.on}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm text-xl ${button.on ? 'bg-primary-container text-primary' : 'text-muted hover:bg-surface-low'}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={button.run}
          >
            <Icon name={button.icon} />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} className="px-3.5 py-2.5 leading-relaxed [&_h4]:text-lg [&_h4]:font-bold [&_h4]:text-primary [&_ul]:list-disc [&_ul]:ps-6" />
    </div>
  )
}
