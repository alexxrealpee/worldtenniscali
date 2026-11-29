/** Formas de pago de la tienda (cuentas para transferencia y giros). */
export interface PaymentAccount {
  method: string;
  detail: string;
  /** Número para copiar con un toque. */
  number: string;
  holder: string;
  holderId?: string;
}

export const PAYMENT_ACCOUNTS: PaymentAccount[] = [
  {
    method: 'Bancolombia',
    detail: 'Cuenta de ahorros',
    number: '71090734070',
    holder: 'Sebastián Amaya Ospina',
    holderId: 'C.C. 1144090770',
  },
  {
    method: 'Davivienda',
    detail: 'Cuenta de ahorros',
    number: '488424209945',
    holder: 'Sebastián Amaya Ospina',
  },
  {
    method: 'Nequi',
    detail: 'Número celular',
    number: '3159981564',
    holder: 'Sebastián Amaya Ospina',
  },
  {
    method: 'Efecty o Supergiros',
    detail: 'Giro a nombre de',
    number: '1144090770',
    holder: 'Sebastián Amaya',
    holderId: 'Cédula 1.144.090.770',
  },
];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  transferencia: 'Transferencia / Nequi',
  efecty: 'Efecty / Supergiros',
  contraentrega: 'Contraentrega',
  addi: 'Addi (cuotas)',
  'nequi-pse': 'Nequi / PSE',
  card: 'Tarjeta',
};

/** Métodos que requieren que el cliente suba el comprobante. */
export function needsPaymentProof(method: string): boolean {
  return method === 'transferencia' || method === 'efecty' || method === 'nequi-pse';
}
