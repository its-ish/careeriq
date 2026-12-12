export default function TextField({ label, id, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} {...inputProps} className="field mt-1" />
    </div>
  )
}