import { DETAIL_FIELDS, type DetailKey, type RegistrationDetails } from '../lib/registrationDetails';

export function RegistrationDetailsFields({ value, onChange, errors, fields, title, description }: {
  fields: readonly DetailKey[];
  title: string;
  description: string;
  value: RegistrationDetails;
  onChange: (value: RegistrationDetails) => void;
  errors: Record<string, string>;
}) {
  return <fieldset className="reg-extra mt-6">
    <legend>{title}</legend>
    <p>{description}</p>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {DETAIL_FIELDS.filter(field => fields.includes(field.key)).map(field => {
        const id = `reg-detail-${field.key}`;
        const props = {
          id, value: value[field.key], required: field.required,
          'aria-invalid': Boolean(errors[field.key]), 'aria-describedby': errors[field.key] ? `${id}-error` : undefined,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange({ ...value, [field.key]: e.target.value }),
        };
        return <div key={field.key} className={'multiline' in field ? 'sm:col-span-2' : ''}>
          <label htmlFor={id}>{field.label}{field.required ? ' *' : ' (optional)'}</label>
          {'options' in field ? <select {...props}><option value="">Select an option</option>{field.options.map(option => <option key={option}>{option}</option>)}</select>
            : 'multiline' in field ? <textarea {...props} rows={4} maxLength={field.max} />
            : <input {...props} type={field.key === 'profileUrl' ? 'url' : 'text'} maxLength={field.max} />}
          {errors[field.key] && <p id={`${id}-error`} role="alert" className="text-red-600">{errors[field.key]}</p>}
        </div>;
      })}
    </div>
  </fieldset>;
}
