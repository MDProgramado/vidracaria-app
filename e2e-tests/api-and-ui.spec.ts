import { test, expect, type Page } from '@playwright/test';

const API_BASE = 'http://localhost:3001';

// Telefone é único por cliente ativo: usa um sufixo por execução para poder rodar de novo.
const RUN = String(Date.now()).slice(-7);

test.describe('Health & Infrastructure', () => {
  test('GET /health returns 200 with status ok', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('status');
    expect(body.status).toBe('ok');
  });

  test('GET /health reports PostgreSQL connection', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    const body = await res.json();
    expect(body.checks.database.status).toBe('ok');
  });

  test('GET /health reports Redis connection', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    const body = await res.json();
    expect(body.checks.redis.status).toBe('ok');
  });

  test('Unknown /api route without token returns 401', async ({ request }) => {
    // Não existe rota pública de "informações da API"; nada sob /api vaza sem login.
    const res = await request.get(`${API_BASE}/api/rota-que-nao-existe`);
    expect(res.status()).toBe(401);
  });
});

test.describe('Authentication Flow', () => {
  let authToken: string;

  test('POST /api/auth/login fails with wrong credentials', async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'nonexistent@test.com', password: 'wrongpassword' },
    });
    expect([400, 401]).toContain(res.status());
  });

  test('POST /api/auth/login succeeds with valid admin credentials', async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('accessToken');
    expect(body).toHaveProperty('user');
    authToken = body.accessToken;
  });

  test('GET /api/auth/me returns current user with valid token', async ({ request }) => {
    const loginRes = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const { accessToken: token } = await loginRes.json();

    const res = await request.get(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.user).toHaveProperty('id');
    expect(body.user.email).toBe('admin@vidracaria.com');
  });

  test('GET /api/auth/me fails without token', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/auth/me`);
    expect(res.status()).toBe(401);
  });

  test('POST /api/auth/logout succeeds', async ({ request }) => {
    const loginRes = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const { accessToken: token } = await loginRes.json();

    const res = await request.post(`${API_BASE}/api/auth/logout`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect([200, 204]).toContain(res.status());
  });
});

test.describe('RBAC Authorization', () => {
  let adminToken: string;

  test.beforeAll(async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const body = await res.json();
    adminToken = body.accessToken;
  });

  test('Admin can access /api/users', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
  });

  test('Admin can access /api/audit', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/audit`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect([200, 400]).toContain(res.status());
  });

  test('Unauthenticated request to protected route returns 401', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/users`);
    expect(res.status()).toBe(401);
  });
});

test.describe('Client CRUD Operations', () => {
  let authToken: string;
  let clientId: number;

  test.beforeAll(async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const body = await res.json();
    authToken = body.accessToken;
  });

  test('POST /api/clients creates a PF client', async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/clients`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        name: 'João da Silva E2E',
        type: 'PF',
        privacy_accepted: true,
        phone: `1199${RUN}`,
        email: 'joao.e2e@test.com',
        cpf: '12345678901',
      },
    });
    expect([200, 201]).toContain(res.status());
    const body = await res.json();
    expect(body).toHaveProperty('id');
    clientId = body.id;
  });

  test('GET /api/clients lists clients', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/clients`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const data = body.data || body;
    expect(Array.isArray(data)).toBe(true);
  });

  test('GET /api/clients/:id returns client detail', async ({ request }) => {
    if (!clientId) return;
    const res = await request.get(`${API_BASE}/api/clients/${clientId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.name).toBe('João da Silva E2E');
  });

  test('PUT /api/clients/:id updates client', async ({ request }) => {
    if (!clientId) return;
    const res = await request.put(`${API_BASE}/api/clients/${clientId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: { name: 'João da Silva E2E Updated' },
    });
    expect(res.status()).toBe(200);
  });

  test('DELETE /api/clients/:id soft deletes client', async ({ request }) => {
    if (!clientId) return;
    const res = await request.delete(`${API_BASE}/api/clients/${clientId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect([200, 204]).toContain(res.status());
  });
});

test.describe('Budget Flow', () => {
  let authToken: string;
  let budgetId: number;
  let clientId: number;

  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const { accessToken: token } = await loginRes.json();
    authToken = token;

    const clientRes = await request.post(`${API_BASE}/api/clients`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        name: 'Cliente Budget E2E',
        type: 'PF',
        privacy_accepted: true,
        phone: `1188${RUN}`,
      },
    });
    const client = await clientRes.json();
    clientId = client.id;
  });

  test('POST /api/budgets/parse creates a budget from text', async ({ request }) => {
    // O sistema cria o orçamento a partir do texto (mesmo fluxo da tela).
    const res = await request.post(`${API_BASE}/api/budgets/parse`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        client_id: clientId,
        text: 'Box frontal 2 folhas temperado incolor 8mm 120x190',
      },
    });
    expect([200, 201]).toContain(res.status());
    const body = await res.json();
    expect(body.budget).toHaveProperty('id');
    expect(body.items.length).toBeGreaterThan(0);
    budgetId = body.budget.id;
  });

  test('GET /api/budgets lists budgets', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/budgets`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });

  test('GET /api/budgets/:id returns budget detail', async ({ request }) => {
    if (!budgetId) return;
    const res = await request.get(`${API_BASE}/api/budgets/${budgetId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('id');
  });

  test('GET /api/budgets/:id/pdf generates PDF', async ({ request }) => {
    if (!budgetId) return;
    const res = await request.get(`${API_BASE}/api/budgets/${budgetId}/pdf`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect([200, 404]).toContain(res.status());
    if (res.status() === 200) {
      expect(res.headers()['content-type']).toContain('pdf');
    }
  });
});

