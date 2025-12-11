
export interface StorySquare {
  id: string;
  story: number;
  squares: number;
}

export interface Measurements {
  // Area Measurements
  squaresLayered: StorySquare[];
  pitch: number;
  wasteFactor: number;

  // Linear Measurements (ft)
  ridgeLength: number;
  eaveLength: number;
  hipLength: number;
  rakeLength: number;
  valleyLength: number;
  transitionLength: number;
  wallFlashing: number;
  stepFlashing: number;
  parapetLength: number;
  miscLength: number; // Undefined/Other
  
  // New Field for Intelligent Calc
  overhangLength: number; // inches

  // Deck & Paint Measurements
  deckArea: number; // Sq Ft
  deckRailing: number; // LF
  deckStairs: number; // Count (Steps/Risers)
  paintTrimLength: number; // LF (Fascia, Window trim, Door trim)
  exteriorDoorCount: number; // For Painting count
}

export interface SidingMeasurements {
  netWallArea: number; // Sq Ft
  wasteFactor: number; // %
  perimeterLength: number; // LF (for starter)
  outsideCorners: number; // Count
  insideCorners: number; // Count
  trimLength: number; // LF (J-Channel/Trim)
}

export interface ElevationData {
    sidingMaterial: string;
    paintSqFt: number;
    eaveLF?: number; // Added for per-elevation eave tracking
    rakeLF?: number; // Added for per-elevation rake tracking
    windows: {
        small: number;
        standard: number;
        large: number;
    };
    shutters: number; // Pairs
    doors: {
        entry: number;
        patio: number;
        garage: number;
    };
    downspouts: number;
}

export enum MaterialType {
  ASPHALT_3TAB = 'Asphalt 3-Tab',
  ASPHALT_ARCH = 'Asphalt Architectural',
  WOOD_SHAKE = 'Wood Shake',
  TILE_CONCRETE = 'Concrete Tile',
  TILE_CLAY = 'Clay Tile',
  METAL_PANEL = 'Metal Panel',
  METAL_SHINGLE = 'Metal Shingle',
  BUR_MODBIT = 'BUR / Mod Bit',
  SLATE = 'Slate',
}

export enum SidingType {
    VINYL = 'Vinyl (Mastic)',
    HARDIE = 'James Hardie',
    CEDAR = 'Cedar Shake/Lap',
    ALUMINUM = 'Aluminum',
    NONE = 'None'
}

export enum WindowBrand {
    ANDERSON = 'Anderson',
    PELLA = 'Pella',
    GENERIC = 'Generic Vinyl',
    NONE = 'None'
}

export enum WindowStyle {
    DOUBLE_HUNG = 'Double-Hung',
    SINGLE_HUNG = 'Single-Hung',
    CASEMENT = 'Casement',
    SLIDING = 'Sliding',
    PICTURE = 'Picture',
    BAY_BOW = 'Bay / Bow',
    AWNING = 'Awning',
    GARDEN = 'Garden'
}

export enum WindowFrameType {
    VINYL = 'Vinyl',
    WOOD_CLAD = 'Wood (Clad)',
    FIBERGLASS = 'Fiberglass',
    ALUMINUM = 'Aluminum',
    COMPOSITE = 'Composite'
}

export enum WindowGlassType {
    SINGLE_PANE = 'Single Pane',
    DOUBLE_PANE = 'Double Pane',
    TRIPLE_PANE = 'Triple Pane',
    LOW_E = 'Low-E Coated',
    ARGON = 'Argon Filled',
    KRYPTON = 'Krypton Filled'
}

export enum WindowInstallType {
    POCKET = 'Pocket (Retrofit)',
    FULL_FRAME = 'Full Frame (New Const)',
    SASH_KIT = 'Sash Replacement Kit'
}

export interface WindowDetails {
    manufacturerId?: string; // e.g., 'andersen'
    productId?: string; // e.g., 'andersen_400'
    style: WindowStyle;
    frame: WindowFrameType;
    glass: WindowGlassType;
    installType: WindowInstallType;
}

export enum DeckMaterial {
    PRESSURE_TREATED = 'Pressure Treated Wood',
    CEDAR = 'Cedar',
    COMPOSITE_TREX = 'Composite (Trex Enhance)',
    COMPOSITE_AZEK = 'Composite (Azek Vintage)',
    NONE = 'None'
}

export interface RemovalLayer {
  id: string;
  type: MaterialType;
}

