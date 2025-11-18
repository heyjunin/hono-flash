/**
 * Sanitiza e valida inputs
 */

export function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function sanitizePhone(phone: string): string {
  // Remove caracteres não numéricos, exceto + no início
  return phone.replace(/[^\d+]/g, '').trim();
}

export function sanitizeName(name: string): string {
  // Remove caracteres especiais perigosos, mantém acentos
  return name.trim().replace(/[<>\"']/g, '');
}

export function validateURL(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function validateISO4217(currency: string): boolean {
  // ISO 4217: 3 letras maiúsculas
  return /^[A-Z]{3}$/.test(currency);
}

export function limitString(str: string, maxLength: number): string {
  return str.length > maxLength ? str.substring(0, maxLength) : str;
}

