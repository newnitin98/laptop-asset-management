const PROTECTED_PHRASES = [
  "AMD Office",
  "Zen Computers",
  "Alter Domas"
];

function protectPhrase(value: string) {
  return PROTECTED_PHRASES.reduce(
    (output, phrase, index) =>
      output.replaceAll(phrase, `__PROTECTED_${index}__`),
    value
  );
}

function restorePhrase(value: string) {
  return PROTECTED_PHRASES.reduce(
    (output, phrase, index) =>
      output.replaceAll(`__PROTECTED_${index}__`, phrase),
    value
  );
}

export function parseFromSource(rawValue: string | null | undefined) {
  if (!rawValue || !rawValue.trim()) {
    return [];
  }

  const protectedValue = protectPhrase(rawValue.trim());

  return protectedValue
    .split(/\s*-\s*/)
    .map((part) => restorePhrase(part).trim())
    .filter(Boolean);
}
