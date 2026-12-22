import { Slow } from './Slow';

/** Placeholder covers while a grid loads. */
export function Blank({ count = 18, className = 'covers' }: { count?: number; className?: string }) {
  return (
    <>
      <div className={`${className} blank`} aria-busy="true" aria-label="Loading">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="tile">
            <div className="cover" />
          </div>
        ))}
      </div>
      <Slow />
    </>
  );
}
