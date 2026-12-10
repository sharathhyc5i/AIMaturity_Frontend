import { useMemo } from 'react'
import { Query } from '../../components/Query'
import { QuestionTable } from '../../components/QuestionTable'
import { PageHeader, Panel } from '../../components/ui'
import { useGuide, useMeta, type QRow } from '../../lib/api'
import { DIM_INK } from '../../lib/constants'

interface Data {
  questions: Omit<QRow, 'status' | 'finding' | 'sources' | 'flags' | 'origin'>[]
  summary: { dimension: string; total: number; new: number; modified: number; unchanged: number; maturity: number; vendor: number; retailer: number }[]
  readme: { k: string; v: string }[]
}

export default function QuestionSet() {
  const q = useGuide<Data>('question-set')
  return <Query q={q}>{(d) => <View d={d} />}</Query>
}

function View({ d }: { d: Data }) {
  // The question set from the questionset table (the API); this page lists questions, not results
  const all: QRow[] = useMemo(
    () => d.questions.map((q) => ({ ...q, status: 'N/A', finding: '', sources: [], flags: [], origin: null }) as QRow),
    [d],
  )
  // Two question sets: the maturity set (scored) and the competitor set (compared, not scored)
  const maturity = useMemo(() => all.filter((r) => r.lens === 'Maturity'), [all])
  const competitor = useMemo(() => all.filter((r) => r.lens !== 'Maturity'), [all])

  return (
    <>
      <PageHeader lede={`Two question sets: ${maturity.length} maturity questions that score the retailer, and ${competitor.length} competitor questions that compare Microsoft against its competitors.`} />
      <QuestionSetSection title="Maturity question set" rows={maturity} lede="Scored. Every one is answerable by an agent from public sources on a monthly cycle." />
      <QuestionSetSection title="Competitor question set" rows={competitor} lede="Compared, not scored. Microsoft against its competitors, from the competitive answers." />
    </>
  )
}

function QuestionSetSection({ title, rows, lede }: { title: string; rows: QRow[]; lede: string }) {
  const { data: meta } = useMeta()
  const summary = useMemo(() => {
    const by: Record<string, number> = {}
    for (const r of rows) by[r.dimension] = (by[r.dimension] ?? 0) + 1
    return Object.entries(by).map(([dimension, total]) => ({ dimension, total }))
  }, [rows])
  const total = rows.length

  return (
    <>
      <p className="muted" style={{ margin: '8px 0 10px' }}>{lede}</p>
      <Panel pad={false} title={`What the ${title.toLowerCase()} contains`}>
        <div className="table-wrap">
          <table className="table qs-summary">
            <thead><tr><th>Dimension</th><th className="num">Questions</th></tr></thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s.dimension}>
                  <th scope="row"><span className="dimcode" style={{ color: DIM_INK[s.dimension] }}>{s.dimension}</span> {meta?.dimensions.find((x) => x.code === s.dimension)?.name}</th>
                  <td className="num"><b>{s.total}</b></td>
                </tr>
              ))}
              <tr className="total-row"><th scope="row">Total</th><td className="num"><b>{total}</b></td></tr>
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel className="aa-row" title={`${title} · ${total}`} actions={null}>
        <QuestionTable rows={rows} showStatus={false} fill={false} hideLens hideScore />
      </Panel>
    </>
  )
}
