import { ABOUT } from '../content/site'

type Seg = (typeof ABOUT)[number]

// The About text, word for word, split after its first sentence: the opening line sits over the
// portrait in the hero (Sen's two-line About), the rest opens the CV.
function split(): [Seg[], Seg[]] {
  for (let i = 0; i < ABOUT.length; i++) {
    const s = ABOUT[i]
    const at = s.bold ? -1 : s.text.indexOf('. ')
    if (at >= 0) {
      const head = [...ABOUT.slice(0, i), { ...s, text: s.text.slice(0, at + 1) }]
      const tail = [{ ...s, text: s.text.slice(at + 2) }, ...ABOUT.slice(i + 1)]
      return [head, tail]
    }
  }
  return [ABOUT, []]
}

export const [ABOUT_LEAD, ABOUT_REST] = split()

export function AboutText({ segs }: { segs: Seg[] }) {
  return (
    <>
      {segs.map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : <span key={i}>{s.text}</span>))}
    </>
  )
}
