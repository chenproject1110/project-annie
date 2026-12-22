import { Home } from '@/components/Home';
import { fetchHomeLists } from '@/lib/home';
import { fetchWeek, weekWindow } from '@/lib/week';

export const revalidate = 1800;

export default async function HomePage() {
  const [week, lists] = await Promise.all([
    // Without it, the page tries again from the browser.
    fetchWeek(...weekWindow()).catch(() => null),
    fetchHomeLists().catch(() => null),
  ]);
  return <Home week={week} lists={lists} />;
}
