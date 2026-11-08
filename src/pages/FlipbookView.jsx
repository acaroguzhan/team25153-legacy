import { useParams, Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { openFlipbook } from '../utils/loadFlipbook'
import { useCollection } from '../context/ContentContext'
import { X, Download } from 'lucide-react'

// Bare, full-viewport flipbook with dark theme and controls.
// Opened in a new tab from the Portfolio menu so the reader lands directly
// in the viewer instead of a page they'd have to click through.
//
// key={slug} on the outer element (see PortfolioDetail for the same
// pattern) forces a full remount if this ever gets a client-side nav
// between two different slugs, so a fresh dFlip instance is always bound
// to a fresh DOM node rather than reusing stale listeners.
function Flipbook({ portfolio }) {
  const containerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return
    openFlipbook(containerRef, portfolio).catch((err) =>
      console.error('Flipbook failed to load:', err),
    )
  }, [portfolio])

  return <div ref={containerRef} className="w-full h-full" />
}

export default function FlipbookView() {
  const { slug } = useParams()
  const portfolio = useCollection('portfolios').portfolios.find((p) => p.slug === slug)

  if (!portfolio) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-[#0d1117] text-white">
        <div className="text-center px-6">
          <h1 className="text-2xl font-medium mb-4">Portfolio Not Found</h1>
          <Link to="/" className="text-white underline">Go Home</Link>
        </div>
      </div>
    )
  }

  const handleClose = () => {
    window.close()
  }

  const handleDownloadPDF = () => {
    if (portfolio.pdfUrl) {
      window.open(portfolio.pdfUrl, '_blank')
    }
  }

  return (
    <div
      key={slug}
      className="w-screen h-screen bg-[#0d1117] relative overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px'
      }}
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-8 py-6 bg-gradient-to-b from-[#0d1117]/90 to-transparent">
        <div className="flex items-center gap-6">
          {/* Logo */}
          <Link to="/" className="flex-shrink-0">
            <img
              src="/uploads/cartesian-wordmark.png"
              alt="Cartesian Robotics"
              className="h-8 w-auto brightness-0 invert opacity-90 hover:opacity-100 transition-opacity"
            />
          </Link>

          {/* Title and Season */}
          <div>
            <h1 className="text-white text-xl font-bold">{portfolio.title}</h1>
            <p className="text-gray-400 text-sm">{portfolio.season}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4">
          {portfolio.pdfUrl && (
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white hover:text-crimson transition-colors"
              title="Download PDF"
            >
              <Download size={18} />
              <span>PDF</span>
            </button>
          )}
          <button
            onClick={handleClose}
            className="p-2 text-white hover:text-crimson transition-colors"
            title="Close"
            aria-label="Close viewer"
          >
            <X size={24} />
          </button>
        </div>
      </div>

      {/* Flipbook Container */}
      <div className="absolute inset-0 flex items-center justify-center pt-24 pb-4">
        <div className="w-full h-full max-w-[90%] mx-auto">
          <Flipbook portfolio={portfolio} />
        </div>
      </div>
    </div>
  )
}
