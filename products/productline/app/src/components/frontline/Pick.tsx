/** One choice out of a few, as the mock's .pick. */
export const Pick = ({ legend, name, values, value, onPick }: { legend: string; name: string; values: [string, string][]; value: string; onPick: (v: string) => void }) => (
  <fieldset className="pick">
    <legend className="sr">{legend}</legend>
    {values.map(([v, text]) => (
      <label key={v}>
        <input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)} />
        {text}
      </label>
    ))}
  </fieldset>
);