export enum ValleyType {
  NONE = 'None / N/A',
  STANDARD = 'Standard Weave/Cut',
  METAL = 'Open Metal (Galv)',
  W_METAL = 'W-Valley Metal',
  COPPER = 'Copper',
}

export enum UnderlaymentType {
  FELT_15 = '15# Felt',
  FELT_30 = '30# Felt',
  SYNTHETIC = 'Synthetic',
  ICE_WATER_FULL = 'Full Ice & Water',
  UNKNOWN = 'Unknown/None',
}

export enum ActionType {
  NONE = 'N/A',
  REPLACE = 'Replace (Remove Existing)',
  ADD = 'Add New (No Removal)',
}

export interface ExistingComponents {
  // Perimeter
  dripEdgeEave: ActionType;
  dripEdgeRake: ActionType;
  
  // Starter
  starterShinglesEave: ActionType;
  starterShinglesRake: ActionType;
  
  // Weather Protection
  iceWaterEave: ActionType;
  iceWaterRake: ActionType;
  iceWaterValley: ActionType;
  
  // Valleys
  valleyRemove: ValleyType;
  valleyInstall: ValleyType;
  
  // Underlayment Strategy
  underlaymentRemove: UnderlaymentType;
  underlaymentInstall: UnderlaymentType;
  
  // Ventilation
  existingRidgeVent: ActionType;

  // Condition Flags
  isAsbestos: boolean;
  isDiscontinued: boolean;
  isOrganic: boolean;
}

export interface DumpsterCalc {
  totalWeightLbs: number;
  recommendedSize: string;
  count: number;
}

export interface RemovalData {
  layers: RemovalLayer[];
  components: ExistingComponents;
  dumpster: DumpsterCalc;
}

export interface SidingScope {
    removeType: string; // Vinyl, Wood, etc.
    installType: SidingType;
    substrateRepair: boolean;
    houseWrap: boolean;
    insulation: boolean;
}

export interface Accessories {
  // System Components (Auto-Calculated)
  ridgeCaps: number; // Bundles (33lf)
  dripEdge: number; // 10' pieces
  iceWaterShield: number; // Rolls (2sq)
  sheathing: number; // 4x8 sheets (32 sq ft)
  
  // Rain Management (Gutters)
  guttersReplace: number; // LF
  guttersDetachReset: number; // LF
  guttersAdd: number; // LF - New
  
  downspoutsReplace: number; // LF
  downspoutsDetachReset: number; // LF
  downspoutsAdd: number; // LF - New
  
  gutterGuardsReplace: number; // LF
  gutterGuardsDetachReset: number; // LF
  gutterGuardsAdd: number; // LF - New

  // Flashing Items (Auto-Calculated from Measurements)
  wallFlashing: number; // 10' pieces
  stepFlashing: number; // Individual Tins

  // Ventilation
  ridgeVents: number; // 4' pc
  offRidgeVents: number; // 4' pc
  boxVents: number;
  turbineVents: number;
  powerAtticFans: number;
  bathVents: number;
  kitchenVents: number;
  
  // Standard Penetrations
  pipeJacks: number;
  leadTops: number;
  exhaustCaps: number;
  rainCaps: number;
  electricalMast: number;

  // Skylights & Solar
  skylightFlashing: number;
  skylightReplacement: number;
  solarTubes: number;
  solarPanels: number; // Detach & Reset

  // Chimney & Wall
  chimneyFlashing: number;
  chimneyCricket: number;
  counterFlashing: number; // Count/Linear units
  cupola: number;

  // Misc
  satelliteDishes: number;
  antennas: number;

  // Siding Specific
  sidingPanels: number; // Squares
  sidingCorners: number; // 10' Pieces
  sidingJChannel: number; // 12.5' Pieces
  sidingStarter: number; // 10' Pieces
  mountingBlocks: number; // Count
  splitBlocks: number; // Count
  dryerVents: number; // Count
  shutters: number; // Pairs

  // Windows & Doors
  windowSmall: number; // < 100 UI
  windowStandard: number; // Standard DH/Casement
  windowLarge: number; // Picture/Bay
  slidingGlassDoor: number;
  entryDoorSingle: number;
  entryDoorDouble: number;

  // Deck Components
  deckFootings: number;
  deckPostWraps: number;
  deckStairRisers: number; // Count of steps
}

export enum PhotoCategory {
  ELEVATIONS = 'Elevations',
  LADDER = 'Ladder Inspection',
  ROOF = 'Roof Overview & Damage',
}

export type InspectionStage = 'FRONT' | 'RIGHT' | 'REAR' | 'LEFT' | 'LADDER' | 'ROOF';

