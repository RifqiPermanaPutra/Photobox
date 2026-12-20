import type { ReactNode } from 'react'
import { booth, useBooth } from '../lib/booth'
import { FILTERS } from '../lib/filters'

interface ChoiceProps {
  name: string
  checked: boolean
  onPick: () => void
  children: ReactNode
}

export function Choice({ name, checked, onPick, children }: ChoiceProps) {
  return (
    <label className="choice">
      <input type="radio" name={name} checked={checked} onChange={onPick} />
      <span className="choice-face">{children}</span>
    </label>
  )
}

export function FilterChoices() {
  const { filter } = useBooth().shared
  return (
    <fieldset>
      <legend>Filter</legend>
      <div className="choices choices-filter">
        {FILTERS.map((f) => (
          <Choice key={f.id} name="filter" checked={filter === f.id} onPick={() => booth.update({ filter: f.id })}>
            {f.label}
          </Choice>
        ))}
      </div>
    </fieldset>
  )
}
