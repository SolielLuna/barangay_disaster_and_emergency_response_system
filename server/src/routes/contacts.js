import { Router } from 'express'
import { pool } from '../config/db.js'
import { authRequired, requirePerm } from '../middleware/auth.js'
import { asyncHandler, HttpError, text, toId } from '../utils/http.js'

const router = Router()
router.use(authRequired)

async function parseContact(b) {
  const categoryId = toId(b.categoryId)
  const [cat] = await pool.query('SELECT 1 FROM contact_categories WHERE category_id = ?', [categoryId])
  if (!cat.length) throw new HttpError(400, 'Choose a category.')
  if (text(b.name).length < 3) throw new HttpError(400, 'Enter a name (at least 3 characters).')
  if (!text(b.phone)) throw new HttpError(400, 'Enter a phone number.')
  return { categoryId, name: text(b.name).slice(0, 100), role: text(b.role).slice(0, 100) || '-', phone: text(b.phone).slice(0, 30) }
}

const SELECT = `SELECT contact_id AS id, category_id AS categoryId, name, role_title AS role, phone, is_hotline AS hotline
                FROM emergency_contacts`

// GET /api/contacts -> 200, grouped by category (a JOIN of contacts and categories)
router.get('/', asyncHandler(async (req, res) => {
  const [cats] = await pool.query('SELECT category_id AS id, name, icon FROM contact_categories ORDER BY sort_order')
  const [contacts] = await pool.query(`${SELECT} ORDER BY contact_id`)
  res.json(cats.map((c) => ({
    id: c.id,
    title: c.name,
    icon: c.icon,
    items: contacts.filter((x) => x.categoryId === c.id).map((x) => ({ ...x, hotline: !!x.hotline })),
  })))
}))

// POST /api/contacts -> 201
router.post('/', requirePerm('manageContacts'), asyncHandler(async (req, res) => {
  const c = await parseContact(req.body || {})
  const [r] = await pool.query(
    'INSERT INTO emergency_contacts (category_id, name, role_title, phone, is_hotline) VALUES (?, ?, ?, ?, 0)',
    [c.categoryId, c.name, c.role, c.phone]
  )
  res.status(201).json({ id: r.insertId })
}))

// PUT /api/contacts/:id -> 200
router.put('/:id', requirePerm('manageContacts'), asyncHandler(async (req, res) => {
  const id = toId(req.params.id)
  const c = await parseContact(req.body || {})
  const [r] = await pool.query(
    'UPDATE emergency_contacts SET category_id = ?, name = ?, role_title = ?, phone = ? WHERE contact_id = ?',
    [c.categoryId, c.name, c.role, c.phone, id]
  )
  if (!r.affectedRows) throw new HttpError(404, 'Contact not found.')
  res.json({ ok: true })
}))

// DELETE /api/contacts/:id -> 204
router.delete('/:id', requirePerm('manageContacts'), asyncHandler(async (req, res) => {
  const [r] = await pool.query('DELETE FROM emergency_contacts WHERE contact_id = ?', [toId(req.params.id)])
  if (!r.affectedRows) throw new HttpError(404, 'Contact not found.')
  res.status(204).end()
}))

export default router