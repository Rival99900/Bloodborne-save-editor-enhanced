import { useEffect, useRef } from "react";
import useDraw from "../utils/useDraw";
import useLatest from "../utils/useLatest";
import { useLocalization } from "../i18n/localization";

function Item({ index, item, isSmall, className, ...props }) {
  const canvasRef = useRef(null);
  const { drawCanvas } = useDraw();
  const { language } = useLocalization();
  const draw = useLatest(drawCanvas);

  // Redrawn when the item, its size or the language changes.
  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;
    const ctx = canvasRef.current.getContext("2d");
    void draw.current(ctx, item, isSmall);
  }, [item, isSmall, language, draw]);

  return isSmall ? (
    <canvas
      data-index={index}
      data-item-id={item.id}
      data-item={JSON.stringify(item)}
      width={526}
      height={90}
      ref={canvasRef}
      style={{ display: "block", marginBottom: "1px" }}
      {...props}
    ></canvas>
  ) : (
    <div
      className={className}
      role="option"
      aria-selected={className === "selectedItem"}
      aria-label={item.info?.item_name ?? item.info?.name}
    >
      <canvas
        data-index={index}
        data-item-id={item.id}
        data-item-type={item?.article_type?.toLowerCase() || item.upgrade_type.toLowerCase()}
        data-item={JSON.stringify(item)}
        width={795}
        height={90}
        ref={canvasRef}
        style={{ display: "block", marginBottom: "1px" }}
        {...props}
      ></canvas>
    </div>
  );
}

export default Item;
