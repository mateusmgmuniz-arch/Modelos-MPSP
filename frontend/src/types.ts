export type UserRole = "admin" | "editor" | "reader";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Template {
  id: string;
  title: string;
  category: string;
  tags: string;
  content_html: string;
  author_id: string;
  author_name?: string;
  created_at: string;
  updated_at: string;
  is_archived: number;
}
