import { Redirect } from 'expo-router';
import { usePulse } from '../context/PulseContext';

export default function Index() {
  const { session } = usePulse();
  return <Redirect href={session ? '/home' : '/login'} />;
}
