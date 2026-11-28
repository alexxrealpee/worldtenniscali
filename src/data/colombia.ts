/**
 * Los 32 departamentos de Colombia + Bogotá D.C., con su capital y municipios
 * principales (sugerencias). El cliente puede escribir cualquier otro municipio.
 */
export interface ColombiaDepartment {
  name: string;
  capital: string;
  cities: string[];
}

export const COLOMBIA_DEPARTMENTS: ColombiaDepartment[] = [
  { name: 'Amazonas', capital: 'Leticia', cities: ['Leticia', 'Puerto Nariño'] },
  { name: 'Antioquia', capital: 'Medellín', cities: ['Medellín', 'Bello', 'Itagüí', 'Envigado', 'Sabaneta', 'La Estrella', 'Caldas', 'Copacabana', 'Girardota', 'Rionegro', 'Marinilla', 'La Ceja', 'El Carmen de Viboral', 'Apartadó', 'Turbo', 'Caucasia', 'Santa Fe de Antioquia'] },
  { name: 'Arauca', capital: 'Arauca', cities: ['Arauca', 'Saravena', 'Tame', 'Arauquita'] },
  { name: 'Atlántico', capital: 'Barranquilla', cities: ['Barranquilla', 'Soledad', 'Malambo', 'Puerto Colombia', 'Galapa', 'Sabanalarga', 'Baranoa'] },
  { name: 'Bogotá D.C.', capital: 'Bogotá', cities: ['Bogotá'] },
  { name: 'Bolívar', capital: 'Cartagena', cities: ['Cartagena', 'Magangué', 'Turbaco', 'Arjona', 'El Carmen de Bolívar', 'Mompox'] },
  { name: 'Boyacá', capital: 'Tunja', cities: ['Tunja', 'Duitama', 'Sogamoso', 'Chiquinquirá', 'Paipa', 'Villa de Leyva', 'Puerto Boyacá'] },
  { name: 'Caldas', capital: 'Manizales', cities: ['Manizales', 'Villamaría', 'Chinchiná', 'La Dorada', 'Riosucio', 'Anserma'] },
  { name: 'Caquetá', capital: 'Florencia', cities: ['Florencia', 'San Vicente del Caguán', 'Puerto Rico'] },
  { name: 'Casanare', capital: 'Yopal', cities: ['Yopal', 'Aguazul', 'Villanueva', 'Tauramena', 'Paz de Ariporo'] },
  { name: 'Cauca', capital: 'Popayán', cities: ['Popayán', 'Santander de Quilichao', 'Puerto Tejada', 'Piendamó', 'Patía (El Bordo)', 'Guapi'] },
  { name: 'Cesar', capital: 'Valledupar', cities: ['Valledupar', 'Aguachica', 'Agustín Codazzi', 'Bosconia', 'Curumaní'] },
  { name: 'Chocó', capital: 'Quibdó', cities: ['Quibdó', 'Istmina', 'Bahía Solano', 'Nuquí', 'Tadó'] },
  { name: 'Córdoba', capital: 'Montería', cities: ['Montería', 'Cereté', 'Lorica', 'Sahagún', 'Planeta Rica', 'Montelíbano'] },
  { name: 'Cundinamarca', capital: 'Bogotá', cities: ['Soacha', 'Chía', 'Zipaquirá', 'Facatativá', 'Fusagasugá', 'Mosquera', 'Madrid', 'Funza', 'Cajicá', 'Girardot', 'Cota', 'Tocancipá', 'La Calera', 'Sopó', 'Tenjo', 'Villeta'] },
  { name: 'Guainía', capital: 'Inírida', cities: ['Inírida'] },
  { name: 'Guaviare', capital: 'San José del Guaviare', cities: ['San José del Guaviare', 'El Retorno', 'Calamar'] },
  { name: 'Huila', capital: 'Neiva', cities: ['Neiva', 'Pitalito', 'Garzón', 'La Plata', 'Campoalegre'] },
  { name: 'La Guajira', capital: 'Riohacha', cities: ['Riohacha', 'Maicao', 'Uribia', 'San Juan del Cesar', 'Fonseca', 'Villanueva'] },
  { name: 'Magdalena', capital: 'Santa Marta', cities: ['Santa Marta', 'Ciénaga', 'Fundación', 'El Banco', 'Zona Bananera', 'Aracataca'] },
  { name: 'Meta', capital: 'Villavicencio', cities: ['Villavicencio', 'Acacías', 'Granada', 'Puerto López', 'Puerto Gaitán', 'Restrepo', 'Cumaral'] },
  { name: 'Nariño', capital: 'Pasto', cities: ['Pasto', 'Ipiales', 'Tumaco', 'Túquerres', 'La Unión', 'Samaniego', 'Sandoná', 'Barbacoas'] },
  { name: 'Norte de Santander', capital: 'Cúcuta', cities: ['Cúcuta', 'Villa del Rosario', 'Los Patios', 'Ocaña', 'Pamplona', 'Tibú', 'El Zulia'] },
  { name: 'Putumayo', capital: 'Mocoa', cities: ['Mocoa', 'Puerto Asís', 'Orito', 'Valle del Guamuez (La Hormiga)', 'Sibundoy', 'Puerto Leguízamo'] },
  { name: 'Quindío', capital: 'Armenia', cities: ['Armenia', 'Calarcá', 'Montenegro', 'La Tebaida', 'Quimbaya', 'Circasia', 'Salento', 'Filandia'] },
  { name: 'Risaralda', capital: 'Pereira', cities: ['Pereira', 'Dosquebradas', 'Santa Rosa de Cabal', 'La Virginia', 'Belén de Umbría'] },
  { name: 'San Andrés y Providencia', capital: 'San Andrés', cities: ['San Andrés', 'Providencia'] },
  { name: 'Santander', capital: 'Bucaramanga', cities: ['Bucaramanga', 'Floridablanca', 'Girón', 'Piedecuesta', 'Barrancabermeja', 'San Gil', 'Socorro', 'Barbosa'] },
  { name: 'Sucre', capital: 'Sincelejo', cities: ['Sincelejo', 'Corozal', 'Sampués', 'San Marcos', 'Tolú', 'Coveñas'] },
  { name: 'Tolima', capital: 'Ibagué', cities: ['Ibagué', 'Espinal', 'Melgar', 'Honda', 'Chaparral', 'Mariquita', 'Líbano'] },
  { name: 'Valle del Cauca', capital: 'Cali', cities: ['Cali', 'Palmira', 'Buenaventura', 'Tuluá', 'Cartago', 'Buga', 'Jamundí', 'Yumbo', 'Candelaria', 'Florida', 'Pradera', 'Zarzal', 'Sevilla', 'Roldanillo', 'Dagua'] },
  { name: 'Vaupés', capital: 'Mitú', cities: ['Mitú', 'Carurú', 'Taraira'] },
  { name: 'Vichada', capital: 'Puerto Carreño', cities: ['Puerto Carreño', 'La Primavera', 'Cumaribo', 'Santa Rosalía'] },
];

