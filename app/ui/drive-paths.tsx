import { Archive, FileText, Film, Folder, Image, Music } from "lucide-react";

const routes = [
  { x: 43, y: 34, path: "M43 34v50q0 22 22 22h75q22 0 22 22v152" },
  { x: 196, y: 74, path: "M196 74v65q0 22 22 22h4q22 0 22 22v97" },
  { x: 85, y: 177, path: "M85 177v9q0 22 22 22h73q22 0 22 22v50" },
];

const groups = [[Folder, Film, FileText], [Image, Archive, Music]];

/** File routes converge behind the workspace. Mirror the paths but keep icons upright. */
export function DrivePaths() {
  return (
    <div aria-hidden="true" className="drive-paths">
      {groups.map((icons, side) => (
        <svg key={side} viewBox="0 0 280 280" fill="none" className={side ? "-scale-x-100" : ""}>
          {routes.map(({ x, y, path }, index) => {
            const Icon = icons[index];
            return (
              <g key={path}>
                <path d={path} stroke="currentColor" strokeOpacity=".22" strokeWidth="1.5" />
                <path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                  strokeDasharray="8 232" style={{ animationDelay: `-${index * 1.4}s` }} className="packet" />
                <g transform={`translate(${x} ${y}) scale(${side ? -1 : 1} 1)`}>
                  <rect x="-23" y="-23" width="46" height="46" rx="13" fill="var(--card)" stroke="var(--border)" />
                  <Icon x="-11" y="-11" size={22} strokeWidth={1.7} />
                </g>
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}
