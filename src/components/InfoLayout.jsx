// shell for every info page: gradient hero + content card
export default function InfoLayout({ title, intro, children }) {
  return (
    <div className="container info">
      <header className="contact-hero">
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      <article className="info-body">{children}</article>
    </div>
  )
}
