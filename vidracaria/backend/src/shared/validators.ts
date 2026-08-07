/**
 * Validador e Sanitizador Puro de Dados Pessoais (CPF, CNPJ, Telefone, Email, CEP)
 */

/**
 * Remove caracteres não numéricos de CPF/CNPJ
 */
export function sanitizeCPF(cpf: string | null | undefined): string {
  return cpf ? cpf.replace(/\D/g, '') : '';
}

/**
 * Remove caracteres não numéricos de telefone
 */
export function sanitizePhone(phone: string | null | undefined): string {
  return phone ? phone.replace(/\D/g, '') : '';
}

/**
 * Valida o algoritmo do dígito verificador do CPF (11 dígitos)
 */
export function isValidCPF(cpf: string | null | undefined): boolean {
  if (!cpf) return false;
  const digits = sanitizeCPF(cpf);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false; // Rejeita CPFs com todos os dígitos iguais (ex: 111.111.111-11)

  // 1º Dígito Verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits.charAt(i), 10) * (10 - i);
  }
  let rev = (sum * 10) % 11;
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(9), 10)) return false;

  // 2º Dígito Verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits.charAt(i), 10) * (11 - i);
  }
  rev = (sum * 10) % 11;
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(digits.charAt(10), 10)) return false;

  return true;
}

/**
 * Valida o algoritmo do dígito verificador do CNPJ (14 dígitos)
 */
export function isValidCNPJ(cnpj: string | null | undefined): boolean {
  if (!cnpj) return false;
  const digits = sanitizeCPF(cnpj);
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false; // Rejeita CNPJs com dígitos repetidos

  // 1º Dígito Verificador
  let size = digits.length - 2;
  let numbers = digits.substring(0, size);
  const digitsStr = digits.substring(size);
  let sum = 0;
  let pos = size - 7;

  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers.charAt(size - i), 10) * pos--;
    if (pos < 2) pos = 9;
  }
  let result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (result !== parseInt(digitsStr.charAt(0), 10)) return false;

  // 2º Dígito Verificador
  size = size + 1;
  numbers = digits.substring(0, size);
  sum = 0;
  pos = size - 7;

  for (let i = size; i >= 1; i--) {
    sum += parseInt(numbers.charAt(size - i), 10) * pos--;
    if (pos < 2) pos = 9;
  }
  result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  if (result !== parseInt(digitsStr.charAt(1), 10)) return false;

  return true;
}

/**
 * Valida se um valor informado é um CPF válido (11 dígitos) ou CNPJ válido (14 dígitos)
 */
export function isValidCPFOrCNPJ(value: string | null | undefined): boolean {
  if (!value) return true; // Valores vazios/opcionais são validados por obrigatoriedade no schema Zod
  const digits = sanitizeCPF(value);
  if (digits.length === 11) return isValidCPF(digits);
  if (digits.length === 14) return isValidCNPJ(digits);
  return false;
}

/**
 * Valida se a string atende ao formato RFC 5322 simplificado de email
 */
export function isValidEmail(email: string | null | undefined): boolean {
  if (!email) return true;
  const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  return emailRegex.test(email);
}

/**
 * Valida se o telefone sanitizado contém 10 ou 11 dígitos numéricos
 */
export function isValidPhone(phone: string | null | undefined): boolean {
  if (!phone) return true;
  const digits = sanitizePhone(phone);
  return digits.length === 10 || digits.length === 11;
}

/**
 * Valida se o CEP sanitizado contém exatamente 8 dígitos numéricos
 */
export function isValidCEP(cep: string | null | undefined): boolean {
  if (!cep) return true;
  const digits = cep.replace(/\D/g, '');
  return digits.length === 8;
}
