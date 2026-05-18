import { Router } from 'express'
import { supabase } from '../config/supabase.js'

const router = Router()

// GET /api/categories
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, image_url, sort_order')
      .eq('is_active', true)
      .order('sort_order')
    if (error) throw error
    res.json(data)
  } catch (err) { next(err) }
})

// GET /api/categories/:slug
router.get('/:slug', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, slug, description, image_url')
      .eq('slug', req.params.slug)
      .eq('is_active', true)
      .single()
    if (error) throw error
    if (!data) return res.status(404).json({ error: 'Category not found' })
    res.json(data)
  } catch (err) { next(err) }
})

export default router
