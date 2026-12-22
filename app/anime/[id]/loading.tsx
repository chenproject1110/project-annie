import { Slow } from '@/components/Slow';

export default function Loading() {
  return (
    <main className="show-page" aria-busy="true">
      <div className="s-grid">
        <div className="s-art" />
      </div>
      <Slow />
    </main>
  );
}
