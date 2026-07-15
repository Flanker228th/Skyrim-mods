// Block registry for Prismcraft. Each block occupies one cell of the
// generated texture atlas (see textures.js). Elemental blocks participate
// in the Flux Reaction system (see reactions.js). `material` picks which
// render group (and PBR material preset) the block belongs to in world.js:
// 'matte' (rock/moss), 'crystal' (glossy gems), 'luma' (light-emitting).

export const BLOCKS = {
  STONE: {
    id: 1, name: 'Bedrock Stone', cell: 0, color: '#8f8a86', seed: 1,
    element: null, material: 'matte', texture: 'stone',
  },
  EMBER: {
    id: 2, name: 'Ember Crystal', cell: 1, color: '#ff5a30', seed: 2,
    element: 'ember', material: 'crystal', texture: 'crystal', facets: 7,
  },
  FROST: {
    id: 3, name: 'Frost Crystal', cell: 2, color: '#79d6ff', seed: 3,
    element: 'frost', material: 'crystal', texture: 'crystal', facets: 8,
  },
  VERDANT: {
    id: 4, name: 'Verdant Crystal', cell: 3, color: '#4bdb69', seed: 4,
    element: 'verdant', material: 'crystal', texture: 'crystal', facets: 6,
  },
  VOLT: {
    id: 5, name: 'Volt Crystal', cell: 4, color: '#f5e83f', seed: 5,
    element: 'volt', material: 'crystal', texture: 'crystal', facets: 9,
  },
  AETHER: {
    id: 6, name: 'Aether Crystal', cell: 5, color: '#a95bff', seed: 6,
    element: 'aether', material: 'crystal', texture: 'crystal', facets: 7,
  },
  LUMA: {
    id: 7, name: 'Luma Lantern', cell: 6, color: '#ffe9a0', seed: 7,
    element: null, material: 'luma', texture: 'lantern', light: true,
  },
  MOSS: {
    id: 8, name: 'Vinegrowth', cell: 7, color: '#3c8a4a', seed: 8,
    element: null, material: 'matte', texture: 'moss', transient: true,
  },
};

export const BLOCK_BY_ID = Object.fromEntries(
  Object.values(BLOCKS).map((b) => [b.id, b])
);

export const HOTBAR = [
  BLOCKS.STONE, BLOCKS.EMBER, BLOCKS.FROST, BLOCKS.VERDANT,
  BLOCKS.VOLT, BLOCKS.AETHER, BLOCKS.LUMA,
];
