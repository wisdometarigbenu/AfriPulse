export const families: {
  id: string;
  name: string;
  short: string;
  drivers: Record<string, string[]>;
}[];
export const labels: Record<string, string[]>;
export function familyOf(id: string): (typeof families)[number] | undefined;
