import { Router } from 'express'
import { supabase } from '../config/supabase.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

// GET /api/profile
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, phone, avatar_url, date_of_birth, created_at')
      .eq('id', req.user.id)
      .single()
    if (error) throw error
    res.json({ id: req.user.id, email: req.user.email, ...data })
  } catch (err) { next(err) }
})

// PUT /api/profile
router.put('/', async (req, res, next) => {
  try {
    const allowed = ['full_name', 'phone', 'avatar_url', 'date_of_birth']
    const updates = Object.fromEntries(
      Object.entries(req.body).filter(([k]) => allowed.includes(k))
    )
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.user.id)
      .select()
      .single()
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

// GET /api/profile/addresses
router.get('/addresses', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', req.user.id)
      .order('is_default', { ascending: false })
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

// POST /api/profile/addresses
router.post('/addresses', async (req, res, next) => {
  try {
    const { label, full_name, phone, line1, line2, city, state, pincode, is_default } = req.body
    if (!full_name || !phone || !line1 || !city || !state || !pincode)
      return res.status(400).json({ error: 'Missing required address fields' })

    // If new address is default, unset others
    if (is_default) {
      await supabase.from('addresses').update({ is_default: false }).eq('user_id', req.user.id)
    }

    const { data, error } = await supabase
      .from('addresses')
      .insert({ user_id: req.user.id, label, full_name, phone, line1, line2, city, state, pincode, is_default: !!is_default })
      .select()
      .single()
    if (error) throw error
    res.status(201).json(data)
  } catch (err) { next(err) }
})

// DELETE /api/profile/addresses/:id
router.delete('/addresses/:id', async (req, res, next) => {
  try {
    const { error } = await supabase
      .from('addresses')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
    if (error) throw error
    res.status(204).send()
  } catch (err) { next(err) }
})

export default router
