/* ============================================================================
   KIT · DEVICE FRAMES — real mock screens go inside these, never grey boxes.
     <Phone label time>…</Phone>     a 300 px phone (the screen is live HTML)
     <Browser url label>…</Browser>  a desktop window with an address bar
     <Tablet label>…</Tablet>        a landscape tablet
   The screen inside keeps its own (app) colours in every portal theme, the
   way a screenshot would.
   ========================================================================== */

export function Phone({ children, label, time = '9:41', width = 300, className = '' }) {
  return (
    <figure className={`ilp-phone ${className}`} style={{ '--ph-w': `${width}px` }} data-b="pop">
      <div className="ilp-phone__body">
        <div className="ilp-phone__screen">
          <div className="ilp-phone__status" aria-hidden="true">
            <span>{time}</span>
            <span className="ilp-phone__island" />
            <span className="ilp-phone__sig">
              <i />
              <i />
              <i />
            </span>
          </div>
          {children}
        </div>
      </div>
      {label && <figcaption className="ilp-device__label">{label}</figcaption>}
    </figure>
  );
}

export function Browser({ children, url, label, className = '' }) {
  return (
    <figure className={`ilp-browser ${className}`} data-b="pop">
      <div className="ilp-browser__body">
        <div className="ilp-browser__bar" aria-hidden="true">
          <span className="ilp-browser__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="ilp-browser__url">{url}</span>
        </div>
        <div className="ilp-browser__screen">{children}</div>
      </div>
      {label && <figcaption className="ilp-device__label">{label}</figcaption>}
    </figure>
  );
}

export function Tablet({ children, label, className = '' }) {
  return (
    <figure className={`ilp-tablet ${className}`} data-b="pop">
      <div className="ilp-tablet__body">
        <div className="ilp-tablet__screen">{children}</div>
      </div>
      {label && <figcaption className="ilp-device__label">{label}</figcaption>}
    </figure>
  );
}