export interface PhotoEntry {
  id: string;
  label: string;
  category: PhotoCategory;
  url?: string;
  timestamp?: number;
  notes?: string;
  location?: { lat: number; lon: number };
}

export interface VisualizationEntry {
    id: string;
    originalPhotoId: string;
    
    type: 'image' | 'video'; 

    // Roof Specs
    manufacturer?: string;
    color?: string;

    // Siding Specs (Optional)
    sidingManufacturer?: string;
    sidingColor?: string;
    
    // Detailed Specs (Strings for description)
    windowDescription?: string;
    doorDescription?: string;
    garageDescription?: string;
    deckDescription?: string;
    trimDescription?: string;

    customInstruction?: string;

    generatedUrl: string;
    videoUrl?: string; 
    createdAt: number;
    rating?: 'like' | 'dislike';
}

export interface ShingleTier {
    name: string;
    pricePerSq: number;
    warranty: string;
}

export interface PricingConfig {
  laborPerSq: number;
  wasteFactor: number;
  profitMargin: number;
  
  surcharges: {
      story: number;
      steep: number;
  };

  shingles: {
      good: ShingleTier;
      better: ShingleTier;
      best: ShingleTier;
  };
  
  // Siding Pricing
  siding: {
      laborVinyl: number; // Per Sq
      laborHardie: number; // Per Sq
      removal: number; // Per Sq
      vinylMaterial: number; // Per Sq
      hardieMaterial: number; // Per Sq
      cornerPost: number; // Per 10' stick (Material)
      jChannel: number; // Per stick
      starter: number; // Per stick
      houseWrap: number; // Per Sq
      insulation: number; // Per Sq
  };

  // Windows Pricing (Unit Basis + Labor)
  windows: {
      installLabor: number; // Per Unit
      smallUnit: number; // Material
      standardUnit: number; // Material
      largeUnit: number; // Material
      sliderDoor: number; // Material
      entryDoor: number; // Material
  };
  
  // New: Catalog Pricing for specific window lines
  windowCatalogPrices?: { [productId: string]: number };

  // Paint Pricing
  paint: {
      bodyLabor: number; // Per Sq Ft
      bodyMaterial: number; // Per Sq Ft (Paint)
      trimLabor: number; // Per LF
      trimMaterial: number; // Per LF
      prepHigh: number; // Flat fee or multiplier
  };

  // Deck Pricing
  deck: {
      laborPerSq: number;
      treatedWood: number; // Per Sq Ft
      composite: number; // Per Sq Ft
      railingAluminum: number; // Per LF
      railingWood: number; // Per LF
      footing: number; // Per Count
      demo: number; // Per Sq Ft
  };

  // Material Upgrades / Variants
  underlayment: {
      felt15: number; // Price per sq
      felt30: number;
      synthetic: number;
      iceWaterFull: number;
  };

  valley: {
      metal: number; // Price per linear foot (material adder)
      wMetal: number;
      copper: number;
      removal: number; // Surcharge for removing old valley
  };

  removal: {
      asbestosPerSq: number;
  };

  linear: {
    ridge: number;
    hip: number;
    rake: number;
    eave: number;
    valley: number;
    transition: number;
    parapet: number;
    flashing: number;
    misc: number;
    starter: number; // Price per LF
  };
  
  accessories: {
    ridgeCap: number;
    dripEdge: number;
    iceWater: number;
    sheathing: number;
    wallFlashing: number;
    stepFlashing: number;
    
    // Gutter Rates (Per LF)
    gutterReplace: number;
    gutterReset: number;
    gutterAdd: number;

    downspoutReplace: number;
    downspoutReset: number;
    downspoutAdd: number;

    gutterGuardReplace: number;
    gutterGuardReset: number;
    gutterGuardAdd: number;

    ridgeVent: number;
    offRidgeVent: number;
    boxVent: number;
    turbineVent: number;
    powerFan: number;
    bathVent: number;
    kitchenVent: number;
    
    pipeJack: number;
    leadTop: number;
    exhaustCap: number;
    rainCap: number;
    elecMast: number;

    skylightFlash: number;
    skylightReplace: number;
    solarTube: number;
    solarPanel: number;

    chimneyFlash: number;
    chimneyCricket: number;
    counterFlash: number;
    cupola: number;

    satellite: number;
    antenna: number;
    
    // Siding Accessories
    mountingBlock: number;
    splitBlock: number;
    dryerVent: number;
    shutters: number; // Per pair
  };
}

