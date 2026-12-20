function Flower({ size, petal, core, style }: { size: number; petal: string; core: string; style: React.CSSProperties }) {
  return (
    <svg className="decor-flower" width={size} height={size} viewBox="0 0 100 100" style={style}>
      <g fill={petal}>
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse key={i} cx="50" cy="21" rx="9.5" ry="19" transform={`rotate(${i * 45} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="11" fill={core} />
    </svg>
  )
}

function Cloud({ style }: { style: React.CSSProperties }) {
  return (
    <svg className="decor-flower" viewBox="0 0 300 130" width="300" fill="#fff" style={style}>
      <path d="M40 120a36 36 0 01-4-72 62 62 0 01118-22 54 54 0 0176 30 34 34 0 0130 64z" />
    </svg>
  )
}

/** Hiasan latar. Kata raksasa, pita kuas, bunga, dan garis pindai. */
export function Decor({ word, sky }: { word: string; sky?: boolean }) {
  return (
    <div className="decor" aria-hidden="true">
      <svg className="decor-ribbon" viewBox="0 0 760 520" preserveAspectRatio="none" fill="#29A7D8">
        <path d="M-10 130C120 40 240 60 380 190S640 330 770 250V310C640 400 520 400 370 260S130 120-10 215Z" />
        <path d="M-10 250C140 170 250 230 370 330S620 440 770 350V366C620 464 490 450 358 350S140 200-10 276Z" />
        <path d="M-10 60C110 0 250 10 400 130S660 250 770 190V197C650 264 540 240 394 140S120 20-10 72Z" />
      </svg>
      {sky && (
        <div className="decor-sky">
          <Cloud style={{ top: '12%', right: '-4%', opacity: 0.85 }} />
          <Cloud style={{ top: '52%', left: '34%', opacity: 0.6 }} />
          <Cloud style={{ top: '86%', right: '4%', opacity: 0.75 }} />
        </div>
      )}
      <Flower size={120} petal="#FFC900" core="#FFF300" style={{ top: 560, left: -34 }} />
      <Flower size={64} petal="#fff" core="#111" style={{ top: 500, right: -14 }} />
      <div className="decor-lines" />
      <span className="decor-word">{word}</span>
    </div>
  )
}
