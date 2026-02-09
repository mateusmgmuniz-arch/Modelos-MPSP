import { test, expect } from "@playwright/test";

const templateResponse = [
  {
    id: "1",
    title: "Modelo de teste",
    category: "Geral",
    tags: "teste",
    content_html: "<p><strong>Olá</strong> mundo</p>",
    author_id: "1",
    author_name: "Admin",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_archived: 0
  }
];

test("copia conteúdo com formatação", async ({ page }) => {
  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accessToken: "token",
        refreshToken: "refresh",
        user: { id: "1", name: "Admin", email: "admin@local", role: "admin" }
      })
    });
  });

  await page.route("**/templates?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(templateResponse)
    });
  });

  await page.goto("/");
  await page.getByLabel("E-mail").fill("admin@local");
  await page.getByLabel("Senha").fill("admin123");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page.getByText("Modelo de teste")).toBeVisible();
  await page.getByRole("button", { name: "Copiar" }).click();
  await expect(page.getByText("Conteúdo copiado com formatação.")).toBeVisible();
});
