export interface LoomAsset {
  version: 1;
  size: [1024, 1536];
  coverage: number;
  strands: {
    name: 'trang' | 'nang' | 'chang' | 'trai' | 'phai';
    entry: [number, number];
    main: number[][];
    children: { at: number; chains: number[][] }[];
  }[];
}

export async function loadLoomAsset(): Promise<LoomAsset | null> {
  try {
    const response = await fetch('/worlds/gothic/home-loom.json');
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
