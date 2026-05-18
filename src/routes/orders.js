import { Router } from 'express'
import { supabase } from '../config/supabase.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

// GET /api/orders  — list my orders
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id, status, total_amount, payment_method, payment_status, created_at,
        order_items (
          quantity, unit_price, subtotal,
          products (name, image_url),
          product_variants (size, volume_ml)
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

// GET /api/orders/:id  — order detail
router.get('/:id', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (
          id, quantity, unit_price, subtotal, product_snapshot,
          products (name, slug, image_url),
          product_variants (size, volume_ml)
        )
      `)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .single()
    if (error) throw error
    if (!data) return res.status(404).json({ error: 'Order not found' })
    res.json(data)
  } catch (err) { next(err) }
})

// POST /api/orders  — place new order
router.post('/', async (req, res, next) => {
  try {
    const { items, address_id, payment_method = 'cod', coupon_code, notes } = req.body

    if (!items?.length) return res.status(400).json({ error: 'No items in order' })

    // Fetch variant prices from DB (never trust client prices)
    const variantIds = items.map(i => i.variant_id).filter(Boolean)
    const productIds = items.map(i => i.product_id)

    const [{ data: variants }, { data: products }] = await Promise.all([
      supabase.from('product_variants').select('id, price, product_id, size, volume_ml').in('id', variantIds),
      supabase.from('products').select('id, name, slug, image_url, base_price').in('id', productIds)
    ])

    const variantMap  = Object.fromEntries((variants ?? []).map(v => [v.id, v]))
    const productMap  = Object.fromEntries((products ?? []).map(p => [p.id, p]))

    let subtotal = 0
    const orderItems = items.map(item => {
      const product = productMap[item.product_id]
      const variant = item.variant_id ? variantMap[item.variant_id] : null
      if (!product) throw Object.assign(new Error(`Product ${item.product_id} not found`), { status: 400 })
      const unit_price = variant ? variant.price : product.base_price
      subtotal += unit_price * item.quantity
      return {
        product_id: item.product_id,
        variant_id: item.variant_id ?? null,
        quantity: item.quantity,
        unit_price,
        product_snapshot: {
          name: product.name,
          slug: product.slug,
          image_url: product.image_url,
          size: variant?.size ?? null,
          volume_ml: variant?.volume_ml ?? null
        }
      }
    })

    // Coupon validation
    let discount_amount = 0
    if (coupon_code) {
      const { data: coupon } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', coupon_code.toUpperCase())
        .eq('is_active', true)
        .single()
      if (coupon && subtotal >= coupon.min_order_amount) {
        if (!coupon.max_uses || coupon.used_count < coupon.max_uses) {
          discount_amount = coupon.discount_type === 'flat'
            ? coupon.discount_value
            : Math.round((subtotal * coupon.discount_value) / 100)
          await supabase.from('coupons').update({ used_count: coupon.used_count + 1 }).eq('id', coupon.id)
        }
      }
    }

    const delivery_fee   = subtotal >= 199 ? 0 : 29
    const total_amount   = Math.max(0, subtotal + delivery_fee - discount_amount)

    // Insert order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        user_id: req.user.id,
        address_id: address_id ?? null,
        subtotal,
        delivery_fee,
        discount_amount,
        total_amount,
        payment_method,
        notes: notes ?? null
      })
      .select()
      .single()
    if (orderErr) throw orderErr

    // Insert items
    const { error: itemsErr } = await supabase
      .from('order_items')
      .insert(orderItems.map(i => ({ ...i, order_id: order.id })))
    if (itemsErr) throw itemsErr

    res.status(201).json({ order_id: order.id, total_amount, status: order.status })
  } catch (err) { next(err) }
})

// PATCH /api/orders/:id/cancel
router.patch('/:id/cancel', async (req, res, next) => {
  try {
    const { data: order } = await supabase
      .from('orders')
      .select('status, user_id')
      .eq('id', req.params.id)
      .single()

    if (!order || order.user_id !== req.user.id)
      return res.status(404).json({ error: 'Order not found' })

    if (!['pending', 'confirmed'].includes(order.status))
      return res.status(400).json({ error: `Cannot cancel order in '${order.status}' state` })

    const { data, error } = await supabase
      .from('orders')
      .update({ status: 'cancelled' })
      .eq('id', req.params.id)
      .select('id, status')
      .single()
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

export default router
