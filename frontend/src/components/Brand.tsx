import { Aperture } from "lucide-react";
import { Link } from "react-router-dom";

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Contact Sheet home">
      <span>
        <Aperture size={24} strokeWidth={1.7} />
      </span>
      Contact Sheet
    </Link>
  );
}
