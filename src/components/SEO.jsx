import { useEffect } from 'react'

/**
 * Sets document title + meta tags for SEO.
 *  - title, description, canonical URL, og:* tags for social sharing.
 */
export default function SEO({ title, description, canonical, image, type = 'website' }) {
  useEffect(() => {
    const base = window.location.origin

    if (title) document.title = title

    const setMeta = (name, value) => {
      if (!value) return
      let el = document.querySelector(`meta[name="${name}"]`)
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute('name', name)
        document.head.appendChild(el)
      }
      el.setAttribute('content', value)
    }

    const setProp = (property, value) => {
      if (!value) return
      let el = document.querySelector(`meta[property="${property}"]`)
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute('property', property)
        document.head.appendChild(el)
      }
      el.setAttribute('content', value)
    }

    setMeta('description', description)
    setProp('og:title', title)
    setProp('og:description', description)
    setProp('og:type', type)
    setProp('og:url', canonical || base + window.location.pathname)
    if (image) setProp('og:image', image)

    // canonical link
    const url = canonical || base + window.location.pathname
    let link = document.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', url)
  }, [title, description, canonical, image, type])

  return null
}
