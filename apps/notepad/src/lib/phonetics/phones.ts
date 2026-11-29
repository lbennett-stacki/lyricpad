/** ARPAbet vowels are the only phones that carry a stress digit. */
export function isVowelPhone(phone: string): boolean {
  return /\d$/.test(phone);
}

export function stripStress(phone: string): string {
  return phone.replace(/\d$/, "");
}

export function splitPhones(pron: string): string[] {
  return pron.trim().split(/\s+/);
}

export function pluralize(phones: readonly string[]): string[] {
  const last = stripStress(phones[phones.length - 1] ?? "");
  if (["S", "Z", "SH", "ZH", "CH", "JH"].includes(last)) {
    return [...phones, "IH0", "Z"];
  }
  if (["P", "T", "K", "F", "TH"].includes(last)) return [...phones, "S"];
  return [...phones, "Z"];
}
