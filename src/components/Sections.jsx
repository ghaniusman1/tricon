// sections: [{ title, text?, list?, ordered? }]  -> headings + paragraph / bullet / numbered list
export default function Sections({ sections }) {
  return sections.map(({ title, text, list, ordered }) => {
    const L = ordered ? 'ol' : 'ul'
    return (
      <section key={title}>
        <h3>{title}</h3>
        {text && <p>{text}</p>}
        {list && <L>{list.map((li) => <li key={li}>{li}</li>)}</L>}
      </section>
    )
  })
}
