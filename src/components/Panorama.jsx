export function Panorama({ location }) {
  // A location is either a photograph or a Street View embed.
  if (location.imageUrl) {
    return (
      <div className="absolute inset-0 overflow-hidden bg-bg">
        <img
          src={location.imageUrl}
          alt="Where on campus is this?"
          className="h-full w-full object-cover"
        />
      </div>
    )
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-bg">
      <iframe
        key={location.id}
        title="Street view"
        src={location.embedUrl}
        className="h-full w-full border-0"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen={false}
      />

      {/*
        Answer leaks in Google's embed, verified against the live iframe:
          top-left     "<place name> / View on Google Maps" — the real leak. The
                       title is often the actual place ("Khlong Nueng, Pathum
                       Thani"), and the link opens Maps at the exact pano.
          bottom       "Keyboard shortcuts | (c) Google | Terms | Report a
                       problem" — "Report a problem" carries the coords. Two
                       separate corner patches left a gap in the middle that
                       "Terms" showed through on narrow viewports, so this is
                       one full-width bar. It is short enough to leave Google's
                       centre watermark visible above it.
        These patches are pointer-events-auto so the links underneath cannot be
        clicked. Google's centre watermark is deliberately left visible.

        This is a speed bump, not a lock: the coordinates are still in the
        iframe src for anyone who opens devtools. Hiding them properly needs a
        server-side proxy, which this build deliberately does not have.
      */}
      <div
        aria-hidden
        className="absolute left-0 top-0 h-20 w-[19rem] max-w-[85%] bg-bg"
      />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-9 bg-bg" />
    </div>
  )
}
