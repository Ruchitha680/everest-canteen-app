import type { MenuCategory, MenuItem } from '../types';

/**
 * Public Cloud Storage URL per seed item, as stored in `imageUrl`.
 *
 * These photos used to be bundled in the repository under
 * `assets/images/food/` (Android) and `public/images/food/` (web). Spec 017
 * moved them to Cloud Storage so there is a single image source, which removed
 * ~8.4 MB of binaries and the duplicated copy the web build was shipping.
 *
 * The URLs are generated, not hand-written: run
 * `npm run menu:images:migrate -- --print-urls` to regenerate this table. The
 * bucket name is read from `FIREBASE_STORAGE_BUCKET` at generation time and is
 * deliberately never inferred from the project id, so refreshing the table is
 * what propagates a bucket change to every seed item at once.
 */
const FOOD_IMAGES: Record<string, string> = {
  'breakfast-aloo-paratha':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-aloo-paratha.jpg?alt=media',
  'breakfast-bread-omelette':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-bread-omelette.jpg?alt=media',
  'breakfast-plain-maggi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-plain-maggi.jpg?alt=media',
  'breakfast-masala-maggi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-masala-maggi.jpg?alt=media',
  'breakfast-vegetable-maggi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-vegetable-maggi.jpg?alt=media',
  'breakfast-egg-maggi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-egg-maggi.jpg?alt=media',
  'breakfast-cheese-maggi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-cheese-maggi.jpg?alt=media',
  'breakfast-masala-omelette':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-masala-omelette.jpg?alt=media',
  'breakfast-boiled-egg':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-boiled-egg.jpg?alt=media',
  'breakfast-poha':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-poha.jpg?alt=media',
  'breakfast-semiya-upma':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-semiya-upma.jpg?alt=media',
  'breakfast-vegetable-sandwich':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-vegetable-sandwich.jpg?alt=media',
  'breakfast-egg-sandwich':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fbreakfast-egg-sandwich.jpg?alt=media',
  'lunch-curd-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-curd-rice.jpg?alt=media',
  'lunch-lemon-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-lemon-rice.jpg?alt=media',
  'lunch-tomato-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-tomato-rice.jpg?alt=media',
  'lunch-vegetable-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-vegetable-rice.jpg?alt=media',
  'lunch-paneer-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-paneer-rice.jpg?alt=media',
  'lunch-egg-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-egg-rice.jpg?alt=media',
  'lunch-egg-biryani':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-egg-biryani.jpg?alt=media',
  'lunch-veg-biryani':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-veg-biryani.jpg?alt=media',
  'lunch-pudina-rice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Flunch-pudina-rice.jpg?alt=media',
  'snacks-onion-pakoda':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-onion-pakoda.jpg?alt=media',
  'snacks-bread-pakoda':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-bread-pakoda.jpg?alt=media',
  'snacks-chilli-bhaji':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-chilli-bhaji.jpg?alt=media',
  'snacks-paneer-pakoda':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-paneer-pakoda.jpg?alt=media',
  'snacks-egg-pakoda':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-egg-pakoda.jpg?alt=media',
  'snacks-egg-roll':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-egg-roll.jpg?alt=media',
  'snacks-vada-pav':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-vada-pav.jpg?alt=media',
  'snacks-samosa':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-samosa.jpg?alt=media',
  'snacks-pav-bhaji':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-pav-bhaji.jpg?alt=media',
  'snacks-semiya-kheer':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fsnacks-semiya-kheer.jpg?alt=media',
  'veg-curries-dal-tadka':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-dal-tadka.jpg?alt=media',
  'veg-curries-mix-veg':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-mix-veg.jpg?alt=media',
  'veg-curries-paneer-matar':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-paneer-matar.jpg?alt=media',
  'veg-curries-paneer-bhurji':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-paneer-bhurji.jpg?alt=media',
  'veg-curries-kadai-paneer':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-kadai-paneer.jpg?alt=media',
  'veg-curries-bhindi-masala':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-bhindi-masala.jpg?alt=media',
  'veg-curries-aloo-matar':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-aloo-matar.jpg?alt=media',
  'veg-curries-tomato-curry':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-tomato-curry.jpg?alt=media',
  'veg-curries-chole-masala':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-chole-masala.jpg?alt=media',
  'veg-curries-rajma-masala':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-rajma-masala.jpg?alt=media',
  'veg-curries-methi-aloo':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-methi-aloo.jpg?alt=media',
  'veg-curries-palak-paneer':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-palak-paneer.jpg?alt=media',
  'veg-curries-egg-bhurji':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-egg-bhurji.jpg?alt=media',
  'veg-curries-egg-curry':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fveg-curries-egg-curry.jpg?alt=media',
  'drinks-lassi':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-lassi.jpg?alt=media',
  'drinks-butter-milk':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-butter-milk.jpg?alt=media',
  'drinks-lemon-ice-tea':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-lemon-ice-tea.jpg?alt=media',
  'drinks-cold-coffee':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-cold-coffee.jpg?alt=media',
  'drinks-banana-milk-shake':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-banana-milk-shake.jpg?alt=media',
  'drinks-chocolate-milk-shake':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-chocolate-milk-shake.jpg?alt=media',
  'drinks-oreo-milk-shake':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-oreo-milk-shake.jpg?alt=media',
  'drinks-fresh-lime-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-fresh-lime-juice.jpg?alt=media',
  'drinks-watermelon-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-watermelon-juice.jpg?alt=media',
  'drinks-pomegranate-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-pomegranate-juice.jpg?alt=media',
  'drinks-grape-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-grape-juice.jpg?alt=media',
  'drinks-papaya-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-papaya-juice.jpg?alt=media',
  'drinks-mosambi-juice':
    'https://firebasestorage.googleapis.com/v0/b/everest-canteen-71e5a.firebasestorage.app/o/menu-items%2Fdrinks-mosambi-juice.jpg?alt=media',
};

