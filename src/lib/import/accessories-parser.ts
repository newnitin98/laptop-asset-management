const ACCESSORY_PATTERNS: Array<{ pattern: RegExp; value: string }> = [
  { pattern: /\bBAG\b/i, value: "bag" },
  { pattern: /\bMOUSE\b/i, value: "mouse" },
  { pattern: /\bSSD\b/i, value: "SSD" },
  { pattern: /\bHEADSET\b/i, value: "headset" },
  { pattern: /\bCHARGER\b/i, value: "charger" },
  { pattern: /\bKEYPAD\b/i, value: "keypad" },
  { pattern: /\bBATTERY\b/i, value: "battery" },
  { pattern: /\bSCREEN\b|\bMONITOR\b/i, value: "monitor" },
  { pattern: /\bWIFI\b/i, value: "wifi" },
  { pattern: /\bRAM\b/i, value: "RAM upgrade" }
];

export function parseAccessories(rawValue: string | null | undefined) {
  if (!rawValue || !rawValue.trim()) {
    return [];
  }

  const matches = new Set<string>();

  for (const entry of ACCESSORY_PATTERNS) {
    if (entry.pattern.test(rawValue)) {
      matches.add(entry.value);
    }
  }

  return [...matches];
}
