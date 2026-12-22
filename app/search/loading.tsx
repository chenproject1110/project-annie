import { Blank } from '@/components/Blank';

export default function Loading() {
  return (
    <main className="page">
      <div className="searchbox h-[76px]" />
      <div className="mt-24">
        <Blank count={12} />
      </div>
    </main>
  );
}
