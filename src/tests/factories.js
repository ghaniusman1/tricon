import { renderHook, act } from '@testing-library/react'

/** Minimal product factory for tests. */
export function productFactory(overrides = {}) {
  return {
    id: overrides.id ?? 1,
    productId: overrides.productId ?? overrides.id ?? 1,
    slug: overrides.slug ?? 'test-product',
    title: overrides.title ?? 'Test Product',
    price: overrides.price ?? 19.99,
    qty: overrides.qty ?? 1,
    oldPrice: overrides.oldPrice ?? 0,
    discount: overrides.discount ?? 0,
    stock: overrides.stock ?? 10,
    image: overrides.image ?? 'test.jpg',
    imageUrl: overrides.imageUrl ?? 'test.jpg',
    category: overrides.category ?? 'General',
    categorySlug: overrides.categorySlug ?? 'general',
    categoryName: overrides.categoryName ?? 'General',
    rating: overrides.rating ?? 4.5,
    reviews: overrides.reviews ?? 0,
    sold: overrides.sold ?? 0,
    freeShipping: overrides.freeShipping ?? false,
    colors: overrides.colors ?? [{ name: 'Red', hex: '#ff0000' }],
    sizes: overrides.sizes ?? ['S', 'M', 'L'],
    priceTiers: overrides.priceTiers ?? [],
    description: overrides.description ?? 'A test product.',
    specs: overrides.specs ?? [],
  }
}