export const DEFAULT_DEPARTMENT = 'Valle del Cauca';
export const DEFAULT_CITY = 'Cali';

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function findDepartment(name: string): ColombiaDepartment | undefined {
  const n = norm(name);
  return COLOMBIA_DEPARTMENTS.find((d) => norm(d.name) === n);
}

/** Texto que se guarda en pedidos y perfiles: "Municipio, Departamento". */
export function formatLocation(city: string, department: string): string {
  const c = city.trim();
  const d = department.trim();
  if (!c) return d;
  if (!d || norm(c) === norm(d)) return c;
  return `${c}, ${d}`.slice(0, 80);
}

/**
 * Lee un valor guardado ("Cali", "Pasto, Nariño", ...) y devuelve municipio y
 * departamento. Los valores antiguos sin departamento se buscan en la lista.
 */
export function parseLocation(value: string | null | undefined): { city: string; department: string } {
  const raw = (value || '').trim();
  if (!raw) return { city: DEFAULT_CITY, department: DEFAULT_DEPARTMENT };
  const comma = raw.lastIndexOf(',');
  if (comma > 0) {
    const dept = findDepartment(raw.slice(comma + 1));
    if (dept) return { city: raw.slice(0, comma).trim(), department: dept.name };
  }
  const n = norm(raw);
  const byCity =
    COLOMBIA_DEPARTMENTS.find((d) => norm(d.capital) === n && d.name !== 'Cundinamarca') ||
    COLOMBIA_DEPARTMENTS.find((d) => d.cities.some((c) => norm(c) === n));
  if (byCity) return { city: raw, department: byCity.name };
  const asDept = findDepartment(raw);
  if (asDept) return { city: asDept.capital, department: asDept.name };
  return { city: raw, department: '' };
}

/** Convierte cualquier valor guardado al formato "Municipio, Departamento". */
export function normalizeLocation(value: string | null | undefined): string {
  const { city, department } = parseLocation(value);
  return formatLocation(city, department);
}
