export interface ProductColor {
    name: string;
    hex?: string;
}

export interface ProductLine {
    id: string;
    name: string;
    type: 'roof' | 'siding' | 'window';
    colors: string[]; // Array of color names
}

export interface WindowProductLine extends ProductLine {
    materials: string[]; // WindowFrameType strings
    styles: string[]; // WindowStyle strings
}

export interface Manufacturer {
    id: string;
    name: string;
    type: 'roof' | 'siding' | 'window';
    products: ProductLine[] | WindowProductLine[];
}

export const MASTER_PRODUCTS: Manufacturer[] = [
    // --- ROOFING ---
    {
        id: 'owens_corning',
        name: 'Owens Corning',
        type: 'roof',
        products: [
            {
                id: 'oc_duration',
                name: 'TruDefinition Duration',
                type: 'roof',
                colors: [
                    // Core
                    'Onyx Black', 'Estate Gray', 'Driftwood', 'Brownwood', 'Teak', 'Desert Tan', 'Quarry Gray', 'Shasta White',
                    // Designer / Bold
                    'Amber', 'Colonial Slate', 'Harbor Blue', 'Midnight Plum', 'Peppercorn', 'Sand Castle', 'Sierra Gray', 'Slatestone Gray', 'Terra Cotta', 'Twilight Black',
                    // Regional
                    'Aged Copper', 'Chateau Green', 'Merlot', 'Pacific Wave', 'Skyline Blue', 'Storm Cloud', 'Summer Harvest', 'Thunderstorm Gray', 'Williamsburg Gray'
                ]
            },
            {
                id: 'oc_duration_flex',
                name: 'Duration FLEX (Class 4)',
                type: 'roof',
                colors: ['Onyx Black', 'Estate Gray', 'Driftwood', 'Brownwood', 'Storm Cloud', 'Summer Harvest', 'Black Sable']
            },
            {
                id: 'oc_supreme',
                name: 'Supreme (3-Tab)',
                type: 'roof',
                colors: ['Onyx Black', 'Estate Gray', 'Desert Tan', 'Brownwood', 'Driftwood', 'Shasta White', 'Aspen Gray', 'Autumn Brown', 'Amber', 'Bark Brown']
            }
        ]
    },
    {
        id: 'gaf',
        name: 'GAF',
        type: 'roof',
        products: [
            {
                id: 'gaf_timberline_hdz',
                name: 'Timberline HDZ',
                type: 'roof',
                colors: [
                    'Charcoal', 'Pewter Gray', 'Oyster Gray', 'Slate', 'Williamsburg Slate', 'Barkwood', 
                    'Birchwood', 'Weathered Wood', 'Driftwood', 'Hickory', 'Shakewood', 
                    'Mission Brown', 'Fox Hollow Gray', 'Hunter Green', 'Biscayne Blue', 'Patriot Red', 'Sunset Brick'
                ]
            },
            {
                id: 'gaf_armorshield',
                name: 'Timberline AS II (Class 4)',
                type: 'roof',
                colors: ['Charcoal', 'Pewter Gray', 'Barkwood', 'Weathered Wood', 'Slate', 'Hickory', 'Shakewood']
            },
            {
                id: 'gaf_royal_sov',
                name: 'Royal Sovereign (3-Tab)',
                type: 'roof',
                colors: ['Charcoal', 'Autumn Brown', 'Silver Lining', 'Weathered Gray', 'Golden Cedar', 'White', 'Ash Brown', 'Nickel Gray']
            }
        ]
    },
    {
        id: 'malarkey',
        name: 'Malarkey',
        type: 'roof',
        products: [
            {
                id: 'mal_vista',
                name: 'Vista (Class 4)',
                type: 'roof',
                colors: [
                    'Midnight Black', 'Storm Grey', 'Weathered Wood', 'Natural Wood', 
                    'Silverwood', 'Black Oak', 'Heather', 'Sienna Blend', 'Desert Rose', 'Rainforest'
                ]
            },
            {
                id: 'mal_legacy',
                name: 'Legacy (Class 4)',
                type: 'roof',
                colors: [
                    'Midnight Black', 'Storm Grey', 'Weathered Wood', 'Natural Wood', 
                    'Black Oak', 'Heather', 'Sienna Blend', 'Silverwood', 'Antique Brown'
                ]
            }
        ]
    },
    {
        id: 'iko',
        name: 'IKO',
        type: 'roof',
        products: [
            {
                id: 'iko_cambridge',
                name: 'Cambridge',
                type: 'roof',
                colors: [
                    'Dual Black', 'Dual Grey', 'Harvard Slate', 'Weatherwood', 'Driftwood', 
                    'Charcoal Grey', 'Earthtone Cedar', 'Dual Brown', 'Aged Redwood', 
                    'Riviera Red', 'Vintage Green', 'National Blue', 'Super White'
                ]
            },
            {
                id: 'iko_nordic',
                name: 'Nordic (Class 4)',
                type: 'roof',
                colors: ['Granite Black', 'Castle Grey', 'Cornerstone', 'Driftshake', 'Frostone Grey', 'Sedona', 'Shadow Brown', 'Glacier']
            }
        ]
    },
    {
        id: 'atlas',
        name: 'Atlas',
        type: 'roof',
        products: [
            {
                id: 'atlas_pinnacle',
                name: 'Pinnacle Pristine',
                type: 'roof',
                colors: [
                    'Pristine Black', 'Pristine Pewter', 'Pristine Weathered Wood', 'Pristine Hickory', 
                    'Pristine Heather', 'Pristine Sienna', 'Pristine Desert', 'Pristine Hearthstone', 
                    'Pristine Pearl', 'Pristine Sunset', 'Pristine Tan', 'Coastal Granite', 
                    'Copper Canyon', 'Majestic Shake', 'Morning Harvest', 'Summer Storm'
                ]
            },
            {
                id: 'atlas_stormmaster',
                name: 'StormMaster Shake',
                type: 'roof',
                colors: [
                    'Aspen Grove',
                    'Pewter',
                    'Copper Canyon',
                    'Moonlight Beach',
                    'Morning Harvest',
                    'Midnight Lake',
                    'Grand Teton',
                    'Black Shadow',
                    'Chestnut',
                    'Weathered Wood'
                ]
            }
        ]
    },

    // --- SIDING ---
    {
        id: 'james_hardie',
        name: 'James Hardie',
        type: 'siding',
        products: [
            {
                id: 'hardie_plank',
                name: 'HardiePlank (Statement Collection)',
                type: 'siding',
                colors: [
                    'Arctic White', 'Cobble Stone', 'Navajo Beige', 'Monterey Taupe', 
                    'Khaki Brown', 'Timber Bark', 'Pearl Gray', 'Light Mist', 
                    'Gray Slate', 'Night Gray', 'Boothbay Blue', 'Evening Blue', 
                    'Deep Ocean', 'Iron Gray', 'Aged Pewter', 'Mountain Sage', 
                    'Countrylane Red', 'Rich Espresso'
                ]
            }
        ]
    },
    {
        id: 'mastic',
        name: 'Mastic (Vinyl)',
        type: 'siding',
        products: [
            {
                id: 'mastic_quest',
                name: 'Quest (Premium)',
                type: 'siding',
                colors: [
                    'White', 'Cameo', 'Victorian Grey', 'Desert Sand', 'Wicker', 
                    'Classic Cream', 'Silver Grey', 'Harbor Grey', 'Pebblestone Clay', 
                    'Scottish Thistle', 'Everest', 'Rugged Canyon', 'Deep Granite', 
                    'English Wedgewood', 'Russet Red', 'Montana Suede', 'Lakeshore Fern',
                    'Quiet Willow', 'Misty Shadow', 'Corn Silk', 'Portsmouth Blue'
                ]
            },
            {
                id: 'mastic_ov',
                name: 'Ovation',
                type: 'siding',
                colors: [
                    'Almond',
                    'Cameo',
                    'Classic Cream',
                    'Desert Sand',
                    'Linen',
                    'Sage',
                    'Sandtone',
                    'Silver Grey',
                    'Tuscan Olive',
                    'Victorian Grey',
                    'White',
                    'Wicker',
                    'Corn Silk',
                    'Everest',
                    'Harbor Grey',
                    'Pebblestone Clay',
                    'Scottish Thistle',
                    'English Wedgewood',
                    'Misty Shadow',
                    'Rugged Canyon',
                    'Brandy Wood',
                    'Natural Slate',
                    'Newport Bay',
                    'Red Brick'
                ]
            }
        ]
    },
    {
        id: 'lp_smartside',
        name: 'LP SmartSide',
        type: 'siding',
        products: [
            {
                id: 'lp_expertfinish',
                name: 'ExpertFinish (Prefinished)',
                type: 'siding',
                colors: [
                    'Snowscape White', 'Sand Dunes', 'Desert Stone', 'Quarry Gray', 'Prairie Clay', 
                    'Terra Brown', 'Harvest Honey', 'Timberland Suede', 'Garden Sage', 'Redwood Red', 
                    'Tundra Gray', 'Summit Blue', 'Rapids Blue', 'Cavern Steel', 'Midnight Shadow', 'Abyss Black'
                ]
            }
        ]
    }
];

