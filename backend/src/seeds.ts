import bcrypt from "bcryptjs";
import db, { dbId, dbNow } from "./db.js";

const templates = [
  {
    title: "Convite para reunião",
    category: "Comunicação",
    tags: "reunião,agenda",
    content: "<p><strong>Olá</strong>,</p><p>Você está convidado(a) para uma reunião sobre <em>andamento de projetos</em>.</p><ul><li>Data: 10/10</li><li>Hora: 14h</li></ul><p>Abraços,</p>"
  },
  {
    title: "Resposta automática",
    category: "Suporte",
    tags: "automático,atendimento",
    content: "<p>Obrigado pelo contato. Em breve retornaremos com mais informações.</p>"
  },
  {
    title: "Checklist de entrega",
    category: "Processos",
    tags: "checklist,entrega",
    content: "<p>Itens obrigatórios:</p><ol><li>Documento assinado</li><li>Termo de aceite</li><li>Relatório final</li></ol>"
  },
  {
    title: "Boas-vindas",
    category: "RH",
    tags: "onboarding,boas-vindas",
    content: "<p>Seja bem-vindo(a) à equipe!<br/>Conte com a gente no que precisar.</p>"
  },
  {
    title: "Pedido de orçamento",
    category: "Compras",
    tags: "orçamento,fornecedor",
    content: "<p>Prezados, solicitamos orçamento para os itens abaixo.</p><p><strong>Prazo:</strong> 5 dias úteis.</p>"
  },
  {
    title: "Convite para treinamento",
    category: "Capacitação",
    tags: "treinamento,convite",
    content: "<p>Participe do treinamento <a href=\"https://example.com\">Gestão de Projetos</a>.</p>"
  },
  {
    title: "Atualização de status",
    category: "Projetos",
    tags: "status,progresso",
    content: "<p>Status atualizado:</p><ul><li>Escopo concluído</li><li>Testes em andamento</li></ul>"
  },
  {
    title: "Solicitação de aprovação",
    category: "Governança",
    tags: "aprovação,fluxo",
    content: "<p>Solicitamos aprovação do documento anexado.</p>"
  },
  {
    title: "Aviso de manutenção",
    category: "TI",
    tags: "manutenção,infra",
    content: "<p>Haverá manutenção programada no próximo sábado, das 8h às 12h.</p>"
  },
  {
    title: "Agradecimento",
    category: "Relacionamento",
    tags: "agradecimento,cliente",
    content: "<p>Obrigado pela parceria! Conte conosco.</p>"
  }
];

export const seedIfEmpty = () => {
  const usersCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  if (usersCount.count === 0) {
    const adminId = dbId();
    const passwordHash = bcrypt.hashSync("admin123", 10);
    const now = dbNow();
    db.prepare(
      "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(adminId, "admin@local", "Administrador", passwordHash, "admin", now);

    const insertTemplate = db.prepare(
      "INSERT INTO templates (id, title, category, tags, content_html, author_id, created_at, updated_at, is_archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
    );

    templates.forEach((template) => {
      const templateId = dbId();
      insertTemplate.run(
        templateId,
        template.title,
        template.category,
        template.tags,
        template.content,
        adminId,
        now,
        now
      );

      db.prepare(
        "INSERT INTO audit_logs (id, user_id, action, template_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(dbId(), adminId, "seed", templateId, "Template inicial", now);
    });
  }
};
