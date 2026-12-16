import { Link, useLocation } from 'react-router-dom'
import { SERVICE_LINKS, ABOUT_LINKS } from '../data/infoLinks.js'

function SideGroup({ title, links }) {
  const { pathname } = useLocation()
  return (
    <>
      <h4>{title}</h4>
      {links.map(([label, to]) => (
        <Link key={to} to={to} className={pathname === to ? 'on' : ''}>{label}</Link>
      ))}
    </>
  )
}

// shell for every info page: title + side menu + content
export default function InfoLayout({ title, intro, children }) {
  return (
    <div className="container info">
      <aside className="info-side">
        <SideGroup title="Customer Service" links={SERVICE_LINKS} />
        <SideGroup title="About Tricon" links={ABOUT_LINKS} />
      </aside>
      <article className="info-body">
        <h1>{title}</h1>
        {intro && <p className="info-intro">{intro}</p>}
        {children}
      </article>
    </div>
  )
}
