
import { PricingConfig, CompanyProfile } from './types';
import { getWorkingApiKey, getFirebaseApiKey } from './utils/apiKeyManager';

export const APP_VERSION = '1.4.3';
// @ts-ignore
export const BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : 'Local Dev';

// --- API KEYS ---
// Usage managed by utils/apiKeyManager.ts
export const FIREBASE_API_KEY = getFirebaseApiKey(); 
export const GEMINI_API_KEY = getWorkingApiKey();
export const GOOGLE_MAPS_KEY = getWorkingApiKey();

// -----------------------------

export const ACCESSORY_GROUPS = [
  {
    title: 'Decking & Substrate',
    items: [
        { k: 'sheathing', l: 'Decking / Sheathing', u: 'sht (4x8 - 32 sq ft)' },
    ]
  },
  {
    title: 'System Materials (Auto-Calc)',
    items: [
        { k: 'ridgeCaps', l: 'Ridge & Hip Caps', u: 'bdl (33\')' },
        { k: 'dripEdge', l: 'Drip Edge', u: 'pc (10\')' },
        { k: 'iceWaterShield', l: 'Ice & Water Shield', u: 'roll' },
        { k: 'wallFlashing', l: 'Wall Flashing', u: 'pc (10\')' },
        { k: 'stepFlashing', l: 'Step Flashing', u: 'tin' }
    ]
  },
  {
    title: 'Ventilation',
    items: [
      { k: 'ridgeVents', l: 'Ridge Vents', u: "4' pc" },
      { k: 'offRidgeVents', l: 'Off-Ridge Vents', u: "4' pc" },
      { k: 'boxVents', l: 'Box Vents (Turtle)', u: 'ea' },
      { k: 'turbineVents', l: 'Turbine Vents', u: 'ea' },
      { k: 'powerAtticFans', l: 'Power Attic Fans', u: 'ea' },
      { k: 'bathVents', l: 'Bath Vents', u: 'ea' },
      { k: 'kitchenVents', l: 'Kitchen Vents', u: 'ea' },
    ]
  },
  {
    title: 'Penetrations',
    items: [
      { k: 'pipeJacks', l: 'Pipe Jacks (Lead/Rubber)', u: 'ea' },
      { k: 'leadTops', l: 'Lead Tops Only', u: 'ea' },
      { k: 'exhaustCaps', l: 'Exhaust Caps', u: 'ea' },
      { k: 'rainCaps', l: 'Rain Caps (B-Vent)', u: 'ea' },
      { k: 'electricalMast', l: 'Electrical Mast Boot', u: 'ea' },
    ]
  },
  {
    title: 'Skylights & Solar',
    items: [
      { k: 'skylightFlashing', l: 'Skylight Flashing Kit', u: 'ea' },
      { k: 'skylightReplacement', l: 'Skylight Replacement', u: 'ea' },
      { k: 'solarTubes', l: 'Solar Tubes', u: 'ea' },
      { k: 'solarPanels', l: 'Solar Panels (D&R)', u: 'ea' },
    ]
  },
  {
    title: 'Chimney & Wall',
    items: [
      { k: 'chimneyFlashing', l: 'Chimney Flashing Kit', u: 'ea' },
      { k: 'chimneyCricket', l: 'Chimney Cricket', u: 'ea' },
      { k: 'counterFlashing', l: 'Counter Flashing', u: 'LF' },
      { k: 'cupola', l: 'Cupola', u: 'ea' },
    ]
  },
  {
    title: 'Misc',
    items: [
      { k: 'satelliteDishes', l: 'Satellite Dish', u: 'ea' },
      { k: 'antennas', l: 'Antenna', u: 'ea' },
    ]
  }
];

export const SIDING_ACCESSORY_GROUP = {
    title: 'Siding Accessories',
    items: [
        { k: 'mountingBlocks', l: 'Light Blocks', u: 'ea' },
        { k: 'splitBlocks', l: 'Split Blocks (Spigot)', u: 'ea' },
        { k: 'dryerVents', l: 'Dryer Vent (Siding)', u: 'ea' },
        { k: 'shutters', l: 'Shutters', u: 'pair' }
    ]
};

export const GUTTER_ACCESSORY_GROUP = {
    title: 'Rain Management',
    items: [
        { k: 'guttersReplace', l: 'Gutters (Replace)', u: 'LF' },
        { k: 'guttersAdd', l: 'Gutters (Add New)', u: 'LF' },
        { k: 'downspoutsReplace', l: 'Downspouts (Replace)', u: 'LF' },
        { k: 'downspoutsAdd', l: 'Downspouts (Add New)', u: 'LF' },
        { k: 'gutterGuardsReplace', l: 'Leaf Guards', u: 'LF' },
    ]
};

