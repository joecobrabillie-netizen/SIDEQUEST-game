export type InteriorTheme = 'forge' | 'guildhall' | 'inn' | 'lantern-inn' | 'grotto';

export interface InteriorDefinition {
  elementId: string;
  title: string;
  subtitle: string;
  description: string;
  theme: InteriorTheme;
  roomWidth: number;
  roomDepth: number;
  roomHeight: number;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

/**
 * Modular interior registry keyed by existing world element ID.
 * Adding an interior to any additional building only requires adding an entry here.
 */
export const INTERIOR_REGISTRY: Readonly<Record<string, InteriorDefinition>> = {
  'workshop-forge': {
    elementId: 'workshop-forge',
    title: 'Intérieur de la Forge',
    subtitle: 'Quartier des Artisans',
    description:
      'Un foyer rougeoyant éclaire l’enclume centrale, les râteliers d’outils forgés et les fûts de trempe sous la charpente de bois.',
    theme: 'forge',
    roomWidth: 12,
    roomDepth: 10,
    roomHeight: 5.6,
    cameraPosition: [6.8, 5.2, 7.6],
    cameraTarget: [0, 1.5, -0.4],
  },
  'bldg-nw': {
    elementId: 'bldg-nw',
    title: 'Salle de la Halle des Quêtes',
    subtitle: 'Place Centrale',
    description:
      'La grande table de cartographie et le panneau des missions trônent face à l’âtre, entourés de bannières et de bancs en chêne.',
    theme: 'guildhall',
    roomWidth: 14,
    roomDepth: 11,
    roomHeight: 6.2,
    cameraPosition: [7.8, 5.6, 8.4],
    cameraTarget: [0, 1.7, -0.5],
  },
  'bldg-e': {
    elementId: 'bldg-e',
    title: 'Salle de l’Auberge de la Fontaine',
    subtitle: 'Place Centrale',
    description:
      'Un comptoir en bois chaleureux, des tonneaux cerclés et des tables éclairées à la bougie accueillent voyageurs et villageois.',
    theme: 'inn',
    roomWidth: 13,
    roomDepth: 10,
    roomHeight: 5.8,
    cameraPosition: [7.2, 5.2, 7.8],
    cameraTarget: [0, 1.5, -0.4],
  },
  'lantern-bldg-ne': {
    elementId: 'lantern-bldg-ne',
    title: 'Salon de l’Auberge de la Flammèche',
    subtitle: 'Cité des Lanternes',
    description:
      'Des lanternes suspendues diffusent une lueur dorée sur les alcôves de lecture, les tapis tissés et les étagères de bougies.',
    theme: 'lantern-inn',
    roomWidth: 13,
    roomDepth: 10.5,
    roomHeight: 6.0,
    cameraPosition: [7.4, 5.4, 8.0],
    cameraTarget: [0, 1.7, -0.3],
  },
  'adventure-secret-grotto': {
    elementId: 'adventure-secret-grotto',
    title: 'Sanctuaire de la Grotte Secrète',
    subtitle: 'Terres d’Aventure',
    description:
      'Au cœur de la roche moussue, un autel ancien abrite une relique dorée près d’une source cristalline apaisante.',
    theme: 'grotto',
    roomWidth: 13,
    roomDepth: 11,
    roomHeight: 6.0,
    cameraPosition: [7.0, 5.0, 8.2],
    cameraTarget: [0, 1.5, -0.5],
  },
};

export function hasAccessibleInterior(elementId: string | null | undefined): boolean {
  if (!elementId) return false;
  return Object.prototype.hasOwnProperty.call(INTERIOR_REGISTRY, elementId);
}

export function getInteriorDefinition(
  elementId: string | null | undefined,
): InteriorDefinition | null {
  if (!elementId) return null;
  return INTERIOR_REGISTRY[elementId] ?? null;
}

export function getRegisteredInteriorIds(): string[] {
  return Object.keys(INTERIOR_REGISTRY);
}
