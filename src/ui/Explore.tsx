import { country, flagUrl } from "../game/countries";

/** Takes the result's place while a finished trip's map is being browsed, leaving most of the screen to the globe. */
export function Explore({ id, onBack }: { id: string | null; onBack: () => void }) {
  return (
    <div className="travel">
      <div className="where explore" aria-live="polite">
        {id && <img src={flagUrl(id)} alt={`Flag of ${country(id).name}`} />}
        <div>
          <h1>{id ? country(id).name : "Explore the map"}</h1>
          <p className="lead">{id ? <>Capital: <b>{country(id).capital}</b></> : "Tap any country to see its flag and capital. Zoom in for more names."}</p>
        </div>
      </div>
      <button className="button" onClick={onBack}>Back to result</button>
    </div>
  );
}
