import { useState, useCallback, useEffect, useRef } from 'react'
import {
  uploadProductImages,
  deleteProductImage,
  reorderProductImages,
  setPrimaryProductImage,
  getAdminProductImages,
} from '../api/index.js'
import { useToast } from '../context/ToastContext.jsx'

const PLACEHOLDER = 'https://picsum.photos/seed/placeholder/400/400'

export default function ImageGalleryManager({ productId, initialImages = [], onChange }) {
  const { showToast } = useToast()
  const normalize = (img) => ({
    ...img,
    id: Number(img.id),
    sortOrder: Number(img.sortOrder ?? 0),
    isPrimary: Boolean(img.isPrimary),
    preview: img.url,
  })
  const [images, setImages] = useState(initialImages.map(normalize))
  const [dropFiles, setDropFiles] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)

  // Sync initial images when product changes
  useEffect(() => {
    setImages(initialImages.map(normalize))
  }, [productId])

  const primaryImage = images.find((i) => i.isPrimary) ?? images[0]

  const toServerOrder = () => images.map((i, idx) => ({ imageId: i.id, sortOrder: idx }))

  const saveOrder = async () => {
    try {
      await reorderProductImages(productId, toServerOrder())
      setImages(images.map((i, idx) => ({ ...i, sortOrder: idx })))
      onChange?.(images)
    } catch (e) {
      showToast('Failed to reorder images', 'error')
    }
  }

  const setPrimary = async (id) => {
    try {
      await setPrimaryProductImage(productId, id)
      setImages(images.map((i) => ({ ...i, isPrimary: i.id === id })))
      onChange?.(images)
      showToast('Primary image updated', 'success')
    } catch (e) {
      showToast('Failed to set primary image', 'error')
    }
  }

  const removeImage = async (id) => {
    if (!window.confirm('Remove this image?')) return
    const img = images.find((i) => i.id === id)
    setImages((prev) => prev.map((i) => (i.id === id ? { ...i, deleting: true } : i)))
    try {
      await deleteProductImage(productId, id)
      const remaining = images.filter((i) => i.id !== id).map((i, idx) => ({ ...i, sortOrder: idx }))
      setImages(remaining)
      if (remaining.length > 0) {
        await reorderProductImages(productId, remaining.map((i, idx) => ({ imageId: i.id, sortOrder: idx })))
      }
      onChange?.(remaining)
      showToast('Image removed', 'info')
    } catch (e) {
      setImages((prev) => prev.map((i) => (i.id === id ? { ...i, deleting: false } : i)))
      showToast('Failed to remove image', 'error')
    }
  }

  const handleDrop = async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return
    setDropFiles([])
    setDragOver(false)
    await uploadFiles(acceptedFiles)
  }

  const uploadFiles = async (fileList) => {
    setUploading(true)
    try {
      const res = await uploadProductImages(productId, fileList)
      const added = (res?.images || []).map(normalize)
      setImages((prev) => [...added, ...prev])
      onChange?.([...added, ...images])
      showToast(`${added.length} image(s) uploaded`, 'success')
    } catch (e) {
      showToast(e.message || 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  const onDragOver = (e) => { e.preventDefault(); setDragOver(true) }
  const onDragLeave = () => setDragOver(false)
  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
    if (files.length) uploadFiles(files)
  }

  const onFilePick = (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length) uploadFiles(files)
    e.target.value = ''
  }

  // Drag-and-drop reorder state
  const [dragIndex, setDragIndex] = useState(null)

  const onDragStart = (e, index) => {
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
  }

  const onDragOverCard = (e, index) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const onDropCard = (e, index) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === index) { setDragIndex(null); return }
    const newImages = [...images]
    const [removed] = newImages.splice(dragIndex, 1)
    newImages.splice(index, 0, removed)
    setImages(newImages.map((i, idx) => ({ ...i, sortOrder: idx })))
    setDragIndex(null)
    void saveOrder()
  }

  return (
    <section className="image-gallery-manager" aria-label="Product image gallery">
      <div className="image-gallery-header">
        <h3>Product Images</h3>
        <p className="image-gallery-hint">Drag files here, or click to browse. JPG, PNG, WebP (max 5 MB each).</p>
      </div>

      {/* Drop zone */}
      <div
        className={`image-drop-zone ${dragOver ? 'active' : ''} ${uploading ? 'uploading' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={onFilePick}
          className="sr-only"
          aria-label="Select images"
        />
        <button type="button" className="image-pick-btn" onClick={(e) => {
          e.preventDefault()
          e.currentTarget.querySelector('input[type=file]').click()
        }}>
          <span>⬆ Select images</span>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={onFilePick} className="sr-only" style={{ display: 'none' }} />
        </button>
        <span className="image-drop-text">{dragOver ? 'Drop to upload…' : 'Drag & drop images here or click to select (Recommended: 800×800 px, JPG/PNG/WebP)'}</span>
        {uploading && <span className="image-uploading">Uploading…</span>}
      </div>

      {/* Gallery grid */}
      {images.length === 0 ? (
        <div className="image-gallery-empty">
          <p>No images yet. Upload images or enter an image URL on the product form.</p>
        </div>
      ) : (
        <div className="image-gallery-grid">
          {images.map((img, idx) => {
            const isDragging = dragIndex === idx
            return (
              <div
                key={img.id}
                className={`image-card ${img.isPrimary ? 'primary' : ''} ${img.deleting ? 'deleting' : ''} ${isDragging ? 'dragging' : ''}`}
                draggable
                onDragStart={(e) => onDragStart(e, idx)}
                onDragOver={(e) => onDragOverCard(e, idx)}
                onDrop={(e) => onDropCard(e, idx)}
              >
                <div className="image-card-thumb">
                  <img
                    src={img.preview}
                    alt={img.isPrimary ? 'Primary image' : 'Gallery image'}
                    onError={(e) => { e.target.src = PLACEHOLDER }}
                    loading="lazy"
                  />
                  {img.isPrimary && <span className="image-primary-badge">Primary</span>}
                  {!img.isPrimary && (
                    <button type="button" className="image-make-primary" onClick={() => setPrimary(img.id)} aria-label="Set as primary">★</button>
                  )}
                  <button type="button" className="image-remove" onClick={() => removeImage(img.id)} aria-label="Remove">✕</button>
                  <span className="image-drag-handle" aria-hidden>⠇</span>
                </div>
                <div className="image-card-meta">
                  <span className="image-order">#{idx + 1}</span>
                  <span className="image-status">{img.deleting ? 'Removing…' : ''}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="image-gallery-actions">
        <button type="button" className="btn-link small" onClick={() => {
          // expose primary for form
        }}>
          Current primary: {primaryImage ? primaryImage.url : 'none'}
        </button>
      </div>
    </section>
  )
}
