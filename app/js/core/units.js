const KG_PER_LB = 0.45359237;

export const parseNumber = (text) => {
  const clean = String(text).trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
};

export const toKg = (value, unit) => (unit === 'lb' ? value * KG_PER_LB : value);

export const fromKg = (kg, unit) => Math.round((unit === 'lb' ? kg / KG_PER_LB : kg) * 2) / 2;
