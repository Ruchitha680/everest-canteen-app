import { Redirect } from 'expo-router';

/**
 * The kitchen now lives on the persistent "orders" tab (chef role), so this
 * standalone deep-link route just lands there — it inherits the shared tab
 * shell instead of mounting a second, headerless kitchen.
 */
export default function KitchenRoute() {
  return <Redirect href="/orders" />;
}
