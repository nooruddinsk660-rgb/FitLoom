export function ChipGroup({ name, legend, options, selected }: { name: string; legend: string; options: readonly string[]; selected: readonly string[] }) {
  if (!options.length) return null;
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="cursor-pointer">
            <input type="checkbox" name={name} value={o} defaultChecked={selected.includes(o)} className="peer sr-only" />
            <span className="inline-flex items-center gap-1.5 border border-line bg-paper px-3 py-2 text-sm transition-colors duration-150 hover:border-ink peer-checked:border-claret peer-checked:bg-claret peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-claret">
              {o}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
