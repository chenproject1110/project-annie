import { Blank } from '@/components/Blank';

export default function Loading() {
  return (
    <main className="page">
      <p className="title">Seasons</p>
      <div className="h-24" />
      <Blank count={24} />
    </main>
  );
}