export interface BuildingDepartment {
  name: string;
  contactPerson: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export interface Source {
    title: string;
    uri: string;
}

export type PricingTier = 'good' | 'better' | 'best';

export interface ProductSettings {
    // Map of ProductLineID -> Settings
    [productId: string]: {
        enabled: boolean;
        tier?: PricingTier;
        disabledColors?: string[];
    }
}

export interface CompanyProfile {
  name: string;
  address: string;
  cityStateZip: string;
  phone: string;
  email: string;
  website: string;
  logoUri?: string;
  leadWebhookUrl?: string; // URL to send lead data to
  
  // Configuration
  enabledManufacturers: string[];
  productSettings: ProductSettings;
}

export enum JobStatus {
    DRAFT = 'Draft',
    QUOTED = 'Quoted',
    WON = 'Won',
    LOST = 'Lost',
    SIGNED = 'Signed'
}

export type CustomItemType = 'existing' | 'optional' | 'code';

export interface CustomItem {
    id: string;
    name: string;
    quantity: number;
    unit: string;
    pricePerUnit: number;
    type: CustomItemType;
    isSelected?: boolean; // Only for 'optional' items
}

export interface JobSignature {
    signedByName: string;
    signedAt: number;
    ipAddress?: string;
    gps?: { lat: number, lon: number };
    userAgent?: string;
}

export interface ActivityLogEntry {
    timestamp: number;
    action: string; // e.g., 'render_request', 'view_quote', 'contact_request'
    details?: string; // e.g., 'Roof: Onyx Black, Siding: White'
}

export interface JobScope {
    roof: boolean;
    siding: boolean;
    gutters: boolean;
    windows: boolean;
    paint: boolean;
    deck: boolean;
}

export interface JobData {
  id: string;
  userId: string;
  companyId?: string; // Added for role-based access
  createdAt: number;
  updatedAt: number;
  webhookSentAt?: number; // Timestamp of when the webhook was fired
  status: JobStatus;
  leadSource?: 'manual' | 'website' | 'lighting';
  
  customerName: string;
  address: string;
  email: string;
  phone: string;
  stormDate?: string;
  
  // Scope Toggles
  scope: JobScope;
  
  // Expanded Specs
  windowBrand: WindowBrand;
  windowDetails?: WindowDetails;
  paintColors: { body: string; trim: string };
  deckMaterial: DeckMaterial;
  
  // Per-Elevation Inventory (New)
  elevationDetails: {
      FRONT: ElevationData;
      RIGHT: ElevationData;
      LEFT: ElevationData;
      REAR: ElevationData;
      LADDER: ElevationData;
      ROOF: ElevationData;
  };

  // Permitting
  permitRequired: boolean;
  buildingDepartment: BuildingDepartment;
  
  // Company Info (Loaded from config)
  company: CompanyProfile;

  measurements: Measurements;
  sidingMeasurements: SidingMeasurements;
  removal: RemovalData;
  sidingScope: SidingScope;
  accessories: Accessories;
  customItems: CustomItem[]; 
  photos: PhotoEntry[];
  visualizations?: VisualizationEntry[]; 
  damages: string[];
  generatedSummary?: string;
  complianceReport?: string; // Stores the Weather/Code analysis
  complianceSources: Source[]; // Stores URLs for the weather/code data
  pricing: PricingConfig;
  
  // Quote modifiers
  discountPercentage?: number;
  codeRequiredItems?: string[]; // List of keys (accessory or component) mandated by code
  
  // Photo Visibility Preferences (Per Report)
  excludedQuotePhotoIds?: string[];
  excludedScopePhotoIds?: string[];

  // Agreement & Signature
  agreementText?: string;
  selectedTier?: PricingTier;
  signature?: JobSignature;
  
  // Lead Magnet Tracking
  activityLog?: ActivityLogEntry[];

  // Field Inspection specific
  city?: string;
  zipCode?: string;
  inspectionDate?: string;
  notes?: string;
  customerPhone?: string;
  customerEmail?: string;
}

export type UserRole = 'admin' | 'rep' | 'super_admin';

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    photoURL?: string;
    companyProfile: CompanyProfile;
    defaultPricing: PricingConfig;
    role: UserRole;
    companyId: string;
    customApiKey?: string;
    isDisabled?: boolean;
    lightingEnabled?: boolean;
}

export interface ProjectMetadata {
    id: string;
    customerName: string;
    address: string;
    updatedAt: number;
    createdAt?: number;
    status: JobStatus;
    userId?: string;
    thumbnail?: string;
    leadSource?: 'manual' | 'website' | 'lighting';
}