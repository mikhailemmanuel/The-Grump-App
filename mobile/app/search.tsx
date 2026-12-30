import { Redirect } from 'expo-router';

// Plan replaced the Search tab. This keeps old /search links working.
export default function Search() {
  return <Redirect href="/plan" />;
}
