// Block registry for Prismcraft. Each block occupies one cell of the
// generated texture atlas (see textures.js). Elemental blocks participate
// in the Flux Reaction system (see reactions.js).

export const BLOCKS = {
  STONE: {
    id: 1, name: 'Bedrock Stone', cell: 0, color: '#8a8a92', seed: 1,
    element: null, textureOpts: { facets: 30, lines: 6 },
  },
  EMBER: {
    id: 2, name: 'Ember Crystal', cell: 1, color: '#ff6a3d', seed: 2,
    element: 'ember', emissive: 0.15, textureOpts: { facets: 22, glow: true },
  },
  FROST: {
    id: 3, name: 'Frost Crystal', cell: 2, color: '#7fd7ff', seed: 3,
    element: 'frost', textureOpts: { facets: 22, glow: true },
  },
  VERDANT: {
    id: 4, name: 'Verdant Crystal', cell: 3, color: '#5be26a', seed: 4,
    element: 'verdant', textureOpts: { facets: 24 },
  },
  VOLT: {
    id: 5, name: 'Volt Crystal', cell: 4, color: '#f7e94a', seed: 5,
    element: 'volt', emissive: 0.2, textureOpts: { facets: 20, glow: true },
  },
  AETHER: {
    id: 6, name: 'Aether Crystal', cell: 5, color: '#b06bff', seed: 6,
    element: 'aether', emissive: 0.1, textureOpts: { facets: 18, glow: true },
  },
  LUMA: {
    id: 7, name: 'Luma Lantern', cell: 6, color: '#fff3c4', seed: 7,
    element: null, emissive: 0.9, light: true, textureOpts: { facets: 14, glow: true, lines: 2 },
  },
  MOSS: {
    id: 8, name: 'Vinegrowth', cell: 7, color: '#3c8a4a', seed: 8,
    element: null, transient: true, textureOpts: { facets: 16, lines: 3 },
  },
};

export const BLOCK_BY_ID = Object.fromEntries(
  Object.values(BLOCKS).map((b) => [b.id, b])
);

export const HOTBAR = [
  BLOCKS.STONE, BLOCKS.EMBER, BLOCKS.FROST, BLOCKS.VERDANT,
  BLOCKS.VOLT, BLOCKS.AETHER, BLOCKS.LUMA,
];
