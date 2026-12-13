export function normalizeEmailAddress(email: string): string {
  return email.trim().toLowerCase();
}

export function isHawaiiEduEmail(email: string): boolean {
  return /^[^@\s]+@hawaii\.edu$/.test(normalizeEmailAddress(email));
}
