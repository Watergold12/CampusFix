import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react'
import { maxImageFiles, validateImageSelection } from './attachmentValidation'

export default function AttachmentUploader({ requestId, onUpload, disabled = false }) {
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef(null)
  const filesRef = useRef(files)

  useEffect(() => {
    filesRef.current = files
  }, [files])
  useEffect(() => () => {
    filesRef.current.forEach(({ preview }) => URL.revokeObjectURL(preview))
  }, [])

  function addFiles(fileList) {
    setError('')
    const selection = validateImageSelection(fileList, files.length)
    if (selection.error) {
      setError(selection.error)
      return
    }
    setFiles((current) => [
      ...current,
      ...selection.files.map((file) => ({ file, preview: URL.createObjectURL(file), id: crypto.randomUUID() })),
    ])
    if (inputRef.current) inputRef.current.value = ''
  }

  function removeFile(id) {
    setFiles((current) => {
      const removed = current.find((item) => item.id === id)
      if (removed) URL.revokeObjectURL(removed.preview)
      return current.filter((item) => item.id !== id)
    })
  }

  async function submitFiles(event) {
    event.preventDefault()
    if (!requestId || !files.length || uploading) return
    setError('')
    setUploading(true)
    try {
      await onUpload(requestId, files.map(({ file }) => file))
      files.forEach(({ preview }) => URL.revokeObjectURL(preview))
      setFiles([])
    } catch (uploadError) {
      setError(uploadError.message || 'Images could not be uploaded. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <form className="upload-panel" onSubmit={submitFiles}>
      <div className="upload-heading"><span className="upload-icon"><ImagePlus size={18} /></span><span><strong>Add photos</strong><small>Show us what needs attention</small></span></div>
      <label className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files) }}>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          multiple
          disabled={disabled || uploading || files.length >= maxImageFiles}
          onChange={(event) => addFiles(event.target.files)}
        />
        <UploadCloud size={21} />
        <span><strong>Choose images</strong> or drag them here</span>
        <small>JPEG, PNG, GIF or WebP · up to 5 MB each · 5 images max</small>
      </label>
      {error && <p className="upload-error" role="alert">{error}</p>}
      {files.length > 0 && (
        <div className="preview-grid" aria-label="Image previews">
          {files.map(({ file, preview, id }) => (
            <div className="preview-item" key={id}>
              <img src={preview} alt={`Preview of ${file.name}`} />
              <span title={file.name}>{file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => removeFile(id)}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <button className="button button-primary upload-submit" type="submit" disabled={disabled || uploading || files.length === 0}>
        {uploading ? 'Uploading…' : `Upload ${files.length || ''} ${files.length === 1 ? 'image' : 'images'}`}
      </button>
    </form>
  )
}
