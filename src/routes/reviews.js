import { Router } from 'express'
import { supabase } from '../config/supabase.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// POST /api/reviews  — submit a review (must have a delivered order)
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { product_id, order_id, rating, title, body } = req.body
    if (!product_id || !rating) return res.status(400).json({ error: 'product_id and rating required' })
    if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1–5' })

    // Verify the order belongs to user and is delivered
    let is_verified = false
    if (order_id) {
      const { data: order } = await supabase
        .from('orders')
        .select('status, user_id')
        .eq('id', order_id)
        .eq('user_id', req.user.id)
        .single()
      is_verified = order?.status === 'delivered'
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert({ user_id: req.user.id, product_id, order_id: order_id ?? null, rating, title, body, is_verified })
      .select()
      .single()
    if (error) throw error
    res.status(201).json(data)
  } catch (err) { next(err) }
})

export default router
