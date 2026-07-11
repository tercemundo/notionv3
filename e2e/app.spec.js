import { test, expect } from '@playwright/test'

const ADMIN_EMAIL = 'admin@notion.com'
const ADMIN_PASS = 'Admin12345'

async function login(page, email = ADMIN_EMAIL, password = ADMIN_PASS) {
  await page.goto('/')
  await page.waitForTimeout(2000)
  await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(email)
  await page.locator('input[type="password"], input[name="password"]').first().fill(password)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForTimeout(3000)
}

async function apiLogin(request) {
  const res = await request.post('http://127.0.0.1:8002/auth/login', {
    form: { email: ADMIN_EMAIL, password: ADMIN_PASS },
  })
  return (await res.json()).access_token
}

function auth(token) {
  return { Authorization: `Bearer ${token}` }
}

test.describe('Auth Flow', () => {
  test('login page loads', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/.*login|auth|$/)
  })

  test('login with valid credentials reaches dashboard', async ({ page }) => {
    await login(page)
    expect(page.url()).not.toContain('/login')
  })

  test('login with wrong password stays on login page', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(2000)
    await page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first().fill(ADMIN_EMAIL)
    await page.locator('input[type="password"], input[name="password"]').first().fill('wrongpassword')
    await page.locator('button[type="submit"]').first().click()
    await page.waitForTimeout(3000)
    // Should stay on login page (not navigate away)
    const url = page.url()
    expect(url).not.toMatch(/dashboard|workspace/)
  })
})

test.describe('API Auth', () => {
  test('health endpoint', async ({ request }) => {
    const res = await request.get('http://127.0.0.1:8002/health')
    expect(res.ok()).toBeTruthy()
    expect((await res.json()).status).toBe('ok')
  })

  test('login returns token', async ({ request }) => {
    const res = await request.post('http://127.0.0.1:8002/auth/login', {
      form: { email: ADMIN_EMAIL, password: ADMIN_PASS },
    })
    expect(res.ok()).toBeTruthy()
    const data = await res.json()
    expect(data.access_token).toBeTruthy()
    expect(data.user.email).toBe(ADMIN_EMAIL)
  })

  test('wrong password returns 401', async ({ request }) => {
    const res = await request.post('http://127.0.0.1:8002/auth/login', {
      form: { email: ADMIN_EMAIL, password: 'wrong' },
    })
    expect(res.status()).toBe(401)
  })

  test('get /me with token', async ({ request }) => {
    const token = await apiLogin(request)
    const res = await request.get('http://127.0.0.1:8002/auth/me', { headers: auth(token) })
    expect(res.ok()).toBeTruthy()
    expect((await res.json()).email).toBe(ADMIN_EMAIL)
  })

  test('get /me without token returns 403', async ({ request }) => {
    const res = await request.get('http://127.0.0.1:8002/auth/me')
    expect(res.status()).toBe(403)
  })
})

