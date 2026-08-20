import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/**
 * QR of the join URL, rendered as inline SVG so it stays crisp blown up on a
 * projector. Generated in the browser — the URL is never sent to a third-party
 * QR service.
 */
export function JoinQR({ url, className }) {
  const [svg, setSvg] = useState(null)

  useEffect(() => {
    let live = true
    QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b0f14', light: '#ffffff' },
    })
      .then((out) => live && setSvg(out))
      .catch(() => live && setSvg(null))
    return () => {
      live = false
    }
  }, [url])

  if (!svg) {
    return (
      <div
        className={className}
        style={{ aspectRatio: '1 / 1', background: '#ffffff', borderRadius: 12 }}
      />
    )
  }

  return (
    <div
      className={className}
      // Generated from our own origin string, not from user input.
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{ lineHeight: 0 }}
    />
  )
}