export const ALL_CATEGORY_ID = 'all';

export const DEFAULT_CATEGORY_EMOJI = '🍽️';

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: ALL_CATEGORY_ID, label: 'All', emoji: '📋' },
  { id: 'breakfast', label: 'Breakfast', emoji: '🍳', isDefault: true },
  { id: 'lunch', label: 'Lunch', emoji: '🥗', isDefault: true },
  { id: 'snacks', label: 'Snacks', emoji: '🍪', isDefault: true },
  { id: 'veg-curries', label: 'Veg Curries', emoji: '🍛', isDefault: true },
  { id: 'drinks', label: 'Drinks', emoji: '🥤', isDefault: true },
  { id: 'specials', label: 'Other', emoji: '🍱', isDefault: true },
];

export const DEFAULT_MAX_QUANTITY = 20;

function item(
  categoryId: string,
  rawName: string,
  price: number,
  description: string,
  overrides: Partial<MenuItem> = {},
): MenuItem {
  const minMatch = /\(Min\. (\d+)\)/.exec(rawName);
  const name = rawName.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const id = `${categoryId}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return {
    id,
    categoryId,
    name,
    description,
    price,
    imageUrl: FOOD_IMAGES[id] ?? null,
    isAvailable: true,
    minQuantity: minMatch ? Number(minMatch[1]) : null,
    maxQuantity: DEFAULT_MAX_QUANTITY,
    ...overrides,
  };
}

export const MENU_ITEMS: MenuItem[] = [
  item('breakfast', 'Aloo Paratha (1)', 20, 'Single piece, served with curd.'),
  item(
    'breakfast',
    'Bread Omelette',
    40,
    'Toasted bread with a fluffy omelette.',
  ),
  item('breakfast', 'Plain Maggi', 35, 'Classic instant noodles.'),
  item('breakfast', 'Masala Maggi', 45, 'Maggi tossed with masala spices.'),
  item('breakfast', 'Vegetable Maggi', 50, 'Maggi loaded with fresh veggies.'),
  item('breakfast', 'Egg Maggi', 60, 'Maggi topped with a fried egg.'),
  item('breakfast', 'Cheese Maggi', 60, 'Maggi with melted cheese.'),
  item(
    'breakfast',
    'Masala Omelette',
    35,
    'Two-egg omelette with onions and chilli.',
  ),
  item(
    'breakfast',
    'Boiled Egg (Min. 2)',
    15,
    'Simple boiled eggs, minimum two.',
  ),
  item('breakfast', 'Poha', 40, 'Flattened rice with peanuts and lemon.'),
  item('breakfast', 'Semiya Upma', 50, 'Vermicelli upma with vegetables.'),
  item('breakfast', 'Vegetable Sandwich', 50, 'Grilled sandwich with veggies.'),
  item('breakfast', 'Egg Sandwich', 60, 'Grilled sandwich with egg filling.'),

  item('lunch', 'Curd Rice', 45, 'Comforting rice mixed with creamy curd.'),
  item('lunch', 'Lemon Rice', 50, 'Tangy rice with mustard and curry leaves.'),
  item('lunch', 'Tomato Rice', 50, 'Spicy rice cooked with ripe tomatoes.'),
  item(
    'lunch',
    'Vegetable Rice',
    60,
    'Rice stir-fried with seasonal vegetables.',
  ),
  item('lunch', 'Paneer Rice', 65, 'Rice with paneer cubes and mild spices.'),
  item('lunch', 'Egg Rice', 60, 'Rice tossed with scrambled egg.'),
  item('lunch', 'Egg Biryani', 80, 'Fragrant biryani with boiled eggs.', {
    isAvailable: false,
  }),
  item('lunch', 'Veg Biryani', 70, 'Aromatic biryani with garden vegetables.'),
  item('lunch', 'Pudina Rice', 50, 'Mint-flavoured rice with peas.'),

  item('snacks', 'Onion Pakoda', 60, 'Crisp fritters with onion slices.'),
  item('snacks', 'Bread Pakoda', 60, 'Battered and fried stuffed bread.'),
  item('snacks', 'Chilli Bhaji', 60, 'Batter-fried chillies, fiery and crisp.'),
  item('snacks', 'Paneer Pakoda', 70, 'Gram-flour fried paneer bites.'),
  item('snacks', 'Egg Pakoda', 70, 'Golden-fried egg slices.'),
  item('snacks', 'Egg Roll', 45, 'Paratha rolled with spiced eggs.'),
  item(
    'snacks',
    'Vada Pav (Min. 5)',
    25,
    'Mumbai classic, order five or more.',
  ),
  item('snacks', 'Samosa (Min. 5)', 15, 'Potato-filled pastry, five or more.'),
  item('snacks', 'Pav Bhaji', 50, 'Buttery mash with toasted pav.'),
  item(
    'snacks',
    'Semiya Kheer (Min. 4)',
    175,
    'Sweet vermillion pudding, four or more.',
  ),

  item('veg-curries', 'Dal Tadka', 45, 'Yellow dal with ghee tempering.'),
  item('veg-curries', 'Mix Veg', 50, 'Garden vegetables in homestyle gravy.'),
  item('veg-curries', 'Paneer Matar', 60, 'Paneer and green peas curry.'),
  item('veg-curries', 'Paneer Bhurji', 60, 'Scrambled paneer with spices.'),
  item('veg-curries', 'Kadai Paneer', 65, 'Wok-tossed paneer with capsicum.'),
  item('veg-curries', 'Bhindi Masala', 45, 'Crisp okra with onion masala.'),
  item('veg-curries', 'Aloo Matar', 40, 'Potato and pea curry.'),
  item('veg-curries', 'Tomato Curry', 45, 'Tangy tomato-onion gravy.'),
  item('veg-curries', 'Chole Masala', 50, 'Punjabi chickpea curry.'),
  item('veg-curries', 'Rajma Masala', 50, 'Kidney beans in rich gravy.'),
  item('veg-curries', 'Methi Aloo', 40, 'Fenugreek leaves with potatoes.'),
  item('veg-curries', 'Palak Paneer', 80, 'Spinach gravy with soft paneer.'),
  item('veg-curries', 'Egg Bhurji', 45, 'Scrambled eggs with onion and spice.'),
  item('veg-curries', 'Egg Curry', 45, 'Boiled eggs in spiced curry.'),

  item('drinks', 'Lassi', 30, 'Thick sweet yoghurt drink.'),
  item('drinks', 'Butter Milk', 20, 'Cooling spiced buttermilk.'),
  item('drinks', 'Lemon Ice Tea', 30, 'Iced tea with a lemon twist.'),
  item('drinks', 'Cold Coffee', 45, 'Chilled blended coffee.', {
    isAvailable: false,
  }),
  item('drinks', 'Banana Milk Shake', 30, 'Creamy banana shake.'),
  item('drinks', 'Chocolate Milk Shake', 55, 'Rich chocolate shake.'),
  item('drinks', 'Oreo Milk Shake', 55, 'Shake blended with cookie crumble.'),
  item(
    'drinks',
    'Fresh Lime Juice',
    15,
    'Freshly squeezed lime soda-style juice.',
  ),
  item('drinks', 'Watermelon Juice', 30, 'Chilled watermelon press.'),
  item(
    'drinks',
    'Pomegranate Juice (Min. 3)',
    70,
    'Order three or more glasses.',
  ),
  item('drinks', 'Grape Juice (Min. 3)', 50, 'Order three or more glasses.'),
  item('drinks', 'Papaya Juice (Min. 3)', 40, 'Order three or more glasses.'),
  item(
    'drinks',
    'Mosambi Juice (Min. 3)',
    40,
    'Sweet-lime juice, three or more.',
  ),
];
