import { Router } from 'express'
import { supabase } from '../config/supabase.js'

const router = Router()

// GET /api/products?category=aam-panna&featured=true&bestseller=true&search=mango
router.get('/', async (req, res, next) => {
  try {
    const { category, featured, bestseller, search } = req.query

    let query = supabase
      .from('v_product_catalogue')
      .select('*')
      .order('category_slug')
      .order('min_price')

    if (category)   query = query.eq('category_slug', category)
    if (featured === 'true')    query = query.eq('is_featured', true)
    if (bestseller === 'true')  query = query.eq('is_bestseller', true)
    if (search)     query = query.ilike('name', `%${search}%`)

    const { data, error } = await query
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

// GET /api/products/:slug
router.get('/:slug', async (req, res, next) => {
  try {
    const { data: product, error } = await supabase
      .from('v_product_catalogue')
      .select('*')
      .eq('slug', req.params.slug)
      .single()
    if (error) throw error
    if (!product) return res.status(404).json({ error: 'Product not found' })

    // Fetch variants alongside
    const { data: variants } = await supabase
      .from('product_variants')
      .select('id, size, volume_ml, price, stock_qty')
      .eq('product_id', product.id)
      .eq('is_available', true)
      .order('price')

    // Fetch reviews
    const { data: reviews } = await supabase
      .from('reviews')
      .select('rating, title, body, created_at, profiles(full_name)')
      .eq('product_id', product.id)
      .order('created_at', { ascending: false })
      .limit(10)

    res.json({ ...product, variants: variants ?? [], reviews: reviews ?? [] })
  } catch (err) { next(err) }
})

export default router
