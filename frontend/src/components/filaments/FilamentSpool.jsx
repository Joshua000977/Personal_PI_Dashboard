import { useId } from "react";

const CORE_RADIUS = 17;
const FULL_RADIUS = 43;
const RING_DISTANCE = 3.6;

function FilamentSpool({ color, fillPercent }) {
  const patternId = useId();

  // The area of the filament shrinks evenly, like on a real spool.
  const radius = Math.sqrt(
    CORE_RADIUS ** 2 +
      ((FULL_RADIUS ** 2 - CORE_RADIUS ** 2) * fillPercent) / 100,
  );

  const rings = [];

  for (let ring = CORE_RADIUS + 3; ring < radius - 1; ring += RING_DISTANCE) {
    rings.push(ring);
  }

  return (
    <svg className="filament-spool" viewBox="-50 -50 100 99" aria-hidden="true">
      <defs>
        <pattern
          id={patternId}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="7" height="7" className="filament-spool__open" />
          <path d="M0 0V7" className="filament-spool__stripe" />
        </pattern>
      </defs>

      <circle r="48" className="filament-spool__flange" />
      <circle r="44.5" className="filament-spool__inside" />
      <circle r={radius} fill={color ?? `url(#${patternId})`} />

      {color && (
        <g className="filament-spool__rings">
          {rings.map((ring) => (
            <circle key={ring} r={ring} />
          ))}
        </g>
      )}

      {color && fillPercent > 0 && (
        <path
          className="filament-spool__shine"
          d={`M${-radius * 0.72} ${-radius * 0.6}A${radius * 0.94} ${
            radius * 0.94
          } 0 0 1 ${radius * 0.1} ${-radius * 0.93}`}
        />
      )}

      <g className="filament-spool__spokes">
        <path d="M0-46V46" />
        <path d="M0-46V46" transform="rotate(60)" />
        <path d="M0-46V46" transform="rotate(120)" />
      </g>

      <circle r="16" className="filament-spool__flange" />
      <circle r="9" className="filament-spool__hole" />
    </svg>
  );
}

export default FilamentSpool;