test.describe('Pages CRUD', () => {
  test('create page', async ({ request }) => {
    const token = await apiLogin(request)
    const res = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: auth(token), data: { title: 'E2E Page' },
    })
    expect(res.ok()).toBeTruthy()
    const page = await res.json()
    expect(page.title).toBe('E2E Page')
  })

  test('list pages excludes archived', async ({ request }) => {
    const token = await apiLogin(request)
    const res = await request.get('http://127.0.0.1:8002/workspaces/1/pages', { headers: auth(token) })
    expect(res.ok()).toBeTruthy()
    const pages = await res.json()
    pages.forEach(p => expect(p.is_archived).toBeFalsy())
  })

  test('update page fields', async ({ request }) => {
    const token = await apiLogin(request)
    const createRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: auth(token), data: { title: 'Update Test' },
    })
    const page = await createRes.json()
    const patchRes = await request.patch(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}`, {
      headers: auth(token),
      data: { title: 'Updated', icon: '🚀', small_text: true, full_width: true },
    })
    expect(patchRes.ok()).toBeTruthy()
    const updated = await patchRes.json()
    expect(updated.title).toBe('Updated')
    expect(updated.icon).toBe('🚀')
    expect(updated.small_text).toBeTruthy()
    expect(updated.full_width).toBeTruthy()
  })

  test('soft delete → trash → restore → permanent delete', async ({ request }) => {
    const token = await apiLogin(request)
    const h = auth(token)

    const createRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Trash Lifecycle' },
    })
    const page = await createRes.json()

    await request.delete(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}`, { headers: h })
    const trashRes = await request.get('http://127.0.0.1:8002/workspaces/1/pages/trash/list', { headers: h })
    expect((await trashRes.json()).some(p => p.id === page.id)).toBeTruthy()

    await request.post(`http://127.0.0.1:8002/workspaces/1/pages/trash/${page.id}/restore`, { headers: h })
    const listRes = await request.get('http://127.0.0.1:8002/workspaces/1/pages', { headers: h })
    expect((await listRes.json()).some(p => p.id === page.id)).toBeTruthy()

    await request.delete(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}`, { headers: h })
    const permRes = await request.delete(`http://127.0.0.1:8002/workspaces/1/pages/trash/${page.id}`, { headers: h })
    expect(permRes.status()).toBe(204)
  })

  test('publish toggle', async ({ request }) => {
    const token = await apiLogin(request)
    const h = auth(token)
    const createRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Publish Test' },
    })
    const page = await createRes.json()

    const pubRes = await request.post(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}/public`, { headers: h })
    expect((await pubRes.json()).public_id).toBeTruthy()

    const unpubRes = await request.post(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}/public`, { headers: h })
    expect((await unpubRes.json()).public_id).toBeNull()
  })

  test('move page between folders', async ({ request }) => {
    const token = await apiLogin(request)
    const h = auth(token)

    const parentRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Parent' },
    })
    const parent = await parentRes.json()

    const childRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Child' },
    })
    const child = await childRes.json()

    const moveRes = await request.patch(`http://127.0.0.1:8002/workspaces/1/pages/${child.id}`, {
      headers: h, data: { parent_id: parent.id },
    })
    expect((await moveRes.json()).parent_id).toBe(parent.id)

    const moveOutRes = await request.patch(`http://127.0.0.1:8002/workspaces/1/pages/${child.id}`, {
      headers: h, data: { parent_id: null },
    })
    expect(moveOutRes.ok()).toBeTruthy()
  })

  test('empty trash', async ({ request }) => {
    const token = await apiLogin(request)
    const h = auth(token)
    const createRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Empty Trash' },
    })
    const page = await createRes.json()
    await request.delete(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}`, { headers: h })
    const emptyRes = await request.delete('http://127.0.0.1:8002/workspaces/1/pages/trash/all', { headers: h })
    expect(emptyRes.status()).toBe(204)
    const trashRes = await request.get('http://127.0.0.1:8002/workspaces/1/pages/trash/list', { headers: h })
    expect((await trashRes.json()).length).toBe(0)
  })
})

test.describe('Blocks CRUD', () => {
  test('full block lifecycle: create → get → update → reorder → delete', async ({ request }) => {
    const token = await apiLogin(request)
    const h = auth(token)

    // Create page
    const pageRes = await request.post('http://127.0.0.1:8002/workspaces/1/pages', {
      headers: h, data: { title: 'Blocks Test' },
    })
    const page = await pageRes.json()

    // Create blocks
    const b1Res = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'text', content: 'Block 1' },
    })
    expect(b1Res.ok()).toBeTruthy()
    const b1 = await b1Res.json()

    const b2Res = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'heading1', content: 'Heading' },
    })
    expect(b2Res.ok()).toBeTruthy()
    const b2 = await b2Res.json()

    const b3Res = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'to_do', content: 'Todo', checked: false },
    })
    expect(b3Res.ok()).toBeTruthy()
    const b3 = await b3Res.json()

    // Get blocks in order
    const listRes = await request.get(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}/blocks/reorder`, { headers: h })
    const blocks = await listRes.json()
    expect(blocks.length).toBe(3)

    // Update block
    const updateRes = await request.patch(`http://127.0.0.1:8002/pages/${page.id}/blocks/${b1.id}`, {
      headers: h, data: { content: 'Updated Block 1' },
    })
    expect(updateRes.ok()).toBeTruthy()
    expect((await updateRes.json()).content).toBe('Updated Block 1')

    // Reorder
    const reorderRes = await request.put(`http://127.0.0.1:8002/workspaces/1/pages/${page.id}/blocks/reorder`, {
      headers: h, data: [b3.id, b2.id, b1.id],
    })
    expect(reorderRes.ok()).toBeTruthy()

    // Delete block
    const delRes = await request.delete(`http://127.0.0.1:8002/pages/${page.id}/blocks/${b3.id}`, { headers: h })
    expect(delRes.status()).toBe(204)
  })
})

const TEST_EMAIL = 'test@notion.com'
const TEST_PASS = 'Test.12345'

