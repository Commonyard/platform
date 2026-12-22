export type HouseLook = { floors: number; empty?: false; wall: string; roof: string; shutters: string; shop?: string; built?: number } | { floors: number; empty: true };

const W = 200, FLOOR = 62, ROOF = 46;

/** A drawn house. `built` is the number of finished floors when it is still under construction. */
export function House(look: HouseLook) {
  const height = look.floors * FLOOR + ROOF;
  const outline = <rect x="4" y="4" width={W - 8} height={height - 4} rx="10" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="4" strokeDasharray="12 10" />;
  if (look.empty) {
    return (
      <svg className="house" viewBox={`0 0 ${W} ${height}`} aria-hidden="true">
        {outline}
        <path d={`M${W / 2} ${height / 2 - 24}v48M${W / 2 - 24} ${height / 2}h48`} stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      </svg>
    );
  }
  const built = look.built ?? look.floors;
  const top = height - built * FLOOR;
  return (
    <svg className="house" viewBox={`0 0 ${W} ${height}`} aria-hidden="true">
      {built < look.floors ? outline : <path d={`M6 ${ROOF}L30 4H${W - 30}L${W - 6} ${ROOF}Z`} fill={look.roof} />}
      <rect y={top} width={W} height={built * FLOOR} fill={look.wall} />
      {Array.from({ length: built }, (_, floor) => {
        const y = height - (floor + 1) * FLOOR;
        if (floor === 0) {
          return (
            <g key={floor}>
              {look.shop && <rect x="12" y={y + 8} width="116" height={FLOOR - 8} fill={look.shop} />}
              <rect x="22" y={y + 20} width="96" height="30" fill="#33424d" />
              <rect x="146" y={y + 12} width="36" height={FLOOR - 12} fill={look.roof} />
            </g>
          );
        }
        return (
          <g key={floor}>
            {[24, 84, 144].map((x) => (
              <g key={x}><rect x={x - 9} y={y + 12} width="50" height="38" fill={look.shutters} /><rect x={x + 3} y={y + 12} width="26" height="38" fill="#33424d" /></g>
            ))}
            <rect y={y + FLOOR - 3} width={W} height="3" fill="#000" fillOpacity=".12" />
          </g>
        );
      })}
    </svg>
  );
}
