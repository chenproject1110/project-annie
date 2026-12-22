/** Without this, the grid of covers would flash by on the way here. */
export default function Loading() {
  return (
    <main className="page deck-page">
      <div className="deck" aria-busy>
        <div className="card blank" />
      </div>
    </main>
  );
}
