export const maxImageFiles = 5
export const maxImageSize = 5 * 1024 * 1024
export const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

export function validateImageSelection(files, currentCount = 0) {
  const incoming = Array.from(files || [])
  const invalidFile = incoming.find((file) => !acceptedImageTypes.includes(file.type) || file.size > maxImageSize)
  if (invalidFile) {
    return {
      error: invalidFile.size > maxImageSize
        ? `${invalidFile.name} is larger than 5 MB.`
        : `${invalidFile.name} is not a supported image format.`,
    }
  }
  if (currentCount + incoming.length > maxImageFiles) {
    return { error: `You can upload up to ${maxImageFiles} images at a time.` }
  }
  return { files: incoming }
}
