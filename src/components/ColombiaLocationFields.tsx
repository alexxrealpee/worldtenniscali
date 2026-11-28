import { useEffect, useId, useRef, useState } from 'react';
import {
  COLOMBIA_DEPARTMENTS,
  findDepartment,
  formatLocation,
  parseLocation,
} from '../data/colombia';

interface ColombiaLocationFieldsProps {
  /** Valor guardado: "Municipio, Departamento" (también acepta valores antiguos como "Cali"). */
  value: string;
  onChange: (value: string) => void;
  labelClassName?: string;
  fieldClassName?: string;
  required?: boolean;
}

const DEFAULT_LABEL = 'block text-[11px] font-bold uppercase tracking-[0.08em] mb-1';
const DEFAULT_FIELD =
  'w-full h-10 px-3 rounded border-[1.5px] border-black bg-white text-sm font-medium focus:outline-2 focus:outline-offset-2 focus:outline-[#00FF00]';

/** Selector de departamento (los 33) + municipio con sugerencias. */
export function ColombiaLocationFields({
  value,
  onChange,
  labelClassName = DEFAULT_LABEL,
  fieldClassName = DEFAULT_FIELD,
  required = true,
}: ColombiaLocationFieldsProps) {
  const listId = useId();
  const initial = parseLocation(value);
  const [department, setDepartment] = useState(initial.department);
  const [city, setCity] = useState(initial.city);
  const lastEmitted = useRef(formatLocation(initial.city, initial.department));

  // Si el valor cambia desde fuera (perfil cargado, etc.) se vuelve a leer.
  useEffect(() => {
    if (value === lastEmitted.current) return;
    const parsed = parseLocation(value);
    setDepartment(parsed.department);
    setCity(parsed.city);
    lastEmitted.current = formatLocation(parsed.city, parsed.department);
  }, [value]);

  const emit = (nextCity: string, nextDept: string) => {
    const formatted = formatLocation(nextCity, nextDept);
    lastEmitted.current = formatted;
    onChange(formatted);
  };

  const dept = findDepartment(department);
  const suggestions = dept?.cities ?? [];

  return (
    <>
      <div>
        <label className={labelClassName}>Departamento</label>
        <select
          value={department}
          required={required}
          onChange={(e) => {
            const next = findDepartment(e.target.value);
            const nextCity =
              next && next.name !== 'Cundinamarca' ? next.capital : next?.cities[0] ?? '';
            setDepartment(e.target.value);
            setCity(nextCity);
            emit(nextCity, e.target.value);
          }}
          className={fieldClassName}
        >
          <option value="" disabled>
            Selecciona tu departamento
          </option>
          {COLOMBIA_DEPARTMENTS.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClassName}>Ciudad / Municipio</label>
        <input
          type="text"
          list={listId}
          required={required}
          value={city}
          maxLength={50}
          autoComplete="address-level2"
          onChange={(e) => {
            setCity(e.target.value);
            emit(e.target.value, department);
          }}
          placeholder={dept ? `Ej: ${dept.capital}` : 'Escribe tu municipio'}
          className={fieldClassName}
        />
        <datalist id={listId}>
          {suggestions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
    </>
  );
}
