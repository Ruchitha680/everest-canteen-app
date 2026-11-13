import type { MenuCategory, MenuItem } from '../types';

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
    imageUrl: null,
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
