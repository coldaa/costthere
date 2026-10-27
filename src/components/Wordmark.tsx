type WordmarkProps = {
  as?: 'h1' | 'p'
}

export function Wordmark({ as: Tag = 'p' }: WordmarkProps) {
  return (
    <Tag className="wordmark">
      <a href="/">
        <img className="marque" src="/logo-mark.png" alt="" width={32} height={32} />
        <span>CostThere</span>
      </a>
    </Tag>
  )
}
