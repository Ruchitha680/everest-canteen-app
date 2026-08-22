<<<<<<< HEAD
import { SplashScreen } from '../src/components/SplashScreen/SplashScreen';

export default function SplashRoute() {
  return <SplashScreen />;
=======
import { Redirect } from 'expo-router';

export default function Home() {
  return <Redirect href="/screen/verify" />;
>>>>>>> 67afce5 (Route home to verify screen and hide header)
}
