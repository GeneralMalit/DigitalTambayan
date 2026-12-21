import { useState, useRef, useEffect } from 'react'
import { UI_STRINGS } from '@/config/uiStrings'

interface ImageCropModalProps {
    imageFile: File
    onCrop: (blob: Blob) => void
    onClose: () => void
}

export default function ImageCropModal({ imageFile, onCrop, onClose }: ImageCropModalProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [img, setImg] = useState<HTMLImageElement | null>(null)
    const [offset, setOffset] = useState({ x: 0, y: 0 })
    const [zoom, setZoom] = useState(1)
    const [isDragging, setIsDragging] = useState(false)
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
    const [loading, setLoading] = useState(false)

    // Load image on mount
    useEffect(() => {
        const reader = new FileReader()
        reader.onload = (e) => {
            const image = new Image()
            image.src = e.target?.result as string
            image.onload = () => {
                setImg(image)
                // Initial zoom to fit
                const initialZoom = Math.max(300 / image.width, 300 / image.height)
                setZoom(initialZoom)
            }
        }
        reader.readAsDataURL(imageFile)
    }, [imageFile])

    // Draw preview
    useEffect(() => {
        if (!img || !canvasRef.current) return

        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        // Draw image
        const drawWidth = img.width * zoom
        const drawHeight = img.height * zoom
        ctx.drawImage(img, offset.x, offset.y, drawWidth, drawHeight)

        // Draw circular overlay
        ctx.fillStyle = 'rgba(28, 25, 23, 0.55)'
        ctx.beginPath()
        ctx.rect(0, 0, canvas.width, canvas.height)
        ctx.arc(canvas.width / 2, canvas.height / 2, 100, 0, Math.PI * 2, true)
        ctx.fill()

        // Draw circle border
        ctx.strokeStyle = '#c2410c'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(canvas.width / 2, canvas.height / 2, 100, 0, Math.PI * 2)
        ctx.stroke()
    }, [img, offset, zoom])

    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true)
        setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
    }

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return
        setOffset({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
        })
    }

    const handleMouseUp = () => {
        setIsDragging(false)
    }

    const handleSave = async () => {
        if (!img) return
        setLoading(true)

        try {
            const finalCanvas = document.createElement('canvas')
            finalCanvas.width = 200
            finalCanvas.height = 200
            const ctx = finalCanvas.getContext('2d')
            if (!ctx) throw new Error('Canvas context failed')

            // Calculate crop area based on 300x300 preview vs 200x200 final
            // Preview center is 150, 150. Circle radius is 100.
            // Image is drawn at offset.x, offset.y with size img.width * zoom

            // Map the 300x300 preview onto the final 200x200
            // Scale factor is 2/3
            const scale = 200 / 300
            const finalZoom = zoom * scale
            const finalOffsetX = (offset.x - 50) * scale // Adj for 300->200?

            // Precise math:
            // Preview circle center: (150, 150) in 300x300
            // Final circle center: (100, 100) in 200x200
            // offset.x is the position of img top-left relative to preview (0,0)
            // So img top-left relative to preview center is (offset.x - 150, offset.y - 150)
            // In final (200x200), that same relative distance is (offset.x - 150) * (200/300), (offset.y - 150) * (200/300)
            // So top-left in final is (offset.x - 150) * (200/300) + 100

            const ratio = 200 / 300
            const targetX = (offset.x - 150) * ratio + 100
            const targetY = (offset.y - 150) * ratio + 100
            const targetW = img.width * zoom * ratio
            const targetH = img.height * zoom * ratio

            ctx.drawImage(img, targetX, targetY, targetW, targetH)

            finalCanvas.toBlob((blob) => {
                if (blob) {
                    onCrop(blob)
                }
                setLoading(false)
            }, 'image/jpeg', 0.9)
        } catch (err) {
            console.error('Crop failed:', err)
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sketch-modal-backdrop">
            <div className="w-full max-w-md sketch-modal overflow-hidden">
                <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b-2 border-dashed border-pencil/25">
                    <h3 className="font-hand text-3xl font-bold leading-none text-pencil">{UI_STRINGS.photos.cropTitle}</h3>
                    <button onClick={onClose} className="sketch-btn sketch-btn-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="h-5 w-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="p-6 space-y-5">
                    <p className="font-hand text-lg text-graphite">
                        {UI_STRINGS.photos.cropInstructions}
                    </p>

                    <div className="relative flex justify-center">
                        <div className="relative overflow-hidden rounded-sketch border-2 border-pencil">
                            <canvas
                                ref={canvasRef}
                                width={300}
                                height={300}
                                onMouseDown={handleMouseDown}
                                onMouseMove={handleMouseMove}
                                onMouseUp={handleMouseUp}
                                onMouseLeave={handleMouseUp}
                                className="block cursor-move touch-none"
                            />
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-pencil shadow-[0_0_0_999px_rgb(255_249_240_/_0.82)]"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="font-hand text-lg font-bold text-pencil">Zoom</span>
                            <span className="font-hand text-lg text-graphite">{(zoom * 100).toFixed(0)}%</span>
                        </div>
                        <input
                            type="range"
                            min="0.1"
                            max="5"
                            step="0.01"
                            value={zoom}
                            onChange={(e) => setZoom(parseFloat(e.target.value))}
                            className="w-full cursor-pointer accent-terracotta"
                        />
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button
                            onClick={onClose}
                            className="sketch-btn sketch-btn-ghost flex-1 py-2.5"
                        >
                            {UI_STRINGS.common.cancel}
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="sketch-btn sketch-btn-primary flex-1 py-2.5"
                        >
                            {loading ? UI_STRINGS.photos.uploading : UI_STRINGS.common.upload}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
