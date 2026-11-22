import { useContext } from "react";
import { ImagesContext } from "../context/imagesContext";

// Shared page frame (v0.8.0): background, eyebrow, title, lead, then content.
// Same header style as Bosses, NPCs, Flags and Tools (26-page-headers.css).
function PageShell({ eyebrow, title, lead, aside = null, className = "", children }) {
  const { images } = useContext(ImagesContext);
  const background = images?.backgrounds?.["statsBg.webp"]?.src ?? "/assets/itemsBg/statsBg.webp";
  return (
    <div
      className={`tools-workspace page-shell ${className}`}
      style={{ backgroundImage: `url(${background})` }}
    >
      <header className="flags-workspace__header page-shell__header">
        <p>{eyebrow}</p>
        <h1>{title}</h1>
        {lead ? <span>{lead}</span> : null}
        {aside ? <div className="page-shell__aside">{aside}</div> : null}
      </header>
      {children}
    </div>
  );
}

export default PageShell;
