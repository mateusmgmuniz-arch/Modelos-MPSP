import { useEffect, useMemo, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { api, setTokens } from "./services/api";
import { Template, User } from "./types";
import { copyRichText } from "./utils/clipboard";

const defaultTemplate: Template = {
  id: "",
  title: "",
  category: "",
  tags: "",
  content_html: "",
  author_id: "",
  created_at: "",
  updated_at: "",
  is_archived: 0
};

const canEdit = (user: User | null) => user?.role === "admin" || user?.role === "editor";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selected, setSelected] = useState<Template>(defaultTemplate);
  const [filters, setFilters] = useState({ search: "", category: "", tags: "" });
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const editor = useEditor({
    extensions: [StarterKit, Underline, Link],
    content: selected.content_html
  });

  useEffect(() => {
    editor?.commands.setContent(selected.content_html || "<p></p>");
  }, [selected.id, selected.content_html, editor]);

  useEffect(() => {
    if (editor) {
      editor.setEditable(canEdit(user));
    }
  }, [editor, user]);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const data = await api.listTemplates({
        search: filters.search || undefined,
        category: filters.category || undefined,
        tags: filters.tags || undefined
      });
      setTemplates(data);
      if (data.length && !selected.id) {
        setSelected(data[0]);
      }
    } catch (error) {
      setStatus("Falha ao carregar modelos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchTemplates();
    }
  }, [user]);

  const onLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    try {
      const response = await api.login(email, password);
      setTokens(response.accessToken, response.refreshToken);
      setUser(response.user);
      setLoginError(null);
    } catch (error) {
      setLoginError("Não foi possível entrar. Verifique suas credenciais.");
    }
  };

  const saveTemplate = async () => {
    if (!editor) return;
    try {
      const payload = {
        title: selected.title,
        category: selected.category,
        tags: selected.tags,
        content_html: editor.getHTML()
      };
      let updated: Template;
      if (selected.id) {
        updated = await api.updateTemplate(selected.id, payload);
      } else {
        updated = await api.createTemplate(payload);
      }
      setStatus("Modelo salvo com sucesso.");
      setSelected(updated);
      await fetchTemplates();
    } catch (error) {
      setStatus("Falha ao salvar modelo.");
    }
  };

  const duplicateTemplate = async () => {
    if (!selected.id) return;
    try {
      const duplicated = await api.duplicateTemplate(selected.id);
      setSelected(duplicated);
      await fetchTemplates();
      setStatus("Modelo duplicado.");
    } catch (error) {
      setStatus("Falha ao duplicar modelo.");
    }
  };

  const archiveTemplate = async () => {
    if (!selected.id) return;
    try {
      await api.archiveTemplate(selected.id);
      setSelected(defaultTemplate);
      await fetchTemplates();
      setStatus("Modelo arquivado.");
    } catch (error) {
      setStatus("Falha ao arquivar modelo.");
    }
  };

  const copyTemplate = async () => {
    try {
      await copyRichText(selected.content_html || editor?.getHTML() || "");
      setStatus("Conteúdo copiado com formatação.");
    } catch (error) {
      setStatus("Não foi possível copiar o conteúdo.");
    }
  };

  const onSelect = (template: Template) => {
    setSelected(template);
  };

  const onChangeField = (field: keyof Template, value: string) => {
    setSelected((prev) => ({ ...prev, [field]: value }));
  };

  const tableRows = useMemo(
    () =>
      templates.map((template) => (
        <button
          key={template.id}
          className={`row ${template.id === selected.id ? "row-active" : ""}`}
          onClick={() => onSelect(template)}
          type="button"
        >
          <div>
            <strong>{template.title}</strong>
            <div className="muted">{template.category}</div>
            <div className="tags">{template.tags}</div>
          </div>
          <span className="updated">{new Date(template.updated_at).toLocaleDateString()}</span>
        </button>
      )),
    [templates, selected.id]
  );

  if (!user) {
    return (
      <div className="login">
        <div className="login-card">
          <h1>Modelos de Texto</h1>
          <p>Entre para acessar os modelos compartilhados.</p>
          <form onSubmit={onLogin}>
            <label>
              E-mail
              <input name="email" type="email" required />
            </label>
            <label>
              Senha
              <input name="password" type="password" required />
            </label>
            {loginError ? <span className="error">{loginError}</span> : null}
            <button type="submit">Entrar</button>
          </form>
          <p className="muted">Conta inicial: admin@local / admin123</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <div>
          <h1>Modelos de Texto</h1>
          <span className="muted">Usuário: {user.name} ({user.role})</span>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setUser(null);
            setTokens(undefined, undefined);
          }}
        >
          Sair
        </button>
      </header>

      <div className="filters">
        <input
          placeholder="Buscar por título ou conteúdo"
          value={filters.search}
          onChange={(event) => setFilters({ ...filters, search: event.target.value })}
        />
        <input
          placeholder="Categoria"
          value={filters.category}
          onChange={(event) => setFilters({ ...filters, category: event.target.value })}
        />
        <input
          placeholder="Tags (separe por vírgula)"
          value={filters.tags}
          onChange={(event) => setFilters({ ...filters, tags: event.target.value })}
        />
        <button type="button" onClick={fetchTemplates}>
          Filtrar
        </button>
      </div>

      <main>
        <section className="list">
          <div className="list-header">
            <h2>Modelos</h2>
            {canEdit(user) && (
              <button type="button" onClick={() => setSelected(defaultTemplate)}>
                Novo
              </button>
            )}
          </div>
          <div className="rows">{loading ? <p>Carregando...</p> : tableRows}</div>
        </section>
        <section className="detail">
          <div className="detail-header">
            <h2>Prévia</h2>
            <div className="actions">
              <button type="button" onClick={copyTemplate}>
                Copiar
              </button>
              {canEdit(user) && (
                <>
                  <button type="button" onClick={saveTemplate}>
                    Salvar
                  </button>
                  <button type="button" className="secondary" onClick={duplicateTemplate}>
                    Duplicar
                  </button>
                  {selected.id && (
                    <button type="button" className="danger" onClick={archiveTemplate}>
                      Arquivar
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="detail-body">
            <label>
              Título
              <input
                value={selected.title}
                onChange={(event) => onChangeField("title", event.target.value)}
                disabled={!canEdit(user)}
              />
            </label>
            <label>
              Categoria
              <input
                value={selected.category}
                onChange={(event) => onChangeField("category", event.target.value)}
                disabled={!canEdit(user)}
              />
            </label>
            <label>
              Tags
              <input
                value={selected.tags}
                onChange={(event) => onChangeField("tags", event.target.value)}
                disabled={!canEdit(user)}
              />
            </label>

            <div className="editor">
              <div className="editor-toolbar">
                <button type="button" onClick={() => editor?.chain().focus().toggleBold().run()}>
                  Negrito
                </button>
                <button type="button" onClick={() => editor?.chain().focus().toggleItalic().run()}>
                  Itálico
                </button>
                <button type="button" onClick={() => editor?.chain().focus().toggleUnderline().run()}>
                  Sublinhado
                </button>
                <button type="button" onClick={() => editor?.chain().focus().toggleBulletList().run()}>
                  Lista
                </button>
                <button type="button" onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
                  Numerada
                </button>
              </div>
              <EditorContent editor={editor} className={canEdit(user) ? "editor-content" : "editor-readonly"} />
            </div>

            <div className="preview" dangerouslySetInnerHTML={{ __html: editor?.getHTML() || selected.content_html }} />
            <div className="meta">
              <span>Atualizado em {selected.updated_at ? new Date(selected.updated_at).toLocaleString() : "-"}</span>
              <span>Autor: {selected.author_name || "-"}</span>
            </div>
          </div>
        </section>
      </main>

      {status && <div className="status">{status}</div>}
    </div>
  );
}
