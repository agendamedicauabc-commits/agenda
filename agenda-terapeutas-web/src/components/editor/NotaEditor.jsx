import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import './NotaEditor.css';

export function NotaEditor({ value, onChange, placeholder = 'Escribe una nota clínica…' }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Solo dejamos lo que necesitamos
        heading: { levels: [1, 2, 3] },
        bulletList:  true,
        orderedList: true,
        bold:        true,
        italic:      true,
        code:        false,
        codeBlock:   false,
        blockquote:  false,
        horizontalRule: false,
        strike:      false,
      }),
      Underline,
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  if (!editor) return null;

  return (
    <div className="nota-editor">
      {/* Barra de herramientas */}
      <div className="nota-toolbar">
        <ToolBtn
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Negrita"
        >
          <b>B</b>
        </ToolBtn>

        <ToolBtn
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Cursiva"
        >
          <i>I</i>
        </ToolBtn>

        <ToolBtn
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Subrayado"
        >
          <u>U</u>
        </ToolBtn>

        <div className="nota-toolbar-sep" />

        <ToolBtn
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Título"
        >
          H2
        </ToolBtn>

        <ToolBtn
          active={editor.isActive('heading', { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="Subtítulo"
        >
          H3
        </ToolBtn>

        <div className="nota-toolbar-sep" />

        <ToolBtn
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Lista"
        >
          ≡
        </ToolBtn>

        <ToolBtn
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Lista numerada"
        >
          1≡
        </ToolBtn>
      </div>

      {/* Área de edición */}
      <EditorContent
        editor={editor}
        className="nota-editor-content"
        placeholder={placeholder}
      />
    </div>
  );
}

function ToolBtn({ children, active, onClick, title }) {
  return (
    <button
      type="button"
      title={title}
      className={`nota-tool-btn ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}