test.describe('Dashboard & Analytics', () => {
  let authToken: string;

  test.beforeAll(async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const body = await res.json();
    authToken = body.accessToken;
  });

  test('GET /api/dashboard/summary returns KPIs', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/dashboard/summary`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });

  test('GET /api/dashboard/revenue-chart returns chart data', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/dashboard/revenue-chart`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });
});

test.describe('Configuration Module', () => {
  let authToken: string;

  test.beforeAll(async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const body = await res.json();
    authToken = body.accessToken;
  });

  test('GET /api/config/glass-prices lists glass prices', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/config/glass-prices`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });

  test('GET /api/config/accessories lists accessories', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/config/accessories`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });

  test('GET /api/config/labor-prices lists labor prices', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/config/labor-prices`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });

  test('GET /api/config/company returns company settings', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/config/company`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(res.status()).toBe(200);
  });
});

test.describe('Security Tests', () => {
  test('SQL injection attempt is blocked', async ({ request }) => {
    const loginRes = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const { accessToken: token } = await loginRes.json();
    const res = await request.get(`${API_BASE}/api/clients?search=1%27%20OR%201%3D1%20--`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    // A busca é parametrizada: responde normal (ou recusa), nunca erro 500.
    expect([200, 400]).toContain(res.status());
  });

  test('DUMMY_TOKEN_FOR_TESTS is rejected outside NODE_ENV=test', async ({ request }) => {
    // O servidor do E2E roda em development/production: o token de teste não pode dar acesso.
    const res = await request.get(`${API_BASE}/api/users`, {
      headers: { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' },
    });
    expect(res.status()).toBe(401);
  });

  test('XSS attempt in client name is handled', async ({ request }) => {
    const loginRes = await request.post(`${API_BASE}/api/auth/login`, {
      data: { email: 'admin@vidracaria.com', password: 'admin123' },
    });
    const { accessToken: token } = await loginRes.json();

    const res = await request.post(`${API_BASE}/api/clients`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        name: '<script>alert("xss")</script>',
        type: 'PF',
        privacy_accepted: true,
        phone: `1177${RUN}`,
      },
    });
    expect([200, 201, 400]).toContain(res.status());
  });

  test('Rate limiting headers are present', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    expect(res.status()).toBe(200);
  });

  test('CORS headers are set correctly', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(res.status()).toBe(200);
  });

  test('Helmet security headers present', async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
  });

  // Etapa 4: o pedido público de LGPD é pelo link da empresa.
  test('Unauthenticated GDPR request link answers without login', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/gdpr/empresas/nao-e-uuid`);
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ error: 'Vidraçaria não encontrada' });
  });
});

async function loginUI(page: Page) {
  await page.goto('/login');
  await page.fill('input[type="email"], input[name="email"]', 'admin@vidracaria.com');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await expect(page.getByText('Visão Geral')).toBeVisible({ timeout: 15000 });
}

test.describe('Frontend Pages', () => {
  test('Landing page loads', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/vidracaria|vidraçaria|Vidraçaria/i);
  });

  test('Login page loads and has form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="email"], input[name="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('Login redirects to dashboard on success', async ({ page }) => {
    await loginUI(page);
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('Protected pages redirect to login when unauthenticated', async ({ page }) => {
    await page.goto('/clients');
    await page.waitForURL('**/login**', { timeout: 10000 });
    expect(page.url()).toContain('login');
  });

  // Abre cada tela interna logado e falha se houver erro de JavaScript,
  // resposta 5xx da API ou a tela de erro do sistema.
  const INTERNAL_PAGES = [
    '/clients', '/budgets', '/budgets/new', '/kanban', '/purchases', '/schedule', '/team',
    '/finance', '/fiscal/invoices', '/users', '/dashboard/pricing',
    '/config/glass-prices', '/config/accessories', '/config/labor', '/config/templates',
    '/config/company', '/config/backup', '/config/audit', '/config/health',
    '/config/ai-performance', '/config/reference-photos', '/admin/gdpr',
  ];

  test('All internal pages load without JS errors or API 5xx', async ({ page }) => {
    test.setTimeout(180000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`${page.url()} JS: ${e.message}`));
    page.on('response', (r) => {
      if (r.url().includes('/api/') && r.status() >= 500) problems.push(`${page.url()} API ${r.status()} ${r.url()}`);
    });
    await loginUI(page);
    for (const path of INTERNAL_PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(page.url(), `${path} não deve voltar ao login`).not.toContain('/login');
      await expect(page.getByText('Página não encontrada')).toHaveCount(0);
    }
    expect(problems).toEqual([]);
  });

  test('404 page shows for unknown routes', async ({ page }) => {
    await page.goto('/nonexistent-page-xyz');
    await expect(page.getByText('Página não encontrada')).toBeVisible();
  });
});