export const WINDOW_ACCESSORY_GROUP = {
    title: 'Windows & Doors Count',
    items: [
        { k: 'windowStandard', l: 'Standard Window', u: 'ea (DH/Casement)' },
        { k: 'windowLarge', l: 'Large/Picture Window', u: 'ea' },
        { k: 'windowSmall', l: 'Small/Bath Window', u: 'ea' },
        { k: 'slidingGlassDoor', l: 'Sliding Patio Door', u: 'ea' },
        { k: 'entryDoorSingle', l: 'Entry Door (Single)', u: 'ea' },
        { k: 'entryDoorDouble', l: 'Entry Door (Double)', u: 'ea' },
    ]
};

export const DECK_ACCESSORY_GROUP = {
    title: 'Deck Components',
    items: [
        { k: 'deckFootings', l: 'Concrete Footings', u: 'ea' },
        { k: 'deckPostWraps', l: 'Post Wraps', u: 'ea' },
        { k: 'deckStairRisers', l: 'Stair Risers', u: 'count' },
    ]
};

export const DEFAULT_PRICING: PricingConfig = {
    laborPerSq: 85,
    wasteFactor: 10,
    profitMargin: 35,
    surcharges: {
        story: 15,
        steep: 20
    },
    shingles: {
        good: { name: '3-Tab Shingle', pricePerSq: 110, warranty: '25 Year' },
        better: { name: 'Architectural Shingle', pricePerSq: 130, warranty: '30 Year' },
        best: { name: 'Impact Resistant (Class 4)', pricePerSq: 165, warranty: '50 Year' }
    },
    siding: {
        laborVinyl: 90,
        laborHardie: 150,
        removal: 40,
        vinylMaterial: 120,
        hardieMaterial: 250,
        cornerPost: 45,
        jChannel: 12,
        starter: 8,
        houseWrap: 15,
        insulation: 45
    },
    windows: {
        installLabor: 250,
        smallUnit: 400, // Material
        standardUnit: 650, // Material (Anderson/Pella avg)
        largeUnit: 1200, 
        sliderDoor: 1800,
        entryDoor: 1500
    },
    // Catalog Pricing Defaults
    windowCatalogPrices: {
        'andersen_400': 850,
        'andersen_100': 550,
        'pella_lifestyle': 750,
        'pella_250': 450,
        'marvin_elevate': 900,
        'marvin_essential': 700,
        'simonton_reflections': 380,
        'milgard_tuscany': 420,
        'milgard_ultra': 650,
        'generic_vinyl': 300
    },
    paint: {
        bodyLabor: 1.50, // Per Sq Ft
        bodyMaterial: 0.60, // Per Sq Ft (SW SuperPaint)
        trimLabor: 3.00, // Per LF
        trimMaterial: 0.75,
        prepHigh: 500 // Flat fee adder
    },
    deck: {
        laborPerSq: 35,
        treatedWood: 25, // Material per sq
        composite: 65, // Material per sq (Trex/Azek)
        railingAluminum: 55, // Per LF
        railingWood: 25, // Per LF
        footing: 150, // Per ea
        demo: 10 // Per sq ft
    },
    underlayment: {
        felt15: 15,
        felt30: 20,
        synthetic: 35,
        iceWaterFull: 85
    },
    valley: {
        metal: 5,
        wMetal: 7,
        copper: 25,
        removal: 3 
    },
    removal: {
        asbestosPerSq: 300
    },
    linear: {
        ridge: 5,
        hip: 5,
        rake: 4,
        eave: 4,
        valley: 8,
        transition: 6,
        parapet: 8,
        flashing: 5,
        misc: 3,
        starter: 2.50 
    },
    accessories: {
        ridgeCap: 45,
        dripEdge: 15,
        iceWater: 75,
        sheathing: 85,
        wallFlashing: 20,
        stepFlashing: 2,
        
        gutterReplace: 15,
        gutterReset: 8,
        gutterAdd: 18, 

        downspoutReplace: 12,
        downspoutReset: 6,
        downspoutAdd: 15,

        gutterGuardReplace: 10,
        gutterGuardReset: 4,
        gutterGuardAdd: 10,

        ridgeVent: 12,
        offRidgeVent: 15,
        boxVent: 45,
        turbineVent: 65,
        powerFan: 250,
        bathVent: 35,
        kitchenVent: 35,
        pipeJack: 45,
        leadTop: 35,
        exhaustCap: 55,
        rainCap: 45,
        elecMast: 65,
        skylightFlash: 150,
        skylightReplace: 500,
        solarTube: 200,
        solarPanel: 150,
        chimneyFlash: 250,
        chimneyCricket: 300,
        counterFlash: 12,
        cupola: 500,
        satellite: 50,
        antenna: 50,
        
        mountingBlock: 25,
        splitBlock: 30,
        dryerVent: 35,
        shutters: 120,
    }
};

export const DEFAULT_COMPANY: CompanyProfile = {
    name: 'My Roofing Company',
    address: '123 Roofer Lane',
    cityStateZip: 'City, ST 12345',
    phone: '(555) 123-4567',
    email: 'info@example.com',
    website: 'www.example.com',
    enabledManufacturers: ['owens_corning', 'gaf', 'mastic'],
    productSettings: {} 
};
