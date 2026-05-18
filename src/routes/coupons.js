import { Router } from 'express'
import { supabase } from '../config/supabase.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// POST /api/coupons/validate  — check coupon before checkout
router.post('/validate', requireAuth, async (req, res, next) => {
  try {
    const { code, order_amount } = req.body
    if (!code) return res.status(400).json({ error: 'Coupon code required' })

    const { data: coupon, error } = await supabase
      .from('coupons')
      .select('code, description, discount_type, discount_value, min_order_amount, max_uses, used_count, valid_until')
      .eq('code', code.toUpperCase())
      .eq('is_active', true)
      .single()

    if (error || !coupon) return res.status(404).json({ valid: false, error: 'Coupon not found or expired' })

    if (coupon.valid_until && new Date(coupon.valid_until) < new Date())
      return res.json({ valid: false, error: 'Coupon has expired' })

    if (coupon.max_uses && coupon.used_count >= coupon.max_uses)
      return res.json({ valid: false, error: 'Coupon usage limit reached' })

    if (order_amount && order_amount < coupon.min_order_amount)
      return res.json({ valid: false, error: `Minimum order amount is ₹${coupon.min_order_amount}` })

    const discount = coupon.discount_type === 'flat'
      ? coupon.discount_value
      : order_amount ? Math.round((order_amount * coupon.discount_value) / 100) : null

    res.json({ valid: true, coupon: { ...coupon, discount_amount: discount } })
  } catch (err) { next(err) }
})

export default router