async function apiRegister(request) {
  const res = await request.post('http://127.0.0.1:8002/auth/register', {
    data: { email: TEST_EMAIL, password: TEST_PASS, first_name: 'Test', last_name: 'User' },
  })
  if (res.ok()) return (await res.json()).access_token
  const loginRes = await request.post('http://127.0.0.1:8002/auth/login', {
    form: { email: TEST_EMAIL, password: TEST_PASS },
  })
  return (await loginRes.json()).access_token
}

test.describe('Test User + Code Blocks + File Upload', () => {
  test('register test@notion.com and login', async ({ request }) => {
    const token = await apiRegister(request)
    expect(token).toBeTruthy()

    const meRes = await request.get('http://127.0.0.1:8002/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(meRes.ok()).toBeTruthy()
    const me = await meRes.json()
    expect(me.email).toBe(TEST_EMAIL)
  })

  test('create page, add code blocks, verify content not reversed', async ({ request }) => {
    const token = await apiRegister(request)
    const h = { Authorization: `Bearer ${token}` }

    const wsRes = await request.get('http://127.0.0.1:8002/auth/me', { headers: h })
    const wsId = 3 // test user's workspace

    const pageRes = await request.post(`http://127.0.0.1:8002/workspaces/${wsId}/pages`, {
      headers: h, data: { title: 'Code Blocks Test Page' },
    })
    expect(pageRes.ok()).toBeTruthy()
    const page = await pageRes.json()

    const b1 = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'code', content: 'ls -la' },
    })
    expect((await b1.json()).content).toBe('ls -la')

    const b2 = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'code', content: 'git status' },
    })
    expect((await b2.json()).content).toBe('git status')

    const b3 = await request.post(`http://127.0.0.1:8002/pages/${page.id}/blocks`, {
      headers: h, data: { type: 'code', content: 'echo "hello world"' },
    })
    expect((await b3.json()).content).toBe('echo "hello world"')

    const listRes = await request.get(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}/blocks/reorder`, { headers: h })
    const blocks = await listRes.json()
    expect(blocks.length).toBe(3)
    expect(blocks[0].content).toBe('ls -la')
    expect(blocks[1].content).toBe('git status')
    expect(blocks[2].content).toBe('echo "hello world"')
  })

  test('simulate file upload (cover image)', async ({ request }) => {
    const token = await apiRegister(request)
    const h = { Authorization: `Bearer ${token}` }
    const wsId = 3

    const pageRes = await request.post(`http://127.0.0.1:8002/workspaces/${wsId}/pages`, {
      headers: h, data: { title: 'File Upload Test' },
    })
    const page = await pageRes.json()

    const fakeImage = Buffer.from('fake image PNG content \x89PNG')
    const uploadRes = await request.post(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}/cover`, {
      headers: h,
      multipart: {
        file: {
          name: 'test-image.png',
          mimeType: 'image/png',
          buffer: fakeImage,
        },
      },
    })
    expect(uploadRes.ok()).toBeTruthy()
    const uploadData = await uploadRes.json()
    expect(uploadData.cover).toBeTruthy()
    expect(uploadData.cover).toContain('uploads/')

    const getRes = await request.get(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}`, { headers: h })
    expect((await getRes.json()).cover).toBeTruthy()

    const delCoverRes = await request.delete(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}/cover`, { headers: h })
    expect(delCoverRes.status()).toBe(204)

    const getRes2 = await request.get(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}`, { headers: h })
    expect((await getRes2.json()).cover).toBeNull()
  })

  test('reject non-image file upload', async ({ request }) => {
    const token = await apiRegister(request)
    const h = { Authorization: `Bearer ${token}` }
    const wsId = 3

    const pageRes = await request.post(`http://127.0.0.1:8002/workspaces/${wsId}/pages`, {
      headers: h, data: { title: 'Bad Upload Test' },
    })
    const page = await pageRes.json()

    const fakeText = Buffer.from('this is not an image')
    const uploadRes = await request.post(`http://127.0.0.1:8002/workspaces/${wsId}/pages/${page.id}/cover`, {
      headers: h,
      multipart: {
        file: {
          name: 'test.txt',
          mimeType: 'text/plain',
          buffer: fakeText,
        },
      },
    })
    expect(uploadRes.status()).toBe(400)
  })
})

test.describe('Dashboard UI', () => {
  test('dashboard loads after login', async ({ page }) => {
    await login(page)
    await page.waitForTimeout(3000)
    const bodyText = await page.locator('body').textContent()
    expect(bodyText.length).toBeGreaterThan(0)
  })
})