export const MASTER_WINDOWS: Manufacturer[] = [
    {
        id: 'andersen',
        name: 'Andersen',
        type: 'window',
        products: [
            {
                id: 'andersen_400',
                name: '400 Series',
                type: 'window',
                colors: ['White', 'Black', 'Sandtone', 'Terratone', 'Forest Green', 'Dark Bronze', 'Canvas'],
                materials: ['Wood (Clad)'],
                styles: ['Double-Hung', 'Casement', 'Awning', 'Picture', 'Sliding', 'Bay / Bow']
            },
            {
                id: 'andersen_100',
                name: '100 Series (Fibrex)',
                type: 'window',
                colors: ['White', 'Black', 'Sandtone', 'Dark Bronze'],
                materials: ['Composite'],
                styles: ['Single-Hung', 'Casement', 'Awning', 'Gliding', 'Picture']
            }
        ] as WindowProductLine[]
    },
    {
        id: 'pella',
        name: 'Pella',
        type: 'window',
        products: [
            {
                id: 'pella_lifestyle',
                name: 'Lifestyle Series',
                type: 'window',
                colors: ['White', 'Black', 'Brown', 'Iron Ore', 'Classic White', 'Portobello', 'Morning Sky Gray'],
                materials: ['Wood (Clad)'],
                styles: ['Double-Hung', 'Casement', 'Awning']
            },
            {
                id: 'pella_250',
                name: '250 Series',
                type: 'window',
                colors: ['White', 'Almond', 'Fossil', 'Brown', 'Black'],
                materials: ['Vinyl'],
                styles: ['Double-Hung', 'Single-Hung', 'Sliding']
            }
        ] as WindowProductLine[]
    },
    {
        id: 'marvin',
        name: 'Marvin',
        type: 'window',
        products: [
            {
                id: 'marvin_elevate',
                name: 'Elevate Collection',
                type: 'window',
                colors: ['Stone White', 'Ebony', 'Bronze', 'Cashmere', 'Gunmetal'],
                materials: ['Fiberglass'],
                styles: ['Double-Hung', 'Casement', 'Awning', 'Glider', 'Picture']
            }
        ] as WindowProductLine[]
    },
    {
        id: 'milgard',
        name: 'Milgard',
        type: 'window',
        products: [
            {
                id: 'milgard_tuscany',
                name: 'Tuscany Series',
                type: 'window',
                colors: ['White', 'Tan', 'Clay'],
                materials: ['Vinyl'],
                styles: ['Double-Hung', 'Horizontal Slider', 'Casement', 'Awning']
            }
        ] as WindowProductLine[]
    },
    {
        id: 'generic_window',
        name: 'Generic / Other',
        type: 'window',
        products: [
            {
                id: 'generic_vinyl',
                name: 'Standard Vinyl',
                type: 'window',
                colors: ['White', 'Beige', 'Clay', 'Black'],
                materials: ['Vinyl'],
                styles: ['Double-Hung', 'Single-Hung', 'Casement', 'Sliding']
            }
        ] as WindowProductLine[]
    }
];

